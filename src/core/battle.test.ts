import { describe, expect, it } from 'vitest';
import { advantage, createBattle, orbMultiplier, playTurn, type Fighter } from './battle';
import type { Attr, Group, OrbType } from './board';

const group = (type: OrbType, count = 3): Group => ({ type, count, cells: [] });
const fighter = (attr: Attr, atk = 100): Fighter => ({ id: attr, name: attr, attr, hp: 100, atk, rcv: 10 });
const enemy = (attr: Attr, maxHp = 1000, interval = 2) => ({ name: attr, attr, maxHp, atk: 50, interval });

describe('相剋', () => {
  it('火>風>水>火，光暗互剋', () => {
    expect(advantage('fire', 'wind')).toBe(1.5);
    expect(advantage('wind', 'water')).toBe(1.5);
    expect(advantage('water', 'fire')).toBe(1.5);
    expect(advantage('wind', 'fire')).toBe(0.5);
    expect(advantage('light', 'dark')).toBe(1.5);
    expect(advantage('dark', 'light')).toBe(1.5);
    expect(advantage('fire', 'light')).toBe(1);
    expect(advantage('fire', 'fire')).toBe(1);
  });
});

describe('倍率', () => {
  it('顆數與 combo 加成，同屬性各組加總', () => {
    expect(orbMultiplier([group('fire')], 'fire')).toBe(1);
    expect(orbMultiplier([group('fire', 5)], 'fire')).toBe(1.5);
    expect(orbMultiplier([group('fire'), group('fire', 4), group('water')], 'fire')).toBe(2.25 * 1.5);
    expect(orbMultiplier([group('fire')], 'water')).toBe(0);
  });
});

describe('playTurn', () => {
  it('只有對應屬性的隊員攻擊', () => {
    const s = createBattle([fighter('fire'), fighter('water')], [enemy('wind')]);
    const r = playTurn(s, [group('fire')], 0);
    expect(r.hits).toEqual([{ member: 0, enemy: 0, damage: 150, effect: 1.5 }]);
    expect(r.state.enemies[0].hp).toBe(850);
  });

  it('目標倒下後轉打下一個，全滅獲勝且死亡敵人不攻擊', () => {
    const s = createBattle([fighter('fire'), fighter('fire')], [enemy('fire', 80, 1), enemy('fire', 90, 1)]);
    const r = playTurn(s, [group('fire')], 1);
    expect(r.hits.map((h) => h.enemy)).toEqual([1, 0]);
    expect(r.strikes).toEqual([]);
    expect(r.state.outcome).toBe('win');
  });

  it('倒數歸零才攻擊並重置', () => {
    let s = createBattle([fighter('fire')], [enemy('fire', 1000, 2)]);
    s = playTurn(s, [], 0).state;
    expect([s.hp, s.enemies[0].countdown]).toEqual([100, 1]);
    s = playTurn(s, [], 0).state;
    expect([s.hp, s.enemies[0].countdown]).toEqual([50, 2]);
  });

  it('心珠回血不超過上限', () => {
    const s = { ...createBattle([fighter('fire'), fighter('water')], [enemy('fire')]), hp: 150 };
    expect(playTurn(s, [group('heart')], 0).heal).toBe(20);
    expect(playTurn({ ...s, hp: 195 }, [group('heart')], 0).state.hp).toBe(200);
  });

  it('隊伍血量歸零落敗，之後不再行動', () => {
    const s = { ...createBattle([fighter('fire')], [enemy('water', 1000, 1)]), hp: 30 };
    const { state } = playTurn(s, [], 0);
    expect([state.hp, state.outcome]).toEqual([0, 'lose']);
    expect(playTurn(state, [group('fire')], 0).state).toBe(state);
  });
});
