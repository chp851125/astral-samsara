import { describe, expect, it } from 'vitest';
import { CELLS, collapse, COLS, createBoard, findGroups, resolveBoard, swap, type Board, type OrbType } from './board';
import { createRng } from './rng';

const KEY: Record<string, OrbType> = { F: 'fire', W: 'water', I: 'wind', L: 'light', D: 'dark', H: 'heart' };
const parse = (...rows: string[]): Board => [...rows.join('')].map((k) => ({ type: KEY[k] }));

describe('createBoard', () => {
  it('開局沒有現成組合', () => {
    for (let seed = 0; seed < 500; seed++) {
      const board = createBoard(createRng(seed));
      expect(board).toHaveLength(CELLS);
      expect(findGroups(board)).toEqual([]);
    }
  });
});

describe('findGroups', () => {
  it('兩顆不消除，三顆消除', () => {
    const board = parse('FFWWWI', 'WIFLDH', 'IWLFHD', 'WIFLDH', 'IWLFHD');
    expect(findGroups(board)).toEqual([{ type: 'water', count: 3, cells: [2, 3, 4] }]);
  });

  it('L 形相連同色算 1 組', () => {
    const board = parse('FFFWIL', 'FWILDH', 'FIWDHL', 'WLDIWH', 'IWLHDI');
    const groups = findGroups(board);
    expect(groups).toHaveLength(1);
    expect(groups[0].count).toBe(5);
  });

  it('同色不相連算不同組，且不跨越左右邊界', () => {
    const board = parse('WILFFF', 'FFFWIL', 'WILDHW', 'ILDHWI', 'LDHWIL');
    expect(findGroups(board).map((g) => [g.type, g.count])).toEqual([
      ['fire', 3],
      ['fire', 3],
    ]);
  });

  it('相鄰但未連成三顆的同色珠不列入', () => {
    const board = parse('FFFWIL', 'FWILDH', 'WIWDHL', 'ILDIWH', 'IWLHDI');
    expect(findGroups(board)[0].cells).toEqual([0, 1, 2]);
  });
});

describe('resolveBoard', () => {
  it('掉落後連鎖', () => {
    // 消掉第 1 欄的三顆水後，火珠落下與左右連成一排
    const board = parse('LFDIHL', 'IWLDIH', 'DWILHD', 'FWFHLI', 'HLDIDL');
    const steps = resolveBoard(board, createRng(1));
    expect(steps[0].groups).toEqual([{ type: 'water', count: 3, cells: [7, 13, 19] }]);
    expect(steps[0].fallFrom[3 * COLS + 1]).toBe(0);
    expect(steps[1].groups.some((g) => g.type === 'fire' && g.count >= 3)).toBe(true);
  });

  it('相連 5 顆以上留下 1 顆強化珠，3 顆則不留', () => {
    const step = (...rows: string[]) => resolveBoard(parse(...rows), createRng(1))[0];
    const big = step('WILDHW', 'ILDHWI', 'LDHWIL', 'DHWILD', 'FFFFFW');
    expect(big.groups[0].count).toBe(5);
    expect(big.board[28]).toEqual({ type: 'fire', plus: true });
    expect(big.board.filter((o) => o.plus)).toHaveLength(1);
    expect(step('WILDHW', 'ILDHWI', 'LDHWIL', 'DHWILD', 'FFFWID').board.some((o) => o.plus)).toBe(false);
  });

  it('補珠規則：掉落率與必為強化珠', () => {
    const start = parse('WILDHW', 'ILDHWI', 'LDHWIL', 'DHWILD', 'FFFWID');
    const first = collapse(start, [24, 25, 26], createRng(1), { up: [{ type: 'dark', pct: 100 }], plus: ['dark'] });
    expect(first.board.slice(0, 3)).toEqual(Array(3).fill({ type: 'dark', plus: true }));
  });

  it('結束時盤面填滿且無組合，相同 seed 結果相同', () => {
    for (let seed = 0; seed < 200; seed++) {
      const start = swap(swap(createBoard(createRng(seed)), 8, 9), 9, 15);
      const steps = resolveBoard(start, createRng(seed));
      expect(resolveBoard(start, createRng(seed))).toEqual(steps);
      const last = steps.at(-1)?.board ?? start;
      expect(last.filter(Boolean)).toHaveLength(CELLS);
      expect(findGroups(last)).toEqual([]);
    }
  });
});
