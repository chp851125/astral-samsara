import { writeFileSync } from 'node:fs';
import { ATTRS, type Attr, type OrbType } from '../src/core/board';
import type { Card, Rarity } from '../src/core/cards';
import { createRng, pick } from '../src/core/rng';
import { ACTIVE_TYPES, LEADER_TYPES, SERIES, type ActiveSkill, type LeaderSkill, type Series } from '../src/core/skills';

// 每組 10 名，依序為 5★×2、4★×4、3★×4
const NAMES: Record<Series, Record<Attr, string>> = {
  astral: {
    fire: '曜焰天王赫黎 日冕女神緋嵐 炎座騎士洛緹雅 赤彗射手芙蕾 熔核鍛匠巴烈 烽星祭司伊莎 星火學徒 彗尾狐耳術士 焰環獅鬃勇士 隕鐵衛兵',
    water: '滄瀾星后瑟琳 冰環守望者涅溫 潮月歌者蜜菈 寒宿槍使奧特 深空鯨騎諾亞 霧河占星師雪黛 銀河汲水使 冰鰭理纜水手 潮汐侍童 霜傘舞伶',
    wind: '蒼穹御風者艾洛娜 翠星女王希維 流雲劍士凱倫 風宿琴師莉歐 星塵遊俠塔克 青彗信使露恩 星風尖耳童 翠羽夜歌伶 氣旋鹿角行者 林宿哨兵',
    light: '晨曦聖主路茲 極光天女奧蕾 白矮星衛格蘭 星軌織者米蘿 耀日神射亞恩 天秤裁定者琉絲 光塵小羽童 流星馬耳騎手 星燈使者 銀翼獅鬃衛',
    dark: '虛空帝君薩隆 蝕月女皇妮克絲菈 黑洞行者維德 暗星巫女茉莉安 冥宿劍客雷伽 星墓看守者卡珊 暗質獸爪行客 蝕影貓耳竊星者 夜梟觀星人 隕星機偶匠',
  },
  gothic: {
    fire: '煉獄公爵伐林 血焰魔女蘿莎 焚城騎士多恩 火刑獵人葛雷 硫磺咒師艾達 燼羽舞姬卡門 燭角小廝 獄犬耳馴獸師 熔紋石膚拳師 南瓜燈童',
    water: '沉淵女伯爵伊芙 寒霧領主席拉斯 溺月人魚米蕾 冰棺騎士霍芙娜 毒沼藥師貝拉 雨夜偵探文森 沼澤蘆葦巫 冰骨守墓人 霧港幽魂水手 淚滴凝露使',
    wind: '荊棘女王薇奧拉 狼嘯伯爵羅根 夜鴉斥候蕾雯 腐林德魯伊摩爾 風魔舞者希芙 綠刃刺客尤恩 哭木樵夫 銀毛狼耳傭兵 風鈴翼匠 藤花溫室園丁',
    light: '銀輝聖女克萊兒 審判長奧古斯 驅魔神父班恩 聖銀獵手艾莉絲 燭光修女瑪婷 白薔薇騎士里昂 銀鐘守衛 石翼聖堂守望者 螢光採燈人 白蠟縫衣侍女',
    dark: '永夜君王德拉文 緋瞳血姬莉莉亞 幽影刺客凱因 死靈術士墨菲 黑薔薇夫人黛芙 斷頭騎士沃爾妲 蝠翼夜賊 骨面侍者 咒縫人偶師 影貓耳信使',
  },
  xianxia: {
    fire: '焚天劍尊燭羽 鳳鳴仙子朱璃 赤霄道人炎歸 離火丹師紅芍 炎刀俠客陸焱 朱雀堂主南燼 丹爐童子 赤尾狐耳煙火師 炎符小道姑 烈陽武僧',
    water: '滄海龍女敖瀾 寒江劍仙沈霜 聽雨樓主蘇湄 玄冰掌門冷澈 墨蓮醫仙白芷 渡江客江臨 荷葉水童 玄龜負碑郎 碧波鯉鱗採珠女 寒潭蛟角漁郎',
    wind: '青冥劍主風瑤 竹海散仙葉聽塵 逐風刀客蕭然 青鸞使綠蘿 御笛公子聞笙 百草谷主柳青禾 竹葉編籃匠 鶴羽傳簡使 山風木紋樵夫 踏雲鹿角藥童',
    light: '崑崙聖君白曜 月宮琴仙素綰 金光禪師淨塵 天機算者明夷 玉京劍侍顧昭 朝陽宗主晏清 兔耳搗藥師 金甲門神 祥雲麟角禮官 紙鳶童子',
    dark: '九幽冥主夜闌 忘川渡者孟離 影月樓主墨染 噬魂琴魔絃歌 玄衣判官謝無咎 靈狐妖姬蘇綃 紙傘幽魂女 鴉羽報喪郎 招魂提燈人 墨鱗蛇瞳繡娘',
  },
};

const BASE: Record<Rarity, { hp: number; atk: number; rcv: number }> = {
  3: { hp: 1300, atk: 520, rcv: 130 },
  4: { hp: 1810, atk: 755, rcv: 180 },
  5: { hp: 2465, atk: 1075, rcv: 245 },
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
      return { type, cd: byRarity(r, 8, 7, 6), from: pick(rng, others), to: attr, ...(r === 5 && { plus: true }) };
    case 'create':
      return { type, cd: byRarity(r, 7, 7, 6), to: attr, count: byRarity(r, 4, 6, 8), ...(r === 5 && { plus: true }) };
    case 'enhance':
      return { type, cd: byRarity(r, 7, 6, 5), attr };
    case 'freeMove':
      return { type, cd: byRarity(r, 9, 8, 7), sec: byRarity(r, 5, 7, 10) };
    case 'rally':
      return { type, cd: byRarity(r, 11, 10, 10), mult: byRarity(r, 1.2, 1.35, 1.6), turns };
    case 'heartAs':
      return { type, cd: byRarity(r, 9, 8, 8), attr, pct: byRarity(r, 50, 75, 100), turns };
    case 'gravity':
      return { type, cd: byRarity(r, 12, 11, 10), pct: byRarity(r, 15, 20, 30) };
    case 'drain':
      return { type, cd: byRarity(r, 9, 9, 8), pct: byRarity(r, 5, 8, 12), turns };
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
    case 'bigGroup':
      return { type, count: byRarity(r, 4, 5, 5), mult: byRarity(r, 1.5, 2.2, 2.8) };
    case 'heartAs':
      return { type, attr, pct: byRarity(r, 25, 50, 50), mult: byRarity(r, 1.4, 1.8, 2.3) };
    case 'plusOrb':
      return { type, attr, mult: byRarity(r, 1.4, 1.8, 2.3) };
    case 'dropUp':
      return { type, attr, pct: byRarity(r, 8, 12, 15), mult: byRarity(r, 1.4, 1.8, 2.3) };
    case 'moveTime':
      return { type, sec: byRarity(r, 1, 1.5, 2), mult: byRarity(r, 1.3, 1.6, 2) };
    case 'endure':
      return { type, pct: byRarity(r, 70, 60, 50), mult: byRarity(r, 1.3, 1.6, 2) };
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
        activeSkill: makeActive(ACTIVE_TYPES[(i * 8 + s * 4 + a) % ACTIVE_TYPES.length], attr, rarity),
      });
    }),
  ),
);

writeFileSync(new URL('../src/data/cards.json', import.meta.url), `[\n${cards.map((c) => JSON.stringify(c)).join(',\n')}\n]\n`);
console.log(`cards.json：${cards.length} 隻`);
