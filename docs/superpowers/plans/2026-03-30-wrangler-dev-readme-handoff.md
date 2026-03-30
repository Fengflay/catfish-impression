# Wrangler Dev README Handoff Implementation Plan

> **For agentic workers:** REQUIRED: Use superpowers:subagent-driven-development (if subagents available) or superpowers:executing-plans to implement this plan. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 讓 QA 可直接依標準文件完成 fresh local D1 migration、啟動 `wrangler dev` 與前端，再做基本驗證，不需任何未記錄覆蓋參數。

**Architecture:** 先用整合測試鎖住 `@catfish/backend` 的標準 dev 指令，避免 future-date 問題再次出現。接著只做最小設定修正，最後把 README 與 handoff 收斂成單一路徑，說清楚 root cause 與標準驗證流程。

**Tech Stack:** Node.js test runner、Wrangler 4、Cloudflare Workers/D1、Markdown 文件

---

### Task 1: 鎖住 backend dev script

**Files:**
- Create: `packages/backend/test/wrangler-config.test.js`
- Test: `packages/backend/test/wrangler-config.test.js`

- [ ] **Step 1: Write the failing test**

```js
test('backend dev script starts without needing a compatibility_date override', async () => {
  // spawn npm run dev -w @catfish/backend
  // fail if stderr contains future date error
  // pass only after stdout contains Ready on http://localhost:8787
})
```

- [ ] **Step 2: Run test to verify it fails**

Run: `node --test packages/backend/test/wrangler-config.test.js`
Expected: FAIL with `Compatibility date "... is in the future and unsupported"`

- [ ] **Step 3: Write minimal implementation**

```json
{
  "compatibility_date": "2026-03-29"
}
```

- [ ] **Step 4: Run test to verify it passes**

Run: `node --test packages/backend/test/wrangler-config.test.js`
Expected: PASS and reach `Ready on http://localhost:8787`

### Task 2: 收斂本機驗證文件

**Files:**
- Modify: `README.md`
- Create: `CMPAA-23-handoff.md`

- [ ] **Step 1: 更新 README**

寫出唯一推薦路徑：
- `npm install`
- `npm run db:migrate:local -w @catfish/backend`
- `npm run dev`
- 檢查 `http://localhost:8787/api/health` 與 `http://localhost:3000`

- [ ] **Step 2: 撰寫交接文件**

說明：
- 修正點是將 `compatibility_date` 從本地當天改為可穩定被 Wrangler 接受的日期
- 新的 QA 驗證指令
- 已執行的測試與本機驗證

- [ ] **Step 3: 跑最終驗證**

Run:
- `node --test packages/backend/test/wrangler-config.test.js`
- `npm test`
- `npm run build`

Expected:
- backend dev script PASS
- 既有測試全綠
- build 通過
