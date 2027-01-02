import {
  AdditiveBlending,
  BoxGeometry,
  DoubleSide,
  Group,
  InstancedBufferAttribute,
  InstancedBufferGeometry,
  InstancedMesh,
  Matrix4,
  Mesh,
  MeshBasicMaterial,
  MeshLambertMaterial,
  MeshStandardMaterial,
  Object3D,
  Quaternion,
  Vector3,
  Float32BufferAttribute,
  type BufferGeometry,
  type Material,
} from 'three';
import { DEATHMATCH_LENGTH_SCALE, DEATHMATCH_WIDTH_SCALE } from '../../engine/deathmatch';
import { floorHalfSize } from './arenaFloor';
import { createRandom } from './arenaLayout';
import {
  createArenaClock,
  createClothMaterial,
  createCrowdMaterial,
  createFlameMaterial,
  createLavaMaterial,
  createParticleMaterial,
  PARTICLE_LOOKS,
} from './arenaMaterials';
import { disposeArena, type ArenaModel } from './buildArena';
import { createSpectatorGeometry, dressCrowd } from './crowd';
import { GroundBatch } from './geometryBatch';

/** Past this |z| a camera looks at the court from over one end of it: that end's tall building would only be in the way */
const OVER_END = 10.5;

/** Deathmatch earthquake beat thresholds (fraction of DEATHMATCH_SHRINK_DURATION_SEC and seconds after lock-in) */
const DM_PREQUAKE_END = 0.14;
const DM_SETTLE_VISUAL_SEC = 0.45;
const DM_FISSURE_COOL_SEC = 0.85;
const DM_SLAB_HIDE_SEC = 0.6;
const DM_SLAB_THICKNESS = 0.24;
const DM_SLAB_BASE_Y = -0.1;
const DM_SLAB_SINK_DEPTH = 1.55;

interface BreakawaySlab {
  readonly baseX: number;
  readonly baseZ: number;
  readonly scaleX: number;
  readonly scaleZ: number;
  readonly dirX: number;
  readonly dirZ: number;
  readonly delay: number;
  readonly tiltSign: number;
  readonly rotSpeed: number;
  readonly sinkMult: number;
}

/** What lies flat on the floor is drawn in this order, then the divider, before any skill's own ground marks */
const ORDER = { sky: -10, zones: -6, lines: -5, rings: -4, light: -3, divider: -2 } as const;

/** One quad per instance, corners from (-0.5, bottom) to (0.5, top) times `size` */
function billboards(size: number, bottom: number, top: number): InstancedBufferGeometry {
  const geometry = new InstancedBufferGeometry();
  const h = size / 2;
  geometry.setAttribute('position', new Float32BufferAttribute([-h, bottom, 0, h, bottom, 0, h, top, 0, -h, top, 0], 3));
  geometry.setIndex([0, 1, 2, 0, 2, 3]);
  return geometry;
}

/**
 * An arena in the scene: one object to add, one call a frame, one call to get rid of all of it. Plain
 * three.js, so tests can build and dispose one without a browser.
 */
export class ArenaView {
  public readonly group = new Group();
  public readonly model: ArenaModel;
  private readonly arenaRoot = new Group();
  private readonly clock = createArenaClock();
  private readonly owned: { dispose: () => void }[] = [];
  private readonly light: MeshBasicMaterial;
  private readonly ends: readonly [Mesh, Mesh];
  private readonly particles: Mesh;
  private readonly deathmatchRim: Mesh;
  private readonly deathmatchRimMat: MeshBasicMaterial;
  private readonly deathmatchFissure: Mesh;
  private readonly deathmatchFissureMat: MeshBasicMaterial;
  private readonly deathmatchBreakaway: InstancedMesh;
  private readonly breakawaySlabs: BreakawaySlab[];
  private readonly slabDummy = new Object3D();
  private dmPrevProgress = 0;
  private dmWasActive = false;
  private dmSettleAge = -1;

  constructor(model: ArenaModel) {
    this.model = model;
    const { map } = model;
    const { court } = map.theme;
    this.group.name = `arena:${map.id}`;
    this.arenaRoot.name = 'arena-root';
    this.group.add(this.arenaRoot);

    this.add('sky', model.sky, new MeshBasicMaterial({ vertexColors: true, fog: false, depthWrite: false, toneMapped: false, side: DoubleSide }), ORDER.sky, this.group);
    this.add('floor', model.floor, new MeshLambertMaterial(model.floorTexture ? { map: model.floorTexture } : { color: court.surround })).receiveShadow = true;
    this.add('zones', model.zones, new MeshLambertMaterial({ vertexColors: true, transparent: true, depthWrite: false }), ORDER.zones).receiveShadow = true;
    const glowing = court.lineGlow >= 1;
    const litLines = new MeshLambertMaterial({ vertexColors: true, transparent: true, depthWrite: false, emissive: court.line, emissiveIntensity: court.lineGlow });
    const glowingLines = new MeshBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false, toneMapped: false });
    this.add('lines', model.lines, glowing ? glowingLines : litLines, ORDER.lines).receiveShadow = true;
    // The kind of line this arena does not have, see `add`
    const noLines = new GroundBatch().build();
    this.owned.push(noLines);
    this.add('no-lines', noLines, glowing ? litLines : glowingLines);
    this.add('rings', model.rings, new MeshBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false }), ORDER.rings);
    this.light = new MeshBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false, toneMapped: false, fog: false, blending: AdditiveBlending });
    this.add('light', model.light, this.light, ORDER.light);

    this.add('stone', model.stone, new MeshLambertMaterial({ vertexColors: true }));
    const frame = this.add('frame', model.frame, new MeshLambertMaterial({ vertexColors: true }));
    frame.castShadow = true;
    frame.receiveShadow = true;
    this.add('metal', model.metal, new MeshStandardMaterial({ vertexColors: true, roughness: 0.36, metalness: 0.18 }));
    this.add('glow', model.glow, new MeshBasicMaterial({ vertexColors: true, toneMapped: false }));
    this.add('divider', model.divider, new MeshStandardMaterial({ vertexColors: true, roughness: 0.5, metalness: 0.12, transparent: true, depthWrite: false }), ORDER.divider);
    this.add('cloth', model.cloth, createClothMaterial(this.clock));
    this.add('lava', model.lava, createLavaMaterial(this.clock));
    this.ends = this.addEnds();
    this.addCrowd();
    this.addFlames();
    this.particles = this.addParticles();
    const { rim, mat } = this.addDeathmatchRim();
    this.deathmatchRim = rim;
    this.deathmatchRimMat = mat;
    const { fissure, fissureMat } = this.addDeathmatchFissure();
    this.deathmatchFissure = fissure;
    this.deathmatchFissureMat = fissureMat;
    const { mesh: breakaway, slabs } = this.addDeathmatchBreakaway();
    this.deathmatchBreakaway = breakaway;
    this.breakawaySlabs = slabs;
  }

  /**
   * Smoothly scales the playable court & stands for Deathmatch shrink (1.0x -> 0.8x) while keeping the sky fixed,
   * driving three seismic beats: pre-quake tremor, main collapse with outer-rim fissures & sinking slabs,
   * and an aftershock wall-lock settle bounce.
   */
  public setDeathmatchShrink(
    widthScale: number,
    lengthScale: number,
    active: boolean,
    progress: number,
    calm: boolean,
    delta = 1 / 60,
  ): void {
    this.arenaRoot.scale.set(widthScale, 1, lengthScale);

    // Reset seismic tracking when inactive or rolled back (match restart / snapshot rewind)
    if (!active || progress < this.dmPrevProgress - 1e-4) {
      this.dmPrevProgress = 0;
      this.dmWasActive = false;
      this.dmSettleAge = -1;
      this.arenaRoot.position.set(0, 0, 0);
      this.arenaRoot.rotation.set(0, 0, 0);
      this.deathmatchRim.visible = active;
      this.deathmatchFissure.visible = false;
      this.deathmatchBreakaway.visible = false;
      if (!active) return;
    }

    if (active && this.dmWasActive && this.dmPrevProgress < 1 && progress >= 1) {
      this.dmSettleAge = 0;
    }
    if (this.dmSettleAge >= 0 && this.dmSettleAge < 1.0) {
      this.dmSettleAge += Math.min(delta, 0.1);
    }
    this.dmWasActive = active;
    this.dmPrevProgress = progress;

    const t = this.clock.time.value;
    const shrinking = progress < 1;
    const preQuake = progress > 0 && progress <= DM_PREQUAKE_END;
    const mainCollapse = progress > DM_PREQUAKE_END && progress < 1;
    const settling = progress >= 1 && this.dmSettleAge >= 0;

    // 1. Inner court rim glow
    this.deathmatchRim.visible = true;
    if (calm) {
      this.deathmatchRimMat.opacity = shrinking ? 0.55 : 0.3;
    } else if (preQuake) {
      const p = progress / DM_PREQUAKE_END;
      this.deathmatchRimMat.opacity = 0.35 + p * 0.45 + 0.14 * Math.sin(t * 22);
    } else if (mainCollapse) {
      this.deathmatchRimMat.opacity = 0.65 + 0.3 * Math.sin(t * 18);
    } else if (settling && this.dmSettleAge < 0.45) {
      const flash = Math.exp(-this.dmSettleAge * 7);
      this.deathmatchRimMat.opacity = 0.32 + flash * 0.68;
    } else {
      this.deathmatchRimMat.opacity = 0.28 + 0.14 * Math.sin(t * 4.5);
    }

    // 2. Court & wall seismic jolt + aftershock settle bounce
    if (!calm && preQuake) {
      const amp = (progress / DM_PREQUAKE_END) * 0.45;
      this.arenaRoot.position.set(
        Math.sin(t * 41) * 0.022 * amp,
        Math.cos(t * 33) * 0.018 * amp,
        Math.sin(t * 37 + 1.1) * 0.022 * amp,
      );
      this.arenaRoot.rotation.set(
        Math.sin(t * 29) * 0.0018 * amp,
        0,
        Math.cos(t * 31) * 0.0018 * amp,
      );
    } else if (!calm && mainCollapse) {
      const norm = (progress - DM_PREQUAKE_END) / (1 - DM_PREQUAKE_END);
      const env = (1 - norm * 0.35) * Math.min(1, 0.55 + norm * 2.5);
      const grind = 0.72 + 0.28 * Math.sin(t * 28);
      this.arenaRoot.position.set(
        (Math.sin(t * 47) * 0.6 + Math.sin(t * 23 + 0.7) * 0.4) * 0.045 * env * grind,
        (Math.cos(t * 53) * 0.55 + Math.sin(t * 29) * 0.45) * 0.055 * env,
        (Math.sin(t * 43 + 1.4) * 0.6 + Math.cos(t * 19) * 0.4) * 0.045 * env * grind,
      );
      this.arenaRoot.rotation.set(
        Math.sin(t * 31 + 0.5) * 0.004 * env,
        0,
        Math.cos(t * 35) * 0.004 * env,
      );
    } else if (!calm && settling && this.dmSettleAge < DM_SETTLE_VISUAL_SEC) {
      const s = this.dmSettleAge;
      const damp = Math.exp(-s * 10);
      this.arenaRoot.position.set(
        Math.sin(s * 54) * 0.026 * damp,
        -0.09 * damp * Math.cos(s * 26),
        Math.cos(s * 48) * 0.022 * damp,
      );
      this.arenaRoot.rotation.set(
        Math.sin(s * 34) * 0.0025 * damp,
        0,
        Math.cos(s * 38) * 0.0025 * damp,
      );
    } else {
      this.arenaRoot.position.set(0, 0, 0);
      this.arenaRoot.rotation.set(0, 0, 0);
    }

    // 3. Outer-rim fracture fissures (world-space, stationary on this.group)
    if (preQuake) {
      const p = progress / DM_PREQUAKE_END;
      this.deathmatchFissure.visible = true;
      this.deathmatchFissureMat.opacity = calm ? 0.45 : 0.25 + p * 0.65 + 0.1 * Math.sin(t * 26);
    } else if (mainCollapse) {
      this.deathmatchFissure.visible = true;
      this.deathmatchFissureMat.opacity = calm ? 0.55 : 0.72 + 0.24 * Math.sin(t * 19);
    } else if (settling && this.dmSettleAge < DM_FISSURE_COOL_SEC) {
      const cool = 1 - this.dmSettleAge / DM_FISSURE_COOL_SEC;
      this.deathmatchFissure.visible = true;
      this.deathmatchFissureMat.opacity = cool * cool * (calm ? 0.5 : 0.85);
    } else {
      this.deathmatchFissure.visible = false;
    }

    // 4. Outer-rim breakaway slabs sinking & tilting outward during collapse
    const showSlabs = !calm && (preQuake || mainCollapse || (settling && this.dmSettleAge < DM_SLAB_HIDE_SEC));
    this.deathmatchBreakaway.visible = showSlabs;
    if (showSlabs) {
      const collapseNorm = preQuake
        ? 0
        : mainCollapse
          ? (progress - DM_PREQUAKE_END) / (1 - DM_PREQUAKE_END)
          : 1;
      const settleExtra = settling ? this.dmSettleAge * 0.45 : 0;
      const dummy = this.slabDummy;
      for (let i = 0; i < this.breakawaySlabs.length; i++) {
        const slab = this.breakawaySlabs[i];
        const localT = preQuake
          ? 0
          : Math.max(0, Math.min(1, (collapseNorm - slab.delay) / Math.max(0.25, 1 - slab.delay)));
        const fall = localT * localT;
        const rattle = preQuake ? Math.sin(t * 48 + i * 2.1) * 0.024 * (progress / DM_PREQUAKE_END) : 0;
        const pushOut = fall * 0.45;
        const y = DM_SLAB_BASE_Y + rattle - (fall * DM_SLAB_SINK_DEPTH * slab.sinkMult + settleExtra);
        const tiltAngle = fall * 0.58 * slab.rotSpeed * slab.tiltSign;
        dummy.position.set(slab.baseX + slab.dirX * pushOut, y, slab.baseZ + slab.dirZ * pushOut);
        dummy.rotation.set(
          slab.dirZ !== 0 ? slab.dirZ * Math.abs(tiltAngle) : tiltAngle * 0.35,
          0,
          slab.dirX !== 0 ? -slab.dirX * Math.abs(tiltAngle) : tiltAngle * 0.35,
        );
        dummy.scale.set(slab.scaleX, DM_SLAB_THICKNESS, slab.scaleZ);
        dummy.updateMatrix();
        this.deathmatchBreakaway.setMatrixAt(i, dummy.matrix);
      }
      this.deathmatchBreakaway.instanceMatrix.needsUpdate = true;
    }
  }

  /** Moves everything on by `delta` seconds. `calm`: Less Animation is on */
  public update(delta: number, cameraZ: number, calm: boolean): void {
    const { clock } = this;
    clock.time.value += Math.min(delta, 0.1) * (calm ? 0.35 : 1);
    clock.motion.value = calm ? 0 : 1;
    const hidden = cameraZ > OVER_END ? 1 : cameraZ < -OVER_END ? -1 : 0;
    clock.hiddenEnd.value = hidden;
    this.ends[0].visible = hidden !== -1;
    this.ends[1].visible = hidden !== 1;
    // Firelight on the floor flickers with the fires
    const t = clock.time.value;
    this.light.opacity = 0.93 + 0.07 * Math.sin(t * 7.3) * Math.sin(t * 4.1 + 1);
    this.particles.visible = !calm;
  }

  /** Frees every geometry, material and texture of the arena. The view must be off the scene by then */
  public dispose(): void {
    for (const item of this.owned) item.dispose();
    disposeArena(this.model);
  }

  /**
   * Adds a part. One that this arena has nothing of is there all the same, only never drawn: that way
   * every arena uses the same shaders, and the next one finds them ready (see MapArena).
   */
  private add(name: string, geometry: BufferGeometry, material: Material, order: number = 0, parent: Group = this.arenaRoot): Mesh {
    this.owned.push(material);
    const mesh = this.place(name, new Mesh(geometry, material), order, parent);
    mesh.visible = geometry.attributes.position.count > 0;
    return mesh;
  }

  private place<T extends Mesh>(name: string, mesh: T, order: number = 0, parent: Group = this.arenaRoot): T {
    mesh.name = name;
    mesh.renderOrder = order;
    mesh.updateMatrix();
    mesh.matrixAutoUpdate = false;
    // All of it runs right round the court: some of it is always in view
    mesh.frustumCulled = false;
    parent.add(mesh);
    return mesh;
  }

  private addDeathmatchRim(): { rim: Mesh; mat: MeshBasicMaterial } {
    const { halfWidth: hw, halfLength: hl } = this.model.bounds;
    const thickness = 0.26;
    const batch = new GroundBatch();
    const color = '#ff2a4b';
    batch.rect(0, hl - thickness * 0.5, hw * 2, thickness, 0.045, color);
    batch.rect(0, -hl + thickness * 0.5, hw * 2, thickness, 0.045, color);
    batch.rect(hw - thickness * 0.5, 0, thickness, hl * 2, 0.045, color);
    batch.rect(-hw + thickness * 0.5, 0, thickness, hl * 2, 0.045, color);
    const geometry = batch.build();
    const mat = new MeshBasicMaterial({
      vertexColors: true,
      transparent: true,
      opacity: 0,
      depthWrite: false,
      toneMapped: false,
      fog: false,
      blending: AdditiveBlending,
    });
    this.owned.push(geometry, mat);
    const rim = this.place('deathmatch-rim', new Mesh(geometry, mat), ORDER.light + 1);
    rim.visible = false;
    return { rim, mat };
  }

  /** World-space fracture lines along the 0.8x Deathmatch breakaway seam and outer strip */
  private addDeathmatchFissure(): { fissure: Mesh; fissureMat: MeshBasicMaterial } {
    const { halfWidth: hw, halfLength: hl } = this.model.bounds;
    const iw = hw * DEATHMATCH_WIDTH_SCALE;
    const il = hl * DEATHMATCH_LENGTH_SCALE;
    const batch = new GroundBatch();
    const y = 0.032;
    const hot = '#ff6a2b';
    const seam = '#ff2a4b';
    const crackT = 0.14;

    // Inner 0.8x perimeter fracture ring
    batch.rect(0, il, iw * 2 + crackT, crackT, y, hot);
    batch.rect(0, -il, iw * 2 + crackT, crackT, y, hot);
    batch.rect(iw, 0, crackT, il * 2 + crackT, y, hot);
    batch.rect(-iw, 0, crackT, il * 2 + crackT, y, hot);

    // Outer 1.0x hairline seam
    batch.rect(0, hl - 0.06, hw * 2, 0.1, y, seam);
    batch.rect(0, -hl + 0.06, hw * 2, 0.1, y, seam);
    batch.rect(hw - 0.06, 0, 0.1, hl * 2, y, seam);
    batch.rect(-hw + 0.06, 0, 0.1, hl * 2, y, seam);

    // Deterministic radial cracks spanning the lost outer strip
    const random = createRandom(4093);
    const drawSideCracks = (count: number, alongZ: boolean, sign: number) => {
      for (let i = 0; i < count; i++) {
        const u = -0.82 + (i / Math.max(1, count - 1)) * 1.64 + (random() - 0.5) * 0.14;
        if (alongZ) {
          const z = u * il;
          const xMid = sign * (iw + (hw - iw) * 0.5);
          batch.rect(xMid, z, hw - iw + 0.12, 0.08 + random() * 0.06, y, hot);
        } else {
          const x = u * iw;
          const zMid = sign * (il + (hl - il) * 0.5);
          batch.rect(x, zMid, 0.08 + random() * 0.06, hl - il + 0.12, y, hot);
        }
      }
    };
    drawSideCracks(6, true, 1);
    drawSideCracks(6, true, -1);
    drawSideCracks(4, false, 1);
    drawSideCracks(4, false, -1);

    const geometry = batch.build();
    const fissureMat = new MeshBasicMaterial({
      vertexColors: true,
      transparent: true,
      opacity: 0,
      depthWrite: false,
      toneMapped: false,
      fog: false,
      blending: AdditiveBlending,
    });
    this.owned.push(geometry, fissureMat);
    const fissure = this.place('deathmatch-fissure', new Mesh(geometry, fissureMat), ORDER.light + 2, this.group);
    fissure.visible = false;
    return { fissure, fissureMat };
  }

  /** World-space stone slab segments around the lost 0.8x -> 1.0x border that tilt and sink during collapse */
  private addDeathmatchBreakaway(): { mesh: InstancedMesh; slabs: BreakawaySlab[] } {
    const { halfWidth: hw, halfLength: hl } = this.model.bounds;
    const iw = hw * DEATHMATCH_WIDTH_SCALE;
    const il = hl * DEATHMATCH_LENGTH_SCALE;
    const stripW = hw - iw;
    const stripL = hl - il;
    const random = createRandom(7717);
    const slabs: BreakawaySlab[] = [];

    // 6 slabs per long sideline (12 total) + 4 slabs per baseline (8 total) = 20 slabs
    const sideCount = 6;
    const sideLen = (hl * 2) / sideCount;
    for (const dirX of [-1, 1]) {
      for (let i = 0; i < sideCount; i++) {
        slabs.push({
          baseX: dirX * (iw + stripW * 0.5),
          baseZ: -hl + (i + 0.5) * sideLen,
          scaleX: stripW * 0.96,
          scaleZ: sideLen * 0.92,
          dirX,
          dirZ: 0,
          delay: random() * 0.24,
          tiltSign: random() < 0.5 ? -1 : 1,
          rotSpeed: 0.75 + random() * 0.65,
          sinkMult: 0.8 + random() * 0.55,
        });
      }
    }
    const endCount = 4;
    const endLen = (iw * 2) / endCount;
    for (const dirZ of [-1, 1]) {
      for (let i = 0; i < endCount; i++) {
        slabs.push({
          baseX: -iw + (i + 0.5) * endLen,
          baseZ: dirZ * (il + stripL * 0.5),
          scaleX: endLen * 0.92,
          scaleZ: stripL * 0.96,
          dirX: 0,
          dirZ,
          delay: random() * 0.24,
          tiltSign: random() < 0.5 ? -1 : 1,
          rotSpeed: 0.75 + random() * 0.65,
          sinkMult: 0.8 + random() * 0.55,
        });
      }
    }

    const geometry = new BoxGeometry(1, 1, 1);
    const material = new MeshLambertMaterial({ color: this.model.map.theme.court.surround });
    const mesh = new InstancedMesh(geometry, material, slabs.length);
    const dummy = this.slabDummy;
    for (let i = 0; i < slabs.length; i++) {
      const s = slabs[i];
      dummy.position.set(s.baseX, DM_SLAB_BASE_Y, s.baseZ);
      dummy.rotation.set(0, 0, 0);
      dummy.scale.set(s.scaleX, DM_SLAB_THICKNESS, s.scaleZ);
      dummy.updateMatrix();
      mesh.setMatrixAt(i, dummy.matrix);
    }
    mesh.instanceMatrix.needsUpdate = true;
    this.owned.push(geometry, material, mesh);
    this.place('deathmatch-breakaway', mesh, ORDER.zones + 1, this.group);
    mesh.visible = false;
    return { mesh, slabs };
  }

  private addEnds(): readonly [Mesh, Mesh] {
    const geometry = this.model.end;
    // As cloth: it has banners of its own, and its canopies are seen from below
    const material = createClothMaterial(this.clock);
    this.owned.push(material);
    const far = this.place('end-far', new Mesh(geometry, material));
    const near = new Mesh(geometry, material);
    near.rotation.y = Math.PI;
    return [far, this.place('end-near', near)];
  }

  private addCrowd(): void {
    const { seats } = this.model.kit;
    const geometry = createSpectatorGeometry();
    const looks = dressCrowd(seats, this.model.map.theme.crowd, this.model.kit.lights);
    geometry.setAttribute('iCloth', new InstancedBufferAttribute(looks.cloth, 3));
    geometry.setAttribute('iSkin', new InstancedBufferAttribute(looks.skin, 3));
    geometry.setAttribute('iHair', new InstancedBufferAttribute(looks.hair, 3));
    geometry.setAttribute('iMood', new InstancedBufferAttribute(looks.mood, 3));
    const material = createCrowdMaterial(this.clock);
    const crowd = new InstancedMesh(geometry, material, seats.length);
    const matrix = new Matrix4();
    const turn = new Quaternion();
    const up = new Vector3(0, 1, 0);
    seats.forEach((seat, i) => {
      const scale = looks.scale[i];
      matrix.compose(new Vector3(seat.x, seat.y, seat.z), turn.setFromAxisAngle(up, seat.yaw), new Vector3(scale, scale, scale));
      crowd.setMatrixAt(i, matrix);
    });
    this.owned.push(geometry, material, crowd);
    this.place('crowd', crowd);
  }

  private addFlames(): void {
    const { flames } = this.model.kit;
    const geometry = billboards(3, -1.1, 2.2);
    const random = createRandom(flames.length);
    geometry.setAttribute('iPlace', new InstancedBufferAttribute(new Float32Array(flames.flatMap((f) => [f.x, f.y, f.z, f.size])), 4));
    geometry.setAttribute('iSeed', new InstancedBufferAttribute(new Float32Array(flames.flatMap((f) => [random(), f.end])), 2));
    geometry.instanceCount = flames.length;
    const material = createFlameMaterial(this.clock, this.model.design.halo);
    this.owned.push(geometry, material);
    this.place('flames', new Mesh(geometry, material)).visible = flames.length > 0;
  }

  private addParticles(): Mesh {
    const { bounds, kit, map } = this.model;
    const look = PARTICLE_LOOKS[map.theme.particles];
    const geometry = billboards(1, -0.5, 0.5);
    const random = createRandom(look.count * 31);
    geometry.setAttribute('iSeed', new InstancedBufferAttribute(new Float32Array(Array.from({ length: look.count * 4 }, random)), 4));
    geometry.instanceCount = look.count;
    const half = floorHalfSize(kit);
    const material = createParticleMaterial(this.clock, look, { halfWidth: half.x, halfLength: half.z }, bounds);
    this.owned.push(geometry, material);
    return this.place('particles', new Mesh(geometry, material));
  }
}
