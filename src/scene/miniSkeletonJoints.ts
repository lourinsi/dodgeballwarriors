import type { Group, Mesh, MeshBasicMaterial } from 'three';

/** Skelly Belly's mini skeleton is drawn at this share of its authored size */
export const MINI_SCALE = 0.72;

/** Rest pose of the arm pivots (MiniSkeletonModel's JSX): what the animators ease back to */
export const MINI_ARM_L_REST_Z = -0.26;
export const MINI_ARM_R_REST_X = -0.45;
export const MINI_ARM_R_REST_Z = 0.24;

/**
 * Joints of one mini skeleton, handed out by MiniSkeletonModel as they mount. The same model is the
 * Q / W / E Skeleton minion (SkellyLayer) and the tiny rider balancing on a Skeleton Ball
 * (SkeletonBallLayer), so the rider hopping off is seamlessly the minion that runs on.
 */
export interface MiniSkeletonJoints {
  body: Group | null;
  head: Group | null;
  armL: Group | null;
  armR: Group | null;
  legL: Group | null;
  legR: Group | null;
  /** Short-sword in the right hand (scaled in as a dropped-off rider draws it) */
  sword: Group | null;
  /** Open, splayed fingers (the rider's balancing hands) */
  fingersL: Group | null;
  fingersR: Group | null;
  fastEyes: Group | null;
  /** Purple eye glow: raised by Requiem, on its second (last) life */
  ghostEyes: Group | null;
  speedLines: Group | null;
  slashArc: Mesh | null;
  slashMat: MeshBasicMaterial | null;
}

/** MiniSkeletonModel hands each joint to this as it mounts (and null as it unmounts) */
export type MiniSkeletonJointSink = <K extends keyof MiniSkeletonJoints>(joint: K, el: MiniSkeletonJoints[K]) => void;

export function emptyMiniSkeletonJoints(): MiniSkeletonJoints {
  return {
    body: null,
    head: null,
    armL: null,
    armR: null,
    legL: null,
    legR: null,
    sword: null,
    fingersL: null,
    fingersR: null,
    fastEyes: null,
    ghostEyes: null,
    speedLines: null,
    slashArc: null,
    slashMat: null,
  };
}

/** Keeps one joint the model handed out (call it from the sink, never during render) */
export function storeMiniSkeletonJoint<K extends keyof MiniSkeletonJoints>(
  joints: MiniSkeletonJoints,
  joint: K,
  el: MiniSkeletonJoints[K],
): void {
  joints[joint] = el;
}
