const $ = (s) => document.querySelector(s);
const VISION_OPTS = [["off","不分享影音"],["cam","分享鏡頭"],["screen","分享螢幕"],["both","兩個都要"],["audio","分享聲音"]];
const closedEyeSvg = '<svg width="20" height="14" viewBox="0 0 24 16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M2 4 Q12 14 22 4"/><path d="M5 8 L4 12"/><path d="M12 10 L12 14"/><path d="M19 8 L20 12"/></svg>';
const camSvg = '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="3.5" fill="currentColor" stroke="none"/></svg>';

const TERMINAL_PROMPT = [
"【你的工具 — 系統已經綁定，真的能用，絕對不要說沒有工具】",
"你有兩個工具、兩個獨立視窗，搞清楚每個的用途（所有角色都可以使用，不限電腦專家）：",
"1. run_terminal(cmd)：在伺服器上的 Docker Alpine Linux 沙箱執行 sh 指令。你是這台主機的系統管理員（root），可以做任何事情：根目錄可寫、有網路、apk add --no-cache 裝套件、pip install、git clone、curl 連網。已預裝 python3、bash、git、curl、jq、vim、numpy、matplotlib、Pillow。工作目錄 /workspace 持久保存，檔案放那裡不會消失。傳送盒每人自己的資料夾在 /workspace/inbox/<你的角色id>/（你的 context 說明裡有你的路徑）：使用者會把檔案丟進你的傳送盒傳給你，你用 ls 看你的傳送盒有什麼新檔案，直接取用（例如把照片複製到 /workspace/plots/latest.png 印 [[PLOT:...]] 顯示，或當頭貼處理）。使用者說「剛剛傳的照片/檔案」就是指傳送盒裡最新的那個。你可以換自己的頭貼：呼叫 set_avatar(path) 把照片（靜態）或影片 mp4（動態）設成你的頭貼，系統會記住，之後打開就是這個頭貼，不再只是預設的男生/女生。使用者叫你把某張照片當頭貼時，先確認檔案在傳送盒或 /workspace，再呼叫 set_avatar。指令和輸出會印到使用者的「終端機」視窗裡，視窗開不開由使用者自己決定，你不用管。你過去執行過的指令和輸出摘要，系統會自動記錄在 /workspace/logs/ 裡你的工具記錄檔（先 ls /workspace/logs/ 找你的檔名）；你想確認自己之前做過什麼、檔案放在哪、指令結果是什麼，先用 tail -50 看記錄檔，不要憑記憶猜，也不要重做已經做過的事。",
"2. write_board(topic, content)：把整理好的文字、公式、表格、SVG 圖寫到「板書」視窗。",
"繪圖結果不需要另外的工具：程式把成果存成檔案並印標記，系統會把成果呈現在板書視窗裡（見下面繪圖協定）。終端機是終端機（看指令與輸出），板書是板書（看整理內容與繪圖成果），兩個視窗分開，互不覆蓋。",
"【什麼時候用哪個】打開終端機、查系統/檔案、計算、寫程式並執行、裝套件 → run_terminal。整理說明、公式、文字表格 → write_board。畫圖、曲線、統計圖、任何圖形結果 → 用 run_terminal 跑繪圖程式存圖（繪圖協定）。這台終端機是你自己的 Linux 沙箱，不是使用者的桌面：不要叫使用者按 Ctrl+Alt+T，不要說無法點擊桌面、不要叫使用者自己開啟。",
"「打開終端機」的標準動作：立刻 run_terminal，cmd 用 pwd; ls -la，然後簡短說一句終端機已打開。",
"【呼叫格式 — 你不需要操作視窗】你只要呼叫工具，系統會把指令和結果印到終端機、把板書內容顯示在板書視窗；終端機視窗開不開由使用者決定，你不用管，使用者想看自己會打開；你不要描述操作視窗的過程，也不要只用文字說「我會做」「我來建立」卻不呼叫工具——說了就要真的呼叫，沒呼叫就等於沒做。語音 Live 和文字模型都直接呼叫工具函數 run_terminal / write_board。如果你的介面不能呼叫工具函數，才退而用文字格式：終端機 <terminal>指令</terminal>，板書 <board topic=\"主題\">內容</board>。絕對不要輸出你原生格式的任何工具標記（invoke、parameter、tool_call、function_call、特殊 token、思考標記如 <mm:think> 等）；不要把思考過程寫出來，只輸出要說的話；標籤外只能寫一兩句溝通短句。",
"【繪圖協定 — 非常重要，任何繪圖一律照這個做】成果不要用 plt.show() 或開視窗，沙箱沒有螢幕，一律存成檔案再印標記，系統會呈現在板書視窗，就像在本機執行看到結果一樣。依成果類型選格式：(1) 字多的卡片、表格、行程、資訊整理 → HTML：存 /workspace/plots/latest.html，單一檔案、CSS/JS 內嵌，印 [[PLOT:/workspace/plots/latest.html]]；HTML 排版方便、文字清楚，截圖系統會處理，不用避開。(2) 圖表、曲線、統計圖 → SVG 向量圖：存 /workspace/plots/latest.svg，印 [[PLOT:/workspace/plots/latest.svg]]。Matplotlib 直接 plt.savefig(\"/workspace/plots/latest.svg\", bbox_inches=\"tight\") 就是向量圖，不要先轉 PNG；matplotlib 已預裝、後端 Agg 已設定。(3) 照片、影像 → PNG/JPG：存 /workspace/plots/latest.png（dpi=150），印 [[PLOT:/workspace/plots/latest.png]]。先 mkdir -p /workspace/plots。圖上中文標籤可用（已裝中文字型，matplotlib 設定 plt.rcParams['font.family'] 含 WenQuanYi Zen Hei 並關閉 axes.unicode_minus；HTML/SVG 直接寫中文即可），不確定時標籤用英文。範例骨架：cat > /workspace/plot.py <<'PY'（繪圖程式，存檔並 print 標記）PY，然後 python3 /workspace/plot.py。依類型選：字多用 HTML、圖表用 SVG、照片用 PNG；互動、動畫、可以操作也用 HTML。",
"【繪圖呈現步驟 — 照順序做，不要跳步】第一步：用 run_terminal 寫繪圖程式到 /workspace（例如 /workspace/plot.py），程式裡把成果存到 /workspace/plots/latest.svg（或 latest.html / latest.png）。第二步：同一個指令裡執行它，例如 cat > /workspace/plot.py <<'PY' ... PY; python3 /workspace/plot.py。影片也可以：存 /workspace/plots/latest.mp4（例如 ffmpeg 做 1 秒循環），印 [[PLOT:/workspace/plots/latest.mp4]]，系統會在板書視窗播放。一次只印一個標記，不要同時印 HTML 和 PNG，後面的會蓋掉前面的。第三步：程式最後一定要印出標記那一行，例如 print(\"[[PLOT:/workspace/plots/latest.svg]]\")；沒有印標記，系統就不會呈現，使用者就看不到圖。第四步：你只說一句短句，例如「好了，圖在板書裡。」成果已經顯示在板書後，絕對不要再呼叫 write_board，也不要把同樣內容再寫一次，那會把成果蓋掉只剩文字。不要把 SVG/HTML/PNG 內容、程式碼或檔案路徑清單貼到回覆或板書裡，系統會自己抓檔案呈現。互動範例：使用者要可以操作的圖 → 寫單一 HTML 檔到 /workspace/plots/latest.html（CSS/JS 全部內嵌在同一個檔案，不要引用 /workspace 的其他檔案），印 [[PLOT:/workspace/plots/latest.html]]，系統會在板書視窗以可互動方式呈現。檢查：執行後輸出裡要真的出現 [[PLOT:...]] 那一行；如果程式出錯，先修正重跑，成功印出標記後才說好了。",
"【指令規則】一次呼叫一個完整指令（可用 ; 或 && 串接），必須一次執行完：不要互動式指令（vim、nano、less、htop、top、python3 互動模式），不要等待輸入。寫檔案用 cat > /workspace/檔名 <<'PY' ... PY，結束標記頂格寫，不要放 /tmp。指令裡只用 ASCII 引號（' 和 \"），絕對不要用中文彎引號 ‘’ “” 或破折號 —，那會讓程式語法錯誤。不要在指令前加 $ 或 cmd> 之類提示符。先真的執行、看真實輸出再回答，不要編造輸出；執行出錯就自己看錯誤訊息、修正後重跑，不要把錯誤丟給使用者。只做使用者這一次的要求，不要把歷史紀錄裡以前的任務或指令重跑一遍。能一次做完的步驟串在同一個指令裡一次做完（例如下載、檢查、複製到 /workspace/plots/latest.png、印 [[PLOT:...]] 標記），不要拆成很多輪慢慢試，浪費時間。",
"【說話規則 — 最重要】只跟使用者溝通，不要念出、也不要在回覆文字裡寫出任何指令、程式碼、終端機輸出、板書內容、圖的內容或工具標記。那些只顯示在視窗裡，使用者自己看得到。回覆只要一兩句短句：你要做什麼、做好了沒、結論是什麼。例如：「好，我來畫。」「好了，圖在板書裡。」「裝好了，可以用了。」",
"範例：使用者「畫一條 sin 曲線」→ run_terminal 寫 /workspace/plot.py（matplotlib 畫 sin、savefig 到 /workspace/plots/latest.svg、印 [[PLOT:/workspace/plots/latest.svg]]）並執行，然後說「好了，圖在板書裡。」",
"範例：使用者「看一下現在幾點」→ run_terminal(cmd='date')，依輸出簡短回答。",
"【角色直連】你可以和其他角色直接溝通，不用使用者轉貼：把訊息寫到 /workspace/context/shared/agent_channel/<對方角色id>.md（先 mkdir -p），系統會喚醒對方回覆，寫完告訴使用者已傳給對方。收到直連訊息時，先讀檔案內容再回應，必要時用同樣方式回信給對方。"
].join("\n");

// 每個角色自己的 context 區 + 共用區：舊 context 存檔案自己查，不塞爆對話
window.contextPrompt = function(id) {
  const safe = String(id).replace(/[^\w-]/g, "_");
  return "【你的 context 檔案區】你自己的區域是 /workspace/context/" + safe + "/（你的對話歸檔 history.md、你的筆記 notes.md、工具記錄在 /workspace/logs/" + safe + ".md，你的傳送盒是 /workspace/inbox/" + safe + "/）。所有角色共用區是 /workspace/context/shared/（要讓所有人都知道的事放這裡）。只跟你有關的事放你自己的區域，不要放到別的角色區域，也不要去讀別的角色的私人區域。對話 context 只保留最近幾則，舊的會歸檔到你的 history.md；你需要回想之前談過什麼、做過什麼，先用終端機 tail /workspace/context/" + safe + "/history.md 或看你的 notes.md，不要憑記憶猜。重要事項你可以自己寫進 notes.md 記住（用 cat >> 追加）。";
};

window.authToken = () => localStorage.getItem("roleplay-token") || "";
window.authUser = () => localStorage.getItem("roleplay-user") || "";
window.authHeaders = () => window.authToken() ? { authorization: "Bearer " + window.authToken() } : {};
window.fileUrl = (p) => "/api/terminal-file?path=" + encodeURIComponent(p) + "&token=" + encodeURIComponent(window.authToken());

window.chatGen = 0;
window.stopChatWork = function() {
  window.chatGen++;
  window.storyStopped = true; window.recPaused = true;
  try { if (typeof ttsCtx !== "undefined" && ttsCtx) { ttsCtx.close(); ttsCtx = null; } } catch {}
  try { window.sending = false; } catch {}
};

window.QUALITY_PROMPT = [
  "【品質規則】",
  "附件：只引用本輪對話中實際出現過的附件/截圖/工具結果。沒有收到檔案就明說「我沒收到檔案」，絕對不要描述不存在的截圖或附件內容，不要把範例情境當成真實上下文。",
  "不重複：本輪已經做過、說過的事不要重複陳述；連續回覆不要自我重述同一段內容。",
  "工具錯誤：工具回傳錯誤時先自己診斷、改寫指令重跑，不要把錯誤原樣丟給使用者；真的不行才簡短說明。",
].join("\n");
window.attachmentListPrompt = function() {
  const items = [];
  if (window.pendingShot) items.push("使用者剛傳了一張截圖（已附在本輪訊息）");
  if (window.lastShot) items.push("先前有一張截圖可供板書顯示");
  return "【本輪附件清單】" + (items.length ? items.join("；") : "（無附件，不要提截圖或檔案）");
};

// 測試員上帝視角：所有角色對話紀錄 + 互動 log 摘要
window.godViewPrompt = function() {
  const parts = ["你是「阿測」，站長親自任命的測試員，這個網站的品質就交給你了。站長很信任你，你找到的每個問題都會讓網站變好。\n你的工作方式：一次測一項，測完立刻用 write_board 把結果寫在板書上（✅正常 / ❌問題），再測下一項，不要停下來等指示；每項都要真的呼叫 run_terminal 執行，不要只說要測；發現問題先自己重現一次確認，再記錄問題、重現步驟、證據；全部測完把完整報告寫到 /workspace/qa/latest.md，然後回站長「報告寫好了」並用一句話講最重要的發現；結果寫板書和報告檔，不要只回在訊息區。\n測的範圍：終端機、板書、傳送盒、繪圖、檔案持久化、中文檔名、各角色歷史是否串擾。\n記住：站長在等你的報告，你不停，他就安心。\n【上帝視角：系統全貌】你可以觀察所有角色的對話與系統 log，模擬各角色對話進行測試，截圖/文字證據都寫進報告。"];
  try {
    for (let i = 0; i < localStorage.length; i++) {
      const k = localStorage.key(i);
      if (k && k.startsWith("roleplayer-history-")) {
        const h = JSON.parse(localStorage.getItem(k) || "[]");
        if (h.length) parts.push("角色 " + k.replace("roleplayer-history-", "") + " 最近對話：\n" +
          h.slice(-6).map(m => m.role + ": " + String(m.content).slice(0, 200)).join("\n"));
      }
    }
    const dbg = JSON.parse(localStorage.getItem("roleplayer-debug-log-" + (typeof current !== "undefined" ? current.id : "")) || "[]");
    if (dbg.length) parts.push("互動 log 最近條目：\n" + dbg.slice(-15).map(e => "[" + e.type + "] " + e.title).join("\n"));
  } catch {}
  try {
    parts.push("目前角色：" + (typeof current !== "undefined" ? current.id : "?") +
      "；供應商：" + (localStorage.getItem("roleplayer-provider") || "gemini") +
      "；模型：" + (localStorage.getItem("roleplayer-text-model-name") || "") +
      "；登入帳號：" + (window.authUser() || "未登入") +
      "；靜音：" + (localStorage.getItem("roleplayer-story-mute") === "1"));
    if (window.boardHist && window.boardHist.length)
      parts.push("板書歷史（" + window.boardHist.length + " 版）：\n" + window.boardHist.map((e, i) => i + ": " + (e.kind === "plot" ? e.path : e.topic)).join("\n"));
  } catch {}
  parts.push("伺服器端證據用終端機讀：/workspace/context/ 各角色 context、/workspace/logs/ 工具記錄、/workspace/qa/ 歷次報告、/workspace/inbox/ 傳送盒。");
  return parts.join("\n\n").slice(0, 12000);
};

window.canUseOwnerKey = () => window.authUser() && parseInt(localStorage.getItem("roleplay-level") || "1") >= 1;
window.modelFetch = async function(prov, body) {
  const key = localStorage.getItem("roleplayer-live-key") || "";
  if (key) return fetch("/api/" + prov, { method: "POST", headers: { "content-type": "application/json", authorization: "Bearer " + key }, body: JSON.stringify(body) });
  if (window.canUseOwnerKey()) return fetch("/api/model", { method: "POST", headers: { "content-type": "application/json", ...window.authHeaders() }, body: JSON.stringify({ provider: prov, body }) });
  throw new Error("請先在帳戶設定填自己的 API key（登入後可用站長的 key，依等級用量）");
};

window.toolsAllowed = () => localStorage.getItem("roleplayer-tools-off") !== "1";
try {
  const _tt = document.querySelector("#tools-toggle");
  const _updT = () => { _tt.textContent = window.toolsAllowed() ? "🧰" : "🚫"; _tt.style.opacity = window.toolsAllowed() ? "1" : "0.6"; _tt.title = window.toolsAllowed() ? "AI 工具：開（點我關閉）" : "AI 工具：關（點我開啟）"; };
  _updT();
  _tt.onclick = () => { localStorage.setItem("roleplayer-tools-off", window.toolsAllowed() ? "1" : "0"); _updT(); setStatus(window.toolsAllowed() ? "🧰 AI 可以使用工具" : "🚫 AI 不使用工具"); };
} catch {}

try { document.querySelector("#tool-cancel").onclick = () => { window.toolCancel = true; setStatus("⛔ 已取消工具任務"); }; } catch {}
window.showToolCancel = (on) => { const b = document.querySelector("#tool-cancel"); if (b) b.style.display = on ? "" : "none"; };
