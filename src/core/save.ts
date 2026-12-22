import { CARD_BY_ID, CARDS } from '../data/cards';
import { TOWER_FLOORS } from '../data/enemies';
import { ALLY_SLOT, emptyTeams, TEAM_COUNT, TEAM_SIZE, type Card, type Team, type TeamBook } from './cards';
import { DRAW_COST, drawCards, MAX_LEVEL, withLevel, type DrawResult, type Owned } from './gacha';
import type { Rng } from './rng';
import { SERIES, type Series } from './skills';
import { isStageId } from './stages';

export const SAVE_VERSION = 2;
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

export interface TowerRun {
  /** 接下來要挑戰的樓層 */
  floor: number;
  hp: number;
  cooldowns: number[];
  /** 挑戰途中固定隊伍 */
  team: string[];
}
export interface TowerState {
  best: number;
  run: TowerRun | null;
}
export type Towers = Record<Series, TowerState>;

export interface SaveData {
  version: number;
  mode: Mode;
  owned: Owned;
  /** 星魂 */
  souls: number;
  teams: TeamBook;
  /** 已通過的關卡 id */
  cleared: string[];
  towers: Towers;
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

const emptyTowers = (): Towers => ({
  astral: { best: 0, run: null },
  gothic: { best: 0, run: null },
  xianxia: { best: 0, run: null },
});

function build(mode: Mode, owned: Owned): SaveData {
  const teams = emptyTeams();
  teams.teams[0] = autoTeam(owned);
  return { version: SAVE_VERSION, mode, owned, souls: 0, teams, cleared: [], towers: emptyTowers(), updatedAt: 0 };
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

/** 目前隊伍的 6 個 id；未滿時為 null */
export function currentTeam(save: SaveData): string[] | null {
  const team = save.teams.teams[save.teams.current];
  return team.every((id) => id !== null) ? team : null;
}

/** 戰友視為滿級 */
export const toFighters = (save: SaveData, team: string[]): Card[] =>
  team.map((id, i) => withLevel(CARD_BY_ID.get(id)!, i === ALLY_SLOT ? MAX_LEVEL : save.owned[id]));

export function battleTeam(save: SaveData): Card[] | null {
  const team = currentTeam(save);
  return team && toFighters(save, team);
}

const isObject = (x: unknown): x is Record<string, unknown> => typeof x === 'object' && x !== null && !Array.isArray(x);
const isCount = (x: unknown): x is number => typeof x === 'number' && Number.isSafeInteger(x) && x >= 0;

const isTeamIds = (x: unknown, owned: Owned): x is string[] =>
  Array.isArray(x) &&
  x.length === TEAM_SIZE &&
  x.every((id, i) => typeof id === 'string' && CARD_BY_ID.has(id) && (i === ALLY_SLOT || id in owned));

/** 第 1 版沒有關卡與塔進度，補上預設值 */
const migrate = (x: Record<string, unknown>) =>
  x.version === 1 ? { ...x, version: 2, cleared: [], towers: emptyTowers() } : x;

/** 驗證外部資料，格式不符時丟出錯誤 */
export function parseSave(input: unknown): SaveData {
  const bad = (why: string) => new Error(`存檔內容不正確（${why}）`);
  if (!isObject(input)) throw bad('格式');
  const x: Record<string, unknown> = migrate(input);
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

  const { cleared } = x;
  if (!Array.isArray(cleared) || !cleared.every((id) => typeof id === 'string' && isStageId(id))) throw bad('關卡');
  const towers = emptyTowers();
  for (const id of SERIES) {
    const t = isObject(x.towers) ? x.towers[id] : undefined;
    const top = TOWER_FLOORS[id];
    if (!isObject(t) || !isCount(t.best) || t.best > top) throw bad('塔');
    towers[id].best = t.best;
    if (t.run === null) continue;
    const { run } = t;
    if (!isObject(run) || !isCount(run.floor) || run.floor < 1 || run.floor > top) throw bad('塔');
    if (!isCount(run.hp) || run.hp < 1 || !isTeamIds(run.team, owned)) throw bad('塔');
    if (!Array.isArray(run.cooldowns) || run.cooldowns.length !== TEAM_SIZE || !run.cooldowns.every(isCount)) throw bad('塔');
    towers[id].run = { floor: run.floor, hp: run.hp, cooldowns: run.cooldowns, team: run.team };
  }
  return {
    version: SAVE_VERSION,
    mode: x.mode as Mode,
    owned,
    souls: x.souls,
    teams: { teams, current: book.current },
    cleared: [...new Set<string>(cleared)],
    towers,
    updatedAt: x.updatedAt,
  };
}
