# roleplayer — AI 角色扮演語音聊天

選一個角色，按麥克風說話，AI 用角色的口吻回你並唸出來。也可以打字。
同一份程式跑 **Cloudflare Workers**、**rucloud**，並且是 **PWA**（可加到手機主畫面）。

## 功能

- 內建角色：蘇格拉底、俠客沈青、貓娘小鈴、Lean 教授、偵探老周；可自訂角色（名字、persona、開場白）
- 語音輸入：瀏覽器 Web Speech API（zh-TW，Chrome 效果最好）
- 語音輸出：AI 回覆串流顯示、一句一句唸；說話或送出新訊息會打斷朗讀
- 對話記憶：每個角色分開存在瀏覽器 localStorage，不用登入
- 語言模型：OpenAI 相容端點，預設 NVIDIA GLM 5.3 Flash，可用 secret env 換任何相容模型

## Secret（不要寫進 repo）

| 名稱 | 必填 | 說明 |
|---|---|---|
| `AI_API_KEY` | 是 | 語言模型 API key |
| `AI_BASE_URL` | 否 | 預設 `https://integrate.api.nvidia.com/v1` |
| `AI_MODEL` | 否 | 預設 `z-ai/glm-5.3-flash` |
| `ACCESS_CODE` | 否 | 設定後聊天需要存取代碼，公開部署防濫用 key 額度 |

## 本機開發

```bash
rucloud dev .          # rucloud 本機跑（secret 放 .dev.vars）
npm run dev            # 或 wrangler dev（Cloudflare 本機）
npm test               # worker 單元測試（mock 語言模型）
```

`.dev.vars` 範例（不要 commit）：

```
AI_API_KEY=...
AI_MODEL=z-ai/glm-5.3-flash
```

## 部署到 rucloud（roleplayer.rucloud.cc）

在 rucloud.cc repo 用 upload-site 部署這個資料夾，再設定 secret：

```bash
cd /Users/Shared/ccc/project/site/rucloud.cc
scripts/upload-site.sh /Users/Shared/ccc/project/muse/roleplayer roleplayer
scripts/put-secrets.sh roleplayer secret/roleplayer.env AI_API_KEY AI_BASE_URL AI_MODEL ACCESS_CODE
```

## 部署到 Cloudflare

```bash
npx wrangler secret put AI_API_KEY
npx wrangler secret put ACCESS_CODE   # 選填
npm run deploy
```

## 已知限制

- 瀏覽器語音辨識在 iPhone Safari 支援差，建議 Chrome；聲音是系統 TTS，比較機械。
- 沒有帳號系統，對話只存在該瀏覽器；清掉瀏覽器資料就沒了。
- 公開部署務必設定 `ACCESS_CODE`，否則任何人都能用你的 AI key 額度聊天。
