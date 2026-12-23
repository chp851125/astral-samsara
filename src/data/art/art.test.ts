import { describe, expect, it } from 'vitest';
import { SERIES } from '../../core/skills';
import { CARDS } from '../cards';
import { ART, type ArtSpec } from './index';

const ALL = SERIES.flatMap((s) => ART[s]);
const RARITY = new Map(CARDS.map((c) => [c.id, c.rarity]));
const females = (list: ArtSpec[]) => list.filter((a) => a.gender === 'female').length;

/** 兩段文字的雙字組重疊率（0–1），用來抓只改幾個字的重複描述 */
function similarity(a: string, b: string): number {
  const grams = (s: string) => {
    const t = s.replace(/[，、。\s]/g, '');
    return new Set(Array.from({ length: Math.max(0, t.length - 1) }, (_, i) => t.slice(i, i + 2)));
  };
  const [x, y] = [grams(a), grams(b)];
  return (2 * [...x].filter((g) => y.has(g)).length) / (x.size + y.size);
}

describe('立繪資料', () => {
  it('150 筆齊全，系列與卡片一致，欄位皆有內容', () => {
    expect(ALL).toHaveLength(150);
    for (const s of SERIES)
      expect(ART[s].map((a) => a.id)).toEqual(CARDS.filter((c) => c.series === s).map((c) => c.id));
    for (const a of ALL) {
      expect(['female', 'male']).toContain(a.gender);
      expect(a.age).toBeGreaterThan(0);
      for (const k of ['face', 'hair', 'outfit', 'pose', 'camera', 'background', 'palette'] as const)
        expect(a[k]?.trim(), `${a.id} ${k}`).toBeTruthy();
    }
  });

  it('性別數量：總計、各系列、各星級', () => {
    expect([females(ALL), ALL.length - females(ALL)]).toEqual([83, 67]);
    expect(SERIES.map((s) => females(ART[s]))).toEqual([28, 27, 28]);
    expect([5, 4, 3].map((r) => females(ALL.filter((a) => RARITY.get(a.id) === r)))).toEqual([17, 33, 33]);
  });

  it('同系列相鄰 id 的髮型、服裝、姿勢、鏡頭、背景不重複', () => {
    for (const s of SERIES)
      ART[s].slice(1).forEach((b, i) => {
        const a = ART[s][i];
        for (const k of ['hair', 'outfit', 'pose', 'camera', 'background'] as const)
          expect(similarity(a[k], b[k]), `${a.id}/${b.id} ${k}`).toBeLessThan(0.6);
      });
  });

  it('星級構圖：5★ 仰角或透視且直視觀者，3★ 平視', () => {
    for (const a of ALL) {
      const r = RARITY.get(a.id);
      if (r === 5) {
        expect(a.camera, a.id).toMatch(/仰角|透視/);
        expect(a.pose, a.id).toContain('直視觀者');
      }
      if (r === 3) expect(a.camera, a.id).toContain('平視');
    }
  });
});
