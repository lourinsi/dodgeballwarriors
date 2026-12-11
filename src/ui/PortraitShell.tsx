import type { ReactNode } from 'react';

interface PortraitShellProps {
  children: ReactNode;
}

/**
 * Cross-platform mobile-first 9:16 portrait shell.
 * - Mobile portrait (< 640px): fills 100% width and 100dvh edge-to-edge.
 * - Desktop / tablet (>= 640px): centers a crisp 9:16 vertical arena viewport
 *   against a dark stadium backdrop with a subtle border glow.
 */
export function PortraitShell({ children }: PortraitShellProps) {
  return (
    <div className="relative flex h-dvh w-screen items-center justify-center overflow-hidden bg-[#070b14]">
      {/* Subtle ambient desktop stadium backdrop glow */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 hidden sm:block"
        style={{
          background:
            'radial-gradient(circle at 50% 18%, rgba(239, 59, 79, 0.14), transparent 46%), radial-gradient(circle at 50% 82%, rgba(43, 127, 255, 0.16), transparent 48%)',
        }}
      />

      {/* Active 9:16 Portrait Game Viewport */}
      <main className="relative h-dvh w-full overflow-hidden bg-[#132629] sm:w-auto sm:aspect-[9/16] sm:max-w-full sm:border-x sm:border-white/12 sm:shadow-[0_0_50px_rgba(15,23,42,0.9),0_0_90px_rgba(43,127,255,0.16)]">
        {children}
      </main>
    </div>
  );
}
