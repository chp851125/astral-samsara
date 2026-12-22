import { describe, expect, it } from 'vitest';
import { TOWER_BOSSES, TOWER_FLOORS } from '../data/enemies';
import { endRun, floorReward, isUnlocked, stageReward, startRun, winFloor, winStage } from './progress';
import { createRng } from './rng';
import { createAllSave, createDrawSave } from './save';
import { EFFECT_TYPES } from './enemySkills';
import { SERIES } from './skills';
import { ALL_STAGES, isBossFloor, stageId, stageWaves, towerWave, type StageRef } from './stages';

const floors = (t: (typeof SERIES)[number]) => Array.from({ length: TOWER_FLOORS[t] }, (_, i) => towerWave(t, i + 1));

describe('關卡', () => {
  it('3 區域 × 5 關 × 3 難度，最後一波為 Boss，內容固定', () => {
    expect(new Set(ALL_STAGES.map(stageId)).size).toBe(45);
    for (const s of ALL_STAGES) {
      const waves = stageWaves(s);
      expect(waves.at(-1)!.map((e) => e.boss)).toEqual([true]);
      expect(waves.flat().every((e) => e.maxHp > 0 && e.atk > 0)).toBe(true);
      expect(stageWaves(s)).toEqual(waves);
    }
  });

  it('難度越高 Boss 越強', () => {
    const hp = (difficulty: StageRef['difficulty']) => stageWaves({ region: 'astral', index: 0, difficulty }).at(-1)![0].maxHp;
    expect(hp('easy')).toBeLessThan(hp('normal'));
    expect(hp('normal')).toBeLessThan(hp('hard'));
  });
});

describe('塔', () => {
  it('每 10 層固定 Boss', () => {
    for (const t of SERIES) {
      expect(TOWER_BOSSES[t]).toHaveLength(TOWER_FLOORS[t] / 10);
      floors(t).forEach((wave, i) => expect(wave.some((e) => e.boss)).toBe(isBossFloor(i + 1)));
    }
  });

  it('星界塔前 10 層最多單一技能，之後 Boss 2–3 種且不遞減', () => {
    const all = floors('astral');
    for (const wave of all.slice(0, 10)) expect(wave.reduce((n, e) => n + e.skills.length, 0)).toBeLessThanOrEqual(1);
    const counts = all.filter((_, i) => isBossFloor(i + 1)).map(([b]) => new Set(b.skills.map((k) => k.effect.type)).size);
    expect(counts).toEqual([1, 2, 2, 2, 2, 3, 3, 3, 3, 3]);
  });

  it('所有敵人技能都會在遊戲中出現', () => {
    const seen = new Set(
      [...SERIES.flatMap(floors), ...ALL_STAGES.map((s) => stageWaves(s).flat())].flat().flatMap((e) => e.skills.map((k) => k.effect.type)),
    );
    expect(EFFECT_TYPES.filter((t) => !seen.has(t))).toEqual([]);
  });
});

describe('技能配置', () => {
  it('獨自出場的敵人沒有死亡時技能', () => {
    const waves = [...SERIES.flatMap(floors), ...ALL_STAGES.flatMap(stageWaves)].filter((w) => w.length === 1);
    expect(waves.flat().flatMap((e) => e.skills).some((k) => k.trigger.on === 'death')).toBe(false);
  });
});

describe('進度', () => {
  const story = createDrawSave('story', 10, createRng(1)).save;
  const first: StageRef = { region: 'astral', index: 0, difficulty: 'easy' };

  it('闖關養成逐關解鎖，其他模式全開', () => {
    const next = { ...first, index: 1 };
    const normal: StageRef = { ...first, difficulty: 'normal' };
    expect([isUnlocked(story, first), isUnlocked(story, next), isUnlocked(story, normal)]).toEqual([true, false, false]);
    const after = winStage(story, first);
    expect([isUnlocked(after, next), isUnlocked(after, normal)]).toEqual([true, true]);
    expect(isUnlocked(createAllSave(), next)).toBe(true);
  });

  it('首次過關有額外星魂，娛樂模式沒有', () => {
    const once = winStage(story, first);
    expect([once.souls, stageReward(once, first)]).toEqual([15, 5]);
    expect(winStage(once, first).cleared).toHaveLength(1);
    expect(winStage(createAllSave(), first).souls).toBe(0);
  });

  it('塔：血量與 CD 帶到下一層，敗北回第 1 層並保留最高紀錄', () => {
    let s = startRun(story, 'gothic')!;
    expect(s.towers.gothic.run!.floor).toBe(1);
    s = winFloor(s, 'gothic', { hp: 123, cooldowns: [1, 2, 3, 4, 5, 6] });
    expect(s.towers.gothic).toMatchObject({ best: 1, run: { floor: 2, hp: 123, cooldowns: [1, 2, 3, 4, 5, 6] } });
    expect(s.souls).toBe(2);
    s = startRun(endRun(s, 'gothic'), 'gothic')!;
    expect(s.towers.gothic).toMatchObject({ best: 1, run: { floor: 1 } });
    expect(floorReward(s, 'gothic', 1)).toBe(0);
  });

  it('登頂後結束挑戰', () => {
    let s = startRun(story, 'xianxia')!;
    s = { ...s, towers: { ...s.towers, xianxia: { best: 49, run: { ...s.towers.xianxia.run!, floor: 50 } } } };
    expect(winFloor(s, 'xianxia', { hp: 1, cooldowns: [] }).towers.xianxia).toEqual({ best: 50, run: null });
  });
});
