import { CARD_BY_ID, CARDS } from '../data/cards';
import { ALLY_SLOT, emptyTeams, TEAM_COUNT, TEAM_SIZE, type Card, type Team, type TeamBook } from './cards';
import { DRAW_COST, drawCards, MAX_LEVEL, withLevel, type DrawResult, type Owned } from './gacha';
import type { Rng } from './rng';

export const SAVE_VERSION = 1;
export const SLOT_COUNT = 3;
export const MIN_PICK = 5;
export const DRAW_RANGE = [10, 300] as const;
export const STORY_DRAWS = 10;

export const MODES = ['all', 'pick', 'draw', 'story'] as const;
export type Mode = (typeof MODES)[number];
export const MODE_LABEL: Record<Mode, string> = {
  all: '全卡',
  pick: '自訂選角',
  draw: '抽卡開局',
  story: '闖關養成',
};

export interface SaveData {
  version: number;
  mode: Mode;
  owned: Owned;
  /** 星魂 */
  souls: number;
  teams: TeamBook;
  updatedAt: number;
}

/** 全卡與自訂選角的抽卡純娛樂，不影響持有 */
export const isDrawForFun = (mode: Mode) => mode === 'all' || mode === 'pick';

/** 依星級與攻擊力挑 5 名，戰友取與隊長同屬性的 5★ */
export function autoTeam(owned: Owned): Team {
  const best = Object.keys(owned)
    .map((id) => CARD_BY_ID.get(id)!)
    .sort((a, b) => b.rarity - a.rarity || b.atk - a.atk)
    .slice(0, ALLY_SLOT);
  const ally = CARDS.find((c) => c.rarity === 5 && c.attr === best[0]?.attr);
  const team: Team = Array.from({ length: ALLY_SLOT }, (_, i) => best[i]?.id ?? null);
  return [...team, ally?.id ?? null];
}

function build(mode: Mode, owned: Owned): SaveData {
  const teams = emptyTeams();
  teams.teams[0] = autoTeam(owned);
  return { version: SAVE_VERSION, mode, owned, souls: 0, teams, updatedAt: 0 };
}

const maxed = (ids: string[]): Owned => Object.fromEntries(ids.map((id) => [id, MAX_LEVEL]));

export const createAllSave = () => build('all', maxed(CARDS.map((c) => c.id)));

export function createPickSave(ids: string[]): SaveData {
  if (new Set(ids).size < MIN_PICK) throw new Error(`至少選擇 ${MIN_PICK} 名角色`);
  return build('pick', maxed(ids));
}

export function createDrawSave(mode: 'draw' | 'story', count: number, rng: Rng) {
  let { owned, results } = drawCards(CARDS, {}, count, rng);
  // 極低機率抽不滿 5 名不同角色，補抽到可組隊為止
  while (Object.keys(owned).length < MIN_PICK) {
    const more = drawCards(CARDS, owned, 1, rng);
    owned = more.owned;
    results = [...results, ...more.results];
  }
  return { save: build(mode, owned), results };
}

export const clampDraws = (n: number) =>
  Math.min(DRAW_RANGE[1], Math.max(DRAW_RANGE[0], Math.round(Number.isFinite(n) ? n : DRAW_RANGE[0])));

export function drawWithSouls(save: SaveData, count: number, rng: Rng): { save: SaveData; results: DrawResult[] } {
  if (isDrawForFun(save.mode)) return { save, results: drawCards(CARDS, {}, count, rng).results };
  if (save.souls < count * DRAW_COST) throw new Error('星魂不足');
  const { owned, results, refund } = drawCards(CARDS, save.owned, count, rng);
  return { save: { ...save, owned, souls: save.souls - count * DRAW_COST + refund }, results };
}

/** 戰友視為滿級 */
export function battleTeam(save: SaveData): Card[] | null {
  const team = save.teams.teams[save.teams.current];
  if (team.some((id) => id === null)) return null;
  return team.map((id, i) => withLevel(CARD_BY_ID.get(id!)!, i === ALLY_SLOT ? MAX_LEVEL : save.owned[id!]));
}

const isObject = (x: unknown): x is Record<string, unknown> => typeof x === 'object' && x !== null && !Array.isArray(x);
const isCount = (x: unknown): x is number => typeof x === 'number' && Number.isSafeInteger(x) && x >= 0;

/** 驗證外部資料，格式不符時丟出錯誤 */
export function parseSave(x: unknown): SaveData {
  const bad = (why: string) => new Error(`存檔內容不正確（${why}）`);
  if (!isObject(x)) throw bad('格式');
  if (x.version !== SAVE_VERSION) throw new Error('存檔版本不支援');
  if (!MODES.includes(x.mode as Mode)) throw bad('模式');
  if (!isCount(x.souls) || !isCount(x.updatedAt)) throw bad('數值');

  if (!isObject(x.owned)) throw bad('角色');
  const owned: Owned = {};
  for (const [id, level] of Object.entries(x.owned)) {
    if (!CARD_BY_ID.has(id) || !isCount(level) || level < 1 || level > MAX_LEVEL) throw bad('角色');
    owned[id] = level;
  }
  if (Object.keys(owned).length < MIN_PICK) throw bad('角色');

  const book = x.teams;
  if (!isObject(book) || !isCount(book.current) || book.current >= TEAM_COUNT) throw bad('隊伍');
  if (!Array.isArray(book.teams) || book.teams.length !== TEAM_COUNT) throw bad('隊伍');
  const teams = book.teams.map((t: unknown): Team => {
    if (!Array.isArray(t) || t.length !== TEAM_SIZE) throw bad('隊伍');
    const members = t.slice(0, ALLY_SLOT).filter((id) => id !== null);
    if (new Set(members).size !== members.length) throw bad('隊伍');
    return t.map((id: unknown, i) => {
      if (id === null) return null;
      if (typeof id !== 'string' || !CARD_BY_ID.has(id) || (i !== ALLY_SLOT && !(id in owned))) throw bad('隊伍');
      return id;
    });
  });
  return {
    version: SAVE_VERSION,
    mode: x.mode as Mode,
    owned,
    souls: x.souls,
    teams: { teams, current: book.current },
    updatedAt: x.updatedAt,
  };
}
