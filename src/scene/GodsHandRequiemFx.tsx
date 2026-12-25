import { useMemo } from 'react';
import { AdditiveBlending, DoubleSide } from 'three';
import { GODS_HAND_RADIUS } from '../engine/warriors/constants/gods_knight_skills';
import type { GodsHandRequiemFxSink } from './godsHandRequiemFxDraw';
import {
  GODS_HAND_BEAM_HEIGHT,
  GODS_HAND_REQUIEM_RIM_SKULLS,
  GODS_HAND_REQUIEM_SKULLS,
  GODS_HAND_REQUIEM_WISPS,
} from './godsHandRequiemVisuals';
import { REQUIEM_BOOST_COLOR, REQUIEM_BOOST_HOT_COLOR } from './requiemBoostVisuals';
import { spectralRingTexture, spectralSkullTexture, spectralWispTexture } from './requiemSpectralTextures';

/**
 * Requiem's spectral look on a God's Hand (see godsHandRequiemVisuals): the teal mist column inside the
 * beam, the mist ring and the impact ring on the turf, the ghost skulls, the tiny skulls on the rings and
 * the wisps. Mount one per hand in an unrotated group; drawGodsHandRequiem (godsHandRequiemFxDraw) stands
 * it on the hand's ground spot each frame (it is hidden until then). It never touches the fist, the gold
 * beam or the rune.
 */

/** The ghost skulls' tints: Requiem's teal, a pale cyan and a mint, in turn (dark eye sockets either way) */
const SKULL_TINTS = [REQUIEM_BOOST_COLOR, '#a5f3fc', '#99f6e4'] as const;
const SKULL_KEYS = Array.from({ length: GODS_HAND_REQUIEM_SKULLS }, (_, k) => k);
const RIM_KEYS = Array.from({ length: GODS_HAND_REQUIEM_RIM_SKULLS }, (_, k) => k);
const WISP_KEYS = Array.from({ length: GODS_HAND_REQUIEM_WISPS }, (_, k) => k);

/** One hand's spectral look; each part goes to `onPart` */
export function GodsHandRequiemFx({ onPart }: { onPart: GodsHandRequiemFxSink }) {
  const tex = useMemo(
    () => ({ skull: spectralSkullTexture(), wisp: spectralWispTexture(), ring: spectralRingTexture() }),
    [],
  );
  const ringMat = (part: 'mistMat' | 'shockMat') => (
    <meshBasicMaterial
      ref={(el) => {
        onPart(part, el);
      }}
      map={tex.ring}
      color={part === 'mistMat' ? REQUIEM_BOOST_COLOR : REQUIEM_BOOST_HOT_COLOR}
      transparent
      opacity={0}
      depthWrite={false}
      blending={AdditiveBlending}
      toneMapped={false}
    />
  );
  return (
    <group
      ref={(el) => {
        onPart('root', el);
      }}
      visible={false}
    >
      {/* Teal mist inside the slam's gold beam (the same column, a little narrower) */}
      <mesh
        ref={(el) => {
          onPart('column', el);
        }}
        position={[0, GODS_HAND_BEAM_HEIGHT / 2, 0]}
      >
        <cylinderGeometry args={[GODS_HAND_RADIUS * 0.62, GODS_HAND_RADIUS * 0.76, GODS_HAND_BEAM_HEIGHT, 20, 1, true]} />
        <meshBasicMaterial
          ref={(el) => {
            onPart('columnMat', el);
          }}
          color={REQUIEM_BOOST_COLOR}
          transparent
          opacity={0}
          depthWrite={false}
          side={DoubleSide}
          blending={AdditiveBlending}
          toneMapped={false}
        />
      </mesh>
      {/* The mist ring round the rune, and the impact ring rolling out (flat on the turf, just over the rune) */}
      <mesh
        ref={(el) => {
          onPart('mist', el);
        }}
        position={[0, 0.045, 0]}
        rotation={[-Math.PI / 2, 0, 0]}
      >
        <planeGeometry args={[2, 2]} />
        {ringMat('mistMat')}
      </mesh>
      <mesh
        ref={(el) => {
          onPart('shock', el);
        }}
        position={[0, 0.055, 0]}
        rotation={[-Math.PI / 2, 0, 0]}
      >
        <planeGeometry args={[2, 2]} />
        {ringMat('shockMat')}
      </mesh>
      {SKULL_KEYS.map((k) => (
        <sprite
          key={`skull-${k}`}
          ref={(el) => {
            onPart('skulls', el, k);
          }}
        >
          <spriteMaterial
            map={tex.skull}
            color={SKULL_TINTS[k % SKULL_TINTS.length]}
            transparent
            opacity={0}
            depthWrite={false}
            toneMapped={false}
          />
        </sprite>
      ))}
      {RIM_KEYS.map((k) => (
        <sprite
          key={`rim-${k}`}
          ref={(el) => {
            onPart('rims', el, k);
          }}
        >
          <spriteMaterial
            map={tex.skull}
            color={k % 2 === 0 ? REQUIEM_BOOST_HOT_COLOR : REQUIEM_BOOST_COLOR}
            transparent
            opacity={0}
            depthWrite={false}
            toneMapped={false}
          />
        </sprite>
      ))}
      {WISP_KEYS.map((k) => (
        <sprite
          key={`wisp-${k}`}
          ref={(el) => {
            onPart('wisps', el, k);
          }}
        >
          <spriteMaterial
            map={tex.wisp}
            color={k % 3 === 0 ? REQUIEM_BOOST_HOT_COLOR : REQUIEM_BOOST_COLOR}
            transparent
            opacity={0}
            depthWrite={false}
            blending={AdditiveBlending}
            toneMapped={false}
          />
        </sprite>
      ))}
    </group>
  );
}
