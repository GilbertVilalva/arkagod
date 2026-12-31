import {
  ALL_GEOMETRIC_ARCHETYPES,
  GEOMETRIC_LAYOUT_LIBRARY,
  GRID_COLS,
  isValidBrickChar,
  type GeometricArchetypeId,
  type GeometricTemplateDef,
} from './levels';
import type { GodThemeId } from './types';

export type StagePacingArchetype = 'swarm' | 'funnel' | 'fortress' | 'breather';

export const STAGE_BUILD_VERSION = 'gb-v3';
export const TEMPLATE_REPEAT_WINDOW = 14;
export const MAX_CONSECUTIVE_ARCHETYPE = 2;

export interface GridCanonicalHashes {
  /** Binary occupancy hash (occupied vs empty) of the full 12-col grid */
  shapeHash: string;
  /** Exact material/HP layout hash of the full 12-col grid */
  materialHash: string;
  /**
   * Canonical symmetry hash of the trimmed binary occupancy bounding box:
   * min(norm, flipX, flipY, flipXY) hashed with 64-bit FNV-1a.
   * Two stages sharing this hash are identical or mirror/rotation clones!
   */
  canonicalSymmetryHash: string;
}

export interface PhaseDifficultyProfile {
  archetype: StagePacingArchetype;
  geometryDriven: boolean;
  geometricArchetype: GeometricArchetypeId | 'pantheon_custom';
  templateId: string;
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

export interface PlannedPhaseRecord {
  worldId: GodThemeId;
  phaseNumber: number;
  blockIndex: number;
  phaseInBlock: number;
  pacing: StagePacingArchetype;
  archetype: GeometricArchetypeId;
  templateId: string;
  geometryDriven: boolean;
  mutationTag: string;
  layout: string[];
  hashes: GridCanonicalHashes;
  metrics: LayoutDifficultyMetrics;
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

function getDefaultBlockSizes(worldId: GodThemeId, totalPhases: number): number[] {
  if (worldId === 'greece' && totalPhases === 100) return [20, 20, 20, 20, 20];
  if (worldId === 'mesopotamia' && totalPhases === 110) return [22, 22, 22, 22, 22];
  if (worldId === 'aethel' && totalPhases === 121) return [24, 24, 24, 24, 25];
  const base = Math.floor(totalPhases / 5);
  const rem = totalPhases - base * 5;
  return [base, base, base, base, base + rem];
}

// =========================================================
// DETERMINISTIC SEEDED HASHING & FISHER-YATES PRNG
// =========================================================

export function hashString32(input: string, initial = 0x811c9dc5): number {
  let h = initial >>> 0;
  for (let i = 0; i < input.length; i++) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  return h >>> 0;
}

function fnv1a64Hex(input: string): string {
  const h1 = hashString32(input, 0x811c9dc5);
  let h2 = 0x84222325 >>> 0;
  for (let i = input.length - 1; i >= 0; i--) {
    h2 ^= input.charCodeAt(i) + ((i * 31) & 0xff);
    h2 = Math.imul(h2, 0x01000193) >>> 0;
  }
  return h1.toString(16).padStart(8, '0') + h2.toString(16).padStart(8, '0');
}

function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function fisherYatesShuffle<T>(items: readonly T[], rng: () => number): T[] {
  const arr = [...items];
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    const tmp = arr[i];
    arr[i] = arr[j];
    arr[j] = tmp;
  }
  return arr;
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

function cloneGrid(grid: string[][]): string[][] {
  return grid.map((row) => [...row]);
}

function flipGridX(grid: string[][]): string[][] {
  return grid.map((row) => [...row].reverse());
}

function flipGridY(grid: string[][]): string[][] {
  return [...grid].reverse().map((row) => [...row]);
}

function shiftGridHorizontal(grid: string[][], shift: number): string[][] {
  const s = ((shift % GRID_COLS) + GRID_COLS) % GRID_COLS;
  if (s === 0) return cloneGrid(grid);
  return grid.map((row) => {
    const out = new Array<string>(GRID_COLS);
    for (let c = 0; c < GRID_COLS; c++) {
      out[(c + s) % GRID_COLS] = row[c];
    }
    return out;
  });
}

/**
 * Computes canonical anti-clone hashes for any 12-column brick grid:
 * - `shapeHash`: binary occupancy of the full grid
 * - `materialHash`: exact brick kind/HP map
 * - `canonicalSymmetryHash`: min(norm, flipX, flipY, flipXY) over the trimmed binary bounding box
 */
export function computeGridHashes(layout: string[]): GridCanonicalHashes {
  const grid = layout.map(normalizeRowTo12);
  const rows = grid.length;

  const fullShapeRows: string[] = [];
  const fullMaterialRows: string[] = [];
  let minR = rows;
  let maxR = -1;
  let minC = GRID_COLS;
  let maxC = -1;

  for (let r = 0; r < rows; r++) {
    let shapeLine = '';
    let matLine = '';
    for (let c = 0; c < GRID_COLS; c++) {
      const ch = grid[r][c];
      const occ = ch !== '.';
      shapeLine += occ ? '1' : '0';
      matLine += ch;
      if (occ) {
        if (r < minR) minR = r;
        if (r > maxR) maxR = r;
        if (c < minC) minC = c;
        if (c > maxC) maxC = c;
      }
    }
    fullShapeRows.push(shapeLine);
    fullMaterialRows.push(matLine);
  }

  const shapeHash = fnv1a64Hex(`${rows}x${GRID_COLS}:${fullShapeRows.join('/')}`);
  const materialHash = fnv1a64Hex(`${rows}x${GRID_COLS}:${fullMaterialRows.join('/')}`);

  if (maxR < minR || maxC < minC) {
    return { shapeHash, materialHash, canonicalSymmetryHash: fnv1a64Hex('empty') };
  }

  const boxH = maxR - minR + 1;
  const boxW = maxC - minC + 1;

  const serializeBox = (revR: boolean, revC: boolean): string => {
    const lines: string[] = [];
    for (let ri = 0; ri < boxH; ri++) {
      const r = revR ? maxR - ri : minR + ri;
      let line = '';
      for (let ci = 0; ci < boxW; ci++) {
        const c = revC ? maxC - ci : minC + ci;
        line += grid[r][c] !== '.' ? '1' : '0';
      }
      lines.push(line);
    }
    return `${boxH}x${boxW}:${lines.join('/')}`;
  };

  const orientations = [
    serializeBox(false, false), // norm
    serializeBox(false, true), // flipX
    serializeBox(true, false), // flipY
    serializeBox(true, true), // flipXY
  ];
  orientations.sort();

  return {
    shapeHash,
    materialHash,
    canonicalSymmetryHash: fnv1a64Hex(orientations[0]),
  };
}

// =========================================================
// SAWTOOTH ("DENTE DE SERRA") PACING
// =========================================================

/**
 * Sawtooth pacing wave inside every block of every pantheon:
 * Alternates Swarm, Funnel, Fortress, and Breather so difficulty breathes dynamically
 * rather than ramping monotonically as HP sponges.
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
  if (worldId === 'greece' && phaseNumber === 1) return 'breather';
  if (worldId === 'greece' && phaseNumber === 2) return 'swarm';
  if (worldId === 'greece' && phaseNumber === 3) return 'funnel';

  const tierOffset = getPantheonTier(worldId) * 3;
  const idx =
    (Math.max(1, phaseNumber) - 1 + (blockIndex - 1) * 2 + tierOffset) % SAWTOOTH_CYCLE.length;
  return SAWTOOTH_CYCLE[idx];
}

function buildPacingNumericProfile(
  worldId: GodThemeId,
  phaseNumber: number,
  totalPhases: number,
  pacing: StagePacingArchetype,
  archetype: GeometricArchetypeId,
  templateId: string,
  geometryDriven: boolean
): PhaseDifficultyProfile {
  const safeTotal = Math.max(20, Math.round(totalPhases));
  const p = Math.max(1, Math.min(safeTotal, Math.round(phaseNumber)));
  const t = (p - 1) / Math.max(1, safeTotal - 1);
  const tier = getPantheonTier(worldId);
  const onboardingScale = worldId === 'greece' && p <= 4 ? 0.55 : 1.0;
  const macro = clamp01(t * 0.78 + tier * 0.14);

  // Calibrated for ~3-minute average stage duration (~145–205 total HP avg) while preserving sawtooth contrast!
  if (pacing === 'swarm') {
    return {
      archetype: pacing,
      geometryDriven,
      geometricArchetype: archetype,
      templateId,
      targetRows: Math.min(10, Math.round(8 + macro * 2.0)),
      minDestructibleBricks: Math.round(74 + macro * 20),
      maxDestructibleBricks: 102,
      maxObsidian: 2,
      armoredRatio: clamp01((0.26 + macro * 0.1) * onboardingScale),
      heavyRatio: clamp01((0.06 + macro * 0.06) * onboardingScale),
      fortressRatio: 0,
      mythicRatio: 0,
    };
  }

  if (pacing === 'funnel') {
    return {
      archetype: pacing,
      geometryDriven: true,
      geometricArchetype: archetype,
      templateId,
      targetRows: Math.min(10, Math.round(8 + macro * 1.8)),
      minDestructibleBricks: Math.round(44 + macro * 12),
      maxDestructibleBricks: 64,
      maxObsidian: Math.min(8, 5 + Math.floor(macro * 3.2)),
      armoredRatio: clamp01((0.36 + macro * 0.14) * onboardingScale),
      heavyRatio: clamp01((0.2 + macro * 0.18) * onboardingScale),
      fortressRatio: clamp01((0.08 + macro * 0.18) * onboardingScale),
      mythicRatio: clamp01(Math.max(0, macro - 0.35) * 0.14 * onboardingScale),
    };
  }

  if (pacing === 'fortress') {
    return {
      archetype: pacing,
      geometryDriven,
      geometricArchetype: archetype,
      templateId,
      targetRows: Math.min(10, Math.round(8 + macro * 2.0)),
      minDestructibleBricks: Math.round(64 + macro * 20),
      maxDestructibleBricks: 92,
      maxObsidian: 5,
      armoredRatio: clamp01((0.28 + macro * 0.12) * onboardingScale),
      heavyRatio: clamp01((0.26 + macro * 0.12) * onboardingScale),
      fortressRatio: clamp01((0.16 + macro * 0.18) * onboardingScale),
      mythicRatio: clamp01((0.06 + macro * 0.18) * onboardingScale),
    };
  }

  return {
    archetype: 'breather',
    geometryDriven,
    geometricArchetype: archetype,
    templateId,
    targetRows: Math.min(9, Math.round(8 + macro * 1.0)),
    minDestructibleBricks: Math.round(46 + macro * 12),
    maxDestructibleBricks: 68,
    maxObsidian: 0,
    armoredRatio: clamp01((0.3 + macro * 0.14) * onboardingScale),
    heavyRatio: clamp01((0.1 + macro * 0.14) * onboardingScale),
    fortressRatio: 0,
    mythicRatio: 0,
  };
}

// =========================================================
// REACHABILITY (BFS ZERO-SOFTLOCK) & OBSIDIAN GUARDRAILS
// =========================================================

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

function countObsidian(grid: string[][]): number {
  let count = 0;
  for (const row of grid) {
    for (const ch of row) {
      if (ch === 'O') count++;
    }
  }
  return count;
}

/**
 * BFS Zero-Softlock Reachability Validator:
 * Seeds from the open arena bottom (paddle launch zone) and traverses empty cells + breakable
 * bricks, treating `O` (obsidian) as solid blockers. Guarantees 100% of destructible bricks
 * have a viable trajectory route!
 */
export function validateLayoutReachability(layout: string[]): ReachabilityReport {
  const grid = layout.map(normalizeRowTo12);
  const rows = grid.length;
  const virtualRows = rows + 2;
  const visited = new Uint8Array(virtualRows * GRID_COLS);
  const queue: number[] = [];

  const enqueue = (vr: number, c: number) => {
    if (vr < 0 || vr >= virtualRows || c < 0 || c >= GRID_COLS) return;
    const idx = vr * GRID_COLS + c;
    if (visited[idx]) return;
    if (vr >= 1 && vr <= rows && grid[vr - 1][c] === 'O') return;
    visited[idx] = 1;
    queue.push(idx);
  };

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
    valid: destructibleCount > 0 && unreachableCount === 0 && maxObsidianInRow <= 6 && obsidianCount <= 8,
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
  const safeCap = Math.min(8, Math.max(0, maxObsidian));
  let totalObs = 0;
  for (let r = 0; r < grid.length; r++) {
    let rowObs = 0;
    for (let c = 0; c < GRID_COLS; c++) {
      if (grid[r][c] === 'O') {
        rowObs++;
        totalObs++;
        if (rowObs > 6 || totalObs > safeCap) {
          grid[r][c] = fallbackChar;
        }
      }
    }
    let nonO = 0;
    for (let c = 0; c < GRID_COLS; c++) {
      if (grid[r][c] !== 'O') nonO++;
    }
    if (nonO < 2) {
      grid[r][5] = '.';
      grid[r][6] = '.';
    }
  }

  for (let attempt = 0; attempt < 6; attempt++) {
    const rep = validateLayoutReachability(grid.map((row) => row.join('')));
    if (rep.valid) return;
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

function ensureFunnelObsidianAnchors(grid: string[][], rng: () => number): void {
  let obs = countObsidian(grid);
  if (obs >= 2) return;

  const candidates: Array<{ r: number; c: number }> = [];
  for (let r = 1; r < grid.length; r++) {
    let rowObs = 0;
    for (let c = 0; c < GRID_COLS; c++) {
      if (grid[r][c] === 'O') rowObs++;
    }
    if (rowObs >= 4) continue;
    for (let c = 0; c < GRID_COLS; c++) {
      const ch = grid[r][c];
      if (ch !== '.' && ch !== 'O' && ch !== 'X' && ch !== 'R' && (c <= 2 || c >= GRID_COLS - 3 || r === grid.length - 1)) {
        candidates.push({ r, c });
      }
    }
  }

  const shuffled = fisherYatesShuffle(candidates, rng);
  for (const pos of shuffled) {
    if (obs >= 2) break;
    const prev = grid[pos.r][pos.c];
    grid[pos.r][pos.c] = 'O';
    const rep = validateLayoutReachability(grid.map((row) => row.join('')));
    if (rep.valid && rep.destructibleCount >= 24) {
      obs++;
    } else {
      grid[pos.r][pos.c] = prev;
    }
  }
}

function buildSwarmRibRow(worldId: GodThemeId, phaseNumber: number, step: number): string[] {
  const [p1, p2, p3] = getPantheonPaletteChars(worldId);
  const mode = (phaseNumber + step) % 6;
  if (mode === 0) return [p1, p2, '.', p1, p3, p1, p1, p3, p1, '.', p2, p1];
  if (mode === 1) return ['.', p1, p2, p1, '.', p3, p3, '.', p1, p2, p1, '.'];
  if (mode === 2) return [p2, p1, p3, '.', p1, p2, p2, p1, '.', p3, p1, p2];
  if (mode === 3) return [p1, '.', p2, p1, p3, p2, p2, p3, p1, p2, '.', p1];
  if (mode === 4) return [p1, p1, '.', p2, p3, '.', '.', p3, p2, '.', p1, p1];
  return ['.', p2, p1, '.', p1, p2, p3, p1, '.', p1, p2, '.'];
}

// =========================================================
// CORE SHAPING & COMPLEMENTARY STRUCTURAL MUTATIONS
// =========================================================

function shapeAndArmorGrid(
  baseGrid: string[][],
  worldId: GodThemeId,
  phaseNumber: number,
  _blockIndex: number,
  phaseInBlock: number,
  profile: PhaseDifficultyProfile,
  rng: () => number
): string[][] {
  const grid = cloneGrid(baseGrid);
  const [p1, p2, p3] = getPantheonPaletteChars(worldId);

  tintLayoutForPantheon(grid, worldId);

  // 1. Pacing-driven structural shaping
  if (profile.archetype === 'breather') {
    for (let r = 0; r < grid.length; r++) {
      for (let c = 0; c < GRID_COLS; c++) {
        if (grid[r][c] === 'O') grid[r][c] = p1;
      }
    }
    let step = 0;
    while (
      grid.length < profile.targetRows &&
      grid.length < 10 &&
      countDestructible(grid) < profile.minDestructibleBricks
    ) {
      step++;
      const rib = buildSwarmRibRow(worldId, phaseNumber, step + 1);
      if (step % 2 === 1) grid.push(rib);
      else grid.unshift(rib);
    }
    let dest = countDestructible(grid);
    for (let r = 0; r < grid.length && dest < profile.minDestructibleBricks; r++) {
      for (let c = 1; c < GRID_COLS - 1 && dest < profile.minDestructibleBricks; c++) {
        if (grid[r][c] === '.' && (grid[r][c - 1] !== '.' || grid[r][c + 1] !== '.')) {
          grid[r][c] = (r + c) % 2 === 0 ? p1 : p2;
          dest++;
        }
      }
    }
    if (dest > profile.maxDestructibleBricks) {
      for (let r = 0; r < grid.length && dest > profile.maxDestructibleBricks; r++) {
        for (let c = 0; c < GRID_COLS && dest > profile.maxDestructibleBricks; c++) {
          const ch = grid[r][c];
          if (ch !== '.' && ch !== 'X' && ch !== 'R' && (r + c + phaseInBlock) % 3 === 0) {
            grid[r][c] = '.';
            dest--;
          }
        }
      }
    }
  } else if (profile.archetype === 'funnel') {
    let step = 0;
    while (
      grid.length < profile.targetRows &&
      grid.length < 10 &&
      countDestructible(grid) < profile.minDestructibleBricks
    ) {
      step++;
      const rib = buildSwarmRibRow(worldId, phaseNumber, step + 3);
      if (step % 2 === 1) grid.unshift(rib);
      else grid.push(rib);
    }
    let dest = countDestructible(grid);
    if (dest > profile.maxDestructibleBricks) {
      for (let r = 0; r < grid.length && dest > profile.maxDestructibleBricks; r++) {
        for (let c = 0; c < GRID_COLS && dest > profile.maxDestructibleBricks; c++) {
          const ch = grid[r][c];
          if (ch !== '.' && ch !== 'O' && ch !== 'X' && ch !== 'R' && (r + c + phaseInBlock) % 2 === 0) {
            grid[r][c] = '.';
            dest--;
          }
        }
      }
    }
    if (dest < profile.minDestructibleBricks) {
      for (let r = 0; r < grid.length && dest < profile.minDestructibleBricks; r++) {
        for (let c = 1; c < GRID_COLS - 1 && dest < profile.minDestructibleBricks; c++) {
          if (grid[r][c] === '.' && (grid[r][c - 1] !== '.' || grid[r][c + 1] !== '.')) {
            grid[r][c] = (r + c) % 2 === 0 ? p1 : p2;
            dest++;
          }
        }
      }
    }
    ensureFunnelObsidianAnchors(grid, rng);
  } else if (profile.archetype === 'swarm') {
    for (let r = 0; r < grid.length; r++) {
      for (let c = 0; c < GRID_COLS; c++) {
        if (grid[r][c] === 'O') grid[r][c] = p1;
        else if (grid[r][c] === 'H' || grid[r][c] === 'D' || grid[r][c] === 'K') grid[r][c] = p2;
      }
    }
    let step = 0;
    while (
      grid.length < profile.targetRows &&
      grid.length < 10 &&
      countDestructible(grid) < profile.maxDestructibleBricks - 6
    ) {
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
    for (let r = 0; r < grid.length && dest < profile.minDestructibleBricks; r++) {
      for (let c = 0; c < GRID_COLS && dest < profile.minDestructibleBricks; c++) {
        if (grid[r][c] === '.') {
          grid[r][c] = (r + c) % 2 === 0 ? p1 : p2;
          dest++;
        }
      }
    }
  } else {
    // Fortress
    let step = 0;
    while (
      grid.length < profile.targetRows &&
      grid.length < 10 &&
      countDestructible(grid) < profile.minDestructibleBricks
    ) {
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
    for (let r = 0; r < grid.length && dest < profile.minDestructibleBricks; r++) {
      for (let c = 0; c < GRID_COLS && dest < profile.minDestructibleBricks; c++) {
        if (grid[r][c] === '.') {
          grid[r][c] = (r + c) % 2 === 0 ? p1 : p3;
          dest++;
        }
      }
    }
  }

  // 2. Pacing-driven armor placement (focused stronghold nodes on Fortress, crisp 1-HP on Swarm)
  const upgradable: Array<{ r: number; c: number; priority: number }> = [];
  let totalDestructible = 0;

  const focalRow =
    grid.length >= 3 ? Math.floor(grid.length * (0.3 + (phaseNumber % 3) * 0.18)) : 0;
  const focalCol = 2 + Math.floor(rng() * 8);

  for (let r = 0; r < grid.length; r++) {
    for (let c = 0; c < GRID_COLS; c++) {
      const ch = grid[r][c];
      if (ch === '.' || ch === 'O') continue;
      totalDestructible++;
      if (ch === 'X' || ch === 'R' || ch === 'M') continue;

      let priority = rng() * 0.9;
      if (profile.archetype === 'fortress') {
        const dist = Math.hypot(r - focalRow, (c - focalCol) * 0.85);
        priority += Math.max(0, 5.5 - dist * 1.35);
      } else if (profile.archetype === 'funnel') {
        let adjO = 0;
        if (r > 0 && grid[r - 1][c] === 'O') adjO++;
        if (r + 1 < grid.length && grid[r + 1][c] === 'O') adjO++;
        if (c > 0 && grid[r][c - 1] === 'O') adjO++;
        if (c + 1 < GRID_COLS && grid[r][c + 1] === 'O') adjO++;
        priority += adjO * 1.2 + (r === 0 ? 0.8 : 0);
      } else {
        const symCol = Math.min(c, GRID_COLS - 1 - c);
        priority += symCol * 0.25;
      }

      upgradable.push({ r, c, priority });
    }
  }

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

  if (profile.archetype === 'fortress' && upgradable.length >= 6) {
    let hasSpecial = false;
    for (const row of grid) {
      if (row.includes('X') || row.includes('R')) {
        hasSpecial = true;
        break;
      }
    }
    if (!hasSpecial) {
      const weakSpot =
        upgradable[Math.min(upgradable.length - 1, Math.max(3, targetK + targetD + 1))];
      grid[weakSpot.r][weakSpot.c] = 'X';
    }
  }

  enforceObsidianAndReachabilityGuardrails(grid, profile.maxObsidian, 'B');
  return grid;
}

/**
 * Applies a clean, non-symmetric complementary structural variation so reused templates
 * NEVER share a `canonicalSymmetryHash` (not even under flipX, flipY, or flipXY!).
 */
function applyComplementaryMutation(
  baseGrid: string[][],
  attempt: number,
  worldId: GodThemeId,
  profile: PhaseDifficultyProfile,
  rng: () => number
): { grid: string[][]; tag: string } {
  let grid = cloneGrid(baseGrid);
  const [p1, p2, p3] = getPantheonPaletteChars(worldId);
  const tags: string[] = [];

  // Never apply flipX alone: always pair orientation transforms with structural silhouette changes!
  const mode = attempt % 6;
  if (mode === 1 || mode === 4) {
    grid = flipGridX(grid);
    tags.push('flipX');
  }
  if (mode === 2 || mode === 5) {
    grid = flipGridY(grid);
    tags.push('flipY');
  }
  if (mode === 3 || mode === 5) {
    const shift = attempt % 2 === 0 ? 1 : -1;
    grid = shiftGridHorizontal(grid, shift);
    tags.push(`shift${shift > 0 ? '+1' : '-1'}`);
  }

  // Find breakable & adjacent-empty cells to carve/add asymmetric pockets & spires
  const breakableCells: Array<{ r: number; c: number }> = [];
  const adjacentEmptyCells: Array<{ r: number; c: number }> = [];

  for (let r = 0; r < grid.length; r++) {
    for (let c = 0; c < GRID_COLS; c++) {
      const ch = grid[r][c];
      if (ch !== '.' && ch !== 'O' && ch !== 'X' && ch !== 'R') {
        breakableCells.push({ r, c });
      } else if (ch === '.') {
        const hasNeighbor =
          (r > 0 && grid[r - 1][c] !== '.') ||
          (r + 1 < grid.length && grid[r + 1][c] !== '.') ||
          (c > 0 && grid[r][c - 1] !== '.') ||
          (c + 1 < GRID_COLS && grid[r][c + 1] !== '.');
        if (hasNeighbor) adjacentEmptyCells.push({ r, c });
      }
    }
  }

  const dest = countDestructible(grid);
  const shufBreak = fisherYatesShuffle(breakableCells, rng);
  const shufEmpty = fisherYatesShuffle(adjacentEmptyCells, rng);

  // Determine how many asymmetric notch/wing edits to apply (escalates subtly if needed)
  const editBudget = attempt < 12 ? 2 : attempt < 30 ? 3 : 4;

  // Prefer balanced carve + add swaps so brick counts stay faithfully inside pacing bounds
  let carved = 0;
  let added = 0;
  for (let i = 0; i < editBudget; i++) {
    const canCarve = dest - carved + added > profile.minDestructibleBricks + 1 && shufBreak.length > carved;
    const canAdd = dest - carved + added < profile.maxDestructibleBricks - 1 && shufEmpty.length > added;

    if (canCarve && (i % 2 === 0 || !canAdd)) {
      const cell = shufBreak[carved++];
      grid[cell.r][cell.c] = '.';
    } else if (canAdd) {
      const cell = shufEmpty[added++];
      grid[cell.r][cell.c] = (cell.r + cell.c + attempt) % 3 === 0 ? p2 : (cell.r + attempt) % 2 === 0 ? p1 : p3;
    } else if (canCarve) {
      const cell = shufBreak[carved++];
      grid[cell.r][cell.c] = '.';
    }
  }

  // On occasional deeper attempts for non-breather/non-funnel stages, add a sparse asymmetric crown crest
  if (
    attempt >= 8 &&
    attempt % 3 === 0 &&
    grid.length <= 9 &&
    profile.archetype !== 'breather' &&
    countDestructible(grid) + 3 <= profile.maxDestructibleBricks
  ) {
    const crown = new Array<string>(GRID_COLS).fill('.');
    const startCol = 1 + Math.floor(rng() * 6);
    crown[startCol] = p1;
    crown[Math.min(GRID_COLS - 2, startCol + 2)] = p2;
    crown[Math.min(GRID_COLS - 1, startCol + 4)] = p1;
    if (attempt % 2 === 0) grid.unshift(crown);
    else grid.push(crown);
    tags.push('crest');
  }

  tags.push(`c${carved}a${added}`);

  if (profile.archetype === 'funnel') {
    ensureFunnelObsidianAnchors(grid, rng);
  }
  enforceObsidianAndReachabilityGuardrails(grid, profile.maxObsidian, 'B');

  return { grid, tag: tags.join('+') };
}

function satisfiesPacingInvariants(
  metrics: LayoutDifficultyMetrics,
  pacing: StagePacingArchetype
): boolean {
  if (!metrics.isReachable || metrics.unreachableCount > 0) return false;
  if (metrics.rows < 5 || metrics.rows > 10) return false;
  if (metrics.obsidianCount > 8 || metrics.maxObsidianInRow > 6) return false;

  if (pacing === 'funnel') {
    return (
      metrics.destructibleCount >= 40 &&
      metrics.destructibleCount <= 68 &&
      metrics.obsidianCount >= 2
    );
  }
  if (pacing === 'swarm') {
    return (
      metrics.hp4Count === 0 &&
      metrics.hp5Count === 0 &&
      metrics.hp1Count / Math.max(1, metrics.destructibleCount) >= 0.48
    );
  }
  if (pacing === 'breather') {
    return metrics.obsidianCount === 0 && metrics.destructibleCount <= 72 && metrics.destructibleCount >= 40;
  }
  return metrics.destructibleCount >= 52;
}

// =========================================================
// PANTHEON-WIDE DETERMINISTIC ANTI-COLLISION PLANNER
// =========================================================

const PANTHEON_PLAN_CACHE = new Map<string, PlannedPhaseRecord[]>();

/**
 * Builds and caches the complete deterministic, collision-free phase plan for a Pantheon.
 * Guarantees:
 * - Deterministic identity key `(worldId, stageIndex, STAGE_BUILD_VERSION)`
 * - Block-seeded Fisher-Yates shuffling (ZERO naive `index % pool.length` cycling!)
 * - Sliding anti-repetition window: no `templateId` repeated within 14 phases (`>= 12`)
 * - Archetype streak guard: never 3 consecutive stages of the same `archetype`
 * - Multi-archetype fallback widening: zero pool funneling
 * - Full coverage of all 13 brick-breaker archetypes in every pantheon
 * - Strict 0 collisions on BOTH `canonicalSymmetryHash` (including flipX/flipY/flipXY) AND `materialHash`
 * - Strict 0 BFS soft-locks and obsidian caps on all stages!
 */
export function buildPantheonPhasePlan(
  worldId: GodThemeId,
  totalPhases = 100,
  blockSizes?: number[]
): PlannedPhaseRecord[] {
  const safeTotal = Math.max(1, Math.round(totalPhases));
  const sizes = blockSizes ?? getDefaultBlockSizes(worldId, safeTotal);
  const cacheKey = `${worldId}:${safeTotal}:${sizes.join(',')}:${STAGE_BUILD_VERSION}`;
  const cached = PANTHEON_PLAN_CACHE.get(cacheKey);
  if (cached) return cached;

  const records: PlannedPhaseRecord[] = [];
  const usedCanonicalHashes = new Set<string>();
  const usedMaterialHashes = new Set<string>();
  const recentTemplateIds: string[] = [];
  const recentArchetypes: GeometricArchetypeId[] = [];
  const archetypeCounts = new Map<GeometricArchetypeId, number>();
  const templateUseCounts = new Map<string, number>();

  for (const a of ALL_GEOMETRIC_ARCHETYPES) archetypeCounts.set(a, 0);
  for (const t of GEOMETRIC_LAYOUT_LIBRARY) templateUseCounts.set(t.id, 0);

  let currentBlockIndex = 1;
  let blockPhaseOffset = 0;
  let currentWindowKey = '';
  let windowDeck: GeometricTemplateDef[] = [];

  for (let phaseNumber = 1; phaseNumber <= safeTotal; phaseNumber++) {
    // Advance block cursor based on exact pantheon block sizes
    while (
      currentBlockIndex < sizes.length &&
      phaseNumber > blockPhaseOffset + sizes[currentBlockIndex - 1]
    ) {
      blockPhaseOffset += sizes[currentBlockIndex - 1];
      currentBlockIndex++;
    }
    const phaseInBlock = phaseNumber - blockPhaseOffset;
    const pacing = resolvePhaseArchetype(worldId, phaseNumber, currentBlockIndex);

    // Refresh block-seeded Fisher-Yates deck every 12 phases (eliminates periodic modulo loops!)
    const subWindow = Math.floor((phaseNumber - 1) / 12);
    const wKey = `${worldId}:b${currentBlockIndex}:w${subWindow}:${STAGE_BUILD_VERSION}`;
    if (wKey !== currentWindowKey) {
      currentWindowKey = wKey;
      const deckRng = mulberry32(hashString32(wKey));
      windowDeck = fisherYatesShuffle(GEOMETRIC_LAYOUT_LIBRARY, deckRng);
    }

    const stageSeed = hashString32(
      `${worldId}:stage:${phaseNumber}:b${currentBlockIndex}:${STAGE_BUILD_VERSION}`
    );
    const stageRng = mulberry32(stageSeed);

    const lastArch1 = recentArchetypes[recentArchetypes.length - 1];
    const lastArch2 = recentArchetypes[recentArchetypes.length - 2];
    const forbiddenStreakArch =
      lastArch1 && lastArch1 === lastArch2 ? lastArch1 : null;

    const isInTemplateWindow = (tplId: string, win: number): boolean => {
      const start = Math.max(0, recentTemplateIds.length - win);
      for (let i = start; i < recentTemplateIds.length; i++) {
        if (recentTemplateIds[i] === tplId) return true;
      }
      return false;
    };

    // Multi-tier candidate selection (prevents narrow pool funneling while preserving sliding window!)
    const filterDeck = (
      matchPacing: (t: GeometricTemplateDef) => boolean,
      win: number,
      enforceStreak: boolean
    ): GeometricTemplateDef[] =>
      windowDeck.filter((t) => {
        if (!matchPacing(t)) return false;
        if (isInTemplateWindow(t.id, win)) return false;
        if (enforceStreak && forbiddenStreakArch && t.archetype === forbiddenStreakArch) return false;
        return true;
      });

    // Tier 1: Direct compatible pacing templates outside the 14-phase repeat window
    let candidates = filterDeck(
      (t) => t.compatiblePacing.includes(pacing),
      TEMPLATE_REPEAT_WINDOW,
      true
    );

    // Tier 2: Widen to compatible multi-archetype pool if Tier 1 is narrow (< 4) — zero pool funneling!
    if (candidates.length < 4) {
      const widened = filterDeck(
        (t) =>
          pacing === 'funnel'
            ? t.geometryDriven || t.compatiblePacing.includes('fortress')
            : pacing === 'breather'
              ? t.compatiblePacing.includes('breather') || t.compatiblePacing.includes('swarm')
              : true,
        TEMPLATE_REPEAT_WINDOW,
        true
      );
      if (widened.length > candidates.length) {
        candidates = widened;
      }
    }

    // Tier 3: Full catalog outside 14-phase window
    if (candidates.length === 0) {
      candidates = filterDeck(() => true, TEMPLATE_REPEAT_WINDOW, true);
    }
    // Tier 4: Emergency fallback (window 12)
    if (candidates.length === 0) {
      candidates = filterDeck(() => true, 12, true);
    }
    if (candidates.length === 0) {
      candidates = filterDeck(() => true, 12, false);
    }

    // Rank candidates to ensure all 13 archetypes appear evenly & templates rotate cleanly
    // while keeping Fisher-Yates deck order for organic unpredictability!
    const deckRank = new Map<string, number>();
    windowDeck.forEach((t, idx) => deckRank.set(t.id, idx));

    const scoredCandidates = [...candidates].sort((a, b) => {
      // Keep Greece Phase 1 warm and welcoming with an iconic symbolic breather
      if (worldId === 'greece' && phaseNumber === 1) {
        if (a.id === 'geo_org_heart') return -1;
        if (b.id === 'geo_org_heart') return 1;
      }

      const aArchCount = archetypeCounts.get(a.archetype) ?? 0;
      const bArchCount = archetypeCounts.get(b.archetype) ?? 0;
      const aUse = templateUseCounts.get(a.id) ?? 0;
      const bUse = templateUseCounts.get(b.id) ?? 0;

      // Strong boost for archetypes not yet seen in this pantheon so all 13 always get full coverage!
      const aUnseen = aArchCount === 0 ? -120 : 0;
      const bUnseen = bArchCount === 0 ? -120 : 0;

      // Prefer exact pacing fit & geometryDriven for Funnels
      const aPacingFit = a.compatiblePacing.includes(pacing) ? -14 : 0;
      const bPacingFit = b.compatiblePacing.includes(pacing) ? -14 : 0;
      const aGeoBonus = pacing === 'funnel' && a.geometryDriven ? -10 : 0;
      const bGeoBonus = pacing === 'funnel' && b.geometryDriven ? -10 : 0;

      // Balanced score: unseen archetype > template rotation > archetype balance > Fisher-Yates order
      const scoreA =
        aUnseen + aUse * 18 + aArchCount * 4.5 + aPacingFit + aGeoBonus + (deckRank.get(a.id) ?? 0) * 0.25;
      const scoreB =
        bUnseen + bUse * 18 + bArchCount * 4.5 + bPacingFit + bGeoBonus + (deckRank.get(b.id) ?? 0) * 0.25;

      return scoreA - scoreB;
    });

    // Build and verify collision-free layout (trying best candidate + complementary mutations,
    // and falling back across top candidates if needed)
    let acceptedRecord: PlannedPhaseRecord | null = null;

    for (let candIdx = 0; candIdx < Math.min(6, scoredCandidates.length) && !acceptedRecord; candIdx++) {
      const tpl = scoredCandidates[candIdx];
      const useCount = templateUseCounts.get(tpl.id) ?? 0;
      const effectiveGeoDriven = pacing === 'funnel' ? true : tpl.geometryDriven;
      const profile = buildPacingNumericProfile(
        worldId,
        phaseNumber,
        safeTotal,
        pacing,
        tpl.archetype,
        tpl.id,
        effectiveGeoDriven
      );

      const baseGrid = tpl.layout.map(normalizeRowTo12);
      const shapedBase = shapeAndArmorGrid(
        baseGrid,
        worldId,
        phaseNumber,
        currentBlockIndex,
        phaseInBlock,
        profile,
        stageRng
      );

      // On first occurrence of this template, attempt 0 uses the pristine handcrafted silhouette.
      // On reuse (useCount > 0), start directly at attempt 1 so we ALWAYS apply a complementary
      // structural transformation (never identical or bare flipX)!
      const startAttempt = useCount === 0 ? 0 : 1;
      for (let attempt = startAttempt; attempt < 96; attempt++) {
        let candidateGrid: string[][];
        let mutationTag: string;

        if (attempt === 0) {
          candidateGrid = shapedBase;
          mutationTag = 'base';
        } else {
          const mutRng = mulberry32(
            hashString32(`${worldId}:${phaseNumber}:${tpl.id}:mut:${attempt}:${STAGE_BUILD_VERSION}`)
          );
          const mutated = applyComplementaryMutation(
            shapedBase,
            attempt,
            worldId,
            profile,
            mutRng
          );
          candidateGrid = mutated.grid;
          mutationTag = mutated.tag;
        }

        const candidateLayout = candidateGrid.map((row) => row.join(''));
        const metrics = analyzeLayoutDifficulty(candidateLayout);
        if (!satisfiesPacingInvariants(metrics, pacing)) continue;

        const hashes = computeGridHashes(candidateLayout);
        if (usedCanonicalHashes.has(hashes.canonicalSymmetryHash)) continue;
        if (usedMaterialHashes.has(hashes.materialHash)) continue;

        acceptedRecord = {
          worldId,
          phaseNumber,
          blockIndex: currentBlockIndex,
          phaseInBlock,
          pacing,
          archetype: tpl.archetype,
          templateId: tpl.id,
          geometryDriven: effectiveGeoDriven,
          mutationTag,
          layout: candidateLayout,
          hashes,
          metrics,
        };
        break;
      }
    }

    if (!acceptedRecord) {
      throw new Error(
        `Stage planner could not find a collision-free valid layout for ${worldId} phase ${phaseNumber}`
      );
    }

    usedCanonicalHashes.add(acceptedRecord.hashes.canonicalSymmetryHash);
    usedMaterialHashes.add(acceptedRecord.hashes.materialHash);
    recentTemplateIds.push(acceptedRecord.templateId);
    recentArchetypes.push(acceptedRecord.archetype);
    archetypeCounts.set(
      acceptedRecord.archetype,
      (archetypeCounts.get(acceptedRecord.archetype) ?? 0) + 1
    );
    templateUseCounts.set(
      acceptedRecord.templateId,
      (templateUseCounts.get(acceptedRecord.templateId) ?? 0) + 1
    );

    records.push(acceptedRecord);
  }

  PANTHEON_PLAN_CACHE.set(cacheKey, records);
  return records;
}

export function getPlannedPhaseStage(
  worldId: GodThemeId,
  phaseNumber: number,
  totalPhases = 100
): PlannedPhaseRecord {
  const plan = buildPantheonPhasePlan(worldId, totalPhases);
  const idx = Math.max(0, Math.min(plan.length - 1, Math.round(phaseNumber) - 1));
  return plan[idx];
}

export function getPhaseDifficultyProfile(
  worldId: GodThemeId,
  phaseNumber: number,
  totalPhases = 100,
  _blockIndex?: number
): PhaseDifficultyProfile {
  const rec = getPlannedPhaseStage(worldId, phaseNumber, totalPhases);
  return buildPacingNumericProfile(
    worldId,
    rec.phaseNumber,
    totalPhases,
    rec.pacing,
    rec.archetype,
    rec.templateId,
    rec.geometryDriven
  );
}

/**
 * Returns the collision-free, BFS-verified, Sawtooth-paced layout for a Pantheon phase.
 * Uses the cached Pantheon-wide anti-collision planner (0 symmetry/material clones,
 * 14-phase template repeat window, 13-archetype coverage).
 */
export function escalatePhaseLayout(
  _baseLayout: string[],
  worldId: GodThemeId,
  phaseNumber: number,
  _blockIndex: number,
  _phaseInBlock: number,
  totalPhases = 100
): string[] {
  const rec = getPlannedPhaseStage(worldId, phaseNumber, totalPhases);
  return [...rec.layout];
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
