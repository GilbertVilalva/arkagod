import { GRID_COLS, isValidBrickChar } from './levels';
import type { GodThemeId } from './types';

export interface PhaseDifficultyProfile {
  /** Target number of rows in the brick formation (5..11) */
  targetRows: number;
  /** Minimum destructible bricks guaranteed for this phase */
  minDestructibleBricks: number;
  /** Target fraction of destructible bricks that are >= 2 HP */
  armoredRatio: number;
  /** Target fraction of destructible bricks that are >= 3 HP */
  heavyRatio: number;
  /** Target fraction of destructible bricks that are >= 4 HP */
  fortressRatio: number;
  /** Target fraction of destructible bricks that are 5 HP (mythic alloy) */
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

/**
 * Deterministic hash in [0, 1) used for varied, reproducible architectural symmetry.
 */
function seeded01(seed: number): number {
  const x = Math.sin(seed * 127.1 + 311.7) * 43758.5453;
  return x - Math.floor(x);
}

/**
 * Progressive stage difficulty profile scaling BOTH brick quantity (rows & density)
 * AND brick hardness (2-HP Bronze, 3-HP Granite, 4-HP Deep Steel, 5-HP Mythic Alloy)
 * across Phases 1..100 and across Pantheons (Grécia -> Mesopotâmia -> Aethel).
 */
export function getPhaseDifficultyProfile(
  worldId: GodThemeId,
  phaseNumber: number,
  totalPhases = 100
): PhaseDifficultyProfile {
  const safeTotal = Math.max(20, Math.round(totalPhases));
  const p = Math.max(1, Math.min(safeTotal, Math.round(phaseNumber)));
  const t = (p - 1) / Math.max(1, safeTotal - 1); // 0.0 (Phase 1) -> 1.0 (Last phase of pantheon)
  const tier = getPantheonTier(worldId);

  // Smooth progressive row growth:
  //   Grécia:      5 rows (F1–12) -> 6 (F13–30) -> 7 (F31–50) -> 8 (F51–70) -> 9 (F71–88) -> 10 (F89–100)
  //   Mesopotâmia: 6 rows (F1–20) -> 7 (F21–42) -> 8 (F43–64) -> 9 (F65–84) -> 10 (F85–100)
  //   Aethel:      6 rows (F1–14) -> 7 (F15–34) -> 8 (F35–54) -> 9 (F55–74) -> 10 (F75–90) -> 11 (F91–100)
  const rawRows = 5 + tier * 0.65 + t * (5.15 + tier * 0.25);
  const targetRows = Math.max(5, Math.min(11, Math.round(rawRows)));

  // Minimum destructible bricks rises steadily from ~34–44 (early) up to ~84–104 (late Block 5)
  const minDestructibleBricks = Math.round(34 + tier * 5 + t * (50 + tier * 4));

  // Keep Phases 1..4 of Greece crisp & inviting for onboarding
  const onboardingScale = worldId === 'greece' && p <= 4 ? 0.15 : 1.0;

  // Armor / multi-HP ratios grow steadily by phase + pantheon tier
  const armoredRatio = clamp01((0.06 + tier * 0.1 + t * 0.68) * onboardingScale);
  const heavyRatio = clamp01(
    (Math.max(0, t - (0.16 - tier * 0.06)) * 0.56 + tier * 0.05) * onboardingScale
  );
  const fortressRatio = clamp01(
    (Math.max(0, t - (0.44 - tier * 0.08)) * 0.42 + (tier >= 2 && p >= 25 ? 0.04 : 0)) *
      onboardingScale
  );
  const mythicRatio = clamp01(
    Math.max(0, t - (0.72 - tier * 0.08)) * (0.28 + tier * 0.05) * onboardingScale
  );

  return {
    targetRows,
    minDestructibleBricks,
    armoredRatio,
    heavyRatio,
    fortressRatio,
    mythicRatio,
  };
}

function normalizeRowTo12(row: string): string[] {
  const raw = row.trimEnd();
  let chars = raw.split('');
  if (chars.length > GRID_COLS) {
    // Center-trim symmetrical wide rows (e.g., 13 -> 12) instead of clipping one side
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

function buildArchitecturalRow(
  variant: 'crown' | 'rib' | 'vanguard' | 'bastion',
  worldId: GodThemeId,
  phaseNumber: number,
  rowSalt: number
): string[] {
  const [p1, p2, p3] = getPantheonPaletteChars(worldId);
  const pattern = (phaseNumber + rowSalt) % 4;
  const row = Array<string>(GRID_COLS).fill('.');

  if (variant === 'crown') {
    if (pattern === 0) {
      return ['.', p1, p1, p2, p2, p1, p1, p2, p2, p1, p1, '.'];
    }
    if (pattern === 1) {
      return [p2, p1, '.', p1, p2, p3, p3, p2, p1, '.', p1, p2];
    }
    if (pattern === 2) {
      return ['.', p2, p1, p3, p1, p2, p2, p1, p3, p1, p2, '.'];
    }
    return [p1, p2, p1, '.', p3, p1, p1, p3, '.', p1, p2, p1];
  }

  if (variant === 'vanguard') {
    if (pattern === 0) {
      return [p1, p2, p1, p2, '.', p3, p3, '.', p2, p1, p2, p1];
    }
    if (pattern === 1) {
      return ['.', p1, p2, p1, p2, p1, p1, p2, p1, p2, p1, '.'];
    }
    if (pattern === 2) {
      return [p2, p1, '.', p2, p1, p2, p2, p1, p2, '.', p1, p2];
    }
    return [p1, p1, p2, '.', p1, p3, p3, p1, '.', p2, p1, p1];
  }

  if (variant === 'bastion') {
    if (pattern === 0) {
      return [p2, p1, p2, p1, p3, p2, p2, p3, p1, p2, p1, p2];
    }
    if (pattern === 1) {
      return [p1, p3, p1, p2, p1, '.', '.', p1, p2, p1, p3, p1];
    }
    if (pattern === 2) {
      return ['.', p2, p1, p2, p3, p1, p1, p3, p2, p1, p2, '.'];
    }
    return [p2, p2, '.', p1, p2, p3, p3, p2, p1, '.', p2, p2];
  }

  // 'rib' — mirrored architectural strut
  for (let c = 0; c < GRID_COLS / 2; c++) {
    const mirrorC = GRID_COLS - 1 - c;
    const ch =
      c === 0 || c === 5
        ? p1
        : (c + pattern) % 3 === 0
          ? '.'
          : c % 2 === 0
            ? p2
            : p3;
    row[c] = ch;
    row[mirrorC] = ch;
  }
  return row;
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

function enforceObsidianGuardrails(grid: string[][], fallbackChar: string): void {
  let totalObsidian = 0;
  for (let r = 0; r < grid.length; r++) {
    let rowObs = 0;
    for (let c = 0; c < GRID_COLS; c++) {
      if (grid[r][c] === 'O') {
        rowObs++;
        totalObsidian++;
        // Never allow an impassable obsidian wall (max 4 per row, max 6 total per phase)
        if (rowObs > 4 || totalObsidian > 6) {
          grid[r][c] = fallbackChar;
        }
      }
    }
  }
}

/**
 * Escalates any pantheon base template into a phase-appropriate 12-column brick formation:
 * - Grows row count & brick density smoothly from Phase 1 -> 100
 * - Symmetrically reinforces sparse gaps while preserving architectural silhouettes & entry lanes
 * - Escalates brick hardness across 1-HP -> 2-HP (B) -> 3-HP (H) -> 4-HP (D) -> 5-HP (K)
 * - Guarantees zero invalid symbols and zero obsidian soft-locks
 */
export function escalatePhaseLayout(
  baseLayout: string[],
  worldId: GodThemeId,
  phaseNumber: number,
  blockIndex: number,
  phaseInBlock: number,
  totalPhases = 100
): string[] {
  const profile = getPhaseDifficultyProfile(worldId, phaseNumber, totalPhases);
  const [p1, p2, p3] = getPantheonPaletteChars(worldId);

  // 1. Normalize base template to 12 valid columns
  const grid: string[][] = baseLayout.map((row) => normalizeRowTo12(row));

  // 2. Architectural row expansion up to profile.targetRows (never exceeds 11 rows)
  let addStep = 0;
  while (grid.length < profile.targetRows) {
    addStep++;
    if (addStep === 1) {
      // Lower vanguard line strengthens the approach to the core formation
      grid.push(buildArchitecturalRow('vanguard', worldId, phaseNumber, addStep));
    } else if (addStep === 2) {
      // Upper crown row deepens the citadel behind the template
      grid.unshift(buildArchitecturalRow('crown', worldId, phaseNumber, addStep));
    } else if (addStep % 2 === 1) {
      // Sculpted bastion reinforcement near the front
      const insertAt = Math.max(1, grid.length - 1);
      grid.splice(insertAt, 0, buildArchitecturalRow('bastion', worldId, phaseNumber, addStep));
    } else {
      // Mirrored inner rib reinforcing the middle of the architecture
      const mid = Math.floor(grid.length / 2);
      grid.splice(mid, 0, buildArchitecturalRow('rib', worldId, phaseNumber, addStep));
    }
  }

  // 3. Symmetrical density reinforcement until reaching profile.minDestructibleBricks
  // Keeps intentional breathing lanes (never blindly turns the screen into a flat 100% wall)
  if (countDestructible(grid) < profile.minDestructibleBricks) {
    const candidates: Array<{ r: number; c: number; score: number }> = [];
    for (let r = 0; r < grid.length; r++) {
      for (let c = 0; c < GRID_COLS / 2; c++) {
        const mc = GRID_COLS - 1 - c;
        if (grid[r][c] === '.' && grid[r][mc] === '.') {
          // Prefer cells adjacent to existing bricks so we grow the silhouette organically!
          let adj = 0;
          if (c > 0 && grid[r][c - 1] !== '.') adj++;
          if (c + 1 < GRID_COLS && grid[r][c + 1] !== '.') adj++;
          if (r > 0 && grid[r - 1][c] !== '.') adj++;
          if (r + 1 < grid.length && grid[r + 1][c] !== '.') adj++;
          const jitter = seeded01(phaseNumber * 31 + r * 13 + c * 7 + blockIndex * 5);
          candidates.push({ r, c, score: adj * 2 + jitter });
        }
      }
    }
    candidates.sort((a, b) => b.score - a.score);

    let destructible = countDestructible(grid);
    for (const cand of candidates) {
      if (destructible >= profile.minDestructibleBricks) break;
      const mc = GRID_COLS - 1 - cand.c;
      const fillChar = (cand.r + cand.c + phaseInBlock) % 3 === 0 ? p2 : cand.r % 2 === 0 ? p1 : p3;
      grid[cand.r][cand.c] = fillChar;
      grid[cand.r][mc] = fillChar;
      destructible += 2;
    }

    // Fallback for asymmetrical single holes if still short
    if (destructible < profile.minDestructibleBricks) {
      for (let r = 0; r < grid.length && destructible < profile.minDestructibleBricks; r++) {
        for (let c = 0; c < GRID_COLS && destructible < profile.minDestructibleBricks; c++) {
          if (grid[r][c] === '.') {
            grid[r][c] = (r + c) % 2 === 0 ? p1 : p2;
            destructible++;
          }
        }
      }
    }
  }

  // 4. Tactical armor & hardness escalation (1-HP -> B[2] -> H[3] -> D[4] -> K[5])
  // Score every upgradable brick (preserving X explosives, R relics, M mirrors, and O obsidian)
  // prioritizing vanguard front-row shields, upper citadel crest, and symmetrical flanks.
  const upgradable: Array<{ r: number; c: number; priority: number }> = [];
  let totalDestructible = 0;
  for (let r = 0; r < grid.length; r++) {
    for (let c = 0; c < GRID_COLS; c++) {
      const ch = grid[r][c];
      if (ch === '.' || ch === 'O') continue;
      totalDestructible++;
      if (ch === 'X' || ch === 'R' || ch === 'M') continue;

      const isFrontRow = r === grid.length - 1;
      const isSecondFront = r === grid.length - 2;
      const isTopRow = r === 0;
      const symCol = Math.min(c, GRID_COLS - 1 - c); // 0..5 for clean left-right mirror symmetry!
      const isFlank = symCol <= 1;
      const isCenterCore = symCol >= 4 && r >= 1 && r <= grid.length - 2;
      const baseArmorBonus = ch === 'H' ? 2.4 : ch === 'B' ? 1.2 : 0;
      const tacticalWeight =
        (isFrontRow ? 2.2 : 0) +
        (isSecondFront ? 1.1 : 0) +
        (isTopRow ? 1.4 : 0) +
        (isFlank ? 0.85 : 0) +
        (isCenterCore ? 0.95 : 0) +
        baseArmorBonus +
        seeded01(phaseNumber * 47 + r * 19 + symCol * 11) * 1.4;

      upgradable.push({ r, c, priority: tacticalWeight });
    }
  }

  upgradable.sort((a, b) => b.priority - a.priority);

  const targetK = Math.round(totalDestructible * profile.mythicRatio);
  const targetD = Math.round(totalDestructible * profile.fortressRatio);
  const targetH = Math.round(totalDestructible * profile.heavyRatio);
  const targetB = Math.round(totalDestructible * profile.armoredRatio);

  // Assign highest armor tiers to top-priority tactical positions (strictly monotonic upgrade!)
  for (let i = 0; i < upgradable.length; i++) {
    const { r, c } = upgradable[i];
    const currentHp = HP_BY_CHAR[grid[r][c]] ?? 1;
    let desiredChar = grid[r][c];
    let desiredHp = currentHp;

    if (i < targetK) {
      desiredChar = 'K';
      desiredHp = 5;
    } else if (i < targetD) {
      desiredChar = 'D';
      desiredHp = 4;
    } else if (i < targetH) {
      desiredChar = 'H';
      desiredHp = 3;
    } else if (i < targetB) {
      desiredChar = 'B';
      desiredHp = 2;
    }

    if (desiredHp > currentHp) {
      grid[r][c] = desiredChar;
    }
  }

  // 5. Add a tactical explosive/relic keystone on very dense late stages (Blocks 3..5) if none exists
  if (blockIndex >= 3) {
    let hasSpecial = false;
    for (const row of grid) {
      if (row.includes('X') || row.includes('R')) {
        hasSpecial = true;
        break;
      }
    }
    if (!hasSpecial && grid.length >= 4) {
      const midR = Math.floor(grid.length / 2);
      grid[midR][5] = 'X';
      grid[midR][6] = 'X';
    }
  }

  enforceObsidianGuardrails(grid, 'H');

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
  };
}
