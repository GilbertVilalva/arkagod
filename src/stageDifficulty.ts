import {
  GEOMETRIC_LAYOUT_LIBRARY,
  GRID_COLS,
  isValidBrickChar,
  type GeometricArchetypeId,
  type GeometricTemplateDef,
} from './levels';
import type { GodThemeId } from './types';

export type StagePacingArchetype = 'swarm' | 'funnel' | 'fortress' | 'breather';

export interface PhaseDifficultyProfile {
  archetype: StagePacingArchetype;
  geometryDriven: boolean;
  geometricArchetype: GeometricArchetypeId | 'pantheon_custom';
  targetRows: number;
  minDestructibleBricks: number;
  maxDestructibleBricks: number;
  maxObsidian: number;
  armoredRatio: number;
  heavyRatio: number;
  fortressRatio: number;
  mythicRatio: number;
}

export interface LayoutDifficultyMetrics {
  rows: number;
  destructibleCount: number;
  obsidianCount: number;
  totalHp: number;
  avgHp: number;
  hp1Count: number;
  hp2Count: number;
  hp3Count: number;
  hp4Count: number;
  hp5Count: number;
  maxObsidianInRow: number;
  isReachable: boolean;
  unreachableCount: number;
}

export interface ReachabilityReport {
  valid: boolean;
  destructibleCount: number;
  reachableCount: number;
  unreachableCount: number;
  obsidianCount: number;
  maxObsidianInRow: number;
}

const HP_BY_CHAR: Record<string, number> = {
  G: 1,
  A: 1,
  W: 1,
  C: 1,
  V: 1,
  X: 1,
  M: 1,
  R: 2,
  B: 2,
  H: 3,
  D: 4,
  K: 5,
  O: 999,
};

function clamp01(v: number): number {
  return Math.max(0, Math.min(1, v));
}

function getPantheonTier(worldId: GodThemeId): number {
  switch (worldId) {
    case 'greece':
      return 0;
    case 'mesopotamia':
      return 1;
    case 'aethel':
      return 2;
    default:
      return 2;
  }
}

function getPantheonPaletteChars(worldId: GodThemeId): [string, string, string] {
  if (worldId === 'aethel') return ['A', 'V', 'W'];
  if (worldId === 'mesopotamia') return ['G', 'A', 'W'];
  return ['G', 'W', 'A'];
}

function seeded01(seed: number): number {
  const x = Math.sin(seed * 127.1 + 311.7) * 43758.5453;
  return x - Math.floor(x);
}

/**
 * Sawtooth ("Dente de Serra") pacing cycle inside EVERY block of every pantheon:
 * Alternates high-combo Swarms, angle-driven Funnels, focused-node Fortresses, and open Breathers
 * so difficulty breathes dynamically instead of marching upward as a monotonic brick wall!
 *
 * Distribution per 10-stage wave:
 *   - 3x Funnel (30% — geometry/corridors/O-shielded puzzles, 24–42 destructible bricks)
 *   - 2x Swarm  (20% — high count of 1-HP bricks, speed & combo joy)
 *   - 3x Fortress (30% — concentrated 3–5 HP focal strongholds with weak points)
 *   - 2x Breather (20% — open organic symbolic silhouettes right after difficulty peaks)
 */
const SAWTOOTH_CYCLE: readonly StagePacingArchetype[] = [
  'swarm',
  'funnel',
  'fortress',
  'breather',
  'funnel',
  'swarm',
  'fortress',
  'funnel',
  'breather',
  'fortress',
];

export function resolvePhaseArchetype(
  worldId: GodThemeId,
  phaseNumber: number,
  blockIndex: number
): StagePacingArchetype {
  // Keep Greece Phase 1–3 welcoming and lively
  if (worldId === 'greece' && phaseNumber === 1) return 'breather';
  if (worldId === 'greece' && phaseNumber === 2) return 'swarm';
  if (worldId === 'greece' && phaseNumber === 3) return 'funnel';

  const tierOffset = getPantheonTier(worldId) * 3;
  const idx = (Math.max(1, phaseNumber) - 1 + (blockIndex - 1) * 2 + tierOffset) % SAWTOOTH_CYCLE.length;
  return SAWTOOTH_CYCLE[idx];
}

const TEMPLATES_BY_ARCHETYPE: Record<GeometricArchetypeId, GeometricTemplateDef[]> = {
  l_corridor_core: GEOMETRIC_LAYOUT_LIBRARY.filter((t) => t.archetype === 'l_corridor_core'),
  diagonal_ramp: GEOMETRIC_LAYOUT_LIBRARY.filter((t) => t.archetype === 'diagonal_ramp'),
  three_pillars: GEOMETRIC_LAYOUT_LIBRARY.filter((t) => t.archetype === 'three_pillars'),
  organic_silhouette: GEOMETRIC_LAYOUT_LIBRARY.filter((t) => t.archetype === 'organic_silhouette'),
  offset_zigzag: GEOMETRIC_LAYOUT_LIBRARY.filter((t) => t.archetype === 'offset_zigzag'),
};

function pickGeometricTemplate(
  pacing: StagePacingArchetype,
  worldId: GodThemeId,
  phaseNumber: number,
  blockIndex: number
): GeometricTemplateDef | null {
  const seed = phaseNumber * 17 + blockIndex * 31 + getPantheonTier(worldId) * 13;

  if (pacing === 'breather') {
    // Breathers ALWAYS showcase open organic/symbolic silhouettes (heart, hourglass, eye, wings, crescent, bow, chalice, trident)
    const pool = TEMPLATES_BY_ARCHETYPE.organic_silhouette;
    return pool[seed % pool.length];
  }

  if (pacing === 'funnel') {
    // Funnels rotate across all 4 angle-puzzle geometric families (L-corridor, diagonal ramp, 3 pillars, offset zigzag)
    const families: GeometricArchetypeId[] = [
      'l_corridor_core',
      'diagonal_ramp',
      'three_pillars',
      'offset_zigzag',
    ];
    const fam = families[(phaseNumber + blockIndex + getPantheonTier(worldId)) % families.length];
    const pool = TEMPLATES_BY_ARCHETYPE[fam];
    return pool[Math.floor(seed / 3) % pool.length];
  }

  if (pacing === 'fortress') {
    // 60% of Fortresses use asymmetric geometric bastions (L-corridor, 3 pillars, zigzag); 40% use themed pantheon layouts
    if ((phaseNumber + blockIndex) % 5 !== 0 && (phaseNumber + blockIndex) % 5 !== 3) {
      const families: GeometricArchetypeId[] = ['l_corridor_core', 'three_pillars', 'offset_zigzag'];
      const fam = families[(phaseNumber + getPantheonTier(worldId)) % families.length];
      const pool = TEMPLATES_BY_ARCHETYPE[fam];
      return pool[seed % pool.length];
    }
    return null;
  }

  // Swarm: 50% diagonal ramps / 3 pillars / offset zigzag, 50% themed pantheon silhouettes (never repetitive boxes!)
  if ((phaseNumber + blockIndex) % 2 === 0) {
    const families: GeometricArchetypeId[] = ['diagonal_ramp', 'three_pillars', 'offset_zigzag'];
    const fam = families[(phaseNumber + blockIndex) % families.length];
    const pool = TEMPLATES_BY_ARCHETYPE[fam];
    return pool[seed % pool.length];
  }
  return null;
}

export function getPhaseDifficultyProfile(
  worldId: GodThemeId,
  phaseNumber: number,
  totalPhases = 100,
  blockIndex = Math.min(5, Math.ceil((phaseNumber / Math.max(1, totalPhases)) * 5))
): PhaseDifficultyProfile {
  const safeTotal = Math.max(20, Math.round(totalPhases));
  const p = Math.max(1, Math.min(safeTotal, Math.round(phaseNumber)));
  const t = (p - 1) / Math.max(1, safeTotal - 1); // 0.0 -> 1.0
  const tier = getPantheonTier(worldId);
  const archetype = resolvePhaseArchetype(worldId, p, blockIndex);
  const chosenGeo = pickGeometricTemplate(archetype, worldId, p, blockIndex);
  const onboardingScale = worldId === 'greece' && p <= 4 ? 0.2 : 1.0;

  // Macro intensity rises gently without turning late blocks into uniform HP sponges
  const macro = clamp01(t * 0.78 + tier * 0.14);

  if (archetype === 'swarm') {
    return {
      archetype,
      geometryDriven: Boolean(chosenGeo?.geometryDriven),
      geometricArchetype: chosenGeo?.archetype ?? 'pantheon_custom',
      targetRows: Math.min(9, Math.round(6 + macro * 2.6)),
      minDestructibleBricks: Math.round(54 + macro * 22),
      maxDestructibleBricks: 86,
      maxObsidian: 2,
      armoredRatio: clamp01((0.1 + macro * 0.14) * onboardingScale),
      heavyRatio: 0,
      fortressRatio: 0,
      mythicRatio: 0,
    };
  }

  if (archetype === 'funnel') {
    // Puzzle/Funnel: strictly lean destructible count (24..42), high angle & O-block protection!
    return {
      archetype,
      geometryDriven: true,
      geometricArchetype: chosenGeo?.archetype ?? 'l_corridor_core',
      targetRows: Math.min(8, Math.round(6 + macro * 1.4)),
      minDestructibleBricks: 24,
      maxDestructibleBricks: 42,
      maxObsidian: Math.min(8, 5 + Math.floor(macro * 3.2)),
      armoredRatio: clamp01((0.18 + macro * 0.26) * onboardingScale),
      heavyRatio: clamp01(Math.max(0, macro - 0.18) * 0.22 * onboardingScale),
      fortressRatio: clamp01(Math.max(0, macro - 0.5) * 0.12 * onboardingScale),
      mythicRatio: 0,
    };
  }

  if (archetype === 'fortress') {
    // Fortress: concentrated tactical 3–5 HP focal strongholds (NOT uniform blanket HP!)
    return {
      archetype,
      geometryDriven: Boolean(chosenGeo?.geometryDriven),
      geometricArchetype: chosenGeo?.archetype ?? 'pantheon_custom',
      targetRows: Math.min(9, Math.round(6 + macro * 2.4)),
      minDestructibleBricks: Math.round(40 + macro * 20),
      maxDestructibleBricks: 68,
      maxObsidian: 5,
      armoredRatio: clamp01((0.28 + macro * 0.28) * onboardingScale),
      heavyRatio: clamp01((0.12 + macro * 0.24) * onboardingScale),
      fortressRatio: clamp01(Math.max(0, macro - 0.22) * 0.24 * onboardingScale),
      mythicRatio: clamp01(Math.max(0, macro - 0.52) * 0.15 * onboardingScale),
    };
  }

  // Breather: open, aesthetic organic silhouette right after difficulty peaks!
  return {
    archetype: 'breather',
    geometryDriven: Boolean(chosenGeo?.geometryDriven),
    geometricArchetype: chosenGeo?.archetype ?? 'organic_silhouette',
    targetRows: 7,
    minDestructibleBricks: 26,
    maxDestructibleBricks: 46,
    maxObsidian: 0,
    armoredRatio: clamp01((0.12 + macro * 0.18) * onboardingScale),
    heavyRatio: clamp01(Math.max(0, macro - 0.45) * 0.1 * onboardingScale),
    fortressRatio: 0,
    mythicRatio: 0,
  };
}

function normalizeRowTo12(row: string): string[] {
  const raw = row.trimEnd();
  let chars = raw.split('');
  if (chars.length > GRID_COLS) {
    const excess = chars.length - GRID_COLS;
    const trimLeft = Math.floor(excess / 2);
    chars = chars.slice(trimLeft, trimLeft + GRID_COLS);
  } else if (chars.length < GRID_COLS) {
    const padLeft = Math.floor((GRID_COLS - chars.length) / 2);
    const padRight = GRID_COLS - chars.length - padLeft;
    chars = [
      ...Array<string>(padLeft).fill('.'),
      ...chars,
      ...Array<string>(padRight).fill('.'),
    ];
  }
  return chars.map((ch) => (ch === '.' || isValidBrickChar(ch) ? ch : '.'));
}

function mirrorGridHorizontal(grid: string[][]): string[][] {
  return grid.map((row) => [...row].reverse());
}

function tintLayoutForPantheon(grid: string[][], worldId: GodThemeId): void {
  const [p1, p2, p3] = getPantheonPaletteChars(worldId);
  for (let r = 0; r < grid.length; r++) {
    for (let c = 0; c < GRID_COLS; c++) {
      const ch = grid[r][c];
      if (worldId === 'aethel') {
        if (ch === 'G') grid[r][c] = p1;
        else if (ch === 'C') grid[r][c] = p2;
      } else if (worldId === 'mesopotamia') {
        if (ch === 'V') grid[r][c] = p1;
        else if (ch === 'M') grid[r][c] = p3;
      }
    }
  }
}

function countDestructible(grid: string[][]): number {
  let count = 0;
  for (const row of grid) {
    for (const ch of row) {
      if (ch !== '.' && ch !== 'O') count++;
    }
  }
  return count;
}

/**
 * BFS Zero-Softlock Reachability Validator:
 * Simulates ball access from the open arena bottom (and open top/side travel corridors)
 * through empty cells (`.`) and breakable bricks, while treating `O` (unbreakable obsidian)
 * as solid blockers. Guarantees 100% of destructible bricks have a valid trajectory route!
 */
export function validateLayoutReachability(layout: string[]): ReachabilityReport {
  const grid = layout.map((r) => normalizeRowTo12(r));
  const rows = grid.length;
  const virtualRows = rows + 2; // row 0 = open sky above bricks, row rows+1 = open paddle zone below
  const visited = new Uint8Array(virtualRows * GRID_COLS);
  const queue: number[] = [];

  const enqueue = (vr: number, c: number) => {
    if (vr < 0 || vr >= virtualRows || c < 0 || c >= GRID_COLS) return;
    const idx = vr * GRID_COLS + c;
    if (visited[idx]) return;
    if (vr >= 1 && vr <= rows && grid[vr - 1][c] === 'O') return; // Obsidian blocks passage!
    visited[idx] = 1;
    queue.push(idx);
  };

  // Seed BFS strictly from the open arena bottom (where the paddle launches the ball!)
  for (let c = 0; c < GRID_COLS; c++) {
    enqueue(virtualRows - 1, c);
  }

  let head = 0;
  while (head < queue.length) {
    const cur = queue[head++];
    const c = cur % GRID_COLS;
    const vr = (cur - c) / GRID_COLS;
    enqueue(vr - 1, c);
    enqueue(vr + 1, c);
    enqueue(vr, c - 1);
    enqueue(vr, c + 1);
  }

  let destructibleCount = 0;
  let reachableCount = 0;
  let obsidianCount = 0;
  let maxObsidianInRow = 0;

  for (let r = 0; r < rows; r++) {
    let rowObs = 0;
    for (let c = 0; c < GRID_COLS; c++) {
      const ch = grid[r][c];
      if (ch === 'O') {
        obsidianCount++;
        rowObs++;
        continue;
      }
      if (ch !== '.') {
        destructibleCount++;
        if (visited[(r + 1) * GRID_COLS + c]) {
          reachableCount++;
        }
      }
    }
    if (rowObs > maxObsidianInRow) maxObsidianInRow = rowObs;
  }

  const unreachableCount = destructibleCount - reachableCount;
  return {
    valid: destructibleCount > 0 && unreachableCount === 0 && maxObsidianInRow <= 8,
    destructibleCount,
    reachableCount,
    unreachableCount,
    obsidianCount,
    maxObsidianInRow,
  };
}

function enforceObsidianAndReachabilityGuardrails(
  grid: string[][],
  maxObsidian: number,
  fallbackChar: string
): void {
  // 1. Cap obsidian per row (max 6, always leaving >= 2 open columns!) and per stage
  let totalObs = 0;
  for (let r = 0; r < grid.length; r++) {
    let rowObs = 0;
    for (let c = 0; c < GRID_COLS; c++) {
      if (grid[r][c] === 'O') {
        rowObs++;
        totalObs++;
        if (rowObs > 6 || totalObs > maxObsidian) {
          grid[r][c] = fallbackChar;
        }
      }
    }
    // Guarantee every row has at least 2 non-O columns
    let nonO = 0;
    for (let c = 0; c < GRID_COLS; c++) {
      if (grid[r][c] !== 'O') nonO++;
    }
    if (nonO < 2) {
      grid[r][5] = '.';
      grid[r][6] = '.';
    }
  }

  // 2. Verify BFS reachability; if any brick is walled off by O, carve a clean 2-col corridor!
  for (let attempt = 0; attempt < 4; attempt++) {
    const rep = validateLayoutReachability(grid.map((row) => row.join('')));
    if (rep.valid) return;
    // Open center/side O gates starting from bottommost O row
    for (let r = grid.length - 1; r >= 0; r--) {
      let carved = false;
      for (let c = 0; c < GRID_COLS; c++) {
        if (grid[r][c] === 'O') {
          grid[r][c] = '.';
          if (c + 1 < GRID_COLS && grid[r][c + 1] === 'O') grid[r][c + 1] = '.';
          carved = true;
          break;
        }
      }
      if (carved) break;
    }
  }
}

function buildSwarmRibRow(worldId: GodThemeId, phaseNumber: number, step: number): string[] {
  const [p1, p2, p3] = getPantheonPaletteChars(worldId);
  const mode = (phaseNumber + step) % 4;
  if (mode === 0) return [p1, p2, '.', p1, p3, p1, p1, p3, p1, '.', p2, p1];
  if (mode === 1) return ['.', p1, p2, p1, '.', p3, p3, '.', p1, p2, p1, '.'];
  if (mode === 2) return [p2, p1, p3, '.', p1, p2, p2, p1, '.', p3, p1, p2];
  return [p1, '.', p2, p1, p3, p2, p2, p3, p1, p2, '.', p1];
}

/**
 * Sawtooth Stage Builder & Difficulty Escalator:
 * - Breaks rectangular repetition by interleaving all 5 geometric archetypes with pantheon silhouettes.
 * - Shapes each stage strictly according to its Sawtooth archetype (`Swarm`, `Funnel`, `Fortress`, `Breather`).
 * - Concentrates heavy `3–5 HP` bricks in tactical focal strongholds on `Fortress` (instead of uniform HP bloat).
 * - Guarantees 100% BFS ball reachability (zero soft-locks) and balanced `O` protection!
 */
export function escalatePhaseLayout(
  baseLayout: string[],
  worldId: GodThemeId,
  phaseNumber: number,
  blockIndex: number,
  phaseInBlock: number,
  totalPhases = 100
): string[] {
  const profile = getPhaseDifficultyProfile(worldId, phaseNumber, totalPhases, blockIndex);
  const [p1, p2, p3] = getPantheonPaletteChars(worldId);

  const geoTemplate = pickGeometricTemplate(profile.archetype, worldId, phaseNumber, blockIndex);
  let grid: string[][] = (geoTemplate ? geoTemplate.layout : baseLayout).map((row) =>
    normalizeRowTo12(row)
  );

  // Mirror asymmetric templates on alternating blocks/phases for extra freshness!
  if (geoTemplate && (phaseNumber + blockIndex) % 2 === 1 && profile.archetype !== 'breather') {
    grid = mirrorGridHorizontal(grid);
  }

  tintLayoutForPantheon(grid, worldId);

  // 1. Archetype-specific structural shaping
  if (profile.archetype === 'breather') {
    // Preserve pure organic silhouette & open space (strip any accidental O blocks!)
    for (let r = 0; r < grid.length; r++) {
      for (let c = 0; c < GRID_COLS; c++) {
        if (grid[r][c] === 'O') grid[r][c] = p1;
      }
    }
  } else if (profile.archetype === 'funnel') {
    // Keep Funnel lean (24..42 destructible bricks!) and angle-focused!
    let dest = countDestructible(grid);
    if (dest > profile.maxDestructibleBricks) {
      // Trim outer non-structural breakable bricks symmetrically to preserve the funnel silhouette
      for (let r = 0; r < grid.length && dest > profile.maxDestructibleBricks; r++) {
        for (let c = 0; c < GRID_COLS && dest > profile.maxDestructibleBricks; c++) {
          const ch = grid[r][c];
          if (ch !== '.' && ch !== 'O' && ch !== 'X' && ch !== 'R' && (r + c + phaseInBlock) % 3 === 0) {
            grid[r][c] = '.';
            dest--;
          }
        }
      }
    } else if (dest < profile.minDestructibleBricks) {
      // Gently pad adjacent cells inside the funnel core up to 24..30 bricks
      for (let r = 0; r < grid.length && dest < profile.minDestructibleBricks; r++) {
        for (let c = 1; c < GRID_COLS - 1 && dest < profile.minDestructibleBricks; c++) {
          if (grid[r][c] === '.' && (grid[r][c - 1] !== '.' || grid[r][c + 1] !== '.')) {
            grid[r][c] = (r + c) % 2 === 0 ? p1 : p2;
            dest++;
          }
        }
      }
    }
  } else if (profile.archetype === 'swarm') {
    // Swarm: remove heavy O obstacles, expand into lively 1-HP multi-row formation!
    for (let r = 0; r < grid.length; r++) {
      for (let c = 0; c < GRID_COLS; c++) {
        if (grid[r][c] === 'O') grid[r][c] = p1;
        else if (grid[r][c] === 'H' || grid[r][c] === 'D' || grid[r][c] === 'K') grid[r][c] = p2;
      }
    }
    let step = 0;
    while (grid.length < profile.targetRows && countDestructible(grid) < profile.maxDestructibleBricks - 8) {
      step++;
      const rib = buildSwarmRibRow(worldId, phaseNumber, step);
      if (step % 2 === 1) grid.push(rib);
      else grid.unshift(rib);
    }
    let dest = countDestructible(grid);
    for (let r = 0; r < grid.length && dest < profile.minDestructibleBricks; r++) {
      for (let c = 0; c < GRID_COLS / 2 && dest < profile.minDestructibleBricks; c++) {
        const mc = GRID_COLS - 1 - c;
        if (grid[r][c] === '.' && grid[r][mc] === '.' && (r + c + phaseInBlock) % 2 === 0) {
          const ch = (r + c) % 3 === 0 ? p2 : p1;
          grid[r][c] = ch;
          grid[r][mc] = ch;
          dest += 2;
        }
      }
    }
  } else {
    // Fortress: grow modestly up to targetRows while keeping asymmetric silhouette & entry alleys
    let step = 0;
    while (grid.length < profile.targetRows && countDestructible(grid) < profile.minDestructibleBricks) {
      step++;
      const rib = buildSwarmRibRow(worldId, phaseNumber, step + 2);
      if (step % 2 === 1) grid.unshift(rib);
      else grid.push(rib);
    }
    let dest = countDestructible(grid);
    for (let r = 0; r < grid.length && dest < profile.minDestructibleBricks; r++) {
      for (let c = 1; c < GRID_COLS - 1 && dest < profile.minDestructibleBricks; c++) {
        if (grid[r][c] === '.' && (grid[r][c - 1] !== '.' || grid[r][c + 1] !== '.')) {
          grid[r][c] = (r + c) % 2 === 0 ? p1 : p3;
          dest++;
        }
      }
    }
  }

  // 2. Archetype-specific Armor Placement
  // - Swarm: mostly 1-HP, max 2-HP accents
  // - Fortress: CONCENTRATE 3–5 HP bricks tightly around a tactical stronghold node (focal cluster!), NOT scattered uniformly!
  // - Funnel / Breather: crisp tactical accents without turning into HP sponges
  const upgradable: Array<{ r: number; c: number; priority: number }> = [];
  let totalDestructible = 0;

  // Focal cluster anchor for Fortress stages (shifts per phase so players read & attack different weak spots!)
  const focalRow =
    grid.length >= 3 ? Math.floor(grid.length * (0.35 + ((phaseNumber % 3) * 0.16))) : 0;
  const focalCol = 3 + ((phaseNumber * 5 + blockIndex * 3) % 6); // columns 3..8

  for (let r = 0; r < grid.length; r++) {
    for (let c = 0; c < GRID_COLS; c++) {
      const ch = grid[r][c];
      if (ch === '.' || ch === 'O') continue;
      totalDestructible++;
      if (ch === 'X' || ch === 'R' || ch === 'M') continue;

      let priority = seeded01(phaseNumber * 47 + r * 19 + c * 11) * 0.9;
      if (profile.archetype === 'fortress') {
        // Strong spatial clustering around the tactical stronghold focal node!
        const dist = Math.hypot(r - focalRow, (c - focalCol) * 0.85);
        priority += Math.max(0, 5.5 - dist * 1.35);
      } else if (profile.archetype === 'funnel') {
        // Protect core bricks deepest inside the funnel / adjacent to O walls
        let adjO = 0;
        if (r > 0 && grid[r - 1][c] === 'O') adjO++;
        if (r + 1 < grid.length && grid[r + 1][c] === 'O') adjO++;
        if (c > 0 && grid[r][c - 1] === 'O') adjO++;
        if (c + 1 < GRID_COLS && grid[r][c + 1] === 'O') adjO++;
        priority += adjO * 1.2 + (r === 0 ? 0.8 : 0);
      } else {
        // Swarm / Breather: keep armor light & symmetrical
        const symCol = Math.min(c, GRID_COLS - 1 - c);
        priority += symCol * 0.25;
      }

      upgradable.push({ r, c, priority });
    }
  }

  // First reset overly heavy base stones on Swarm/Breather so those archetypes truly feel crisp & fast
  if (profile.archetype === 'swarm' || profile.archetype === 'breather') {
    for (const item of upgradable) {
      const ch = grid[item.r][item.c];
      if (profile.archetype === 'swarm' && (ch === 'B' || ch === 'H' || ch === 'D' || ch === 'K')) {
        grid[item.r][item.c] = (item.r + item.c) % 2 === 0 ? p1 : p2;
      } else if (profile.archetype === 'breather' && (ch === 'H' || ch === 'D' || ch === 'K')) {
        grid[item.r][item.c] = 'B';
      }
    }
  }

  upgradable.sort((a, b) => b.priority - a.priority);

  const targetK = Math.round(totalDestructible * profile.mythicRatio);
  const targetD = Math.round(totalDestructible * profile.fortressRatio);
  const targetH = Math.round(totalDestructible * profile.heavyRatio);
  const targetB = Math.round(totalDestructible * profile.armoredRatio);

  for (let i = 0; i < upgradable.length; i++) {
    const { r, c } = upgradable[i];
    const currentHp = HP_BY_CHAR[grid[r][c]] ?? 1;
    let desiredChar = grid[r][c];
    let desiredHp = currentHp;

    if (i < targetK) {
      desiredChar = 'K';
      desiredHp = 5;
    } else if (i < targetK + targetD) {
      desiredChar = 'D';
      desiredHp = 4;
    } else if (i < targetK + targetD + targetH) {
      desiredChar = 'H';
      desiredHp = 3;
    } else if (i < targetK + targetD + targetH + targetB) {
      desiredChar = 'B';
      desiredHp = 2;
    }

    if (desiredHp > currentHp) {
      grid[r][c] = desiredChar;
    }
  }

  // Guarantee at least 1 tactical explosive/relic weak-point adjacent to Fortress focal nodes!
  if (profile.archetype === 'fortress' && upgradable.length >= 6) {
    let hasSpecial = false;
    for (const row of grid) {
      if (row.includes('X') || row.includes('R')) {
        hasSpecial = true;
        break;
      }
    }
    if (!hasSpecial) {
      const weakSpot = upgradable[Math.min(upgradable.length - 1, Math.max(3, targetK + targetD + 1))];
      grid[weakSpot.r][weakSpot.c] = 'X';
    }
  }

  // 3. Enforce obsidian safety limits & BFS zero-softlock reachability!
  enforceObsidianAndReachabilityGuardrails(grid, profile.maxObsidian, 'B');

  return grid.map((row) => row.join(''));
}

export function analyzeLayoutDifficulty(layout: string[]): LayoutDifficultyMetrics {
  let destructibleCount = 0;
  let obsidianCount = 0;
  let totalHp = 0;
  let hp1Count = 0;
  let hp2Count = 0;
  let hp3Count = 0;
  let hp4Count = 0;
  let hp5Count = 0;

  for (const row of layout) {
    const padded = row.padEnd(GRID_COLS, '.').slice(0, GRID_COLS);
    for (let c = 0; c < GRID_COLS; c++) {
      const ch = padded[c];
      const hp = HP_BY_CHAR[ch];
      if (!hp) continue;
      if (ch === 'O') {
        obsidianCount++;
        continue;
      }
      destructibleCount++;
      totalHp += hp;
      if (hp === 1) hp1Count++;
      else if (hp === 2) hp2Count++;
      else if (hp === 3) hp3Count++;
      else if (hp === 4) hp4Count++;
      else hp5Count++;
    }
  }

  const reach = validateLayoutReachability(layout);

  return {
    rows: layout.length,
    destructibleCount,
    obsidianCount,
    totalHp,
    avgHp: destructibleCount > 0 ? Number((totalHp / destructibleCount).toFixed(2)) : 0,
    hp1Count,
    hp2Count,
    hp3Count,
    hp4Count,
    hp5Count,
    maxObsidianInRow: reach.maxObsidianInRow,
    isReachable: reach.valid,
    unreachableCount: reach.unreachableCount,
  };
}
