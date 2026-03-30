# CMPAA-22 交接文件

## 任務

- Sprint 1 Iterate：Pricing / Login / Register 價值主張與差異化強化
- 範圍：既有 `PricingPage`、`LoginPage`、`RegisterPage` 文案與資訊層級調整，不新增新流程

## 本次完成

- Pricing 首屏改為直接說明這是給台灣品牌用的「繁中社群輪播工作流」，不是通用 AI 生成器
- Pricing 補上 IG / FB / Threads / LINE OA 發佈情境、免費試用價值、`NT$199/月` 升級理由與台灣金流敘述
- Login / Register 改為雙欄版型，在登入前就先說清楚產品輸出是封面、逐頁重點、CTA 建議，不是聊天框
- 抽出前端共用文案模組，讓 Pricing / Login / Register 三頁差異化訊息一致
- 新增前端內容測試，鎖定三頁必須出現的在地化價值訊息，並把 root `npm test` 納入前端測試

## 主要檔案

- `packages/frontend/src/content/marketingCopy.js`
- `packages/frontend/src/components/AuthValuePanel.jsx`
- `packages/frontend/src/pages/PricingPage.jsx`
- `packages/frontend/src/pages/LoginPage.jsx`
- `packages/frontend/src/pages/RegisterPage.jsx`
- `packages/frontend/test/marketingCopy.test.js`
- `package.json`

## QA 驗收重點

- Pricing 首屏要在 30 秒內看懂「繁中社群輪播包」、「IG / FB / Threads / LINE OA」、「不是通用 AI」
- Pricing 付費方案卡要看得到 `NT$199/月`、封面/逐頁重點/CTA 建議、以及台灣金流升級理由
- Login 左側說明區要明確寫出「不是通用 AI 聊天框」與台灣社群使用情境
- Register 左側說明區要明確寫出「免費試 2 個主題包」、「台灣繁中」、「升級 NT$199/月」

## 驗證結果

- `npm test`：通過（18/18）
- `npm run build`：通過

## 已知問題

- `vite build` 仍有既有 chunk size warning，這次任務未處理切 chunk
