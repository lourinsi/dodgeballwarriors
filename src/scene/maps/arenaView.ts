import {
  AdditiveBlending,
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
  Quaternion,
  Vector3,
  Float32BufferAttribute,
  type BufferGeometry,
  type Material,
} from 'three';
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
  }

  /** Smoothly scales the playable court & stands for Deathmatch shrink (1.0x -> 0.8x) while keeping the sky fixed */
  public setDeathmatchShrink(widthScale: number, lengthScale: number, active: boolean, progress: number, calm: boolean): void {
    this.arenaRoot.scale.set(widthScale, 1, lengthScale);
    this.deathmatchRim.visible = active;
    if (active) {
      const t = this.clock.time.value;
      const shrinking = progress < 1;
      if (calm) {
        this.deathmatchRimMat.opacity = shrinking ? 0.55 : 0.3;
      } else {
        this.deathmatchRimMat.opacity = shrinking
          ? 0.58 + 0.32 * Math.sin(t * 14)
          : 0.28 + 0.14 * Math.sin(t * 4.5);
      }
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
