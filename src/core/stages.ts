import { MOB_NAMES, STAGES, TOWER_BOSSES, TOWER_FLOORS } from '../data/enemies';
import type { EnemySpec } from './battle';
import { ATTRS, type Attr } from './board';
import { WHOLE_FIGHT, type EffectType, type EnemyEffect, type EnemySkill, type Trigger } from './enemySkills';
import { createRng, pick, randInt, type Rng } from './rng';
import { SERIES, type Series } from './skills';

export const DIFFICULTIES = ['easy', 'normal', 'hard'] as const;
export type Difficulty = (typeof DIFFICULTIES)[number];
export const DIFFICULTY_LABEL: Record<Difficulty, string> = { easy: '簡單', normal: '普通', hard: '困難' };
export const STAGES_PER_REGION = 5;

interface Power {
  /** 生命與攻擊的倍率 */
  hp: number;
  atk: number;
  /** 0–1，決定技能強度 */
  tier: number;
}
const MOB = { hp: 2800, atk: 800, def: 30 };
const BOSS = { hp: 16000, atk: 2100, def: 80 };

const DIFF: Record<Difficulty, { hp: number; atk: number; tier: number; waves: number; skills: number }> = {
  easy: { hp: 2, atk: 1.35, tier: 0, waves: 3, skills: 1 },
  normal: { hp: 5.5, atk: 2, tier: 0.4, waves: 3, skills: 2 },
  hard: { hp: 11, atk: 2.4, tier: 0.8, waves: 4, skills: 3 },
};

const GROUPS: EffectType[][] = [
  ['lock', 'recolor', 'poisonOrb', 'weather', 'veil', 'shortTime'],
  ['attrShield', 'comboShield', 'absorbDamage', 'absorbAttr', 'endure', 'highDef'],
  ['sealActive', 'sealLeader', 'resetCd', 'heavy'],
];
const ALL_EFFECTS = GROUPS.flat();

const TRIGGERS: Record<EffectType, Trigger['on'][]> = {
  lock: ['action', 'preempt'],
  recolor: ['action', 'death'],
  poisonOrb: ['action', 'death'],
  weather: ['action', 'preempt'],
  veil: ['action', 'preempt'],
  shortTime: ['action', 'preempt'],
  attrShield: ['preempt', 'hpBelow'],
  comboShield: ['preempt', 'hpBelow'],
  absorbDamage: ['preempt', 'hpBelow'],
  absorbAttr: ['preempt', 'hpBelow'],
  endure: ['preempt'],
  highDef: ['preempt', 'hpBelow'],
  sealActive: ['preempt', 'action'],
  sealLeader: ['preempt', 'hpBelow'],
  resetCd: ['hpBelow', 'preempt'],
  heavy: ['action'],
};

function makeEffect(type: EffectType, tier: number, maxHp: number, on: Trigger['on'], rng: Rng): EnemyEffect {
  const n = (from: number, to: number) => Math.round(from + (to - from) * tier);
  const guardTurns = on === 'preempt' ? n(4, 6) : 3;
  // 反覆施放的干擾只持續 1 回合，避免整場無法解除
  const bindTurns = on === 'action' ? 1 : n(2, 4);
  switch (type) {
    case 'lock':
      return { type, count: n(3, 8) };
    case 'recolor':
      return { type, to: pick(rng, ATTRS), count: n(5, 12) };
    case 'poisonOrb':
      return { type, count: n(3, 7) };
    case 'weather':
      return { type, count: n(3, 7) };
    case 'veil':
      return { type, count: n(6, 15), turns: bindTurns };
    case 'shortTime':
      return { type, sec: n(2, 5) / 2, turns: bindTurns };
    case 'attrShield':
      return { type, attr: pick(rng, ATTRS), turns: guardTurns };
    case 'comboShield':
      return { type, combo: n(3, 5), turns: guardTurns };
    case 'absorbDamage':
      return { type, limit: Math.round(maxHp * 0.25), turns: guardTurns };
    case 'absorbAttr':
      return { type, attr: pick(rng, ATTRS), turns: guardTurns };
    case 'endure':
      return { type, turns: WHOLE_FIGHT };
    case 'highDef':
      return { type, def: Math.round(maxHp * 0.02), turns: guardTurns };
    case 'sealActive':
      return { type, turns: bindTurns };
    case 'sealLeader':
      return { type, turns: bindTurns };
    case 'resetCd':
      return { type };
    case 'heavy':
      return { type, mult: n(14, 18) / 10 };
  }
}

/** alone：獨自出場的敵人不使用死亡時技能，否則戰鬥已結束而沒有作用 */
function makeSkill(type: EffectType, tier: number, maxHp: number, alone: boolean, rng: Rng): EnemySkill {
  const on = pick(rng, TRIGGERS[type].filter((t) => !alone || t !== 'death'));
  const trigger: Trigger = on === 'hpBelow' ? { on, pct: pick(rng, [30, 50, 70]) } : { on };
  return { trigger, effect: makeEffect(type, tier, maxHp, on, rng) };
}

/** 從不同類別各取一種，避免同類技能疊在一起 */
function pickEffects(count: number, rng: Rng): EffectType[] {
  const from = randInt(rng, GROUPS.length);
  return Array.from({ length: count }, (_, i) => pick(rng, GROUPS[(from + i) % GROUPS.length]));
}

const round = (n: number, unit: number) => Math.max(unit, Math.round(n / unit) * unit);

function mob(region: Series, attr: Attr, p: Power, crowd: number, effects: EffectType[], rng: Rng): EnemySpec {
  // 數量少時個體較強，讓每波總強度接近
  const k = [1.8, 1.25, 1][crowd - 1];
  const maxHp = round(MOB.hp * p.hp * k * (0.9 + rng() * 0.2), 50);
  return {
    id: `mob-${region}-${attr}`,
    name: MOB_NAMES[region][attr],
    attr,
    maxHp,
    atk: round(MOB.atk * p.atk * k * (0.9 + rng() * 0.2), 10),
    def: Math.round(MOB.def * p.hp),
    interval: 2 + randInt(rng, 2),
    skills: effects.map((t) => makeSkill(t, p.tier / 2, maxHp, crowd === 1, rng)),
  };
}

function mobWave(region: Series, p: Power, withSkill: boolean, rng: Rng): EnemySpec[] {
  const crowd = 1 + randInt(rng, 3);
  return Array.from({ length: crowd }, (_, i) =>
    mob(region, pick(rng, ATTRS), p, crowd, withSkill && i === 0 ? pickEffects(1, rng) : [], rng),
  );
}

function boss(id: string, name: string, attr: Attr, p: Power, effects: EffectType[], rng: Rng): EnemySpec {
  const maxHp = round(BOSS.hp * p.hp, 100);
  return {
    id,
    name,
    attr,
    maxHp,
    atk: round(BOSS.atk * p.atk, 10),
    def: Math.round(BOSS.def * p.hp),
    interval: 2,
    boss: true,
    skills: effects.map((t) => makeSkill(t, p.tier, maxHp, true, rng)),
  };
}

export interface StageRef {
  region: Series;
  index: number;
  difficulty: Difficulty;
}
export const stageId = (s: StageRef) => `${s.region}-${s.index}-${s.difficulty}`;
export const ALL_STAGES: StageRef[] = SERIES.flatMap((region) =>
  DIFFICULTIES.flatMap((difficulty) =>
    Array.from({ length: STAGES_PER_REGION }, (_, index) => ({ region, index, difficulty })),
  ),
);
const STAGE_IDS = new Set(ALL_STAGES.map(stageId));
export const isStageId = (id: string) => STAGE_IDS.has(id);

/** 固定 seed：同一關每次敵人相同 */
export function stageWaves({ region, index, difficulty }: StageRef): EnemySpec[][] {
  const r = SERIES.indexOf(region);
  const d = DIFF[difficulty];
  const order = r * STAGES_PER_REGION + index;
  const rng = createRng(1000 + order * 10 + DIFFICULTIES.indexOf(difficulty));
  const p: Power = { hp: d.hp * (1 + order * 0.1), atk: d.atk * (1 + order * 0.025), tier: d.tier + order * 0.014 };
  const waves = Array.from({ length: d.waves - 1 }, (_, w) =>
    mobWave(region, p, difficulty === 'hard' || (difficulty === 'normal' && w > 0), rng),
  );
  // 第一關的 Boss 沒有技能，作為入門
  const effects = difficulty === 'easy' && order === 0 ? [] : pickEffects(d.skills, rng);
  waves.push([boss(`boss-${region}-s${index + 1}`, STAGES[region][index].boss, ATTRS[index], p, effects, rng)]);
  return waves;
}

export const BOSS_EVERY = 10;
export const isBossFloor = (floor: number) => floor % BOSS_EVERY === 0;

export function towerWave(tower: Series, floor: number): EnemySpec[] {
  const t = SERIES.indexOf(tower);
  const rng = createRng(50000 + t * 1000 + floor);
  const top = TOWER_FLOORS[tower];
  // 50 層塔成長較快，頂層約等於星界塔第 80 層
  const depth = (floor - 1) * (top > 50 ? 1 : 1.9);
  const p: Power = { hp: 1.4 * 1.036 ** depth, atk: 1.1 + depth * 0.022, tier: Math.min(1, depth / 100) };
  if (!isBossFloor(floor)) return mobWave(tower, p, floor > 5 && floor % 3 === 0, rng);

  const nth = floor / BOSS_EVERY - 1;
  const attr = ATTRS[nth % ATTRS.length];
  const count = nth === 0 ? 1 : nth < top / BOSS_EVERY / 2 ? 2 : 3;
  const effects = count === 1 ? [ALL_EFFECTS[(t * 5) % ALL_EFFECTS.length]] : pickEffects(count, rng);
  return [
    boss(`boss-${tower}-t${String(floor).padStart(3, '0')}`, TOWER_BOSSES[tower][nth], attr, p, effects, rng),
  ];
}
