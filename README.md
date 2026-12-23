# 星界輪迴（astral-samsara）

網頁版轉珠 RPG，手機（直式）與桌機都能玩，不需安裝。

**線上遊玩：** https://chp851125.github.io/astral-samsara/

## 玩法

- 6×5 盤面，限時拖曳轉珠，消除對應屬性的珠子來攻擊；一次相連消除 5 顆以上會攻擊全體
- 火、水、風、光、暗五屬性，外加回血用的心珠
- 150 隻角色，不需培養，重點在抽卡與配隊
- 隊伍 6 格：前 5 格用持有角色，第 6 格可從全圖鑑任選，第 1 與第 6 格的隊長技同時生效
- 三個區域的關卡（簡單／普通／困難），以及 50 層與 100 層塔
- 四種開局：全卡、自訂選角、自訂抽卡數、闖關養成
- 3 個存檔格，存在瀏覽器的 localStorage；清除瀏覽器資料前記得先匯出存檔

## 本機執行

```bash
npm install
npm run dev
```

其他指令：`npm run build`（建置）、`npm test`（測試）、`npm run gen:cards`（重新產生角色資料）。

使用 Vite + React + TypeScript，轉珠盤以 Canvas 繪製。

## 現況

主要功能已完成，目前沒有後續更新計畫。

- 轉珠手感偏敏感，手指稍微越過格線就會換珠。判定範圍在 `src/ui/BoardCanvas.tsx` 的 `cell * 0.52`，調小會比較不容易誤觸
- 尚未放入立繪，角色以屬性色框顯示。圖檔放到 `public/cards/{id}.webp` 即會套用，提示詞在 `docs/art-prompts.md`
