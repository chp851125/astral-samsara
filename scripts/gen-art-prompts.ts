import { mkdirSync, writeFileSync } from 'node:fs';
import { ATTRS, type Attr } from '../src/core/board';
import { SERIES, SERIES_LABEL, type Series } from '../src/core/skills';
import { CARDS } from '../src/data/cards';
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
  '單一角色，正面或四分之三側面，膝上構圖，臉部位於畫面上方三分之一並置中（隊伍小圖會裁成正方形）',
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
const RANK = { 3: '造型簡單樸素', 4: '造型精緻，有招牌武器或道具', 5: '造型極為華麗，氣場強大，有大面積特效' } as const;

/** 依名稱關鍵字決定外型，由上而下取第一個符合者 */
const LOOKS: [RegExp, string][] = [
  [/獵犬/, '體型壯碩、目露兇光的魔犬'],
  [/赤狐|火狐/, '尾巴蓬鬆的靈狐'],
  [/幼獅|飛獅/, '鬃毛飄揚的獅子'],
  [/海馬/, '身形優雅的幻獸海馬'],
  [/水母/, '半透明傘蓋、觸手飄逸的水母'],
  [/夜鶯|仙鶴|梟/, '展翅的靈鳥'],
  [/飛鹿|靈鹿/, '鹿角發光、騰躍而起的靈鹿'],
  [/白馬/, '鬃毛如流光的駿馬'],
  [/黑貓|貓靈/, '眼睛發亮的靈貓'],
  [/蝙蝠/, '張開雙翼的蝙蝠'],
  [/玄龜/, '背負古紋龜甲的幼龜'],
  [/麒麟/, '腳踏祥雲的瑞獸'],
  [/蛟影/, '盤旋水中的小蛟龍'],
  [/蛇精/, '人身蛇尾、眼神銳利的妖精'],
  [/鯉精/, '髮飾如魚鰭的鯉魚少女'],
  [/鴉妖/, '背生黑羽的鴉妖少年'],
  [/狐妖/, '九尾搖曳、笑容神秘的成年女子'],
  [/狼人/, '銀毛狼人，肌肉結實'],
  [/史萊姆/, '淚滴形、表情可愛的史萊姆'],
  [/食人花/, '長滿尖牙的巨大藤蔓花朵'],
  [/樹人/, '樹皮上有哭泣面孔的樹人'],
  [/石像/, '石質身軀、裂縫發光的石像怪'],
  [/傀儡|人偶/, '關節可動、眼神空洞的人偶'],
  [/骷髏/, '身著殘破禮服的骷髏'],
  [/南瓜燈/, '頭戴南瓜燈、提著燈籠的小妖'],
  [/暗物質獸/, '輪廓模糊、內含星點的暗影獸'],
  [/幽靈|女鬼/, '半透明、長髮飄動的幽魂'],
  [/燈靈|燈奴/, '寄宿於燈火中的小精靈'],
  [/水靈|木靈|精靈|妖精|水妖|小妖|小鬼|小天使/, '體型嬌小、表情靈動的精靈'],
  [/童/, '圓臉稚氣的侍童，衣著整齊，手捧道具'],
  [/學徒/, '抱著魔導書的年輕學徒'],
  [/人魚|龍女/, '耳鰭與鱗片點綴的水族女子'],
  [/女神|女王|女皇|女爵|女伯爵|星后|天女|聖女|仙子|仙$|琴仙|夫人/, '儀態高貴的女性，長髮與華服飄揚'],
  [/魔女|巫女|舞姬|血姬|舞者|歌者|修女|醫仙|丹師|咒師|藥師|琴師|織者|裁定者/, '氣質獨特的成年女性，手持代表其職業的法器'],
  [/天王|帝君|君王|聖主|聖君|公爵|伯爵|領主|冥主|劍尊|掌門|宗主|堂主|樓主|谷主|審判長/, '威嚴的成年領袖，披風或長袍獵獵'],
  [/騎士|鯨騎|衛兵|守衛|門神|侍者|哨兵|白矮星衛/, '全副鎧甲的戰士，持盾與長兵器'],
  [/劍|刀/, '身形俐落的劍客，持刃擺出架勢'],
  [/射手|神射|獵手|獵人|獵/, '拉弓瞄準或持弩的獵手'],
  [/刺客|斥候|行者|遊俠|槍使/, '動作敏捷、披著斗篷的潛行者'],
  [/祭司|占星師|術士|德魯伊|神父|道人|禪師|散仙|算者|判官|渡者|琴魔/, '身著儀式長袍的施術者，法器懸浮於身前'],
  [/鍛匠/, '手持巨鎚、肌肉結實的鍛造師'],
  [/偵探/, '身穿風衣、提著提燈的偵探'],
  [/公子|使|客|僧|者/, '神情從容的年輕旅人，手持隨身法器'],
];
const lookOf = (name: string) => LOOKS.find(([re]) => re.test(name))?.[1] ?? '神秘的異界存在';

const lines: string[] = [
  '# 立繪提示詞（Gemini）',
  '',
  '> 由 `npm run gen:art` 產生，請勿手動修改。',
  '',
  '## 使用方式',
  '1. 每張圖的提示詞＝「共同要求」＋「該系列風格」＋「該列描述」。同系列建議在同一段對話中連續生成，維持畫風一致。',
  '2. 轉成 WebP（品質約 80）並依下表檔名放入資料夾，重新建置後就會取代占位圖；開發中需重啟 `npm run dev`。',
  '',
  '| 種類 | 路徑 | 尺寸 | 建議大小 |',
  '| --- | --- | --- | --- |',
  '| 角色 | `public/cards/{id}.webp` | 600×800（3:4） | 120 KB 以下 |',
  '| Boss 與小怪 | `public/enemies/{檔名}.webp` | 640×640（1:1） | 100 KB 以下 |',
  '| 背景 | `public/bg/{檔名}.webp` | 1080×1920（9:16） | 250 KB 以下 |',
  '',
  '## 共同要求',
  ...COMMON.map((s) => `- ${s}`),
  '',
  '## 系列風格',
  ...SERIES.map((s) => `- **${SERIES_LABEL[s]}**：${STYLE[s]}`),
  '',
  '## 角色（150）',
];
for (const s of SERIES) {
  lines.push('', `### ${SERIES_LABEL[s]}`);
  for (const c of CARDS.filter((x) => x.series === s))
    lines.push(`- \`${c.id}.webp\` ${c.name}（${c.rarity}★）：${lookOf(c.name)}；${PALETTE[c.attr]}；${RANK[c.rarity]}`);
}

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
const missed = CARDS.filter((c) => lookOf(c.name) === '神秘的異界存在').map((c) => c.name);
console.log(`art-prompts.md：角色 ${CARDS.length}，未對應外型：${missed.join('、') || '無'}`);
