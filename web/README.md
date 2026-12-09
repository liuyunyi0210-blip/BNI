# 大芯分會會員資料庫（前後台）

- 前台：`/`、`/register` 免登入（登錄待審、現場媒合）；首頁公開型錄顯示姓名／分會／公司／行業／資源（名片欄），不含電話、信箱；頁面禁止直接選取複製名單文字
- 主辦：`/host`（名單、匯入、媒合、待審）以 `HOST_PIN` 密碼登入即可（至少 12 字並混用字元類型；需既有限速 cookie，失敗會個人＋全站鎖定）
- 已在名單者自助更新：需手機／信箱與主辦資料相符、個人更新連結（`/register?t=…`），或 Secrets 的 `ROSTER_UPDATE_PIN`（至少 8 字）；通過後直接更新、不進待審；新朋友仍進待審
- 建置 migrate 會自動匯入 `scripts/seeds/` 內大芯／大展公開型錄（已存在則略過）
  - Private／Team 也可搭配 Cursor 身分；Team 需 **admin**，或信箱在 `HOST_EMAILS`（逗號分隔）
- 範本：`/samples/members-template.csv`（假資料）
- 大芯名單：repo 根目錄 `data/daxin-roster.csv`（不隨 App 發布）；主辦登入後到「匯入」上傳即可寫入資料庫
- 大展名單：repo 根目錄 `data/dazhan-roster.csv`（自 2026-10-01 大展白金分會會員簡介抽出，不隨 App 發布）；同樣由主辦匯入
- 現場組別／回饋：仍用結果碼，訪客不必登入

本地開發使用 PGlite。發布到 Cursor Apps 時會建立 Postgres，並在 build 跑 migrations。

```bash
npm install
npm run dev
```
