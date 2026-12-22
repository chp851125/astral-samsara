import type { Attr } from '../core/board';
import type { Series } from '../core/skills';

export const REGION_LABEL: Record<Series, string> = { astral: '星界', gothic: '血月域', xianxia: '雲海仙境' };
export const TOWER_LABEL: Record<Series, string> = { astral: '星界塔', gothic: '血月塔', xianxia: '雲海塔' };
export const TOWER_FLOORS: Record<Series, number> = { astral: 100, gothic: 50, xianxia: 50 };

export const MOB_NAMES: Record<Series, Record<Attr, string>> = {
  astral: { fire: '燼星狼', water: '凝霜水母', wind: '星嵐鳥', light: '碎光靈', dark: '虛影蟲' },
  gothic: { fire: '血焰蝠', water: '腐水屍', wind: '枯藤怪', light: '蒼白修士', dark: '夜行骸骨' },
  xianxia: { fire: '赤炎妖', water: '寒潭鯉', wind: '竹精', light: '石獅靈', dark: '墨影鬼' },
};

/** 依屬性火、水、風、光、暗排列，對應各區域第 1–5 關 */
export const STAGES: Record<Series, { name: string; boss: string }[]> = {
  astral: [
    { name: '隕火荒原', boss: '隕火巨獸' },
    { name: '霜環海', boss: '霜環古鯨' },
    { name: '蒼嵐星橋', boss: '蒼嵐翼龍' },
    { name: '晨曜聖殿', boss: '晨曜守護者' },
    { name: '虛空裂隙', boss: '虛空吞星者' },
  ],
  gothic: [
    { name: '焦土刑場', boss: '焦土行刑官' },
    { name: '溺水墓園', boss: '溺亡新娘' },
    { name: '荊棘古堡', boss: '荊棘城主' },
    { name: '蒼白教堂', boss: '蒼白主教' },
    { name: '血月王座', boss: '血月親王' },
  ],
  xianxia: [
    { name: '丹火谷', boss: '丹火狂仙' },
    { name: '寒淵水府', boss: '寒淵龍將' },
    { name: '萬竹迷陣', boss: '萬竹妖王' },
    { name: '玉京天門', boss: '玉京鎮門神' },
    { name: '忘川渡口', boss: '忘川引魂使' },
  ],
};

/** 每 10 層一名，屬性依序循環 */
export const TOWER_BOSSES: Record<Series, string[]> = {
  astral: [
    '熾星魔像', '寒彗女妖', '星風獵王', '天秤執政官', '蝕日魔蛇',
    '恆星熔爐', '冰河紀元', '蒼穹暴君', '白矮星帝', '輪迴之眼',
  ],
  gothic: ['獄炎屠夫', '沉棺海妖', '狼王芬里斯', '聖骸騎士', '夜之始祖'],
  xianxia: ['燎原火鳳', '覆海蛟王', '罡風鵬祖', '金身羅剎', '太陰鬼帝'],
};
