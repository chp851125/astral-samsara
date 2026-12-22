import type { Attr } from './board';
import type { ActiveSkill, ActiveType, LeaderSkill, LeaderType, Series } from './skills';

export type Rarity = 3 | 4 | 5;
export interface Card {
  id: string;
  name: string;
  series: Series;
  attr: Attr;
  rarity: Rarity;
  hp: number;
  atk: number;
  rcv: number;
  leaderSkill: LeaderSkill;
  activeSkill: ActiveSkill;
}

export interface CardFilter {
  attrs: Attr[];
  series: Series[];
  rarities: Rarity[];
  active: ActiveType | '';
  leader: LeaderType | '';
}
export const EMPTY_FILTER: CardFilter = { attrs: [], series: [], rarities: [], active: '', leader: '' };

/** 各類別空白代表不限；同類別內為「或」，類別之間為「且」 */
export function filterCards(cards: readonly Card[], f: CardFilter): Card[] {
  const ok = <T>(list: T[], v: T) => list.length === 0 || list.includes(v);
  return cards.filter(
    (c) =>
      ok(f.attrs, c.attr) &&
      ok(f.series, c.series) &&
      ok(f.rarities, c.rarity) &&
      (!f.active || c.activeSkill.type === f.active) &&
      (!f.leader || c.leaderSkill.type === f.leader),
  );
}

export const TEAM_SIZE = 6;
/** 第 6 格（索引 5）可從全圖鑑任選 */
export const ALLY_SLOT = 5;
export const TEAM_COUNT = 5;
export type Team = (string | null)[];
export interface TeamBook {
  teams: Team[];
  current: number;
}

export const emptyTeams = (): TeamBook => ({
  teams: Array.from({ length: TEAM_COUNT }, () => new Array<string | null>(TEAM_SIZE).fill(null)),
  current: 0,
});

/** 前 5 格不可重複；選到已在隊上的角色時兩格互換 */
export function assignSlot(team: Team, slot: number, id: string | null): Team {
  const next = team.slice();
  if (id !== null && slot !== ALLY_SLOT) {
    const at = team.indexOf(id);
    if (at >= 0 && at !== ALLY_SLOT) next[at] = team[slot];
  }
  next[slot] = id;
  return next;
}

export const isTeamReady = (team: Team) => team.every((id) => id !== null);
