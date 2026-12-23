import { ATTRS, BIG_GROUP, CELLS, createBoard, MOVE_MS, type Attr, type Board, type DropRule, type Group, type OrbMark } from './board';
import type { Card } from './cards';
import {
  POISON_PCT,
  WEATHER_PCT,
  WHOLE_FIGHT,
  type EnemyEffect,
  type EnemySkill,
  type GuardEffect,
} from './enemySkills';
import { pick, randInt, type Rng } from './rng';
import { leaderAtk, leaderHp, leaderRcv, leaderTaken, type ActiveSkill, type LeaderContext } from './skills';

export type Fighter = Card;
export interface EnemySpec {
  /** 立繪檔名用 */
  id: string;
  name: string;
  attr: Attr;
  maxHp: number;
  atk: number;
  def: number;
  interval: number;
  boss?: boolean;
  skills: EnemySkill[];
}
export interface Enemy extends EnemySpec {
  hp: number;
  /** 剩餘幾回合後行動 */
  countdown: number;
  guards: { effect: GuardEffect; left: number }[];
  /** 已觸發過的一次性技能（skills 的索引） */
  fired: number[];
  /** 已行動次數，決定輪到哪個倒數技能 */
  acts: number;
}
export type Outcome = 'ongoing' | 'win' | 'lose';

type Lasting = Extract<ActiveSkill, { type: 'boost' | 'rally' | 'heartAs' | 'comboUp' | 'poison' | 'drain' | 'reduce' | 'breakDef' | 'moveTime' }>;
export interface Buff {
  skill: Lasting;
  left: number;
  /** 持續傷害每回合的數值 */
  power: number;
}
type BindEffect = Extract<EnemyEffect, { type: 'sealActive' | 'sealLeader' | 'shortTime' }>;
export interface BattleState {
  team: Fighter[];
  hp: number;
  maxHp: number;
  waves: EnemySpec[][];
  wave: number;
  enemies: Enemy[];
  /** 各隊員主動技剩餘 CD */
  cooldowns: number[];
  buffs: Buff[];
  binds: { effect: BindEffect; left: number }[];
  veil: { cells: number[]; left: number } | null;
  /** 下一次轉珠為自由轉珠的秒數，0 為一般轉珠 */
  freeSec: number;
  turn: number;
  outcome: Outcome;
}
export interface Hit {
  /** 出手的隊員；持續傷害為 -1 */
  member: number;
  enemy: number;
  damage: number;
  effect: number;
  /** block 被盾擋下；absorb 傷害轉為敵人回復 */
  kind: 'hit' | 'block' | 'absorb';
}
export interface Strike {
  enemy: number;
  damage: number;
}
export interface EnemyCast {
  name: string;
  effect: EnemyEffect;
}
export interface TurnResult {
  /** 我方行動後、敵方行動前 */
  mid: BattleState;
  state: BattleState;
  board: Board;
  heal: number;
  /** 隊長技的攻擊倍率（取全隊最高） */
  leaderMult: number;
  hits: Hit[];
  strikes: Strike[];
  casts: EnemyCast[];
  /** 風化與毒珠造成的傷害 */
  selfDamage: number;
}
export interface SkillResult {
  /** 技能結算後、換波前 */
  mid: BattleState;
  state: BattleState;
  board: Board;
  hits: Hit[];
  casts: EnemyCast[];
}
export interface Carry {
  hp: number;
  cooldowns: number[];
}

const BEATS: Record<Attr, Attr> = { fire: 'wind', wind: 'water', water: 'fire', light: 'dark', dark: 'light' };

export function advantage(from: Attr, to: Attr): number {
  if (BEATS[from] === to) return 1.5;
  if (BEATS[to] === from) return 0.5;
  return 1;
}

/** 每顆強化珠額外增加的倍率 */
export const PLUS_RATE = 0.15;
/** 單一屬性（或心珠）的總倍率；沒有消除該屬性時為 0。heartPct 為心珠兼具該屬性的百分比 */
export function orbMultiplier(groups: Group[], type: Group['type'], combo = groups.length, heartPct = 0): number {
  const base = (t: Group['type']) =>
    groups
      .filter((g) => g.type === t)
      .reduce((sum, g) => sum + 1 + 0.25 * (g.count - 3) + PLUS_RATE * (g.plus ?? 0), 0);
  return (base(type) + (base('heart') * heartPct) / 100) * (1 + 0.25 * (combo - 1));
}

const product = (list: number[]) => list.reduce((a, b) => a * b, 1);
const leadersOf = (team: Fighter[]) => [team[0], team[team.length - 1]].map((c) => c.leaderSkill);
export const isBound = (s: BattleState, type: BindEffect['type']) => s.binds.some((b) => b.effect.type === type);
const activeLeaders = (s: BattleState) => (isBound(s, 'sealLeader') ? [] : leadersOf(s.team));
const lasting = <T extends Lasting['type']>(s: BattleState, type: T) =>
  s.buffs.map((e) => e.skill).filter((k): k is Extract<Lasting, { type: T }> => k.type === type);
const allDead = (enemies: Enemy[]) => enemies.every((e) => e.hp <= 0);

const spawn = (wave: EnemySpec[]): Enemy[] =>
  wave.map((e) => ({ ...e, hp: e.maxHp, countdown: e.interval, guards: [], fired: [], acts: 0 }));

export function teamHp(team: Fighter[]): number {
  const leaders = leadersOf(team);
  return Math.round(team.reduce((sum, f) => sum + f.hp * product(leaders.map((l) => leaderHp(l, f))), 0));
}

export function createBattle(team: Fighter[], waves: EnemySpec[][], carry?: Carry): BattleState {
  const maxHp = teamHp(team);
  return {
    team,
    hp: Math.min(maxHp, carry?.hp ?? maxHp),
    maxHp,
    waves,
    wave: 0,
    enemies: spawn(waves[0]),
    cooldowns: carry?.cooldowns ?? team.map((f) => f.activeSkill.cd),
    buffs: [],
    binds: [],
    veil: null,
    freeSec: 0,
    turn: 1,
    outcome: 'ongoing',
  };
}

/** 指定目標已倒下時，改打第一個存活的敵人；全滅時為 -1 */
export function pickTarget(enemies: Enemy[], wanted: number): number {
  return enemies[wanted]?.hp > 0 ? wanted : enemies.findIndex((e) => e.hp > 0);
}

const MIN_MOVE_MS = 1500;
export function moveTime(s: BattleState): number {
  if (s.freeSec > 0) return s.freeSec * 1000;
  const cut = s.binds.reduce((sum, b) => sum + (b.effect.type === 'shortTime' ? b.effect.sec : 0), 0);
  const add = [...lasting(s, 'moveTime'), ...activeLeaders(s).filter((l) => l.type === 'moveTime')].reduce(
    (sum, k) => sum + k.sec,
    0,
  );
  return Math.max(MIN_MOVE_MS, MOVE_MS + (add - cut) * 1000);
}

/** 隊長技對補珠的影響 */
export function dropRule(s: BattleState): DropRule {
  const leaders = activeLeaders(s);
  return {
    up: leaders.flatMap((l) => (l.type === 'dropUp' ? [{ type: l.attr, pct: l.pct }] : [])),
    plus: leaders.flatMap((l) => (l.type === 'plusOrb' ? [l.attr] : [])),
  };
}

function heartPct(s: BattleState, attr: Attr): number {
  const sum = [...lasting(s, 'heartAs'), ...activeLeaders(s).filter((l) => l.type === 'heartAs')].reduce(
    (n, k) => n + (k.attr === attr ? k.pct : 0),
    0,
  );
  return Math.min(100, sum);
}

/** 可變的戰場，僅在本模組的結算過程中使用 */
interface Field {
  s: BattleState;
  board: Board;
  rng: Rng;
  strikes: Strike[];
  casts: EnemyCast[];
}

const cloneState = (s: BattleState): BattleState => ({
  ...s,
  enemies: s.enemies.map((e) => ({ ...e, guards: e.guards.slice(), fired: e.fired.slice() })),
  cooldowns: s.cooldowns.slice(),
  buffs: s.buffs.slice(),
  binds: s.binds.slice(),
});

interface Attack {
  member: number;
  attr: Attr;
  power: number;
  /** 本回合消除的組合；直接傷害不受屬性盾與連擊盾限制，為 null */
  turn: { groups: Group[]; combo: number } | null;
}

function hitEnemy(s: BattleState, at: number, { member, attr, power, turn }: Attack): Hit {
  const foe = s.enemies[at];
  const effect = advantage(attr, foe.attr);
  const guards = foe.guards.map((g) => g.effect);
  const base = { member, enemy: at, effect };
  const blocked = guards.some(
    (g) =>
      turn &&
      ((g.type === 'attrShield' && !turn.groups.some((x) => x.type === g.attr)) ||
        (g.type === 'comboShield' && turn.combo < g.combo)),
  );
  if (blocked) return { ...base, damage: 0, kind: 'block' };

  const extra = guards.reduce((sum, g) => sum + (g.type === 'highDef' ? g.def : 0), 0);
  const def = (foe.def + extra) * product(lasting(s, 'breakDef').map((k) => 1 - k.pct / 100));
  const damage = Math.max(1, Math.round(power * effect - def));
  if (guards.some((g) => (g.type === 'absorbAttr' && g.attr === attr) || (g.type === 'absorbDamage' && damage >= g.limit))) {
    foe.hp = Math.min(foe.maxHp, foe.hp + damage);
    return { ...base, damage, kind: 'absorb' };
  }
  hurt(foe, damage);
  return { ...base, damage, kind: 'hit' };
}

/** 根性生效後於該次結算結束時移除 */
function hurt(foe: Enemy, damage: number) {
  const enduring = foe.guards.some((g) => g.effect.type === 'endure');
  foe.hp = Math.max(enduring ? 1 : 0, foe.hp - damage);
}
function spendEndure(s: BattleState) {
  for (const e of s.enemies) if (e.hp === 1) e.guards = e.guards.filter((g) => g.effect.type !== 'endure');
}

function markOrbs(f: Field, count: number, mark: OrbMark) {
  f.board = f.board.slice();
  for (let n = 0; n < count; n++) {
    const free = f.board.flatMap((o, i) => (o.mark ? [] : [i]));
    if (free.length === 0) return;
    const at = pick(f.rng, free);
    f.board[at] = { ...f.board[at], mark };
  }
}

function recolor(board: Board, to: Board[number]['type'], count: number, rng: Rng, plus = false): Board {
  const next = board.slice();
  for (let n = 0; n < count; n++) {
    const rest = next.flatMap((o, i) => (o.type === to ? [] : [i]));
    if (rest.length === 0) break;
    const at = pick(rng, rest);
    next[at] = { ...next[at], type: to, ...(plus && { plus }) };
  }
  return next;
}

function strikeTeam(f: Field, enemy: number, mult: number) {
  const { s } = f;
  const taken = product([...activeLeaders(s).map(leaderTaken), ...lasting(s, 'reduce').map((k) => 1 - k.pct / 100)]);
  const damage = Math.round(s.enemies[enemy].atk * mult * taken);
  f.strikes.push({ enemy, damage });
  const endures = activeLeaders(s).some((l) => l.type === 'endure' && s.hp > 1 && (s.hp / s.maxHp) * 100 >= l.pct);
  s.hp = Math.max(endures ? 1 : 0, s.hp - damage);
}

function applyEffect(f: Field, enemy: number, effect: EnemyEffect) {
  const { s } = f;
  const foe = s.enemies[enemy];
  f.casts.push({ name: foe.name, effect });
  switch (effect.type) {
    case 'lock':
      return markOrbs(f, effect.count, 'lock');
    case 'poisonOrb':
      return markOrbs(f, effect.count, 'poison');
    case 'weather':
      return markOrbs(f, effect.count, 'weather');
    case 'recolor':
      f.board = recolor(f.board, effect.to, effect.count, f.rng);
      return;
    case 'veil': {
      const cells = Array.from({ length: CELLS }, (_, i) => i);
      while (cells.length > effect.count) cells.splice(randInt(f.rng, cells.length), 1);
      s.veil = { cells, left: effect.turns };
      return;
    }
    case 'resetCd':
      s.cooldowns = s.team.map((c) => c.activeSkill.cd);
      return;
    case 'heavy':
      return strikeTeam(f, enemy, effect.mult);
    case 'sealActive':
    case 'sealLeader':
    case 'shortTime':
      s.binds = [...s.binds.filter((b) => b.effect.type !== effect.type), { effect, left: effect.turns }];
      return;
    default:
      foe.guards = [...foe.guards.filter((g) => g.effect.type !== effect.type), { effect, left: effect.turns }];
  }
}

/** 觸發一次性技能：先制、低血量、死亡 */
function fireOnce(f: Field, on: 'preempt' | 'hpBelow' | 'death') {
  f.s.enemies.forEach((e, enemy) => {
    if (e.hp <= 0 !== (on === 'death')) return;
    e.skills.forEach(({ trigger, effect }, i) => {
      if (trigger.on !== on || e.fired.includes(i)) return;
      if (trigger.on === 'hpBelow' && (e.hp / e.maxHp) * 100 > trigger.pct) return;
      e.fired.push(i);
      applyEffect(f, enemy, effect);
    });
  });
}

export const nextAction = (e: Enemy): EnemySkill | undefined => {
  const list = e.skills.filter((k) => k.trigger.on === 'action');
  return list[e.acts % Math.max(1, list.length)];
};

function act(f: Field, enemy: number) {
  const e = f.s.enemies[enemy];
  const skill = nextAction(e);
  e.countdown = e.interval;
  e.acts++;
  if (skill?.effect.type !== 'heavy') strikeTeam(f, enemy, 1);
  if (skill) applyEffect(f, enemy, skill.effect);
}

/** 本波全滅時進入下一波或獲勝 */
function advance(f: Field) {
  const { s } = f;
  if (!allDead(s.enemies)) return;
  fireOnce(f, 'death');
  s.hp = Math.max(1, s.hp);
  if (s.wave + 1 >= s.waves.length) {
    s.outcome = 'win';
    return;
  }
  s.wave++;
  s.enemies = spawn(s.waves[s.wave]);
  fireOnce(f, 'preempt');
}

const tick = <T extends { left: number }>(list: T[]) =>
  list.map((x) => (x.left >= WHOLE_FIGHT ? x : { ...x, left: x.left - 1 })).filter((x) => x.left > 0);

/** 建立戰鬥與盤面，並觸發第一波的先制技能 */
export function startBattle(team: Fighter[], waves: EnemySpec[][], rng: Rng, carry?: Carry) {
  const f: Field = { s: createBattle(team, waves, carry), board: createBoard(rng), rng, strikes: [], casts: [] };
  fireOnce(f, 'preempt');
  if (f.s.hp <= 0) f.s.outcome = 'lose';
  return { state: f.s, board: f.board, casts: f.casts };
}

export function playTurn(state: BattleState, board: Board, groups: Group[], target: number, rng: Rng): TurnResult {
  const f: Field = { s: cloneState(state), board, rng, strikes: [], casts: [] };
  const { s } = f;
  if (state.outcome !== 'ongoing')
    return { mid: state, state, board, heal: 0, leaderMult: 1, hits: [], strikes: [], casts: [], selfDamage: 0 };

  const { team } = s;
  const leaders = activeLeaders(s);
  const combo = groups.length ? groups.length + lasting(s, 'comboUp').reduce((sum, k) => sum + k.add, 0) : 0;
  const ctx: LeaderContext = {
    combo,
    hpRatio: s.hp / s.maxHp,
    kinds: ATTRS.filter((a) => groups.some((g) => g.type === a)).length,
    biggest: Math.max(0, ...groups.map((g) => g.count)),
  };

  const rcv = team.reduce((sum, c) => sum + c.rcv, 0) * product(leaders.map(leaderRcv));
  let heal = Math.min(s.maxHp - s.hp, Math.round(rcv * orbMultiplier(groups, 'heart', combo)));
  const percent = (count: number, pct: number) => Math.round((s.maxHp * count * pct) / 100);
  let selfDamage = percent(groups.reduce((sum, g) => sum + (g.weather ?? 0), 0), WEATHER_PCT);
  s.hp = Math.max(0, s.hp + heal - selfDamage);

  const hits: Hit[] = [];
  /** 敵人全滅後其餘隊員的傷害，只供顯示 */
  const overkill: Hit[] = [];
  let leaderMult = 1;
  team.forEach((c, member) => {
    const lead = product(leaders.map((l) => leaderAtk(l, c, ctx)));
    const power =
      c.atk *
      orbMultiplier(groups, c.attr, combo, heartPct(s, c.attr)) *
      lead *
      product(lasting(s, 'boost').map((k) => (k.attr === c.attr ? k.mult : 1))) *
      product(lasting(s, 'rally').map((k) => k.mult));
    if (power <= 0) return;
    leaderMult = Math.max(leaderMult, lead);
    const at = pickTarget(s.enemies, target);
    if (at < 0) {
      const last = hits.at(-1)!.enemy;
      const ghost = cloneState(s);
      ghost.enemies[last].guards = [];
      overkill.push(hitEnemy(ghost, last, { member, attr: c.attr, power, turn: { groups, combo } }));
      return;
    }
    const all = groups.some((g) => g.type === c.attr && g.count >= BIG_GROUP);
    s.enemies.forEach((e, i) => {
      if (e.hp > 0 && (all || i === at)) hits.push(hitEnemy(s, i, { member, attr: c.attr, power, turn: { groups, combo } }));
    });
  });
  const dealt = hits.reduce((sum, h) => sum + (h.kind === 'hit' ? h.damage : 0), 0);
  hits.push(...overkill);
  const drained = lasting(s, 'drain').reduce((sum, k) => sum + Math.round((dealt * k.pct) / 100), 0);
  if (s.hp > 0) {
    const gain = Math.min(s.maxHp - s.hp, drained);
    s.hp += gain;
    heal += gain;
  }
  for (const { skill, power } of s.buffs) {
    if (skill.type !== 'poison') continue;
    s.enemies.forEach((e, enemy) => {
      if (e.hp <= 0) return;
      hurt(e, power);
      hits.push({ member: -1, enemy, damage: power, effect: 1, kind: 'hit' });
    });
  }
  spendEndure(s);
  s.turn++;
  s.cooldowns = s.cooldowns.map((c) => Math.max(0, c - 1));
  const mid = cloneState(s);

  s.veil = s.veil && s.veil.left > 1 ? { ...s.veil, left: s.veil.left - 1 } : null;
  s.binds = tick(s.binds);
  s.enemies.forEach((e) => (e.guards = tick(e.guards)));
  if (allDead(s.enemies)) {
    s.buffs = tick(s.buffs);
    advance(f);
  } else {
    fireOnce(f, 'death');
    fireOnce(f, 'hpBelow');
    s.enemies.forEach((e, enemy) => {
      if (e.hp > 0 && --e.countdown <= 0) act(f, enemy);
    });
    // 只計算玩家本回合留下的毒珠，剛被施放的下回合才開始扣
    const residue = percent(board.filter((o) => o.mark === 'poison').length, POISON_PCT);
    selfDamage += residue;
    s.hp = Math.max(0, s.hp - residue);
    s.buffs = tick(s.buffs);
  }
  if (s.hp <= 0) s.outcome = 'lose';
  return { mid, state: s, board: f.board, heal, leaderMult, hits, strikes: f.strikes, casts: f.casts, selfDamage };
}

/** 各隊員造成的總傷害；沒有出手為 null，被擋下或吸收為 0 */
export function memberDamage(hits: Hit[], size: number): (number | null)[] {
  const total: (number | null)[] = Array(size).fill(null);
  for (const h of hits) if (h.member >= 0) total[h.member] = (total[h.member] ?? 0) + (h.kind === 'hit' ? h.damage : 0);
  return total;
}

export function canUseSkill(s: BattleState, member: number): boolean {
  if (s.outcome !== 'ongoing' || s.cooldowns[member] > 0) return false;
  return s.team[member].activeSkill.type === 'unseal' || !isBound(s, 'sealActive');
}

const BREAKABLE: GuardEffect['type'][] = ['attrShield', 'comboShield', 'absorbDamage', 'absorbAttr', 'endure'];

export function useSkill(state: BattleState, board: Board, member: number, rng: Rng): SkillResult {
  if (!canUseSkill(state, member)) return { mid: state, state, board, hits: [], casts: [] };
  const f: Field = { s: cloneState(state), board, rng, strikes: [], casts: [] };
  const { s } = f;
  const who = s.team[member];
  const skill = who.activeSkill;
  s.cooldowns[member] = skill.cd;
  const hits: Hit[] = [];
  const healPct = (pct: number) => (s.hp = Math.min(s.maxHp, s.hp + Math.round((s.maxHp * pct) / 100)));
  const attackAll = (attr: Attr, mult: number) => {
    s.enemies.forEach((e, at) => {
      if (e.hp > 0) hits.push(hitEnemy(s, at, { member, attr, power: who.atk * mult, turn: null }));
    });
    spendEndure(s);
  };

  switch (skill.type) {
    case 'convert':
      f.board = board.map((o) => (o.type === skill.from ? { ...o, type: skill.to, ...(skill.plus && { plus: true }) } : o));
      break;
    case 'create':
      f.board = recolor(board, skill.to, skill.count, rng, skill.plus);
      break;
    case 'enhance':
      f.board = board.map((o) => (o.type === skill.attr || o.type === 'heart' ? { ...o, plus: true } : o));
      break;
    case 'freeMove':
      s.freeSec = skill.sec;
      break;
    case 'gravity':
      s.enemies.forEach((e, enemy) => {
        if (e.hp <= 0) return;
        const damage = Math.floor((e.hp * skill.pct) / 100);
        hurt(e, damage);
        hits.push({ member, enemy, damage, effect: 1, kind: 'hit' });
      });
      break;
    case 'reshuffle':
      f.board = createBoard(rng);
      break;
    case 'heal':
      healPct(skill.pct);
      break;
    case 'delay':
      s.enemies.forEach((e) => (e.countdown += skill.turns));
      break;
    case 'burst':
      attackAll(skill.attr, skill.mult);
      break;
    case 'purify':
      f.board = board.map(({ mark: _, ...o }) => o);
      s.veil = null;
      healPct(skill.heal);
      break;
    case 'shatter':
      s.enemies.forEach((e) => (e.guards = e.guards.filter((g) => !BREAKABLE.includes(g.effect.type))));
      attackAll(who.attr, skill.mult);
      break;
    case 'unseal':
      s.binds = s.binds.filter((b) => b.effect.type === 'shortTime');
      s.cooldowns = s.cooldowns.map((c, i) => (i === member ? c : Math.max(0, c - skill.charge)));
      break;
    default: {
      // 同類效果以新的取代；增傷則以屬性區分
      const same = (e: Buff) =>
        e.skill.type === skill.type && !(e.skill.type === 'boost' && skill.type === 'boost' && e.skill.attr !== skill.attr);
      const power = skill.type === 'poison' ? Math.round(who.atk * skill.mult) : 0;
      s.buffs = [...s.buffs.filter((e) => !same(e)), { skill, left: skill.turns, power }];
    }
  }
  const mid = cloneState(s);
  advance(f);
  if (s.hp <= 0) s.outcome = 'lose';
  return { mid, state: s, board: f.board, hits, casts: f.casts };
}
