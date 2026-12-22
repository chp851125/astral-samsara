import { describe, expect, it } from 'vitest';
import { CARDS } from '../data/cards';
import { decodeSave, encodeSave } from './codec';
import { drawCards, rollRarity, withLevel } from './gacha';
import { createRng } from './rng';
import {
  battleTeam,
  clampDraws,
  createAllSave,
  createDrawSave,
  createPickSave,
  drawWithSouls,
  parseSave,
} from './save';

describe('抽卡', () => {
  it('機率約為 70／25／5', () => {
    const rng = createRng(7);
    const n = { 3: 0, 4: 0, 5: 0 };
    for (let i = 0; i < 100000; i++) n[rollRarity(rng)]++;
    expect(n[3] / 1e5).toBeCloseTo(0.7, 1);
    expect(n[4] / 1e5).toBeCloseTo(0.25, 1);
    expect(n[5] / 1e5).toBeCloseTo(0.05, 2);
  });

  it('重複升級，滿級後退還星魂', () => {
    const one = CARDS.filter((c) => c.id === '007');
    const all3 = createRng(3);
    const rng = () => 0.5 + all3() * 0.4; // 固定落在 3★
    const r = drawCards(one, {}, 12, rng);
    expect(r.owned).toEqual({ '007': 10 });
    expect(r.results[0].kind).toBe('new');
    expect(r.results[9]).toEqual({ id: '007', level: 10, kind: 'up' });
    expect(r.results[10].kind).toBe('max');
    expect(r.refund).toBe(2);
  });

  it('每級 +5%', () => {
    const card = { ...CARDS[0], hp: 1000, atk: 200, rcv: 100 };
    expect(withLevel(card, 1).hp).toBe(1000);
    expect(withLevel(card, 10)).toMatchObject({ hp: 1450, atk: 290, rcv: 145 });
  });
});

describe('開局模式', () => {
  it('全卡全部滿級，並有可出戰的隊伍', () => {
    const s = createAllSave();
    expect(Object.values(s.owned)).toEqual(new Array(150).fill(10));
    expect(battleTeam(s)).toHaveLength(6);
  });

  it('自訂選角至少 5 隻', () => {
    expect(() => createPickSave(['001', '002', '003', '004', '004'])).toThrow();
    expect(battleTeam(createPickSave(['001', '002', '003', '004', '005']))).toHaveLength(6);
  });

  it('抽卡開局結果即持有，抽數限制 10–300', () => {
    const { save, results } = createDrawSave('draw', 60, createRng(1));
    expect(results).toHaveLength(60);
    expect(new Set(results.map((r) => r.id))).toEqual(new Set(Object.keys(save.owned)));
    expect([clampDraws(1), clampDraws(999), clampDraws(NaN), clampDraws(50)]).toEqual([10, 300, 10, 50]);
  });

  it('任何 seed 的闖關開局都能組隊', () => {
    for (let i = 0; i < 300; i++) expect(battleTeam(createDrawSave('story', 10, createRng(i)).save)).toHaveLength(6);
  });

  it('抽卡扣星魂；娛樂模式不影響持有', () => {
    const { save } = createDrawSave('story', 10, createRng(1));
    expect(() => drawWithSouls({ ...save, souls: 4 }, 1, createRng(2))).toThrow('星魂不足');
    const r = drawWithSouls({ ...save, souls: 52 }, 10, createRng(2));
    expect([r.save.souls, r.results.length]).toEqual([2, 10]);
    const all = createAllSave();
    expect(drawWithSouls(all, 10, createRng(2)).save).toBe(all);
  });
});

describe('匯出匯入', () => {
  const { save } = createDrawSave('draw', 100, createRng(5));

  it('可還原且非明碼', async () => {
    const code = await encodeSave(save);
    expect(code).toMatch(/^[A-Za-z0-9+/=]+$/);
    expect(atob(code)).not.toContain('owned');
    expect(await decodeSave(`  ${code.slice(0, 20)}\n${code.slice(20)} `)).toEqual(save);
  });

  it('毀損、截斷或亂輸入會被拒絕', async () => {
    const code = await encodeSave(save);
    const flipped = code.slice(0, 40) + (code[40] === 'A' ? 'B' : 'A') + code.slice(41);
    await expect(decodeSave(flipped)).rejects.toThrow('檢查碼');
    await expect(decodeSave(code.slice(0, -8))).rejects.toThrow();
    await expect(decodeSave('哈囉')).rejects.toThrow('不是有效');
    await expect(decodeSave('')).rejects.toThrow('不是有效');
  });

  it('第 1 版存檔可升級', () => {
    const { cleared: _c, towers: _t, ...old } = save;
    expect(parseSave({ ...old, version: 1 })).toEqual(save);
  });

  it('關卡與塔進度不合法會被拒絕', () => {
    const run = { floor: 3, hp: 100, cooldowns: [0, 0, 0, 0, 0, 0], team: save.teams.teams[0] };
    const withRun = (r: object) => ({ ...save, towers: { ...save.towers, gothic: { best: 2, run: { ...run, ...r } } } });
    expect(parseSave(withRun({})).towers.gothic.run).toEqual(run);
    expect(() => parseSave(withRun({ floor: 51 }))).toThrow('塔');
    expect(() => parseSave(withRun({ hp: 0 }))).toThrow('塔');
    expect(() => parseSave({ ...save, cleared: ['x'] })).toThrow('關卡');
  });

  it('內容不合法會被拒絕', () => {
    expect(parseSave(JSON.parse(JSON.stringify(save)))).toEqual(save);
    expect(() => parseSave({ ...save, version: 99 })).toThrow('版本');
    expect(() => parseSave({ ...save, souls: -1 })).toThrow();
    expect(() => parseSave({ ...save, owned: { ...save.owned, '999': 1 } })).toThrow();
    expect(() => parseSave({ ...save, owned: { ...save.owned, '001': 11 } })).toThrow();
    const missing = CARDS.find((c) => !(c.id in save.owned))!.id;
    const teams = save.teams.teams.map((t, i) => (i === 0 ? [missing, ...t.slice(1)] : t));
    expect(() => parseSave({ ...save, teams: { ...save.teams, teams } })).toThrow('隊伍');
  });
});
