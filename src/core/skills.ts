import type { Attr, OrbType } from './board';

export const SERIES = ['astral', 'gothic', 'xianxia'] as const;
export type Series = (typeof SERIES)[number];
export const SERIES_LABEL: Record<Series, string> = { astral: '星空神話', gothic: '暗夜奇幻', xianxia: '東方仙俠' };
export const ORB_LABEL: Record<OrbType, string> = { fire: '火', water: '水', wind: '風', light: '光', dark: '暗', heart: '心' };

interface ActiveParams {
  convert: { from: OrbType; to: OrbType };
  create: { to: OrbType; count: number };
  reshuffle: object;
  boost: { attr: Attr; mult: number; turns: number };
  comboUp: { add: number; turns: number };
  burst: { attr: Attr; mult: number };
  poison: { mult: number; turns: number };
  heal: { pct: number };
  delay: { turns: number };
  reduce: { pct: number; turns: number };
  breakDef: { pct: number; turns: number };
  moveTime: { sec: number; turns: number };
  purify: { heal: number };
  shatter: { mult: number };
  unseal: { charge: number };
}
export type ActiveType = keyof ActiveParams;
export type ActiveSkill = { [K in ActiveType]: { type: K; cd: number } & ActiveParams[K] }[ActiveType];

export const ACTIVE_LABEL: Record<ActiveType, string> = {
  convert: '轉換珠色',
  create: '凝珠',
  reshuffle: '盤面重組',
  boost: '屬性增傷',
  comboUp: '連擊增幅',
  burst: '直接傷害',
  poison: '持續傷害',
  heal: '回復生命',
  delay: '延遲攻擊',
  reduce: '減傷',
  breakDef: '破防',
  moveTime: '延長轉珠',
  purify: '淨化盤面',
  shatter: '破盾',
  unseal: '解封',
};
export const ACTIVE_TYPES = Object.keys(ACTIVE_LABEL) as ActiveType[];

interface LeaderParams {
  attrAtk: { attr: Attr; mult: number };
  attrVital: { attr: Attr; atk: number; hp: number };
  seriesAtk: { series: Series; mult: number };
  comboAtk: { combo: number; mult: number };
  hpHigh: { pct: number; mult: number };
  hpLow: { pct: number; mult: number };
  rainbow: { kinds: number; mult: number };
  guard: { pct: number; rcv: number };
}
export type LeaderType = keyof LeaderParams;
export type LeaderSkill = { [K in LeaderType]: { type: K } & LeaderParams[K] }[LeaderType];

export const LEADER_LABEL: Record<LeaderType, string> = {
  attrAtk: '屬性強攻',
  attrVital: '屬性攻守',
  seriesAtk: '系列共鳴',
  comboAtk: '連擊倍率',
  hpHigh: '盈滿之力',
  hpLow: '背水之力',
  rainbow: '多色共鳴',
  guard: '守護',
};
export const LEADER_TYPES = Object.keys(LEADER_LABEL) as LeaderType[];

export function describeActive(s: ActiveSkill): string {
  switch (s.type) {
    case 'convert':
      return `將所有${ORB_LABEL[s.from]}珠轉為${ORB_LABEL[s.to]}珠`;
    case 'create':
      return `隨機將 ${s.count} 顆其他珠轉為${ORB_LABEL[s.to]}珠`;
    case 'reshuffle':
      return '重新排列整個盤面';
    case 'boost':
      return `${s.turns} 回合內，${ORB_LABEL[s.attr]}屬性攻擊力 ${s.mult} 倍`;
    case 'comboUp':
      return `${s.turns} 回合內，combo 數額外 +${s.add}`;
    case 'burst':
      return `對全體敵人造成自身攻擊力 ${s.mult} 倍的${ORB_LABEL[s.attr]}屬性傷害`;
    case 'poison':
      return `全體敵人 ${s.turns} 回合內每回合受到自身攻擊力 ${s.mult} 倍的傷害，無視防禦`;
    case 'heal':
      return `回復隊伍 ${s.pct}% 生命`;
    case 'delay':
      return `全體敵人延遲 ${s.turns} 回合攻擊`;
    case 'reduce':
      return `${s.turns} 回合內，所受傷害減少 ${s.pct}%`;
    case 'breakDef':
      return `${s.turns} 回合內，全體敵人防禦力減少 ${s.pct}%`;
    case 'moveTime':
      return `${s.turns} 回合內，轉珠時間增加 ${s.sec} 秒`;
    case 'purify':
      return `解除鎖珠、毒珠、風化與黑幕，並回復 ${s.heal}% 生命`;
    case 'shatter':
      return `解除全體敵人的屬性盾、連擊盾、吸收與根性，並造成自身攻擊力 ${s.mult} 倍的傷害`;
    case 'unseal':
      return `解除主動技與隊長技封印，其他隊員 CD 減少 ${s.charge}（被封印時仍可使用）`;
  }
}

export function describeLeader(s: LeaderSkill): string {
  switch (s.type) {
    case 'attrAtk':
      return `${ORB_LABEL[s.attr]}屬性攻擊力 ${s.mult} 倍`;
    case 'attrVital':
      return `${ORB_LABEL[s.attr]}屬性攻擊力 ${s.atk} 倍、生命力 ${s.hp} 倍`;
    case 'seriesAtk':
      return `${SERIES_LABEL[s.series]}系列攻擊力 ${s.mult} 倍`;
    case 'comboAtk':
      return `達到 ${s.combo} combo 時，全隊攻擊力 ${s.mult} 倍`;
    case 'hpHigh':
      return `生命 ${s.pct}% 以上時，全隊攻擊力 ${s.mult} 倍`;
    case 'hpLow':
      return `生命 ${s.pct}% 以下時，全隊攻擊力 ${s.mult} 倍`;
    case 'rainbow':
      return `同時消除 ${s.kinds} 種屬性珠時，全隊攻擊力 ${s.mult} 倍`;
    case 'guard':
      return `所受傷害減少 ${s.pct}%，全隊回復力 ${s.rcv} 倍`;
  }
}

export interface LeaderContext {
  combo: number;
  /** 0–1 */
  hpRatio: number;
  /** 本回合消除的屬性種類（不含心珠） */
  kinds: number;
}
interface Member {
  attr: Attr;
  series: Series;
}

export function leaderAtk(s: LeaderSkill, who: Member, ctx: LeaderContext): number {
  switch (s.type) {
    case 'attrAtk':
      return who.attr === s.attr ? s.mult : 1;
    case 'attrVital':
      return who.attr === s.attr ? s.atk : 1;
    case 'seriesAtk':
      return who.series === s.series ? s.mult : 1;
    case 'comboAtk':
      return ctx.combo >= s.combo ? s.mult : 1;
    case 'hpHigh':
      return ctx.hpRatio * 100 >= s.pct ? s.mult : 1;
    case 'hpLow':
      return ctx.hpRatio * 100 <= s.pct ? s.mult : 1;
    case 'rainbow':
      return ctx.kinds >= s.kinds ? s.mult : 1;
    case 'guard':
      return 1;
  }
}
export const leaderHp = (s: LeaderSkill, who: Member) => (s.type === 'attrVital' && who.attr === s.attr ? s.hp : 1);
export const leaderRcv = (s: LeaderSkill) => (s.type === 'guard' ? s.rcv : 1);
export const leaderTaken = (s: LeaderSkill) => (s.type === 'guard' ? 1 - s.pct / 100 : 1);
