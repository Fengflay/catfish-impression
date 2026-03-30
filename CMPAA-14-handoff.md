# CMPAA-14 交接文件

## 任務

- Sprint 1 會員中心與付費牆
- 範圍：方案顯示、剩餘額度、付款紀錄入口

## 本次完成

- Dashboard 會員中心補齊付款紀錄列表，與現有方案、到期日、剩餘額度同頁顯示
- `/api/user/dashboard` 回傳 `paymentHistory`，供前端會員中心使用
- 建立綠界訂單時同步寫入 `payments` 紀錄
- 綠界成功/失敗/取消回調時同步更新 `payments` 狀態，避免只有 `subscriptions` 有資料
- 補測試覆蓋付款紀錄回寫與會員中心付款紀錄 API

## 主要檔案

- `packages/backend/src/routes/payment.js`
- `packages/backend/src/index.js`
- `packages/backend/test/payment.test.js`
- `packages/backend/test/generation.test.js`
- `packages/backend/test/helpers/test-env.js`
- `packages/frontend/src/pages/DashboardPage.jsx`

## 驗證結果

- `npm test`：通過
- `npm run build`：通過

## 備註

- 前端仍以伺服器會員狀態為準，沒有把權益判斷放到 client
- `vite build` 有既有 chunk size warning，未在本任務內處理
