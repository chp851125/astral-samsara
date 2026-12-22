import type { Attr, Group } from './board';

export interface Fighter {
  id: string;
  name: string;
  attr: Attr;
  hp: number;
  atk: number;
  rcv: number;
}
export interface Enemy {
  name: string;
  attr: Attr;
  hp: number;
  maxHp: number;
  atk: number;
  /** 剩餘幾回合後攻擊 */
  countdown: number;
  interval: number;
}
export type Outcome = 'ongoing' | 'win' | 'lose';
export interface BattleState {
  team: Fighter[];
  hp: number;
  maxHp: number;
  enemies: Enemy[];
  turn: number;
  outcome: Outcome;
}
export interface Hit {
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

const BEATS: Record<Attr, Attr> = { fire: 'wind', wind: 'water', water: 'fire', light: 'dark', dark: 'light' };

export function advantage(from: Attr, to: Attr): number {
  if (BEATS[from] === to) return 1.5;
  if (BEATS[to] === from) return 0.5;
  return 1;
}

/** 單一屬性（或心珠）的總倍率；沒有消除該屬性時為 0 */
export function orbMultiplier(groups: Group[], type: Group['type']): number {
  const base = groups.filter((g) => g.type === type).reduce((sum, g) => sum + 1 + 0.25 * (g.count - 3), 0);
  return base * (1 + 0.25 * (groups.length - 1));
}

export function createBattle(team: Fighter[], enemies: Omit<Enemy, 'hp' | 'countdown'>[]): BattleState {
  const maxHp = team.reduce((sum, f) => sum + f.hp, 0);
  return {
    team,
    hp: maxHp,
    maxHp,
    enemies: enemies.map((e) => ({ ...e, hp: e.maxHp, countdown: e.interval })),
    turn: 1,
    outcome: 'ongoing',
  };
}

/** 指定目標已倒下時，改打第一個存活的敵人；全滅時為 -1 */
export function pickTarget(enemies: Enemy[], wanted: number): number {
  return enemies[wanted]?.hp > 0 ? wanted : enemies.findIndex((e) => e.hp > 0);
}

export function playTurn(state: BattleState, groups: Group[], target: number): TurnResult {
  if (state.outcome !== 'ongoing') return { state, heal: 0, hits: [], strikes: [] };
  const enemies = state.enemies.map((e) => ({ ...e }));
  const rcv = state.team.reduce((sum, f) => sum + f.rcv, 0);
  const heal = Math.min(state.maxHp - state.hp, Math.round(rcv * orbMultiplier(groups, 'heart')));
  let hp = state.hp + heal;

  const hits: Hit[] = [];
  state.team.forEach((f, member) => {
    const power = f.atk * orbMultiplier(groups, f.attr);
    const at = pickTarget(enemies, target);
    if (power <= 0 || at < 0) return;
    const effect = advantage(f.attr, enemies[at].attr);
    const damage = Math.max(1, Math.round(power * effect));
    enemies[at].hp = Math.max(0, enemies[at].hp - damage);
    hits.push({ member, enemy: at, damage, effect });
  });

  const strikes: TurnResult['strikes'] = [];
  enemies.forEach((e, enemy) => {
    if (e.hp <= 0 || --e.countdown > 0) return;
    e.countdown = e.interval;
    strikes.push({ enemy, damage: e.atk });
    hp = Math.max(0, hp - e.atk);
  });

  const outcome: Outcome = enemies.every((e) => e.hp <= 0) ? 'win' : hp <= 0 ? 'lose' : 'ongoing';
  return { state: { ...state, hp, enemies, turn: state.turn + 1, outcome }, heal, hits, strikes };
}
