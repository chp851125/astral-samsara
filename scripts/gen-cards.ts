import { writeFileSync } from 'node:fs';
import { ATTRS, type Attr, type OrbType } from '../src/core/board';
import type { Card, Rarity } from '../src/core/cards';
import { createRng, pick } from '../src/core/rng';
import { ACTIVE_TYPES, LEADER_TYPES, SERIES, type ActiveSkill, type LeaderSkill, type Series } from '../src/core/skills';

// 每組 10 名，依序為 5★×2、4★×4、3★×4
const NAMES: Record<Series, Record<Attr, string>> = {
  astral: {
    fire: '曜焰天王赫黎 日冕女神緋嵐 炎座騎士洛恩 赤彗射手芙蕾 熔核鍛匠巴烈 烽星祭司伊莎 星火學徒 彗尾赤狐 焰環幼獅 隕鐵衛兵',
    water: '滄瀾星后瑟琳 冰環守望者涅溫 潮月歌者蜜菈 寒宿槍使奧特 深空鯨騎諾亞 霧河占星師雪黛 銀河水靈 冰晶海馬 潮汐侍童 霜星水母',
    wind: '蒼穹御風者艾洛 翠星女王希維 流雲劍士凱倫 風宿琴師莉歐 星塵遊俠塔克 青彗信使露恩 星風小精靈 翠羽夜鶯 氣旋飛鹿 林宿哨兵',
    light: '晨曦聖主路茲 極光天女奧蕾 白矮星衛格蘭 星軌織者米蘿 耀日神射亞恩 天秤裁定者琉絲 光塵小天使 流星白馬 星燈使者 銀翼飛獅',
    dark: '虛空帝君薩隆 蝕月女皇妮克絲菈 黑洞行者維德 暗星巫女茉莉安 冥宿劍客雷伽 星墓看守者卡珊 暗物質獸 蝕影黑貓 夜宿梟 隕星傀儡',
  },
  gothic: {
    fire: '煉獄公爵伐林 血焰魔女蘿莎 焚城騎士多恩 火刑獵人葛雷 硫磺咒師艾達 燼羽舞姬卡門 燭火小鬼 地獄獵犬 熔岩石像 南瓜燈童',
    water: '沉淵女伯爵伊芙 寒霧領主席拉斯 溺月人魚米蕾 冰棺騎士霍夫 毒沼藥師貝拉 雨夜偵探文森 沼澤水妖 冰霜骷髏 霧港幽靈 淚滴史萊姆',
    wind: '荊棘女王薇奧拉 狼嘯伯爵羅根 夜鴉斥候雷文 腐林德魯伊摩爾 風魔舞者希芙 綠刃刺客尤恩 哭嚎樹人 銀毛狼人 風鈴妖精 藤蔓食人花',
    light: '銀輝聖女克萊兒 審判長奧古斯 驅魔神父班恩 聖銀獵手艾莉絲 燭光修女瑪婷 白薔薇騎士里昂 銀鐘守衛 聖堂石像鬼 螢光燈靈 白蠟人偶',
    dark: '永夜君王德拉文 緋瞳血姬莉莉亞 幽影刺客凱因 死靈術士墨菲 黑薔薇夫人黛芙 斷頭騎士沃克 夜翼蝙蝠 骷髏侍者 詛咒人偶 影子貓靈',
  },
  xianxia: {
    fire: '焚天劍尊燭羽 鳳鳴仙子朱璃 赤霄道人炎歸 離火丹師紅芍 炎刀俠客陸焱 朱雀堂主南燼 丹爐童子 赤尾火狐 炎符小妖 烈陽武僧',
    water: '滄海龍女敖瀾 寒江劍仙沈霜 聽雨樓主蘇湄 玄冰掌門冷澈 墨蓮醫仙白芷 渡江客江臨 荷葉水童 玄龜幼獸 碧波鯉精 寒潭蛟影',
    wind: '青冥劍主風瑤 竹海散仙葉聽塵 逐風刀客蕭然 青鸞使綠蘿 御笛公子聞笙 百草谷主柳青禾 竹葉小妖 青羽仙鶴 山風木靈 踏雲靈鹿',
    light: '崑崙聖君白曜 月宮琴仙素綰 金光禪師淨塵 天機算者明夷 玉京劍侍顧昭 朝陽宗主晏清 玉兔藥童 金甲門神 祥雲麒麟 紙鳶靈童',
    dark: '九幽冥主夜闌 忘川渡者孟離 影月樓主墨染 噬魂琴魔絃歌 玄衣判官謝無咎 靈狐妖姬蘇綃 紙傘女鬼 黑羽鴉妖 招魂燈奴 墨影蛇精',
  },
};

const BASE: Record<Rarity, { hp: number; atk: number; rcv: number }> = {
  3: { hp: 900, atk: 360, rcv: 90 },
  4: { hp: 1250, atk: 520, rcv: 125 },
  5: { hp: 1700, atk: 740, rcv: 170 },
};
/** 攻擊／均衡／體力／回復 */
const BUILDS = [
  { hp: 0.88, atk: 1.2, rcv: 0.75 },
  { hp: 1, atk: 1, rcv: 1 },
  { hp: 1.25, atk: 0.88, rcv: 0.85 },
  { hp: 0.95, atk: 0.85, rcv: 1.55 },
];

const rng = createRng(20250101);
const byRarity = <T>(r: Rarity, three: T, four: T, five: T): T => (r === 3 ? three : r === 4 ? four : five);

function makeActive(type: ActiveSkill['type'], attr: Attr, r: Rarity): ActiveSkill {
  const others: OrbType[] = [...ATTRS, 'heart' as const].filter((t) => t !== attr);
  const turns = byRarity(r, 1, 2, 3);
  switch (type) {
    case 'convert':
      return { type, cd: byRarity(r, 8, 7, 6), from: pick(rng, others), to: attr };
    case 'create':
      return { type, cd: byRarity(r, 7, 7, 6), to: attr, count: byRarity(r, 4, 6, 8) };
    case 'reshuffle':
      return { type, cd: byRarity(r, 7, 5, 4) };
    case 'boost':
      return { type, cd: byRarity(r, 10, 10, 9), attr, mult: byRarity(r, 1.3, 1.5, 1.8), turns };
    case 'comboUp':
      return { type, cd: byRarity(r, 9, 9, 8), add: byRarity(r, 2, 3, 4), turns };
    case 'burst':
      return { type, cd: byRarity(r, 9, 8, 7), attr, mult: byRarity(r, 6, 10, 15) };
    case 'poison':
      return { type, cd: byRarity(r, 9, 9, 8), mult: byRarity(r, 2, 3, 4), turns: byRarity(r, 3, 4, 5) };
    case 'heal':
      return { type, cd: byRarity(r, 8, 8, 7), pct: byRarity(r, 25, 40, 60) };
    case 'delay':
      return { type, cd: byRarity(r, 12, 11, 12), turns: byRarity(r, 1, 1, 2) };
    case 'reduce':
      return { type, cd: byRarity(r, 9, 9, 8), pct: byRarity(r, 30, 40, 50), turns };
    case 'breakDef':
      return { type, cd: byRarity(r, 9, 8, 8), pct: byRarity(r, 50, 75, 100), turns };
    case 'moveTime':
      return { type, cd: byRarity(r, 7, 7, 6), sec: byRarity(r, 2, 3, 4), turns };
    case 'purify':
      return { type, cd: byRarity(r, 6, 6, 5), heal: byRarity(r, 5, 15, 30) };
    case 'shatter':
      return { type, cd: byRarity(r, 9, 8, 7), mult: byRarity(r, 2, 4, 8) };
    case 'unseal':
      return { type, cd: byRarity(r, 8, 7, 7), charge: byRarity(r, 1, 1, 2) };
  }
}

function makeLeader(type: LeaderSkill['type'], attr: Attr, series: Series, r: Rarity): LeaderSkill {
  switch (type) {
    case 'attrAtk':
      return { type, attr, mult: byRarity(r, 1.5, 2, 2.5) };
    case 'attrVital':
      return { type, attr, atk: byRarity(r, 1.3, 1.6, 2), hp: byRarity(r, 1.2, 1.3, 1.5) };
    case 'seriesAtk':
      return { type, series, mult: byRarity(r, 1.5, 2, 2.5) };
    case 'comboAtk':
      return { type, combo: byRarity(r, 4, 5, 6), mult: byRarity(r, 1.6, 2.2, 3) };
    case 'hpHigh':
      return { type, pct: byRarity(r, 80, 70, 60), mult: byRarity(r, 1.5, 2, 2.5) };
    case 'hpLow':
      return { type, pct: byRarity(r, 40, 45, 50), mult: byRarity(r, 1.8, 2.4, 3) };
    case 'rainbow':
      return { type, kinds: byRarity(r, 3, 4, 4), mult: byRarity(r, 1.5, 2.2, 2.8) };
    case 'guard':
      return { type, pct: byRarity(r, 15, 20, 30), rcv: byRarity(r, 1.2, 1.4, 1.7) };
  }
}

const cards: Card[] = [];
SERIES.forEach((series, s) =>
  ATTRS.forEach((attr, a) =>
    NAMES[series][attr].split(' ').forEach((name, i) => {
      const rarity: Rarity = i < 2 ? 5 : i < 6 ? 4 : 3;
      const build = BUILDS[(i + s + a) % BUILDS.length];
      const stat = (key: 'hp' | 'atk' | 'rcv') =>
        Math.round((BASE[rarity][key] * build[key] * (0.95 + rng() * 0.1)) / 5) * 5;
      cards.push({
        id: String(cards.length + 1).padStart(3, '0'),
        name,
        series,
        attr,
        rarity,
        hp: stat('hp'),
        atk: stat('atk'),
        rcv: stat('rcv'),
        leaderSkill: makeLeader(LEADER_TYPES[(i * 3 + s + a * 2) % LEADER_TYPES.length], attr, series, rarity),
        activeSkill: makeActive(ACTIVE_TYPES[(i * 7 + s * 4 + a) % ACTIVE_TYPES.length], attr, rarity),
      });
    }),
  ),
);

writeFileSync(new URL('../src/data/cards.json', import.meta.url), `[\n${cards.map((c) => JSON.stringify(c)).join(',\n')}\n]\n`);
console.log(`cards.json：${cards.length} 隻`);
