import type { Attr } from './board';
import { ORB_LABEL, type ActiveType } from './skills';

interface EffectParams {
  // 盤面
  lock: { count: number };
  recolor: { to: Attr; count: number };
  poisonOrb: { count: number };
  weather: { count: number };
  veil: { count: number; turns: number };
  shortTime: { sec: number; turns: number };
  // 防禦
  attrShield: { attr: Attr; turns: number };
  comboShield: { combo: number; turns: number };
  absorbDamage: { limit: number; turns: number };
  absorbAttr: { attr: Attr; turns: number };
  endure: { turns: number };
  highDef: { def: number; turns: number };
  // 干擾
  sealActive: { turns: number };
  sealLeader: { turns: number };
  resetCd: object;
  heavy: { mult: number };
}
export type EffectType = keyof EffectParams;
export type EnemyEffect = { [K in EffectType]: { type: K } & EffectParams[K] }[EffectType];
export type GuardEffect = Extract<
  EnemyEffect,
  { type: 'attrShield' | 'comboShield' | 'absorbDamage' | 'absorbAttr' | 'endure' | 'highDef' }
>;

export type Trigger = { on: 'preempt' } | { on: 'action' } | { on: 'hpBelow'; pct: number } | { on: 'death' };
export interface EnemySkill {
  trigger: Trigger;
  effect: EnemyEffect;
}

/** 持續整場戰鬥 */
export const WHOLE_FIGHT = 99;
/** 回合結束時每顆殘留毒珠、消除每顆風化珠所扣的生命上限百分比 */
export const POISON_PCT = 2;
export const WEATHER_PCT = 3;

export const EFFECT_LABEL: Record<EffectType, string> = {
  lock: '鎖珠',
  recolor: '換色',
  poisonOrb: '毒珠',
  weather: '風化',
  veil: '黑幕',
  shortTime: '縮短轉珠',
  attrShield: '屬性盾',
  comboShield: '連擊盾',
  absorbDamage: '傷害吸收',
  absorbAttr: '屬性吸收',
  endure: '根性',
  highDef: '高防禦',
  sealActive: '封主動技',
  sealLeader: '封隊長技',
  resetCd: '重置 CD',
  heavy: '重擊',
};
export const EFFECT_TYPES = Object.keys(EFFECT_LABEL) as EffectType[];

/** 每種敵人技能可用的主動技反制 */
export const COUNTERS: Record<EffectType, ActiveType[]> = {
  lock: ['purify', 'reshuffle'],
  recolor: ['convert', 'reshuffle'],
  poisonOrb: ['purify', 'reshuffle'],
  weather: ['purify', 'reshuffle'],
  veil: ['purify'],
  shortTime: ['moveTime', 'freeMove'],
  attrShield: ['shatter', 'convert', 'burst'],
  comboShield: ['shatter', 'comboUp', 'burst'],
  absorbDamage: ['shatter', 'poison', 'gravity'],
  absorbAttr: ['shatter', 'poison'],
  endure: ['shatter', 'burst', 'poison'],
  highDef: ['breakDef', 'poison', 'gravity'],
  sealActive: ['unseal'],
  sealLeader: ['unseal'],
  resetCd: ['unseal'],
  heavy: ['delay', 'reduce'],
};

const span = (turns: number) => (turns >= WHOLE_FIGHT ? '整場戰鬥' : `${turns} 回合內`);

export function describeEffect(e: EnemyEffect): string {
  switch (e.type) {
    case 'lock':
      return `鎖住 ${e.count} 顆珠，無法移動，消除後解除`;
    case 'recolor':
      return `將 ${e.count} 顆珠變為${ORB_LABEL[e.to]}珠`;
    case 'poisonOrb':
      return `將 ${e.count} 顆珠變為毒珠，回合結束時每顆殘留毒珠扣 ${POISON_PCT}% 生命`;
    case 'weather':
      return `風化 ${e.count} 顆珠，消除時每顆扣 ${WEATHER_PCT}% 生命`;
    case 'veil':
      return `${span(e.turns)}，黑幕蓋住 ${e.count} 格`;
    case 'shortTime':
      return `${span(e.turns)}，轉珠時間減少 ${e.sec} 秒`;
    case 'attrShield':
      return `${span(e.turns)}，須消除${ORB_LABEL[e.attr]}珠才能造成傷害`;
    case 'comboShield':
      return `${span(e.turns)}，須達 ${e.combo} combo 才能造成傷害`;
    case 'absorbDamage':
      return `${span(e.turns)}，單次 ${e.limit} 以上的傷害會轉為回復`;
    case 'absorbAttr':
      return `${span(e.turns)}，${ORB_LABEL[e.attr]}屬性傷害會轉為回復`;
    case 'endure':
      return `${span(e.turns)}，受到致命傷害時保留 1 點生命一次`;
    case 'highDef':
      return `${span(e.turns)}，防禦力增加 ${e.def}`;
    case 'sealActive':
      return `${span(e.turns)}，無法使用主動技（解封類除外）`;
    case 'sealLeader':
      return `${span(e.turns)}，隊長技的攻擊、回復與減傷失效`;
    case 'resetCd':
      return '全隊主動技 CD 重置';
    case 'heavy':
      return `以 ${e.mult} 倍攻擊力重擊`;
  }
}

export function describeTrigger(t: Trigger): string {
  switch (t.on) {
    case 'preempt':
      return '先制';
    case 'action':
      return '倒數行動';
    case 'hpBelow':
      return `生命低於 ${t.pct}%`;
    case 'death':
      return '死亡時';
  }
}
