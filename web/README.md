# 大芯分會會員資料庫（前後台）

- UI：採用 @master/ui 2.4.0（固定版本）＋ BNI Red `#CF2030`（Pantone 186；2020 品牌標準，取代舊酒紅）；靜態媒合台載入 /vendor/master-ui.css
- 前台：`/`、`/register` 免登入（登錄待審、現場媒合）；首頁公開型錄顯示姓名／分會／公司／行業／資源（名片欄），不含電話、信箱；頁面禁止直接選取複製名單文字
- 主辦：`/host`（名單、匯入、媒合、待審）以 `HOST_PIN` 密碼登入即可（至少 12 字並混用字元類型；需既有限速 cookie，失敗會個人＋全站鎖定）
- 訪客問卷一律進待審（含已在名單者）；同名待審僅原裝置憑證可改；主辦可「清空待審」或「全部核准」
- 限速計數存資料庫（跨實例共享），身分仍用簽章 cookie
- 建置 migrate 會自動匯入 `scripts/seeds/` 內大芯／大展公開型錄（已存在則略過）
  - Private／Team 也可搭配 Cursor 身分；Team 需 **admin**，或信箱在 `HOST_EMAILS`（逗號分隔）
- 範本：`/samples/members-template.csv`（假資料）
- 大芯名單：repo 根目錄 `data/daxin-roster.csv`（不隨 App 發布）；主辦登入後到「匯入」上傳即可寫入資料庫
- 大展名單：repo 根目錄 `data/dazhan-roster.csv`（自 2026-10-01 大展白金分會會員簡介抽出，不隨 App 發布）；同樣由主辦匯入
- 現場組別／回饋：綁在登錄資料的那支手機，自動帶入目前開啟場次（下一場是 2027 年 1 月 6 日），不必掃結果碼；之後新場次由主辦再開
- 2027-01-06 場次用全場共用綁定碼，碼存在資料庫，且須先由主辦報到才能綁定；其他場次仍是報到後的每人專屬綁定碼

本地開發使用 PGlite。發布到 Cursor Apps 時會建立 Postgres，並在 build 跑 migrations。

```bash
npm install
cp .env.example .env.local   # 本機密鑰放這裡，勿提交
# 編輯 .env.local：填 GEMINI_API_KEY（或 OPENAI_API_KEY；沒填則用規則標籤）
npm run dev
```

`GEMINI_API_KEY`（建議）或 `OPENAI_API_KEY` 也可在 Cursor Apps → App Secrets 綁定；已發佈環境會自動讀取。本機請用 `web/.env.local`。
