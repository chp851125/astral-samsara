import { pick, type Rng } from './rng';

export const COLS = 6;
export const ROWS = 5;
export const CELLS = COLS * ROWS;
export const MOVE_MS = 5000;

export const ATTRS = ['fire', 'water', 'wind', 'light', 'dark'] as const;
export type Attr = (typeof ATTRS)[number];
export type OrbType = Attr | 'heart';
export const ORB_TYPES: readonly OrbType[] = [...ATTRS, 'heart'];

/** lock 無法移動；poison 殘留扣血；weather 消除扣血 */
export type OrbMark = 'lock' | 'poison' | 'weather';
export interface Orb {
  type: OrbType;
  mark?: OrbMark;
  /** 強化珠 */
  plus?: boolean;
}
/** 長度 30，索引 = 列 × 6 + 欄，第 0 列在最上方 */
export type Board = Orb[];

export interface Group {
  type: OrbType;
  count: number;
  cells: number[];
  /** 組內風化珠數量，沒有時省略 */
  weather?: number;
  /** 組內強化珠數量，沒有時省略 */
  plus?: number;
}
/** 相連消除達此顆數：該屬性攻擊全體，並留下 1 顆強化珠 */
export const BIG_GROUP = 5;
/** 影響補珠的規則 */
export interface DropRule {
  /** 額外掉落機率（百分比） */
  up: { type: OrbType; pct: number }[];
  /** 掉落時必為強化珠的屬性 */
  plus: OrbType[];
}
const NO_RULE: DropRule = { up: [], plus: [] };
export interface ResolveStep {
  groups: Group[];
  /** 掉落補珠後的盤面 */
  board: Board;
  /** 每格的珠是從第幾列掉下來的（負數為新補的珠） */
  fallFrom: number[];
}

export const rowOf = (i: number) => Math.floor(i / COLS);
export const colOf = (i: number) => i % COLS;

export function createBoard(rng: Rng): Board {
  const board: Board = [];
  for (let i = 0; i < CELLS; i++) {
    const r = rowOf(i);
    const c = colOf(i);
    const banned = new Set<OrbType>();
    if (c >= 2 && board[i - 1].type === board[i - 2].type) banned.add(board[i - 1].type);
    if (r >= 2 && board[i - COLS].type === board[i - 2 * COLS].type) banned.add(board[i - COLS].type);
    board.push({ type: pick(rng, ORB_TYPES.filter((t) => !banned.has(t))) });
  }
  return board;
}

export function swap(board: Board, a: number, b: number): Board {
  const next = board.slice();
  [next[a], next[b]] = [next[b], next[a]];
  return next;
}

export function findGroups(board: Board): Group[] {
  const hit = new Array<boolean>(CELLS).fill(false);
  const mark = (a: number, b: number, c: number) => {
    if (board[a].type === board[b].type && board[b].type === board[c].type) hit[a] = hit[b] = hit[c] = true;
  };
  for (let i = 0; i < CELLS; i++) {
    if (colOf(i) + 2 < COLS) mark(i, i + 1, i + 2);
    if (rowOf(i) + 2 < ROWS) mark(i, i + COLS, i + 2 * COLS);
  }
  const groups: Group[] = [];
  const seen = new Array<boolean>(CELLS).fill(false);
  for (let i = 0; i < CELLS; i++) {
    if (!hit[i] || seen[i]) continue;
    const { type } = board[i];
    const cells = [i];
    seen[i] = true;
    for (let k = 0; k < cells.length; k++) {
      const at = cells[k];
      const near = [
        colOf(at) > 0 ? at - 1 : -1,
        colOf(at) < COLS - 1 ? at + 1 : -1,
        at - COLS,
        at + COLS,
      ];
      for (const n of near) {
        if (n < 0 || n >= CELLS || seen[n] || !hit[n] || board[n].type !== type) continue;
        seen[n] = true;
        cells.push(n);
      }
    }
    const weather = cells.filter((c) => board[c].mark === 'weather').length;
    const plus = cells.filter((c) => board[c].plus).length;
    groups.push({ type, count: cells.length, cells, ...(weather && { weather }), ...(plus && { plus }) });
  }
  return groups;
}

function dropOrb(rng: Rng, rule: DropRule): Orb {
  const forced = rule.up.find((u) => rng() * 100 < u.pct);
  const type = forced?.type ?? pick(rng, ORB_TYPES);
  return rule.plus.includes(type) ? { type, plus: true } : { type };
}

export function collapse(
  board: Board,
  removed: Iterable<number>,
  rng: Rng,
  rule = NO_RULE,
): Pick<ResolveStep, 'board' | 'fallFrom'> {
  const gone = new Set(removed);
  const next = new Array<Orb>(CELLS);
  const fallFrom = new Array<number>(CELLS);
  for (let c = 0; c < COLS; c++) {
    let to = ROWS - 1;
    for (let r = ROWS - 1; r >= 0; r--) {
      const at = r * COLS + c;
      if (gone.has(at)) continue;
      next[to * COLS + c] = board[at];
      fallFrom[to * COLS + c] = r;
      to--;
    }
    const missing = to + 1;
    for (let r = to; r >= 0; r--) {
      next[r * COLS + c] = dropOrb(rng, rule);
      fallFrom[r * COLS + c] = r - missing;
    }
  }
  return { board: next, fallFrom };
}

/** 消除 → 掉落補珠 → 連鎖，直到盤面沒有組合 */
export function resolveBoard(board: Board, rng: Rng, rule = NO_RULE): ResolveStep[] {
  const steps: ResolveStep[] = [];
  let current = board;
  for (;;) {
    const groups = findGroups(current);
    if (groups.length === 0) return steps;
    const left = current.slice();
    const removed = groups.flatMap((g) => {
      if (g.count < BIG_GROUP) return g.cells;
      const keep = Math.max(...g.cells);
      left[keep] = { type: g.type, plus: true };
      return g.cells.filter((c) => c !== keep);
    });
    const fall = collapse(left, removed, rng, rule);
    steps.push({ groups, ...fall });
    current = fall.board;
  }
}
