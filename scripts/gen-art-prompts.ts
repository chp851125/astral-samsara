import { mkdirSync, writeFileSync } from 'node:fs';
import { ATTRS, type Attr } from '../src/core/board';
import type { Rarity } from '../src/core/cards';
import { SERIES, SERIES_LABEL, type Series } from '../src/core/skills';
import { ART, type ArtSpec } from '../src/data/art';
import { CARD_BY_ID } from '../src/data/cards';
import { MOB_NAMES, REGION_LABEL, STAGES, TOWER_BOSSES, TOWER_LABEL } from '../src/data/enemies';

const STYLE: Record<Series, string> = {
  astral:
    '日系手機遊戲卡牌立繪，精緻厚塗，星空神話風。深藍夜空與星雲背景，金色星軌與星座線條點綴，服飾帶有天文儀器、星圖紋樣與鎏金鎧甲，光源來自人物背後的星體，氣氛莊嚴神聖。',
  gothic:
    '日系手機遊戲卡牌立繪，精緻厚塗，暗夜奇幻風。血月、哥德式古堡與薄霧背景，暗紅與墨黑為底，服飾帶有蕾絲、皮革、銀飾與玫瑰荊棘紋樣，冷色月光側打光，氣氛華麗而危險。',
  xianxia:
    '日系手機遊戲卡牌立繪，精緻厚塗，東方仙俠風。雲海、仙山與亭台背景，水墨暈染結合細膩上色，服飾為飄逸漢服、玉佩與刺繡雲紋，柔和天光，氣氛空靈出塵。',
};
const COMMON = [
  '背景簡潔不搶主體，四周留少量空間，畫面中不要出現任何文字、標誌、邊框或浮水印',
  '角色為原創設計，不要模仿任何既有作品、神祇畫像或真實人物',
];
const PALETTE: Record<Attr, string> = {
  fire: '紅橙配色，火焰與餘燼環繞',
  water: '藍青配色，水流與冰晶環繞',
  wind: '翠綠配色，風旋與飛葉環繞',
  light: '金白配色，光輝與光羽環繞',
  dark: '紫黑配色，暗影與紫霧環繞',
};
const RANK: Record<Rarity, string> = {
  5: '大動作、爆發特效、強烈透視、高對比光影',
  4: '招牌動作、中量特效、完整場景',
  3: '自然姿勢、少量特效、簡單場景、服裝樸素，畫工與其他角色同樣精緻',
};

const ART_STYLE =
  '日系奇幻手遊卡牌立繪，半寫實厚塗，細膩線稿，強烈明暗與材質細節，寫實頭身比例。不要 Q 版、大頭、卡通表情。3:4，無文字、無邊框。臉部在畫面上方三分之一且水平置中。';
const GENDER = { female: '女性', male: '男性' } as const;

function cardPrompt(a: ArtSpec, rarity: Rarity): string[] {
  return [
    ART_STYLE,
    '',
    `單一人型角色，原創設計。${GENDER[a.gender]}，外貌約 ${a.age} 歲。`,
    `臉部：${a.face}`,
    `髮型：${a.hair}`,
    `服裝：${a.outfit}`,
    `姿勢：${a.pose}`,
    `鏡頭：${a.camera}`,
    `背景：${a.background}`,
    `配色：${a.palette}`,
    `表現強度：${RANK[rarity]}`,
  ];
}

const lines: string[] = [
  '# 立繪提示詞（Gemini）',
  '',
  '> 由 `npm run gen:art` 產生，請勿手動修改。角色資料在 `src/data/art/`。',
  '',
  '## 角色共用畫風',
  ART_STYLE,
  '',
  '（已包含在每個角色的程式碼區塊內；系列只影響服飾紋樣與場景。）',
  '',
  '## 使用方式',
  '1. 角色：複製該角色的整個程式碼區塊直接貼上，不必再拼接。',
  '2. 每張開新對話，可附 001 成品並註明「只參考畫風」。',
  '3. Boss、小怪、背景：提示詞＝「Boss、小怪、背景的共同要求與系列風格」＋該段共同描述＋該列描述。',
  '4. 轉成 WebP（品質約 80）並依下表檔名放入資料夾，重新建置後就會取代占位圖；開發中需重啟 `npm run dev`。',
  '',
  '| 種類 | 路徑 | 尺寸 | 建議大小 |',
  '| --- | --- | --- | --- |',
  '| 角色 | `public/cards/{id}.webp` | 600×800（3:4） | 120 KB 以下 |',
  '| Boss 與小怪 | `public/enemies/{檔名}.webp` | 640×640（1:1） | 100 KB 以下 |',
  '| 背景 | `public/bg/{檔名}.webp` | 1080×1920（9:16） | 250 KB 以下 |',
  '',
  '## 角色（150）',
];
for (const s of SERIES) {
  lines.push('', `### ${SERIES_LABEL[s]}`);
  for (const a of ART[s]) {
    const c = CARD_BY_ID.get(a.id)!;
    lines.push('', `#### \`${c.id}.webp\` ${c.name}（${c.rarity}★）`, '', '```text', ...cardPrompt(a, c.rarity), '```');
  }
}

lines.push(
  '',
  '## Boss、小怪、背景的共同要求與系列風格',
  ...COMMON.map((s) => `- ${s}`),
  ...SERIES.map((s) => `- **${SERIES_LABEL[s]}**：${STYLE[s]}`),
);

const BOSS_NOTE = '巨大而有壓迫感的首領，全身入鏡並置中，深色單純背景，邊緣漸暗';
lines.push('', '## Boss（35）', '', `共同描述：${BOSS_NOTE}。風格沿用所屬區域對應的系列。`);
for (const s of SERIES) {
  lines.push('', `### ${REGION_LABEL[s]}（${SERIES_LABEL[s]}風格）`);
  STAGES[s].forEach((st, i) =>
    lines.push(`- \`boss-${s}-s${i + 1}.webp\` ${st.boss}：「${st.name}」的首領；${PALETTE[ATTRS[i]]}`),
  );
  TOWER_BOSSES[s].forEach((name, i) => {
    const floor = (i + 1) * 10;
    const id = `boss-${s}-t${String(floor).padStart(3, '0')}`;
    lines.push(`- \`${id}.webp\` ${name}：${TOWER_LABEL[s]}第 ${floor} 層守關者；${PALETTE[ATTRS[i % ATTRS.length]]}`);
  });
}

lines.push('', '## 小怪（15）', '', '共同描述：體型較小的魔物，全身入鏡並置中，深色單純背景。');
for (const s of SERIES)
  for (const a of ATTRS) lines.push(`- \`mob-${s}-${a}.webp\` ${MOB_NAMES[s][a]}：${SERIES_LABEL[s]}風格；${PALETTE[a]}`);

lines.push(
  '',
  '## 背景（4）',
  '',
  '共同描述：直式場景，無人物、無文字；中央與下半部偏暗且細節少，避免干擾介面文字。',
  '- `home.webp` 首頁：深藍星空中的巨大金色星盤與輪迴之環，遠方星河流轉',
  '- `astral.webp` 星界：漂浮於星雲間的殘破神殿與星橋',
  '- `gothic.webp` 血月域：血月下的哥德古堡與枯木荒原',
  '- `xianxia.webp` 雲海仙境：雲海之上的仙山、瀑布與亭台',
);

mkdirSync(new URL('../docs', import.meta.url), { recursive: true });
writeFileSync(new URL('../docs/art-prompts.md', import.meta.url), lines.join('\n') + '\n');
console.log(`art-prompts.md：角色 ${SERIES.reduce((n, s) => n + ART[s].length, 0)}`);
