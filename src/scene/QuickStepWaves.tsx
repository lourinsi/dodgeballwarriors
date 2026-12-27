import { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { AdditiveBlending, DoubleSide, DynamicDrawUsage, type BufferGeometry, type Mesh } from 'three';
import type { GameSession } from '../game/session';
import { gameSettings } from '../game/settings';
import { addQuickStepZap, createQuickStepFx, createQuickStepFxIndex, stepQuickStepFx } from './quickStepWaveVisuals';

/**
 * Quick Step's landing shockwave (state.quickStepWaves) and its skeleton zaps, drawn in one call out of
 * pre-allocated buffers (quickStepWaveVisuals). It follows the skill, not Fastboy, so it is always
 * mounted: whoever has Quick Step gets the wave. Hidden, it costs nothing.
 */
export function QuickStepWaves({ session }: { session: GameSession }) {
  const meshRef = useRef<Mesh>(null);
  const geometryRef = useRef<BufferGeometry>(null);
  const fx = useMemo(() => createQuickStepFx(), []);
  const index = useMemo(() => createQuickStepFxIndex(), []);

  useEffect(
    () =>
      session.subscribeEvents((events) => {
        for (const ev of events) if (ev.type === 'quick_step_zap') addQuickStepZap(fx, ev);
      }),
    [session, fx],
  );

  useFrame((_, delta) => {
    const mesh = meshRef.current;
    const geometry = geometryRef.current;
    if (!mesh || !geometry) return;
    stepQuickStepFx(fx, session.simulation.getState(), Math.min(delta, 0.05), gameSettings.getSnapshot().lessAnimation);
    mesh.visible = fx.quads > 0;
    if (fx.quads === 0) return;
    geometry.setDrawRange(0, fx.quads * 6);
    for (const name of ['position', 'color'] as const) {
      const attribute = geometry.attributes[name];
      if (!('addUpdateRange' in attribute)) continue;
      attribute.clearUpdateRanges();
      attribute.addUpdateRange(0, fx.quads * 12);
      attribute.needsUpdate = true;
    }
  });

  return (
    <mesh ref={meshRef} name="quick-step-waves" visible={false} frustumCulled={false} renderOrder={3}>
      <bufferGeometry ref={geometryRef}>
        <bufferAttribute attach="index" args={[index, 1]} />
        <bufferAttribute attach="attributes-position" args={[fx.pos, 3]} usage={DynamicDrawUsage} />
        <bufferAttribute attach="attributes-color" args={[fx.col, 3]} usage={DynamicDrawUsage} />
      </bufferGeometry>
      <meshBasicMaterial vertexColors transparent blending={AdditiveBlending} side={DoubleSide} depthWrite={false} toneMapped={false} />
    </mesh>
  );
}
