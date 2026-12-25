import { AdditiveBlending, type Group } from 'three';
import {
  MINI_ARM_L_REST_Z,
  MINI_ARM_R_REST_X,
  MINI_ARM_R_REST_Z,
  MINI_SCALE,
  type MiniSkeletonJointSink,
} from './miniSkeletonJoints';
import { REQUIEM_BOOST_COLOR, REQUIEM_BOOST_HOT_COLOR } from './requiemBoostVisuals';

const BONE = '#f3ead7';
const BONE_LIGHT = '#faf4e6';
const BONE_SHADE = '#dfd1b5';
const SOCKET = '#141822';

/** Three bony fingers splayed open from the hand knob (arm-local, hanging toward -Y) */
function OpenFingers({ setRef }: { setRef: (el: Group | null) => void }) {
  return (
    <group ref={setRef} position={[0, -0.235, 0.02]} visible={false}>
      {[-1, 0, 1].map((f) => (
        <mesh key={f} position={[f * 0.019, -0.026, 0]} rotation={[0, 0, f * 0.32]}>
          <capsuleGeometry args={[0.0105, 0.032, 3, 6]} />
          <meshStandardMaterial color={BONE_LIGHT} roughness={0.5} />
        </mesh>
      ))}
    </group>
  );
}

/**
 * Skelly Belly's cute mini skeleton (facing +Z, feet at y = 0, scaled MINI_SCALE): legs, pelvis,
 * spine and ribs, a left arm, a right arm with a short-sword, an oversized skull with Requiem eye
 * glows, Requiem-teal speed lines and a sword-slash arc. Each joint is handed to `onJoint` as it mounts,
 * for the caller to animate.
 */
export function MiniSkeletonModel({ onJoint }: { onJoint: MiniSkeletonJointSink }) {
  return (
    <group
      ref={(el) => {
        onJoint('body', el);
      }}
      scale={MINI_SCALE}
    >
      {/* Requiem speed boost: wind streaks trailing behind (-Z) in the shared Requiem teal (requiemBoostVisuals) */}
      <group
        ref={(el) => {
          onJoint('speedLines', el);
        }}
        position={[0, 0.48, -0.34]}
        visible={false}
      >
        {[
          [-0.22, 0.16, 0.52],
          [0.22, 0.16, 0.52],
          [-0.16, -0.1, 0.42],
          [0.16, -0.1, 0.42],
        ].map(([lx, ly, len], li) => (
          <mesh key={li} position={[lx, ly, -len * 0.4]} rotation={[Math.PI / 2, 0, 0]}>
            <capsuleGeometry args={[0.02, len, 4, 6]} />
            <meshBasicMaterial
              color={li < 2 ? REQUIEM_BOOST_HOT_COLOR : REQUIEM_BOOST_COLOR}
              transparent
              opacity={0.78}
              depthWrite={false}
              blending={AdditiveBlending}
            />
          </mesh>
        ))}
      </group>

      {/* Legs */}
      {([-1, 1] as const).map((side) => (
        <group
          key={`leg-${side}`}
          ref={(el) => {
            if (side === -1) onJoint('legL', el);
            else onJoint('legR', el);
          }}
          position={[side * 0.11, 0.28, 0]}
        >
          <mesh position={[0, -0.11, 0]} castShadow>
            <capsuleGeometry args={[0.032, 0.14, 4, 8]} />
            <meshStandardMaterial color={BONE} roughness={0.52} />
          </mesh>
          <mesh position={[0, -0.23, 0.045]} scale={[0.9, 0.65, 1.45]}>
            <sphereGeometry args={[0.052, 10, 8]} />
            <meshStandardMaterial color={BONE_LIGHT} roughness={0.5} />
          </mesh>
        </group>
      ))}

      {/* Pelvis + Spine + 3 Cute Rib Pairs */}
      <mesh position={[0, 0.31, 0]} scale={[1.25, 0.7, 0.9]}>
        <sphereGeometry args={[0.11, 12, 10]} />
        <meshStandardMaterial color={BONE} roughness={0.52} />
      </mesh>
      <mesh position={[0, 0.46, -0.02]} castShadow>
        <cylinderGeometry args={[0.036, 0.04, 0.26, 8]} />
        <meshStandardMaterial color={BONE_SHADE} roughness={0.55} />
      </mesh>
      {[0.4, 0.48, 0.55].map((ry, ri) => (
        <mesh key={ri} position={[0, ry, 0.01]} rotation={[Math.PI / 2 + 0.12, 0, 0]} scale={[1.1, 0.85, 1]}>
          <torusGeometry args={[0.13 - ri * 0.008, 0.024, 6, 16]} />
          <meshStandardMaterial color={BONE_LIGHT} roughness={0.5} />
        </mesh>
      ))}

      {/* Left Arm */}
      <group
        ref={(el) => {
          onJoint('armL', el);
        }}
        position={[-0.18, 0.56, 0]}
        rotation={[0, 0, MINI_ARM_L_REST_Z]}
      >
        <mesh position={[0, -0.11, 0]}>
          <capsuleGeometry args={[0.028, 0.14, 4, 8]} />
          <meshStandardMaterial color={BONE} roughness={0.52} />
        </mesh>
        <mesh position={[0, -0.22, 0.02]}>
          <sphereGeometry args={[0.042, 8, 8]} />
          <meshStandardMaterial color={BONE_LIGHT} roughness={0.5} />
        </mesh>
        <OpenFingers
          setRef={(el) => {
            onJoint('fingersL', el);
          }}
        />
      </group>

      {/* Right Arm + Iron Short-Sword */}
      <group
        ref={(el) => {
          onJoint('armR', el);
        }}
        position={[0.18, 0.56, 0]}
        rotation={[MINI_ARM_R_REST_X, 0, MINI_ARM_R_REST_Z]}
      >
        <mesh position={[0, -0.11, 0]}>
          <capsuleGeometry args={[0.028, 0.14, 4, 8]} />
          <meshStandardMaterial color={BONE} roughness={0.52} />
        </mesh>
        <mesh position={[0, -0.22, 0.02]}>
          <sphereGeometry args={[0.042, 8, 8]} />
          <meshStandardMaterial color={BONE_LIGHT} roughness={0.5} />
        </mesh>
        <OpenFingers
          setRef={(el) => {
            onJoint('fingersR', el);
          }}
        />
        {/* Cute cartoon short-sword */}
        <group
          ref={(el) => {
            onJoint('sword', el);
          }}
          position={[0, -0.23, 0.06]}
          rotation={[1.25, 0, 0]}
        >
          <mesh position={[0, -0.04, 0]}>
            <cylinderGeometry args={[0.02, 0.022, 0.11, 8]} />
            <meshStandardMaterial color="#7c4a24" roughness={0.7} />
          </mesh>
          <mesh position={[0, 0.02, 0]}>
            <boxGeometry args={[0.15, 0.032, 0.045]} />
            <meshStandardMaterial color="#b45309" metalness={0.35} roughness={0.5} />
          </mesh>
          <mesh position={[0, 0.19, 0]} castShadow>
            <boxGeometry args={[0.078, 0.31, 0.024]} />
            <meshStandardMaterial color="#dbeafe" metalness={0.65} roughness={0.28} />
          </mesh>
          <mesh position={[0, 0.39, 0]} rotation={[0, Math.PI / 4, 0]} scale={[1, 1, 0.32]}>
            <coneGeometry args={[0.056, 0.11, 4]} />
            <meshStandardMaterial color="#eff6ff" metalness={0.65} roughness={0.28} />
          </mesh>
        </group>
      </group>

      {/* Sword Slash Crescent Arc */}
      <mesh
        ref={(el) => {
          onJoint('slashArc', el);
        }}
        position={[0.12, 0.52, 0.32]}
        rotation={[0.35, Math.PI / 2, 0]}
        visible={false}
      >
        <torusGeometry args={[0.34, 0.035, 6, 16, Math.PI * 0.85]} />
        <meshBasicMaterial
          ref={(el) => {
            onJoint('slashMat', el);
          }}
          color="#fef08a"
          transparent
          opacity={0.85}
          depthWrite={false}
          blending={AdditiveBlending}
        />
      </mesh>

      {/* Oversized Cute Mini Skull Head */}
      <group
        ref={(el) => {
          onJoint('head', el);
        }}
        position={[0, 0.78, 0.02]}
      >
        <mesh castShadow scale={[1.05, 0.98, 0.96]}>
          <sphereGeometry args={[0.23, 20, 16]} />
          <meshStandardMaterial color={BONE_LIGHT} roughness={0.46} />
        </mesh>
        <mesh position={[0, -0.15, 0.09]} scale={[0.78, 0.45, 0.65]}>
          <sphereGeometry args={[0.18, 14, 10]} />
          <meshStandardMaterial color={BONE} roughness={0.48} />
        </mesh>
        {([-1, 1] as const).map((side) => (
          <mesh key={side} position={[side * 0.088, 0.01, 0.19]} scale={[1, 1.08, 0.5]}>
            <sphereGeometry args={[0.068, 12, 10]} />
            <meshStandardMaterial color={SOCKET} roughness={0.85} />
          </mesh>
        ))}
        {/* Glowing teal eye fire while Requiem speeds it up (the shared Requiem speed-glow color) */}
        <group
          ref={(el) => {
            onJoint('fastEyes', el);
          }}
          visible={false}
        >
          {([-1, 1] as const).map((side) => (
            <mesh key={side} position={[side * 0.088, 0.01, 0.215]}>
              <sphereGeometry args={[0.034, 10, 8]} />
              <meshBasicMaterial color={REQUIEM_BOOST_COLOR} toneMapped={false} />
            </mesh>
          ))}
        </group>
        {/* Purple ghost-fire eyes on a raised skeleton: its next death sends it to heaven */}
        <group
          ref={(el) => {
            onJoint('ghostEyes', el);
          }}
          visible={false}
        >
          {([-1, 1] as const).map((side) => (
            <mesh key={side} position={[side * 0.088, 0.01, 0.215]}>
              <sphereGeometry args={[0.034, 10, 8]} />
              <meshBasicMaterial color="#c084fc" toneMapped={false} />
            </mesh>
          ))}
        </group>
        <mesh position={[0, -0.055, 0.215]} rotation={[0, 0, Math.PI]}>
          <coneGeometry args={[0.026, 0.045, 3]} />
          <meshStandardMaterial color={SOCKET} />
        </mesh>
        {[-1, 0, 1].map((ti) => (
          <mesh key={ti} position={[ti * 0.042, -0.135, 0.195]}>
            <boxGeometry args={[0.032, 0.036, 0.025]} />
            <meshStandardMaterial color="#ffffff" roughness={0.35} />
          </mesh>
        ))}
      </group>
    </group>
  );
}
