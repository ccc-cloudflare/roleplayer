# 程式執行協定（2026-12-30）

老師（AI）在對話中寫程式給主角，主角按「▶️ 執行」在瀏覽器執行。
所有語言走同一協定，未來新增語言只加執行器，不改格式。

## 輸入格式（AI 寫的程式）

Markdown 程式碼區塊，必須標明語言：

- ```python — Pyodide 執行（需要才下載，瀏覽器快取）
- ```javascript — 沙箱 iframe 執行
- ```html — 沙箱 iframe 渲染（含 Canvas 動畫）

規則：
- 程式碼完整、可直接執行，不省略、不留 TODO
- Python 可用 numpy、matplotlib；不要用 input()、不要讀寫檔案
- JavaScript/HTML 元素 id 自取；動畫用 requestAnimationFrame
- 一段程式一個區塊；講解文字寫在區塊外

## 輸出格式（執行結果顯示在程式碼下方）

| 通道 | Python | JavaScript/HTML |
|---|---|---|
| 文字 | print() | console.log() |
| 圖片 | matplotlib plt 畫圖自動顯示 | Canvas/DOM 直接渲染 |
| 錯誤 | 例外訊息顯示 ❌ | window.onerror / try-catch 顯示 ❌ |

- 文字輸出：等寬字體區塊
- 圖片：matplotlib 圖轉 PNG 顯示；HTML 在 iframe 內呈現
- 執行中按鈕變灰，防重複執行

## 未來擴充

新增語言（例如 Lean、Rust WASM）時：
1. 程式碼區塊標新語言名
2. 加一個執行器，把輸出對應到文字/圖片/錯誤三通道
3. 提示詞協定說明加一行
