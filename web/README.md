# 大芯分會會員資料庫（前後台）

- 前台：`/`、`/register` 免登入（登錄待審、現場媒合）；首頁公開型錄顯示姓名／分會／公司／行業／資源（名片欄），不含電話、信箱；主辦登入後可管理與匯入
- 主辦：`/host`（名單、匯入、媒合、待審）
  - Public App：在 Secrets 設定 `HOST_PIN`（至少 10 字），於 `/host` 輸入密碼登入（依 IP 限速／鎖定）
  - Private／Team：可用 Cursor 身分；Team 需 **admin**，或信箱在 `HOST_EMAILS`（逗號分隔）
- 範本：`/samples/members-template.csv`（假資料）
- 大芯名單：repo 根目錄 `data/daxin-roster.csv`（不隨 App 發布）；主辦登入後到「匯入」上傳即可寫入資料庫
- 大展名單：repo 根目錄 `data/dazhan-roster.csv`（自 2026-10-01 大展白金分會會員簡介抽出，不隨 App 發布）；同樣由主辦匯入
- 現場組別／回饋：仍用結果碼，訪客不必登入

本地開發使用 PGlite。發布到 Cursor Apps 時會建立 Postgres，並在 build 跑 migrations。

```bash
npm install
npm run dev
```
