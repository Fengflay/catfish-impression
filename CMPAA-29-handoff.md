# CMPAA-29 交接文件

## 任務

- [Sprint 1][Post-Ship] 前端 build 警告收斂
- 範圍：修正 production 打包模式受外部 `NODE_ENV=development` 汙染、重新量測 bundle，並分類 chunk warning 與 npm warning

## 本次完成

- 更新 `packages/frontend/package.json`
  - 將 frontend build script 改為 `NODE_ENV=production vite build`
  - 讓 repo 受控入口 `npm run build -w @catfish/frontend` 與根層 `npm run build` 都固定使用 production runtime
- 新增 `packages/frontend/test/buildMode.test.js`
  - 鎖住回歸案例：即使外部環境帶入 `NODE_ENV=development`，build 仍必須輸出 production 模式
  - 驗證 debug 輸出不可再是 `DEV: true / PROD: false`
  - 驗證 bundle 不可含 `jsxDEV` 與 `react-stack-top-frame`
- 更新 `README.md`
  - 補充 build mode 保護機制
  - 明確標示 `npm warn Unknown env config "auto-install-peers"` / `"recursive"` 來自外部環境變數
  - 補充排除方式：`unset npm_config_auto_install_peers`、`unset npm_config_recursive`

## 主要檔案

- `packages/frontend/package.json`
- `packages/frontend/test/buildMode.test.js`
- `README.md`
- `CMPAA-29-handoff.md`

## Warning 分類

### 已修正的 repo 問題

- production build 受外部 `NODE_ENV=development` 汙染
  - 修正前：正式打包仍帶入 React dev runtime，bundle 含 `jsxDEV`
  - 修正後：repo 受控 build 入口強制以 production 模式輸出

### 外部環境噪音

- `npm warn Unknown env config "auto-install-peers"`
- `npm warn Unknown env config "recursive"`

根因：

- 目前執行環境有注入：
  - `npm_config_auto_install_peers=true`
  - `npm_config_recursive=true`
- 這不是 repo 內 `.npmrc` 或 package script 設定，而是外部 shell / npm 相容層注入

排除方式：

```bash
unset npm_config_auto_install_peers
unset npm_config_recursive
npm run build
```

## Bundle 量測

- 修正前：
  - `dist/assets/index-BuZMA73o.js` 524.68 kB
  - 仍出現 Vite chunk size warning
- 修正後：
  - `dist/assets/index-CaZbQrQg.js` 262.88 kB
  - `npm run build` 不再出現 chunk size warning

## 驗證結果

- `node --test packages/frontend/test/buildMode.test.js`：通過
- `node --test packages/frontend/test/*.test.js`：通過（4/4）
- `NODE_ENV=development npm run build -w @catfish/frontend`：通過
- `NODE_ENV=development npm run build`：通過

## QA / CTO 驗收重點

- 驗收請使用 repo 受控入口：

```bash
NODE_ENV=development npm run build
```

- 預期結果：
  - frontend 仍以 `NODE_ENV=production vite build` 執行
  - 不再出現 chunk size warning
  - npm warning 若仍出現，屬外部環境噪音，不是 repo 內設定問題

## 已知問題

- 若直接繞過 repo script，手動執行 `NODE_ENV=development npx vite build --debug`，仍會重現 Vite 自身讀到污染環境的 debug 輸出；本次修正範圍是 Contract 驗收要求的 repo 受控 build 入口 `npm run build`
- 本次未做額外 chunk split 重構，因在 production runtime 生效後，現有 bundle 已降回 warning threshold 內
