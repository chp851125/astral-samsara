import { describe, expect, it } from 'vitest';
import {
  advantage,
  canUseSkill,
  createBattle as createWaves,
  dropRule,
  memberDamage,
  moveTime,
  orbMultiplier,
  playTurn as playTurnOn,
  startBattle,
  useSkill,
  type BattleState,
  type EnemySpec,
  type Fighter,
} from './battle';
import { ATTRS, createBoard, MOVE_MS, type Attr, type Board, type Group, type OrbType } from './board';
import { COUNTERS, describeEffect, EFFECT_TYPES, type EnemyEffect, type EnemySkill } from './enemySkills';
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
const enemy = (attr: Attr, maxHp = 1000, interval = 2, def = 0, skills: EnemySkill[] = []): EnemySpec => ({
  id: attr,
  name: attr,
  attr,
  maxHp,
  atk: 50,
  def,
  interval,
  skills,
});
const board = createBoard(createRng(1));
const createBattle = (team: Fighter[], enemies: EnemySpec[]) => createWaves(team, [enemies]);
const playTurn = (s: BattleState, groups: Group[], target: number, on: Board = board) =>
  playTurnOn(s, on, groups, target, createRng(3));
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

  it('強化珠每顆 +15%，心珠可兼具屬性', () => {
    expect(orbMultiplier([{ ...group('fire'), plus: 2 }], 'fire')).toBeCloseTo(1.3);
    expect(orbMultiplier([group('heart')], 'fire', 1, 50)).toBe(0.5);
  });
});

describe('playTurn', () => {
  it('只有對應屬性的隊員攻擊', () => {
    const s = createBattle([fighter('fire'), fighter('water')], [enemy('wind')]);
    const r = playTurn(s, [group('fire')], 0);
    expect(r.hits).toEqual([{ member: 0, enemy: 0, damage: 150, effect: 1.5, kind: 'hit' }]);
    expect(r.state.enemies[0].hp).toBe(850);
  });

  it('目標倒下後轉打下一個，全滅獲勝且死亡敵人不攻擊', () => {
    const s = createBattle([fighter('fire'), fighter('fire')], [enemy('fire', 80, 1), enemy('fire', 90, 1)]);
    const r = playTurn(s, [group('fire')], 1);
    expect(r.hits.map((h) => h.enemy)).toEqual([1, 0]);
    expect(r.strikes).toEqual([]);
    expect(r.state.outcome).toBe('win');
  });

  it('敵人全滅後其餘隊員仍計算傷害，並可統計各隊員總傷害', () => {
    const s = createBattle([fighter('fire'), fighter('water'), fighter('fire', { atk: 300 })], [enemy('fire', 50)]);
    const r = playTurn(s, [group('fire')], 0);
    expect(memberDamage(r.hits, 3)).toEqual([100, null, 300]);
    expect(r.mid.enemies[0].hp).toBe(0);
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

describe('神魔式機制', () => {
  const lead = (leaderSkill: LeaderSkill) => [fighter('fire', { leaderSkill }), fighter('water')];

  it('相連 5 顆以上攻擊全體', () => {
    const s = createBattle([fighter('fire')], [enemy('fire'), enemy('fire')]);
    expect(playTurn(s, [group('fire', 4)], 1).hits.map((h) => h.enemy)).toEqual([1]);
    expect(playTurn(s, [group('fire', 5)], 1).hits.map((h) => h.enemy)).toEqual([0, 1]);
  });

  it('連珠、心珠兼具、延長轉珠與補珠類隊長技，封印時失效', () => {
    const big = createBattle(lead({ type: 'bigGroup', count: 4, mult: 2 }), [enemy('fire')]);
    expect(playTurn(big, [group('fire')], 0).leaderMult).toBe(1);
    expect(playTurn(big, [group('fire', 4)], 0)).toMatchObject({ leaderMult: 2, hits: [{ damage: 250 }] });
    const heart = createBattle(lead({ type: 'heartAs', attr: 'fire', pct: 50, mult: 2 }), [enemy('fire')]);
    expect(playTurn(heart, [group('heart')], 0).hits).toMatchObject([{ member: 0, damage: 100 }]);
    expect(moveTime(createBattle(lead({ type: 'moveTime', sec: 2, mult: 1 }), []))).toBe(MOVE_MS + 2000);

    const drop = createBattle(lead({ type: 'dropUp', attr: 'fire', pct: 15, mult: 1 }), []);
    expect(dropRule(drop).up).toEqual([{ type: 'fire', pct: 15 }]);
    const sealed: BattleState = { ...drop, binds: [{ effect: { type: 'sealLeader', turns: 2 }, left: 2 }] };
    expect(dropRule(sealed).up).toEqual([]);
    expect(dropRule(createBattle(lead({ type: 'plusOrb', attr: 'fire', mult: 1 }), [])).plus).toEqual(['fire']);
  });

  it('不屈意志在血量足夠時保留 1 點，第二擊仍會倒下', () => {
    const team = lead({ type: 'endure', pct: 50, mult: 1 });
    const strong = { ...enemy('fire', 1000, 1), atk: 9999 };
    expect(playTurn(createBattle(team, [strong]), [], 0).state).toMatchObject({ hp: 1, outcome: 'ongoing' });
    expect(playTurn({ ...createBattle(team, [strong]), hp: 50 }, [], 0).state.outcome).toBe('lose');
    expect(playTurn(createBattle(team, [strong, strong]), [], 0).state.outcome).toBe('lose');
  });

  it('強化珠、強化轉色、重力、自由轉珠', () => {
    const made = cast({ type: 'enhance', cd: 0, attr: 'fire' }).board;
    expect(made.every((o) => !!o.plus === (o.type === 'fire' || o.type === 'heart'))).toBe(true);
    const conv = cast({ type: 'convert', cd: 0, from: 'heart', to: 'fire', plus: true }).board;
    expect(conv.filter((o) => o.plus)).toHaveLength(board.filter((o) => o.type === 'heart').length);
    expect(cast({ type: 'gravity', cd: 0, pct: 30 }).state.enemies[0].hp).toBe(700);
    expect(moveTime(cast({ type: 'freeMove', cd: 0, sec: 8 }).state)).toBe(8000);
  });

  it('全隊增傷、心珠兼具與吸血', () => {
    const rally = cast({ type: 'rally', cd: 0, mult: 1.5, turns: 1 }).state;
    expect(playTurn(rally, [group('fire')], 0).hits[0].damage).toBe(150);
    const heart = cast({ type: 'heartAs', cd: 0, attr: 'fire', pct: 100, turns: 1 }).state;
    expect(playTurn(heart, [group('heart')], 0).hits[0].damage).toBe(100);
    const drain = cast({ type: 'drain', cd: 0, pct: 10, turns: 1 }, { hp: 50 }).state;
    expect(playTurn(drain, [group('fire')], 0)).toMatchObject({ heal: 10, state: { hp: 60 } });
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
    expect(r.state.buffs).toEqual([]);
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

describe('敵人技能', () => {
  const act = (effect: EnemyEffect): EnemySkill => ({ trigger: { on: 'action' }, effect });
  const pre = (effect: EnemyEffect): EnemySkill => ({ trigger: { on: 'preempt' }, effect });
  const foe = (...skills: EnemySkill[]) => enemy('fire', 1000, 9, 0, skills);
  const team = (skill?: ActiveSkill) => [fighter('fire', skill && { activeSkill: skill })];
  const begin = (foes: EnemySpec[], skill?: ActiveSkill) => startBattle(team(skill), [foes], createRng(5));
  const marks = (b: Board, mark: string) => b.filter((o) => o.mark === mark).length;

  it('先制、行動、低血量、死亡各自觸發，一次性技能只觸發一次', () => {
    const resetCd: EnemyEffect = { type: 'resetCd' };
    const a = begin([foe(pre(resetCd))]);
    expect(a.casts).toHaveLength(1);
    expect(playTurn(a.state, [], 0).casts).toHaveLength(0);

    const b = begin([enemy('fire', 1000, 2, 0, [act(resetCd)])]);
    const b1 = playTurn(b.state, [], 0);
    expect([b1.casts.length, playTurn(b1.state, [], 0).casts.length]).toEqual([0, 1]);

    const c = begin([foe({ trigger: { on: 'hpBelow', pct: 95 }, effect: resetCd })]);
    const c1 = playTurn(c.state, [group('fire')], 0);
    expect([c1.casts.length, playTurn(c1.state, [], 0).casts.length]).toEqual([1, 0]);

    const d = begin([enemy('fire', 50, 9, 0, [{ trigger: { on: 'death' }, effect: resetCd }]), foe()]);
    const d1 = playTurn(d.state, [group('fire')], 0);
    expect([d1.casts.length, playTurn(d1.state, [], 1).casts.length]).toEqual([1, 0]);
  });

  it('鎖珠、毒珠、風化、換色、黑幕；淨化可清除', () => {
    const { state, board: b } = begin(
      [
        foe(
          pre({ type: 'lock', count: 3 }),
          pre({ type: 'poisonOrb', count: 4 }),
          pre({ type: 'weather', count: 2 }),
          pre({ type: 'recolor', to: 'light', count: 30 }),
          pre({ type: 'veil', count: 10, turns: 2 }),
        ),
      ],
      { type: 'purify', cd: 0, heal: 0 },
    );
    expect([marks(b, 'lock'), marks(b, 'poison'), marks(b, 'weather')]).toEqual([3, 4, 2]);
    expect(b.every((o) => o.type === 'light')).toBe(true);
    expect(state.veil!.cells).toHaveLength(10);
    const clean = useSkill(state, b, 0, createRng(1));
    expect(clean.board.some((o) => o.mark)).toBe(false);
    expect(clean.state.veil).toBeNull();
    expect(playTurn(playTurn(state, [], 0, clean.board).state, [], 0, clean.board).state.veil).toBeNull();
  });

  it('殘留毒珠與消除風化珠扣血', () => {
    const s = createBattle([fighter('fire', { hp: 1000 })], [foe()]);
    const poisoned = board.map((o, i) => (i < 5 ? { ...o, mark: 'poison' as const } : o));
    expect(playTurn(s, [], 0, poisoned).selfDamage).toBe(100);
    expect(playTurn(s, [{ ...group('fire'), weather: 2 }], 0).state.hp).toBe(940);
  });

  it('屬性盾與連擊盾未達條件時擋下，直接傷害可穿透', () => {
    const shield = begin([foe(pre({ type: 'attrShield', attr: 'water', turns: 3 }))]).state;
    expect(playTurn(shield, [group('fire')], 0).hits[0]).toMatchObject({ kind: 'block', damage: 0 });
    expect(playTurn(shield, [group('fire'), group('water')], 0).hits[0].kind).toBe('hit');
    const combo = begin([foe(pre({ type: 'comboShield', combo: 2, turns: 3 }))], { type: 'burst', cd: 0, attr: 'fire', mult: 1 }).state;
    expect(playTurn(combo, [group('fire')], 0).hits[0].kind).toBe('block');
    expect(playTurn(combo, [group('fire'), group('dark')], 0).hits[0].kind).toBe('hit');
    expect(useSkill(combo, board, 0, createRng(1)).hits[0].kind).toBe('hit');
  });

  it('吸收轉為回復，根性保留 1 點一次，高防禦減傷', () => {
    const drain = begin([foe(pre({ type: 'absorbAttr', attr: 'fire', turns: 3 }))]).state;
    drain.enemies[0].hp = 500;
    expect(playTurn(drain, [group('fire')], 0).state.enemies[0].hp).toBe(600);
    const cap = begin([foe(pre({ type: 'absorbDamage', limit: 120, turns: 3 }))]).state;
    expect(playTurn(cap, [group('fire')], 0).hits[0].kind).toBe('hit');
    expect(playTurn(cap, [group('fire', 5)], 0).hits[0].kind).toBe('absorb');

    const tough = begin([enemy('fire', 50, 9, 0, [pre({ type: 'endure', turns: 99 })])]).state;
    const once = playTurn(tough, [group('fire')], 0).state;
    expect([once.enemies[0].hp, once.outcome]).toEqual([1, 'ongoing']);
    expect(playTurn(once, [group('fire')], 0).state.outcome).toBe('win');

    const hard = begin([foe(pre({ type: 'highDef', def: 60, turns: 3 }))]).state;
    expect(playTurn(hard, [group('fire')], 0).hits[0].damage).toBe(40);
  });

  it('破盾移除防禦狀態', () => {
    const { state } = begin(
      [foe(pre({ type: 'attrShield', attr: 'water', turns: 9 }), pre({ type: 'endure', turns: 99 }), pre({ type: 'absorbAttr', attr: 'fire', turns: 9 }))],
      { type: 'shatter', cd: 0, mult: 2 },
    );
    const r = useSkill(state, board, 0, createRng(1));
    expect(r.state.enemies[0].guards).toEqual([]);
    expect(r.state.enemies[0].hp).toBe(800);
  });

  it('封技、封隊長、縮短時間、重置 CD；解封可在封技中使用', () => {
    const foes = [
      foe(pre({ type: 'sealActive', turns: 2 }), pre({ type: 'sealLeader', turns: 2 }), pre({ type: 'shortTime', sec: 1.5, turns: 2 })),
    ];
    const lead = { leaderSkill: { type: 'attrAtk', attr: 'fire', mult: 2 } as LeaderSkill };
    const squad = [fighter('fire', lead), fighter('water', { activeSkill: { type: 'unseal', cd: 0, charge: 2 } }), fighter('water', { activeSkill: { type: 'heal', cd: 5, pct: 1 } })];
    const { state } = startBattle(squad, [foes], createRng(1));
    expect([canUseSkill(state, 0), canUseSkill(state, 1), moveTime(state)]).toEqual([false, true, 3500]);
    expect(playTurn(state, [group('fire')], 0).hits[0].damage).toBe(100);
    const free = useSkill(state, board, 1, createRng(1)).state;
    expect([canUseSkill(free, 0), free.cooldowns[2]]).toEqual([true, 3]);
    expect(playTurn(free, [group('fire')], 0).hits[0].damage).toBe(200);
    const later = playTurn(playTurn(state, [], 0).state, [], 0).state;
    expect(later.binds).toEqual([]);

    const reset = begin([enemy('fire', 1000, 1, 0, [act({ type: 'resetCd' })])], { type: 'heal', cd: 4, pct: 1 }).state;
    expect(playTurn(reset, [], 0).state.cooldowns).toEqual([4]);
  });

  it('重擊取代普通攻擊，多個行動技能輪流使用', () => {
    const { state } = begin([enemy('fire', 1000, 1, 0, [act({ type: 'heavy', mult: 1.2 }), act({ type: 'lock', count: 1 })])]);
    const one = playTurn(state, [], 0);
    expect(one.strikes).toEqual([{ enemy: 0, damage: 60 }]);
    const two = playTurn({ ...one.state, hp: 100 }, [], 0);
    expect([two.strikes[0].damage, two.casts[0].effect.type, marks(two.board, 'lock')]).toEqual([50, 'lock', 1]);
  });

  it('清空一波後進入下一波並觸發先制，血量與 CD 延續', () => {
    const squad = [fighter('fire', { activeSkill: { type: 'heal', cd: 5, pct: 1 } })];
    const s = createWaves(squad, [[enemy('fire', 50)], [enemy('dark', 50, 2, 0, [pre({ type: 'lock', count: 2 })])]], { hp: 70, cooldowns: [3] });
    const r = playTurn(s, [group('fire')], 0);
    expect(r.state).toMatchObject({ wave: 1, hp: 70, cooldowns: [2], outcome: 'ongoing' });
    expect(r.mid.enemies[0].hp).toBe(0);
    expect([r.state.enemies[0].name, r.state.enemies[0].countdown, marks(r.board, 'lock')]).toEqual(['dark', 2, 2]);
    expect(playTurn(r.state, [group('fire')], 0).state.outcome).toBe('win');
  });

  it('每種敵人技能都有反制與說明', () => {
    for (const t of EFFECT_TYPES) expect(COUNTERS[t].length).toBeGreaterThan(0);
    expect(ATTRS.map((attr) => describeEffect({ type: 'attrShield', attr, turns: 3 }))).not.toContain(undefined);
  });
});
