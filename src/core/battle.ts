import { ATTRS, CELLS, createBoard, MOVE_MS, type Attr, type Board, type Group } from './board';
import type { Card } from './cards';
import { pick, type Rng } from './rng';
import { leaderAtk, leaderHp, leaderRcv, leaderTaken, type ActiveSkill, type LeaderContext } from './skills';

export type Fighter = Card;
export interface Enemy {
  name: string;
  attr: Attr;
  hp: number;
  maxHp: number;
  atk: number;
  def: number;
  /** 剩餘幾回合後攻擊 */
  countdown: number;
  interval: number;
}
export type EnemySpec = Omit<Enemy, 'hp' | 'countdown'>;
export type Outcome = 'ongoing' | 'win' | 'lose';

type Lasting = Extract<ActiveSkill, { type: 'boost' | 'comboUp' | 'poison' | 'reduce' | 'breakDef' | 'moveTime' }>;
export interface Effect {
  skill: Lasting;
  left: number;
  /** 持續傷害每回合的數值 */
  power: number;
}
export interface BattleState {
  team: Fighter[];
  hp: number;
  maxHp: number;
  enemies: Enemy[];
  /** 各隊員主動技剩餘 CD */
  cooldowns: number[];
  effects: Effect[];
  turn: number;
  outcome: Outcome;
}
export interface Hit {
  /** 出手的隊員；持續傷害為 -1 */
  member: number;
  enemy: number;
  damage: number;
  effect: number;
}
export interface TurnResult {
  state: BattleState;
  heal: number;
  hits: Hit[];
  /** 敵方回合：攻擊的敵人與傷害 */
  strikes: { enemy: number; damage: number }[];
}
export interface SkillResult {
  state: BattleState;
  board: Board;
  hits: Hit[];
}

const BEATS: Record<Attr, Attr> = { fire: 'wind', wind: 'water', water: 'fire', light: 'dark', dark: 'light' };

export function advantage(from: Attr, to: Attr): number {
  if (BEATS[from] === to) return 1.5;
  if (BEATS[to] === from) return 0.5;
  return 1;
}

/** 單一屬性（或心珠）的總倍率；沒有消除該屬性時為 0 */
export function orbMultiplier(groups: Group[], type: Group['type'], combo = groups.length): number {
  const base = groups.filter((g) => g.type === type).reduce((sum, g) => sum + 1 + 0.25 * (g.count - 3), 0);
  return base * (1 + 0.25 * (combo - 1));
}

const leadersOf = (team: Fighter[]) => [team[0], team[team.length - 1]].map((c) => c.leaderSkill);
const product = (list: number[]) => list.reduce((a, b) => a * b, 1);
const lasting = <T extends Lasting['type']>(s: BattleState, type: T) =>
  s.effects.map((e) => e.skill).filter((k): k is Extract<Lasting, { type: T }> => k.type === type);

export function createBattle(team: Fighter[], enemies: EnemySpec[]): BattleState {
  const leaders = leadersOf(team);
  const maxHp = Math.round(team.reduce((sum, f) => sum + f.hp * product(leaders.map((l) => leaderHp(l, f))), 0));
  return {
    team,
    hp: maxHp,
    maxHp,
    enemies: enemies.map((e) => ({ ...e, hp: e.maxHp, countdown: e.interval })),
    cooldowns: team.map((f) => f.activeSkill.cd),
    effects: [],
    turn: 1,
    outcome: 'ongoing',
  };
}

/** 指定目標已倒下時，改打第一個存活的敵人；全滅時為 -1 */
export function pickTarget(enemies: Enemy[], wanted: number): number {
  return enemies[wanted]?.hp > 0 ? wanted : enemies.findIndex((e) => e.hp > 0);
}

export const moveTime = (s: BattleState) =>
  MOVE_MS + lasting(s, 'moveTime').reduce((sum, k) => sum + k.sec * 1000, 0);
export const comboBonus = (s: BattleState) => lasting(s, 'comboUp').reduce((sum, k) => sum + k.add, 0);

const allDead = (enemies: Enemy[]) => enemies.every((e) => e.hp <= 0);

/** 直接扣除敵人血量並回傳命中紀錄；enemies 會被修改 */
function strike(s: BattleState, enemies: Enemy[], member: number, attr: Attr, at: number, power: number): Hit {
  const foe = enemies[at];
  const effect = advantage(attr, foe.attr);
  const def = foe.def * product(lasting(s, 'breakDef').map((k) => 1 - k.pct / 100));
  const damage = Math.max(1, Math.round(power * effect - def));
  foe.hp = Math.max(0, foe.hp - damage);
  return { member, enemy: at, damage, effect };
}

export function playTurn(state: BattleState, groups: Group[], target: number): TurnResult {
  if (state.outcome !== 'ongoing') return { state, heal: 0, hits: [], strikes: [] };
  const { team } = state;
  const leaders = leadersOf(team);
  const enemies = state.enemies.map((e) => ({ ...e }));
  const combo = groups.length ? groups.length + comboBonus(state) : 0;
  const ctx: LeaderContext = {
    combo,
    hpRatio: state.hp / state.maxHp,
    kinds: ATTRS.filter((a) => groups.some((g) => g.type === a)).length,
  };

  const rcv = team.reduce((sum, f) => sum + f.rcv, 0) * product(leaders.map(leaderRcv));
  const heal = Math.min(state.maxHp - state.hp, Math.round(rcv * orbMultiplier(groups, 'heart', combo)));
  let hp = state.hp + heal;

  const hits: Hit[] = [];
  team.forEach((f, member) => {
    const power =
      f.atk *
      orbMultiplier(groups, f.attr, combo) *
      product(leaders.map((l) => leaderAtk(l, f, ctx))) *
      product(lasting(state, 'boost').map((k) => (k.attr === f.attr ? k.mult : 1)));
    const at = pickTarget(enemies, target);
    if (power <= 0 || at < 0) return;
    hits.push(strike(state, enemies, member, f.attr, at, power));
  });
  for (const { skill, power } of state.effects) {
    if (skill.type !== 'poison') continue;
    enemies.forEach((e, enemy) => {
      if (e.hp <= 0) return;
      e.hp = Math.max(0, e.hp - power);
      hits.push({ member: -1, enemy, damage: power, effect: 1 });
    });
  }

  const taken = product([...leaders.map(leaderTaken), ...lasting(state, 'reduce').map((k) => 1 - k.pct / 100)]);
  const strikes: TurnResult['strikes'] = [];
  enemies.forEach((e, enemy) => {
    if (e.hp <= 0 || --e.countdown > 0) return;
    e.countdown = e.interval;
    const damage = Math.round(e.atk * taken);
    strikes.push({ enemy, damage });
    hp = Math.max(0, hp - damage);
  });

  const next: BattleState = {
    ...state,
    hp,
    enemies,
    cooldowns: state.cooldowns.map((c) => Math.max(0, c - 1)),
    effects: state.effects.map((e) => ({ ...e, left: e.left - 1 })).filter((e) => e.left > 0),
    turn: state.turn + 1,
    outcome: allDead(enemies) ? 'win' : hp <= 0 ? 'lose' : 'ongoing',
  };
  return { state: next, heal, hits, strikes };
}

export const canUseSkill = (s: BattleState, member: number) => s.outcome === 'ongoing' && s.cooldowns[member] === 0;

export function useSkill(state: BattleState, board: Board, member: number, rng: Rng): SkillResult {
  if (!canUseSkill(state, member)) return { state, board, hits: [] };
  const who = state.team[member];
  const skill = who.activeSkill;
  const next: BattleState = {
    ...state,
    enemies: state.enemies.map((e) => ({ ...e })),
    cooldowns: state.cooldowns.map((c, i) => (i === member ? skill.cd : c)),
  };
  const hits: Hit[] = [];
  let nextBoard = board;

  switch (skill.type) {
    case 'convert':
      nextBoard = board.map((o) => (o.type === skill.from ? { ...o, type: skill.to } : o));
      break;
    case 'create': {
      nextBoard = board.slice();
      for (let n = 0; n < skill.count; n++) {
        const rest = Array.from({ length: CELLS }, (_, i) => i).filter((i) => nextBoard[i].type !== skill.to);
        if (rest.length === 0) break;
        const at = pick(rng, rest);
        nextBoard[at] = { ...nextBoard[at], type: skill.to };
      }
      break;
    }
    case 'reshuffle':
      nextBoard = createBoard(rng);
      break;
    case 'heal':
      next.hp = Math.min(state.maxHp, state.hp + Math.round((state.maxHp * skill.pct) / 100));
      break;
    case 'delay':
      next.enemies.forEach((e) => (e.countdown += skill.turns));
      break;
    case 'burst':
      next.enemies.forEach((e, at) => {
        if (e.hp > 0) hits.push(strike(state, next.enemies, member, skill.attr, at, who.atk * skill.mult));
      });
      if (allDead(next.enemies)) next.outcome = 'win';
      break;
    default: {
      // 同類效果以新的取代；增傷則以屬性區分
      const same = (e: Effect) =>
        e.skill.type === skill.type && !(e.skill.type === 'boost' && skill.type === 'boost' && e.skill.attr !== skill.attr);
      const power = skill.type === 'poison' ? Math.round(who.atk * skill.mult) : 0;
      next.effects = [...state.effects.filter((e) => !same(e)), { skill, left: skill.turns, power }];
    }
  }
  return { state: next, board: nextBoard, hits };
}
