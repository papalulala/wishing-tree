# Wishing Tree 雲端版

部署前在專用 Supabase 專案的 SQL Editor 執行 schema.sql 一次。config.js 僅放專案 URL 與 sb_publishable_ 開頭的公開金鑰。禁止放入管理員密碼、service_role 或 secret 金鑰。

在 Supabase Authentication 建立管理員使用者。以該使用者的 UUID 取代下方佔位符，在專案的 SQL Editor 執行授權。

```sql
insert into wish_private.admins(uid) values ('管理員的 UUID') on conflict do nothing;
```

管理員由伺服器名單驗證。一般訪客可投稿、瀏覽並取得公開卡片原圖。請勿書寫個資。管理面板 15 分鐘後關閉。未選取卡片時 ZIP 下載全部，選取後只下載勾選項目。

舊版資料不會自動公開。請從原本展示卡片的同一裝置、瀏覽器、設定檔與網址登入管理面板，點「匯入本機」。確認後才會上傳。保留原件及成功匯入記錄，方便中斷後繼續。

每 3 秒檢查更新，每 15 秒輪替最多 4 張，最多展示 40 張。主圖和縮圖存在 PostgreSQL，會占用資料庫額度。預設訪客投稿上限為每分鐘共 120 張、總數 2500 張，實際可用量仍會受資料庫空間和流量影響。大型活動前請測試網路與用量並做好備份。
