import { describe, expect, it } from 'vitest';
import { ATTRS } from '../core/board';
import { COUNTERS } from '../core/enemySkills';
import { assignSlot, EMPTY_FILTER, filterCards } from '../core/cards';
import { ACTIVE_TYPES, LEADER_TYPES, SERIES, describeActive, describeLeader } from '../core/skills';
import { CARDS } from './cards';

describe('cards.json', () => {
  it('150 隻，id 與名稱不重複', () => {
    expect(CARDS).toHaveLength(150);
    expect(new Set(CARDS.map((c) => c.id)).size).toBe(150);
    expect(new Set(CARDS.map((c) => c.name)).size).toBe(150);
  });

  it('每系列每屬性 10 隻：3★×4、4★×4、5★×2', () => {
    for (const s of SERIES)
      for (const a of ATTRS) {
        const list = CARDS.filter((c) => c.series === s && c.attr === a);
        expect([3, 4, 5].map((r) => list.filter((c) => c.rarity === r).length)).toEqual([4, 4, 2]);
      }
  });

  it('所有技能模板都有角色使用且有說明', () => {
    expect(new Set(CARDS.map((c) => c.activeSkill.type)).size).toBe(ACTIVE_TYPES.length);
    expect(new Set(CARDS.map((c) => c.leaderSkill.type)).size).toBe(LEADER_TYPES.length);
    for (const c of CARDS) {
      for (const text of [describeActive(c.activeSkill), describeLeader(c.leaderSkill)]) {
        expect(text).toBeTruthy();
        expect(text).not.toContain('undefined');
      }
    }
  });
});

describe('反制', () => {
  it('每種敵人技能的反制主動技都有角色持有', () => {
    for (const list of Object.values(COUNTERS))
      for (const type of list) expect(CARDS.some((c) => c.activeSkill.type === type)).toBe(true);
  });
});

describe('篩選與配隊', () => {
  it('同類別為或，跨類別為且', () => {
    expect(filterCards(CARDS, EMPTY_FILTER)).toHaveLength(150);
    expect(filterCards(CARDS, { ...EMPTY_FILTER, attrs: ['fire', 'water'], rarities: [5] })).toHaveLength(12);
    const heal = filterCards(CARDS, { ...EMPTY_FILTER, active: 'heal' });
    expect(heal.length).toBeGreaterThan(0);
    expect(heal.every((c) => c.activeSkill.type === 'heal')).toBe(true);
  });

  it('前 5 格不重複會互換，第 6 格可與隊員相同', () => {
    const team = ['a', 'b', null, null, null, null];
    expect(assignSlot(team, 0, 'b')).toEqual(['b', 'a', null, null, null, null]);
    expect(assignSlot(team, 5, 'a')).toEqual(['a', 'b', null, null, null, 'a']);
    expect(assignSlot(team, 1, null)).toEqual(['a', null, null, null, null, null]);
  });
});
