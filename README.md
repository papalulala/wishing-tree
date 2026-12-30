# 星夜許願樹

https://papalulala.github.io/wishing-tree/

用 Chrome 或 Safari 開啟網站，保留展示分頁。掃描樹下的 QR Code 即可手寫。點 QR Code 可放大。也可以直接在展示裝置按「我要許願」。拖曳旋轉，雙指或滾輪縮放，點卡片閱讀。初始八張是示範卡。

每個展示分頁都有獨立的 PeerJS 連線代號，重新整理後需重新掃碼。手機透過 WebRTC 傳送 PNG，使用 PeerJS 公共信令服務。網路防火牆或 NAT 可能阻擋連線，建議先在活動現場測試。任何取得有效掃碼連結的人都能送卡，請勿填寫個資。

卡片存於展示瀏覽器的 localStorage，容量有限，清除網站資料即會移除。不同展示裝置各自保存。大量卡片可能重疊。沒有雲端備份或內容審核。

靜態 HTML、Three.js、PeerJS、QR Code Generator。無須編譯。從 main 根目錄部署 GitHub Pages。

## 模型與手機瀏覽

使用提供的 tree-animate.zip 中左側樹木，由 Blender 烘焙為 40 個動畫取樣，循環 6.4 秒。手寫板按「關閉看樹」後可瀏覽、縮放和再次許願。持有該展示連結的人可取得展示端已儲存的卡片，請勿書寫私人資料。
