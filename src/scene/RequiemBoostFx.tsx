import { AdditiveBlending, BackSide, DoubleSide } from 'three';
import { REQUIEM_MOTE_COUNT, REQUIEM_STREAK_COUNT, REQUIEM_TRAIL_GEO, type RequiemBoostFxSink } from './requiemBoostDraw';
import { REQUIEM_BOOST_COLOR, REQUIEM_BOOST_HOT_COLOR } from './requiemBoostVisuals';

const STREAK_KEYS = Array.from({ length: REQUIEM_STREAK_COUNT }, (_, k) => k);
const MOTE_KEYS = Array.from({ length: REQUIEM_MOTE_COUNT }, (_, k) => k);

/**
 * Skelly Belly's Requiem speed glow, the one look for everything his Requiem speeds up (see
 * requiemBoostVisuals): its meshes, unit-sized and hidden until drawRequiemBoostFx sizes and shows them.
 * A soft teal halo (back faces only, so it rims what it wraps without tinting it), a flat pop ring, and
 * teal speed streaks and motes flowing off behind. Mount it in an unrotated group standing at the
 * thing's ground spot; each part goes to `onPart`.
 */
export function RequiemBoostFx({ onPart }: { onPart: RequiemBoostFxSink }) {
  return (
    <>
      <mesh
        ref={(el) => {
          onPart('aura', el);
        }}
        visible={false}
      >
        <sphereGeometry args={[1, 18, 14]} />
        <meshBasicMaterial
          ref={(el) => {
            onPart('auraMat', el);
          }}
          color={REQUIEM_BOOST_COLOR}
          transparent
          opacity={0.4}
          depthWrite={false}
          side={BackSide}
          toneMapped={false}
        />
      </mesh>
      <mesh
        ref={(el) => {
          onPart('ring', el);
        }}
        rotation={[-Math.PI / 2, 0, 0]}
        visible={false}
      >
        <ringGeometry args={[0.8, 1, 40]} />
        <meshBasicMaterial
          ref={(el) => {
            onPart('ringMat', el);
          }}
          color={REQUIEM_BOOST_COLOR}
          transparent
          opacity={0}
          depthWrite={false}
          side={DoubleSide}
          toneMapped={false}
        />
      </mesh>
      {/* Speed streaks (lying along the shot's travel: the unit cylinder turned onto local Z) and motes */}
      <group
        ref={(el) => {
          onPart('trail', el);
        }}
        visible={false}
      >
        {STREAK_KEYS.map((k) => (
          <mesh
            key={`streak-${k}`}
            ref={(el) => {
              onPart('streaks', el, k);
            }}
            geometry={REQUIEM_TRAIL_GEO.streak}
            rotation={[Math.PI / 2, 0, 0]}
          >
            <meshBasicMaterial
              color={k % 2 === 0 ? REQUIEM_BOOST_HOT_COLOR : REQUIEM_BOOST_COLOR}
              transparent
              opacity={0}
              depthWrite={false}
              blending={AdditiveBlending}
              toneMapped={false}
            />
          </mesh>
        ))}
        {MOTE_KEYS.map((k) => (
          <mesh
            key={`mote-${k}`}
            ref={(el) => {
              onPart('motes', el, k);
            }}
            geometry={REQUIEM_TRAIL_GEO.mote}
          >
            <meshBasicMaterial
              color={k % 3 === 0 ? REQUIEM_BOOST_HOT_COLOR : REQUIEM_BOOST_COLOR}
              transparent
              opacity={0}
              depthWrite={false}
              blending={AdditiveBlending}
              toneMapped={false}
            />
          </mesh>
        ))}
      </group>
    </>
  );
}
