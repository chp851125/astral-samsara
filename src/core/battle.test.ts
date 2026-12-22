import { describe, expect, it } from 'vitest';
import { advantage, createBattle, moveTime, orbMultiplier, playTurn, useSkill, type BattleState, type Fighter } from './battle';
import { createBoard, MOVE_MS, type Attr, type Group, type OrbType } from './board';
import { createRng } from './rng';
import type { ActiveSkill, LeaderSkill } from './skills';

const group = (type: OrbType, count = 3): Group => ({ type, count, cells: [] });
/** 條件永遠不成立的隊長技 */
const NO_LEADER: LeaderSkill = { type: 'comboAtk', combo: 99, mult: 9 };
const fighter = (attr: Attr, over: Partial<Fighter> = {}): Fighter => ({
  id: attr,
  name: attr,
  series: 'astral',
  attr,
  rarity: 3,
  hp: 100,
  atk: 100,
  rcv: 10,
  leaderSkill: NO_LEADER,
  activeSkill: { type: 'heal', cd: 0, pct: 50 },
  ...over,
});
const enemy = (attr: Attr, maxHp = 1000, interval = 2, def = 0) => ({ name: attr, attr, maxHp, atk: 50, def, interval });
const board = createBoard(createRng(1));
const cast = (skill: ActiveSkill, s?: Partial<BattleState>, foes = [enemy('fire')]) =>
  useSkill({ ...createBattle([fighter('fire', { activeSkill: skill })], foes), ...s }, board, 0, createRng(2));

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

  it('防禦力扣減傷害，至少 1 點', () => {
    const hit = (def: number) =>
      playTurn(createBattle([fighter('fire')], [enemy('fire', 1000, 2, def)]), [group('fire')], 0).hits[0].damage;
    expect(hit(30)).toBe(70);
    expect(hit(500)).toBe(1);
  });
});

describe('隊長技', () => {
  it('第 1 與第 6 格同時生效', () => {
    const lead = fighter('fire', { leaderSkill: { type: 'attrAtk', attr: 'fire', mult: 2 } });
    const team = [lead, fighter('water'), fighter('water'), fighter('water'), fighter('water'), lead];
    const r = playTurn(createBattle(team, [enemy('fire')]), [group('fire')], 0);
    expect(r.hits.map((h) => h.damage)).toEqual([400, 400]);
  });

  it('生命倍率計入總血量，守護減傷', () => {
    const vital = fighter('fire', { leaderSkill: { type: 'attrVital', attr: 'fire', atk: 1, hp: 1.5 } });
    expect(createBattle([vital, fighter('water'), fighter('water')], []).maxHp).toBe(350);
    const guard = fighter('fire', { leaderSkill: { type: 'guard', pct: 20, rcv: 1 } });
    const r = playTurn(createBattle([guard, fighter('fire')], [enemy('fire', 1000, 1)]), [], 0);
    expect(r.strikes[0].damage).toBe(40);
  });

  it('血量與 combo 條件', () => {
    const low = fighter('fire', { leaderSkill: { type: 'hpLow', pct: 50, mult: 3 } });
    const s = createBattle([low, fighter('water')], [enemy('fire')]);
    expect(playTurn(s, [group('fire')], 0).hits[0].damage).toBe(100);
    expect(playTurn({ ...s, hp: 100 }, [group('fire')], 0).hits[0].damage).toBe(300);
    const chain = fighter('fire', { leaderSkill: { type: 'comboAtk', combo: 2, mult: 2 } });
    const c = createBattle([chain, fighter('water')], [enemy('fire')]);
    expect(playTurn(c, [group('fire'), group('dark')], 0).hits[0].damage).toBe(250);
  });
});

describe('主動技', () => {
  it('CD 未到不可用，每回合減 1，使用後重置', () => {
    const f = fighter('fire', { activeSkill: { type: 'heal', cd: 2, pct: 50 } });
    let s: BattleState = { ...createBattle([f], [enemy('fire', 9999, 9)]), hp: 10 };
    expect(useSkill(s, board, 0, createRng(1)).state).toBe(s);
    s = playTurn(playTurn(s, [], 0).state, [], 0).state;
    s = useSkill(s, board, 0, createRng(1)).state;
    expect([s.hp, s.cooldowns[0]]).toEqual([60, 2]);
  });

  it('轉珠類只改變盤面', () => {
    const conv = cast({ type: 'convert', cd: 0, from: 'heart', to: 'fire' }).board;
    expect(conv.some((o) => o.type === 'heart')).toBe(false);
    const before = board.filter((o) => o.type === 'fire').length;
    const made = cast({ type: 'create', cd: 0, to: 'fire', count: 4 }).board;
    expect(made.filter((o) => o.type === 'fire')).toHaveLength(before + 4);
    expect(cast({ type: 'reshuffle', cd: 0 }).board).not.toEqual(board);
  });

  it('增傷與連擊增幅持續指定回合', () => {
    let s = cast({ type: 'boost', cd: 0, attr: 'fire', mult: 2, turns: 1 }).state;
    const r = playTurn(s, [group('fire')], 0);
    expect(r.hits[0].damage).toBe(200);
    expect(r.state.effects).toEqual([]);
    s = cast({ type: 'comboUp', cd: 0, add: 4, turns: 2 }).state;
    expect(playTurn(s, [group('fire')], 0).hits[0].damage).toBe(200);
  });

  it('直接傷害可擊殺獲勝', () => {
    const r = cast({ type: 'burst', cd: 0, attr: 'fire', mult: 10 });
    expect([r.hits[0].damage, r.state.outcome]).toEqual([1000, 'win']);
  });

  it('持續傷害無視防禦，破防降低防禦', () => {
    const foes = [enemy('fire', 1000, 9, 50)];
    expect(playTurn(cast({ type: 'poison', cd: 0, mult: 2, turns: 2 }, {}, foes).state, [], 0).state.enemies[0].hp).toBe(800);
    const s = cast({ type: 'breakDef', cd: 0, pct: 100, turns: 1 }, {}, foes).state;
    expect(playTurn(s, [group('fire')], 0).hits[0].damage).toBe(100);
  });

  it('延遲、減傷、延長轉珠', () => {
    expect(cast({ type: 'delay', cd: 0, turns: 2 }).state.enemies[0].countdown).toBe(4);
    const s = cast({ type: 'reduce', cd: 0, pct: 50, turns: 1 }, {}, [enemy('fire', 1000, 1)]).state;
    expect(playTurn(s, [], 0).strikes[0].damage).toBe(25);
    expect(moveTime(cast({ type: 'moveTime', cd: 0, sec: 3, turns: 1 }).state)).toBe(MOVE_MS + 3000);
  });
});
