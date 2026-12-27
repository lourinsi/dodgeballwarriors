import {
  Color,
  CustomBlending,
  DoubleSide,
  MeshLambertMaterial,
  OneFactor,
  OneMinusSrcAlphaFactor,
  ShaderMaterial,
  UniformsLib,
  UniformsUtils,
  Vector2,
  Vector3,
} from 'three';
import type { MapParticlePreset } from '../../engine/maps';

/**
 * Materials that move by themselves. They all run on the GPU off one clock (`ArenaClock`), so a full
 * crowd, every fire and every spark cost nothing per frame in JavaScript.
 */
export interface ArenaClock {
  /** Seconds, slower with Less Animation on */
  readonly time: { value: number };
  /** 1, or 0 with Less Animation on: the crowd sits still and cloth hangs straight */
  readonly motion: { value: number };
  /** The end whose tall building is hidden right now (-1, 0 none, 1): its fires go out with it */
  readonly hiddenEnd: { value: number };
}

export function createArenaClock(): ArenaClock {
  return { time: { value: 0 }, motion: { value: 1 }, hiddenEnd: { value: 0 } };
}

/** Spectators (crowd.ts): looks from per-instance colors, cheering in waves */
export function createCrowdMaterial(clock: ArenaClock): MeshLambertMaterial {
  const material = new MeshLambertMaterial({ vertexColors: true });
  material.onBeforeCompile = (shader) => {
    shader.uniforms.uTime = clock.time;
    shader.uniforms.uMotion = clock.motion;
    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        `#include <common>
        attribute float part;
        attribute float limb;
        attribute vec3 iCloth;
        attribute vec3 iSkin;
        attribute vec3 iHair;
        attribute vec3 iMood;
        uniform float uTime;
        uniform float uMotion;`,
      )
      .replace(
        '#include <color_vertex>',
        `#include <color_vertex>
        vColor.rgb = part < 0.5 ? iCloth : part < 1.5 ? iSkin : part < 2.5 ? iHair : part < 3.5 ? vec3(0.72, 0.62, 0.42) : vec3(0.02);
        // Darker down between the rows
        vColor.rgb *= 0.5 + 0.6 * clamp(position.y * 1.7, 0.0, 1.0);`,
      )
      .replace(
        '#include <begin_vertex>',
        `vec3 transformed = vec3(position);
        float beat = uTime * (4.6 + 0.3 * iMood.x) + iMood.x * 5.0;
        // Cheering swells and dies down, one part of the stands after another
        float swell = smoothstep(0.15, 0.85, 0.5 + 0.5 * sin(uTime * 0.55 + instanceMatrix[3].x * 0.24 + iMood.x * 0.5));
        float energy = iMood.y * uMotion * swell;
        // Up go the arms: both, or for some only one of them
        float along = abs(limb);
        float side = sign(limb);
        float raised = clamp(energy * 1.5, 0.0, 1.0) * step(0.22, fract(iMood.x * 3.7 + 0.5 * side));
        transformed.y += along * raised * 0.72;
        transformed.x += side * raised * (0.34 * along * (1.0 - along) + 0.07 * along * sin(beat * 0.8 + side));
        // A hop on every beat, leaning from side to side
        transformed.y += max(0.0, sin(beat)) * 0.13 * energy;
        transformed.x += sin(beat * 0.5) * 0.07 * position.y * energy;
        if (part > 2.5 && part < 3.5) transformed = mix(vec3(0.0, 0.7, 0.0), transformed, iMood.z);`,
      );
  };
  return material;
}

/** Hanging cloth: each corner swings by its `sway` */
export function createClothMaterial(clock: ArenaClock): MeshLambertMaterial {
  const material = new MeshLambertMaterial({ vertexColors: true, side: DoubleSide });
  material.onBeforeCompile = (shader) => {
    shader.uniforms.uTime = clock.time;
    shader.uniforms.uMotion = clock.motion;
    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        `#include <common>
        attribute float sway;
        uniform float uTime;
        uniform float uMotion;`,
      )
      .replace(
        '#include <begin_vertex>',
        `vec3 transformed = vec3(position);
        float gust = sin(uTime * 1.5 + position.x * 0.8 + position.z * 0.6 + position.y * 1.7);
        transformed += normal * sway * uMotion * (0.55 * gust + 0.3 * sin(uTime * 2.7 + position.x * 1.9));`,
      );
  };
  return material;
}

/** Color laid over what is behind it (alpha) or added to it (alpha 0), both in one draw */
const PREMULTIPLIED = {
  transparent: true,
  depthWrite: false,
  blending: CustomBlending,
  blendSrc: OneFactor,
  blendDst: OneMinusSrcAlphaFactor,
  toneMapped: false,
} as const;

/** Fires: cartoon flames that always face the camera, with a halo around them */
export function createFlameMaterial(clock: ArenaClock, halo: number): ShaderMaterial {
  return new ShaderMaterial({
    ...PREMULTIPLIED,
    uniforms: { uTime: clock.time, uHiddenEnd: clock.hiddenEnd, uHalo: { value: halo } },
    vertexShader: /* glsl */ `
      attribute vec4 iPlace;
      attribute vec2 iSeed;
      uniform float uHiddenEnd;
      varying vec2 vAt;
      varying float vSeed;
      void main() {
        vAt = position.xy;
        vSeed = iSeed.x;
        float shown = iSeed.y != 0.0 && iSeed.y == uHiddenEnd ? 0.0 : 1.0;
        vec4 center = modelViewMatrix * vec4(iPlace.xyz, 1.0);
        center.xy += position.xy * iPlace.w * shown;
        // A little in front of its bowl, so the rim never cuts it
        center.z += 0.3 * iPlace.w;
        gl_Position = projectionMatrix * center;
      }`,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform float uHalo;
      varying vec2 vAt;
      varying float vSeed;
      // How deep inside a tongue of flame a point is (0 at its edge, 1 in the middle)
      float tongue(vec2 p, float height, float width) {
        float y = p.y / height;
        if (y <= 0.0 || y >= 1.0) return 0.0;
        float half_ = width * pow(y, 0.4) * pow(1.0 - y, 0.85) * 1.7;
        return clamp(1.0 - abs(p.x) / max(half_, 0.001), 0.0, 1.0);
      }
      void main() {
        float t = uTime + vSeed * 13.0;
        vec2 p = vAt + vec2(0.0, 0.1);
        p.x += (sin(t * 5.2 + p.y * 5.0) * 0.09 + sin(t * 8.7 + p.y * 9.0) * 0.05) * p.y;
        float d = tongue(p, 1.02 + 0.16 * sin(t * 6.1), 0.3);
        d = max(d, tongue(p - vec2(-0.17, 0.0), 0.62 + 0.14 * sin(t * 7.3 + 2.0), 0.18) * 0.8);
        d = max(d, tongue(p - vec2(0.17, 0.0), 0.68 + 0.14 * sin(t * 6.7 + 4.0), 0.18) * 0.8);
        float body = smoothstep(0.02, 0.14, d);
        float heat = d * (1.15 - 0.75 * p.y);
        vec3 color = mix(vec3(0.86, 0.13, 0.015), vec3(1.0, 0.36, 0.03), smoothstep(0.1, 0.26, heat));
        color = mix(color, vec3(1.0, 0.66, 0.1), smoothstep(0.3, 0.42, heat));
        color = mix(color, vec3(1.0, 0.93, 0.55), smoothstep(0.52, 0.66, heat));
        float r = length((vAt - vec2(0.0, 0.42)) * vec2(0.72, 0.62));
        float glow = pow(max(0.0, 1.0 - r), 2.6) * uHalo * (0.9 + 0.1 * sin(t * 9.0));
        gl_FragColor = vec4(color * body + vec3(1.0, 0.42, 0.1) * glow * (1.0 - body), body);
        #include <colorspace_fragment>
      }`,
  });
}

interface ParticleLook {
  readonly count: number;
  readonly colors: readonly [string, string];
  readonly size: readonly [number, number];
  /** World units per second */
  readonly drift: readonly [number, number, number];
  readonly sway: number;
  readonly height: number;
  /** 0 a soft mote, 1 a tumbling leaf, 2 a spark */
  readonly shape: 0 | 1 | 2;
  /** 0 lies over what is behind it, 1 is light added to it */
  readonly shine: number;
  readonly alpha: number;
  readonly twinkle: number;
}

/** What drifts through the air of an arena. Sparse on purpose: it must never be taken for a ball */
export const PARTICLE_LOOKS: Record<MapParticlePreset, ParticleLook> = {
  sun_dust: { count: 54, colors: ['#fff6dc', '#ffe3a8'], size: [0.03, 0.07], drift: [0.22, 0.05, 0.1], sway: 0.5, height: 7, shape: 0, shine: 0.6, alpha: 0.5, twinkle: 0.5 },
  embers: { count: 110, colors: ['#ff8a2a', '#ffd060'], size: [0.05, 0.13], drift: [0.18, 1.05, -0.1], sway: 0.55, height: 10, shape: 2, shine: 1, alpha: 1, twinkle: 0.6 },
  leaves: { count: 46, colors: ['#7fa045', '#c9a445'], size: [0.13, 0.24], drift: [0.55, -0.62, 0.25], sway: 0.9, height: 9, shape: 1, shine: 0, alpha: 0.95, twinkle: 0 },
  gold_sparks: { count: 80, colors: ['#ffd76a', '#fff2be'], size: [0.05, 0.13], drift: [0.05, 0.28, 0.04], sway: 0.35, height: 7, shape: 2, shine: 0.85, alpha: 0.9, twinkle: 1 },
  lava_sparks: { count: 130, colors: ['#ff5a14', '#ffc23a'], size: [0.06, 0.15], drift: [0.1, 1.7, 0.05], sway: 0.6, height: 11, shape: 2, shine: 1, alpha: 1, twinkle: 0.5 },
};

export function createParticleMaterial(
  clock: ArenaClock,
  look: ParticleLook,
  area: { readonly halfWidth: number; readonly halfLength: number },
  court: { readonly halfWidth: number; readonly halfLength: number },
): ShaderMaterial {
  return new ShaderMaterial({
    ...PREMULTIPLIED,
    uniforms: {
      uTime: clock.time,
      uArea: { value: new Vector3(area.halfWidth, look.height, area.halfLength) },
      uCourt: { value: new Vector2(court.halfWidth, court.halfLength) },
      uDrift: { value: new Vector3(...look.drift) },
      uSway: { value: look.sway },
      uSize: { value: new Vector2(...look.size) },
      uColorA: { value: new Color(look.colors[0]) },
      uColorB: { value: new Color(look.colors[1]) },
      uShape: { value: look.shape },
      uShine: { value: look.shine },
      uAlpha: { value: look.alpha },
      uTwinkle: { value: look.twinkle },
    },
    vertexShader: /* glsl */ `
      attribute vec4 iSeed;
      uniform float uTime;
      uniform vec3 uArea;
      uniform vec2 uCourt;
      uniform vec3 uDrift;
      uniform float uSway;
      uniform vec2 uSize;
      uniform vec3 uColorA;
      uniform vec3 uColorB;
      uniform int uShape;
      uniform float uAlpha;
      uniform float uTwinkle;
      varying vec2 vAt;
      varying vec3 vColor;
      varying float vAlpha;
      void main() {
        vec3 span = vec3(uArea.x * 2.0, uArea.y, uArea.z * 2.0);
        float pace = 0.65 + 0.7 * iSeed.w;
        vec3 p = mod(iSeed.xyz * span + uDrift * uTime * pace, span) - vec3(uArea.x, 0.0, uArea.z);
        float phase = iSeed.w * 43.0;
        p.x += sin(uTime * 0.9 * pace + phase) * uSway;
        p.z += cos(uTime * 0.7 * pace + phase * 1.3) * uSway;
        float rise = p.y / uArea.y;
        vAlpha = uAlpha * smoothstep(0.0, 0.12, rise) * (1.0 - smoothstep(0.7, 1.0, rise));
        vAlpha *= 1.0 - uTwinkle * (0.5 + 0.5 * sin(uTime * (3.0 + 5.0 * iSeed.w) + phase));
        // Thin out over the court: the balls are there
        vec2 inside = uCourt - abs(p.xz);
        vAlpha *= mix(1.0, 0.28, smoothstep(-0.4, 0.8, min(inside.x, inside.y)));
        vColor = mix(uColorA, uColorB, fract(iSeed.w * 7.0));
        float spin = uTime * (0.8 + iSeed.w * 1.8) + phase;
        vec2 corner = position.xy;
        // A leaf turns over as it falls
        if (uShape == 1) corner.y *= 0.35 + 0.65 * abs(sin(spin * 1.3));
        float c = cos(spin);
        float s = sin(spin);
        vAt = position.xy;
        vec4 mvPosition = modelViewMatrix * vec4(p, 1.0);
        mvPosition.xy += mat2(c, s, -s, c) * corner * mix(uSize.x, uSize.y, fract(iSeed.w * 11.0)) * 2.0;
        gl_Position = projectionMatrix * mvPosition;
      }`,
    fragmentShader: /* glsl */ `
      uniform int uShape;
      uniform float uShine;
      varying vec2 vAt;
      varying vec3 vColor;
      varying float vAlpha;
      void main() {
        vec2 p = vAt * 2.0;
        float mask;
        vec3 color = vColor;
        if (uShape == 1) {
          float edge = abs(p.y) - 0.62 * (1.0 - p.x * p.x);
          mask = 1.0 - smoothstep(-0.12, 0.02, edge);
          color *= abs(p.y) < 0.07 ? 0.7 : p.y > 0.0 ? 1.0 : 0.84;
        } else if (uShape == 2) {
          float r = length(p);
          mask = smoothstep(1.0, 0.0, r);
          mask *= mask;
          color = mix(color, vec3(1.0, 0.97, 0.85), smoothstep(0.5, 0.0, r));
        } else {
          mask = smoothstep(1.0, 0.1, length(p));
        }
        float a = mask * vAlpha;
        gl_FragColor = vec4(color * a, a * (1.0 - uShine));
        #include <colorspace_fragment>
      }`,
  });
}

/** Lava: dark crust drifting on fire. Its `uv` runs along the way it flows */
export function createLavaMaterial(clock: ArenaClock): ShaderMaterial {
  const uniforms = UniformsUtils.merge([UniformsLib.fog, {}]);
  uniforms.uTime = clock.time;
  return new ShaderMaterial({
    fog: true,
    toneMapped: false,
    uniforms,
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      #include <fog_pars_vertex>
      void main() {
        vUv = uv;
        vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
        gl_Position = projectionMatrix * mvPosition;
        #include <fog_vertex>
      }`,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      varying vec2 vUv;
      #include <common>
      #include <fog_pars_fragment>
      float hash(vec2 p) {
        p = fract(p * vec2(0.1031, 0.1030));
        p += dot(p, p.yx + 33.33);
        return fract((p.x + p.y) * p.x);
      }
      float noise(vec2 p) {
        vec2 i = floor(p);
        vec2 f = fract(p);
        f = f * f * (3.0 - 2.0 * f);
        return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x), mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), f.x), f.y);
      }
      void main() {
        vec2 p = vUv + vec2(40.0, 40.0 - uTime * 0.22);
        float warp = noise(p * 0.9 + uTime * 0.05);
        float n = noise(p * 1.5 + warp * 2.2);
        n = 0.68 * n + 0.32 * noise(p * 3.7 - warp * 1.6);
        vec3 color = mix(vec3(1.0, 0.74, 0.16), vec3(1.0, 0.27, 0.02), smoothstep(0.24, 0.46, n));
        color = mix(color, vec3(0.42, 0.035, 0.012), smoothstep(0.5, 0.66, n));
        color = mix(color, vec3(0.1, 0.012, 0.01), smoothstep(0.66, 0.8, n));
        gl_FragColor = vec4(color, 1.0);
        #include <colorspace_fragment>
        #include <fog_fragment>
      }`,
  });
}
