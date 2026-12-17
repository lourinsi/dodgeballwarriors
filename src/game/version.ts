// =====================================================================================
// Game Version & Patch Metadata
// =====================================================================================

/**
 * Versioning rules (vX.Y.Z):
 * - X (Major): New game modes (e.g., Ability Draft) or core system overhauls -> resets Y & Z
 * - Y (Rework): New warriors, mechanical kit reworks, or major UI overhauls -> resets Z
 * - Z (Patch): Constant balance tweaks, minor AI adjustments, and bug fixes
 */
export const VERSION_MAJOR = 1;
export const VERSION_REWORK = 7;
export const VERSION_PATCH = 4;

/** Updated on X or Y releases; displayed in patch notes / title tooltip */
export const PATCH_TITLE = 'Separated constants and skills';

/** Compact badge string for the corner HUD (e.g., "v1.5.0") */
export const GAME_VERSION = `v${VERSION_MAJOR}.${VERSION_REWORK}.${VERSION_PATCH}` as const;

/** Full display string for changelogs (e.g., "v1.5.0 — Sunray Gulp") */
export const GAME_VERSION_LABEL = PATCH_TITLE
    ? `${GAME_VERSION} — ${PATCH_TITLE}`
    : GAME_VERSION;
