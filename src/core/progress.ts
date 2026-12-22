import { TOWER_FLOORS } from '../data/enemies';
import { teamHp, type Carry } from './battle';
import { currentTeam, isDrawForFun, toFighters, type SaveData, type TowerRun } from './save';
import type { Series } from './skills';
import { DIFFICULTIES, isBossFloor, stageId, type Difficulty, type StageRef } from './stages';

const CLEAR_SOULS: Record<Difficulty, number> = { easy: 5, normal: 8, hard: 12 };
export const FIRST_CLEAR_BONUS = 10;

/** 只有闖關養成需逐關解鎖：同難度前一關，以及同一關的前一難度 */
export function isUnlocked(save: SaveData, s: StageRef): boolean {
  if (save.mode !== 'story') return true;
  const d = DIFFICULTIES.indexOf(s.difficulty);
  const before = s.index === 0 || save.cleared.includes(stageId({ ...s, index: s.index - 1 }));
  const easier = d === 0 || save.cleared.includes(stageId({ ...s, difficulty: DIFFICULTIES[d - 1] }));
  return before && easier;
}

export function stageReward(save: SaveData, s: StageRef): number {
  if (isDrawForFun(save.mode)) return 0;
  return CLEAR_SOULS[s.difficulty] + (save.cleared.includes(stageId(s)) ? 0 : FIRST_CLEAR_BONUS);
}

export function winStage(save: SaveData, s: StageRef): SaveData {
  const id = stageId(s);
  return {
    ...save,
    souls: save.souls + stageReward(save, s),
    cleared: save.cleared.includes(id) ? save.cleared : [...save.cleared, id],
  };
}

/** 首次抵達的樓層才有星魂 */
export function floorReward(save: SaveData, tower: Series, floor: number): number {
  if (isDrawForFun(save.mode) || floor <= save.towers[tower].best) return 0;
  return isBossFloor(floor) ? 10 : 2;
}

const setTower = (save: SaveData, tower: Series, best: number, run: TowerRun | null): SaveData => ({
  ...save,
  towers: { ...save.towers, [tower]: { best, run } },
});

/** 以目前隊伍從第 1 層開始；隊伍未滿時回傳 null */
export function startRun(save: SaveData, tower: Series): SaveData | null {
  const team = currentTeam(save);
  if (!team) return null;
  const fighters = toFighters(save, team);
  const run: TowerRun = {
    floor: 1,
    hp: teamHp(fighters),
    cooldowns: fighters.map((c) => c.activeSkill.cd),
    team,
  };
  return setTower(save, tower, save.towers[tower].best, run);
}

/** 過關後血量與 CD 帶到下一層；登頂則結束挑戰 */
export function winFloor(save: SaveData, tower: Series, carry: Carry): SaveData {
  const { best, run } = save.towers[tower];
  if (!run) return save;
  const next = run.floor + 1;
  return {
    ...setTower(
      save,
      tower,
      Math.max(best, run.floor),
      next > TOWER_FLOORS[tower] ? null : { ...run, floor: next, hp: carry.hp, cooldowns: carry.cooldowns },
    ),
    souls: save.souls + floorReward(save, tower, run.floor),
  };
}

/** 敗北或放棄：進度清除，下次從第 1 層開始 */
export const endRun = (save: SaveData, tower: Series) => setTower(save, tower, save.towers[tower].best, null);
