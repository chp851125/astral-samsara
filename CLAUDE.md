# 星界輪迴（astral-samsara）
轉珠 RPG，原創名稱／角色／美術。純靜態，部署 GitHub Pages，手機（直式）與桌機皆可玩。

## 技術
- Vite + React + TypeScript（strict）：選單與畫面用 React，轉珠盤用 Canvas（包成元件，拖曳中的狀態不放 React state）
- 不加路由、狀態管理、UI 元件庫
- 邏輯（`src/core/`）不依賴 React 與 DOM，用 Vitest 測試；資料在 `src/data/`，畫面在 `src/ui/`
- 各步驟規格見 `plan.md`（僅本機，不可 commit 或 push）
- `vite.config.ts` 的 base 為 `/astral-samsara/`

## 遊戲規格
- 屬性：火、水、風、光、暗，另有心珠
- 盤面 6 欄 × 5 列，限時拖曳轉珠
- 角色 150 隻：每屬性 30；三系列（星空神話／暗夜奇幻／東方仙俠）各 50，每系列每屬性 10。約 20 種技能模板配參數，資料用腳本依規則生成
- 隊伍 6 格：前 5 格為持有角色，第 6 格可從全圖鑑任選（可篩選，篩選值要記住）。第 1 與第 6 格隊長技同時生效
- 抽卡貨幣：星魂
- 開局模式：全卡／自訂選角／自訂抽卡數開局／闖關養成（過關得星魂、重複卡升級）
- 關卡：簡單／普通／困難；50 層與 100 層塔，固定樓層、血量不回滿，可中途存檔
- 區域：星界（主）、血月域、雲海仙境
- 存檔：localStorage，3 個存檔格，可繼續或重新開始（需確認）。可匯出成壓縮編碼文字（非明碼，含版本與檢查碼）並匯入
- 立繪：`public/cards/{id}.webp`，缺圖時顯示屬性色框占位

## 視覺
背景 #0b1030、面板 #171f4a、金線 #d8b45a、文字 #f4efdc。定義成 CSS 變數。

## Git 流程
- main 是線上版本，不直接在上面開發（僅空 repo 的初始 commit 例外）
- 每步開 `feat/`、`fix/`、`chore/` 分支 → commit → push → `gh pr create`（寫 title 與 description）
- `npm run build` 與測試通過才 `gh pr merge --merge --delete-branch`，再切回 main 並 pull

## 省 token
- 只做當前步驟，不重構無關程式，不預做後續功能
- 只讀需要的檔案；不讀 node_modules、dist、package-lock.json
- 不產生多餘文件與註解；回報限 5 行內

## 進度（完成後打勾）
- [x] 1 專案骨架與部署
- [x] 2 轉珠盤面：拖曳、消除、連鎖
- [x] 3 戰鬥：相剋、血量、敵人回合
- [x] 4 150 隻角色、技能模板、配隊
- [x] 5 開局模式、抽卡、存檔與匯出入
- [x] 6 關卡與塔
- [x] 7 立繪套用與打磨
