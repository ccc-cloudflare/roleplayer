function hideBoard(){ const w=$("#board-win"); if(w) w.style.display="none"; const t=$("#board-thumb"); if(t) t.style.display=""; document.body.classList.remove("board-open"); }
// 板書歷史：像瀏覽器上一頁/下一頁
window.boardHist = []; window.boardHistIdx = -1; window.boardRendering = false;
window.pushBoardHist = function(entry) {
  if (window.boardRendering) return;
  window.boardHist = window.boardHist.slice(0, window.boardHistIdx + 1);
  window.boardHist.push(entry);
  if (window.boardHist.length > 50) window.boardHist.shift();
  window.boardHistIdx = window.boardHist.length - 1;
  window.updateBoardNav();
  try { localStorage.setItem("roleplayer-board-hist-" + (typeof current !== "undefined" && current ? current.id : "default"), JSON.stringify(window.boardHist.slice(-6))); } catch {}
};
window.updateBoardNav = function() {
  const back = document.getElementById("board-back"), fwd = document.getElementById("board-fwd");
  if (back) back.style.opacity = window.boardHistIdx > 0 ? "1" : ".4";
  if (fwd) fwd.style.opacity = window.boardHistIdx < window.boardHist.length - 1 ? "1" : ".4";
};
window.renderBoardHist = async function() {
  const entry = window.boardHist[window.boardHistIdx];
  if (!entry) return;
  window.boardRendering = true;
  try {
    if (entry.kind === "plot") await window.showPlot(entry.path);
    else showBoard(entry.topic, entry.content);
  } finally { window.boardRendering = false; window.updateBoardNav(); }
};
(() => {
  // 重新載入時恢復板書歷史（最近 6 版）
  try {
    const saved = JSON.parse(localStorage.getItem("roleplayer-board-hist-" + (localStorage.getItem("roleplayer-current") || "default")) || "[]");
    if (saved.length) {
      window.boardHist = saved.slice(-6);
      window.boardHistIdx = window.boardHist.length - 1;
      setTimeout(() => window.renderBoardHist(), 300);
    }
  } catch {}
  const back = document.getElementById("board-back"), fwd = document.getElementById("board-fwd");
  if (back) back.onclick = () => { if (window.boardHistIdx > 0) { window.boardHistIdx--; window.renderBoardHist(); } };
  if (fwd) fwd.onclick = () => { if (window.boardHistIdx < window.boardHist.length - 1) { window.boardHistIdx++; window.renderBoardHist(); } };
})();
function showBoard(topic, content) {
  if (suppressBoard) return;
  window.pushBoardHist({ kind: "board", topic, content });
  const win = $("#board-win");
  $("#board-title").textContent = "📝 板書" + (topic ? "：" + topic : "");
  window.debugLog && window.debugLog("tool", "板書顯示：" + (topic || ""), content || "");
  renderMarkdown($("#board-body"), content || "");
  $("#board-body").scrollTop = 0;
  win.style.display = "flex"; $("#board-thumb").style.display = "none"; document.body.classList.add("board-open");
}
$("#board-go").onclick = () => { let u = $("#board-url").value.trim(); if (!u) return; if (!/^https?:\/\//.test(u) && !/^[\w-]+\.[a-z]{2,}(\/|$)/i.test(u)) { showBoard("搜尋：" + u, `<iframe src="https://www.bing.com/search?mkt=zh-TW&setlang=zh-Hant&q=${encodeURIComponent(u)}" style="width:100%;height:70vh;border:none;border-radius:8px"></iframe><p><a href="https://www.google.com/search?q=${encodeURIComponent(u)}" target="_blank">用 Google 搜尋（新分頁）</a></p>`); return; } if (!/^https?:\/\//.test(u)) u = "https://" + u; showBoard("網頁", `<iframe src="${u}" style="width:100%;height:70vh;border:none;border-radius:8px" sandbox="allow-scripts allow-same-origin allow-popups"></iframe>\n\n[在新分頁開啟](${u})`); };
$("#board-url").addEventListener("keydown", (e) => { if (e.key === "Enter" && !e.isComposing) $("#board-go").click(); });
$("#board-share").onclick = () => { visionLabel("screen"); setVision("screen"); };
$("#board-min").onclick = () => { $("#board-win").style.display = "none"; $("#board-thumb").style.display = ""; document.body.classList.remove("board-open"); };
const _bs = $("#board-shot"); if (_bs) _bs.onclick = () => window.screenshotWindow($("#board-win"), "板書");
$("#board-close").onclick = () => { $("#board-win").style.display = "none"; $("#board-thumb").style.display = ""; document.body.classList.remove("board-open"); };
$("#board-thumb").onclick = () => { $("#board-win").style.display = "flex"; $("#board-thumb").style.display = "none"; document.body.classList.add("board-open"); };
(() => {
  const win = $("#board-win"), head = $("#board-head");
  try { const saved = JSON.parse(localStorage.getItem("roleplayer-board-rect-" + (typeof current !== "undefined" && current ? current.id : "default") + "") || "null");
    if (saved) { win.style.width = saved.width + "px"; win.style.height = saved.height + "px";
      if (saved.left != null) { win.style.left = Math.max(0, Math.min(innerWidth - 80, saved.left)) + "px"; win.style.right = "auto"; }
      if (saved.top != null) win.style.top = Math.max(0, Math.min(innerHeight - 60, saved.top)) + "px"; } } catch {}
  const saveRect = () => { const r = win.getBoundingClientRect(); localStorage.setItem("roleplayer-board-rect-" + (typeof current !== "undefined" && current ? current.id : "default") + "", JSON.stringify({ left: r.left, top: r.top, width: r.width, height: r.height })); };
  let drag = null;
  head.addEventListener("pointerdown", (e) => { if (e.target.tagName === "BUTTON") return; const r = win.getBoundingClientRect(); drag = { dx: e.clientX - r.left, dy: e.clientY - r.top }; head.setPointerCapture(e.pointerId); });
  head.addEventListener("pointermove", (e) => { if (!drag) return; win.style.left = Math.max(0, Math.min(innerWidth - 80, e.clientX - drag.dx)) + "px"; win.style.top = Math.max(0, Math.min(innerHeight - 60, e.clientY - drag.dy)) + "px"; win.style.right = "auto"; });
  head.addEventListener("pointerup", () => { if (drag) { drag = null; saveRect(); } });
  let resizing = null;
  const grip = $("#board-resize");
  grip.addEventListener("pointerdown", (e) => { const r = win.getBoundingClientRect(); resizing = { x: e.clientX, y: e.clientY, w: r.width, h: r.height }; grip.setPointerCapture(e.pointerId); e.preventDefault(); });
  grip.addEventListener("pointermove", (e) => { if (!resizing) return; win.style.width = Math.max(200, resizing.w + e.clientX - resizing.x) + "px"; win.style.height = Math.max(140, resizing.h + e.clientY - resizing.y) + "px"; });
  grip.addEventListener("pointerup", () => { if (resizing) { resizing = null; saveRect(); } });
  new ResizeObserver(() => { if (win.style.display !== "none") saveRect(); }).observe(win);
})();

const EDGE_FALLBACK = { Aoede:"zh-TW-HsiaoChenNeural", Kore:"zh-TW-HsiaoYuNeural", Leda:"zh-TW-HsiaoChenNeural", Sulafat:"zh-TW-HsiaoYuNeural", Zephyr:"zh-TW-HsiaoChenNeural", Puck:"zh-TW-YunJheNeural", Charon:"zh-TW-YunJheNeural", Fenrir:"zh-TW-YunJheNeural", Orus:"zh-TW-YunJheNeural" };
const STORY_COLORS = {"掌櫃":"#f3e2c7","歌女":"#f7d9e3","俠客":"#d7e8d0","書生":"#d9ecf7","捕快":"#e2e2e2","店小二":"#fde8c8","老闆娘":"#f7d9e3","武士":"#e2e2e2","町娘":"#eadcf7","浪人":"#d7e8d0","商人":"#f3e2c7","船長":"#f3e2c7","大副":"#d9ecf7","航海士":"#eadcf7","水手":"#d7e8d0","俘虜":"#f7d9e3","女海盜":"#eadcf7","女廚師":"#fde8c8","莊園主人":"#f3e2c7","女主人":"#f7d9e3","女僕":"#d9ecf7","管家":"#e2e2e2","女廚工":"#fde8c8","騎士":"#d7e8d0","園丁":"#e6f2d9","大小姐":"#eadcf7","旁白":"#eeeeee"};
let termEntries = [];
window.charKey = (base) => base + "-" + (typeof current !== "undefined" && current ? current.id : "default");
window.loadTermFor = function() {
  try { termEntries = JSON.parse(localStorage.getItem(window.charKey("roleplayer-term-entries")) || "[]"); } catch { termEntries = []; }
  if (typeof renderTerminal === "function") renderTerminal();
};
window.saveTerm = function() { try { localStorage.setItem(window.charKey("roleplayer-term-entries"), JSON.stringify(termEntries.slice(-50))); } catch {} };
window.saveWinRect = function(win, storageKey) { storageKey = window.charKey(storageKey);
  const r = win.getBoundingClientRect();
  try { localStorage.setItem(storageKey, JSON.stringify({ left: r.left, top: r.top, width: r.width, height: r.height })); } catch {}
};
window.makeResizable = function(win, storageKey) {
  const grip = document.createElement("div");
  grip.title = "拖曳調整大小";
  grip.style.cssText = "position:absolute;right:0;bottom:0;width:28px;height:28px;cursor:nwse-resize;touch-action:none;background:linear-gradient(135deg,transparent 50%,#5a7aa8 50%);border-radius:0 0 14px 0;z-index:2";
  win.appendChild(grip);
  try {
    const saved = JSON.parse(localStorage.getItem(window.charKey(storageKey)) || "null");
    if (saved) {
      if (saved.width) win.style.width = saved.width + "px";
      if (saved.height) win.style.height = saved.height + "px";
      if (saved.left != null) win.style.left = Math.max(0, Math.min(innerWidth - 80, saved.left)) + "px";
      if (saved.top != null) win.style.top = Math.max(0, Math.min(innerHeight - 60, saved.top)) + "px";
    }
  } catch {}
  let resizing = null;
  grip.addEventListener("pointerdown", (e) => { const r = win.getBoundingClientRect(); resizing = { x: e.clientX, y: e.clientY, w: r.width, h: r.height }; grip.setPointerCapture(e.pointerId); e.preventDefault(); });
  grip.addEventListener("pointermove", (e) => { if (!resizing) return; win.style.width = Math.max(220, resizing.w + e.clientX - resizing.x) + "px"; win.style.height = Math.max(140, resizing.h + e.clientY - resizing.y) + "px"; });
  grip.addEventListener("pointerup", () => {
    if (!resizing) return; resizing = null;
    window.saveWinRect(win, storageKey);
  });
};
window.ensureTermWin = function() {
  let win = document.querySelector("#term-win");
  if (win) return win;
  win = document.createElement("div");
  win.id = "term-win";
  win.style.cssText = "display:none;position:fixed;left:12px;top:64px;width:min(460px,92vw);height:45vh;min-width:220px;min-height:140px;max-width:96vw;max-height:85vh;background:#10151c;border:1px solid #33404f;border-radius:14px;box-shadow:0 8px 28px #0003;z-index:8;overflow:hidden;flex-direction:column";
  win.innerHTML = '<div id="term-head" style="display:flex;align-items:center;gap:8px;padding:8px 12px;background:linear-gradient(90deg,#2b3542,#1d2530);color:#fff;cursor:move;touch-action:none;flex:none"><span style="flex:1;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">🖥️ 終端機</span><button id="term-close" title="關閉" style="background:none;border:none;color:#fff;font-size:16px;cursor:pointer;padding:0 4px">✕</button></div><pre id="term-body" style="overflow:auto;padding:12px 14px;flex:1;margin:0;color:#d7e3f2;font-size:13px;line-height:1.6;white-space:pre-wrap;word-break:break-all"></pre>';
  document.body.appendChild(win);
  const _ts = win.querySelector("#term-shot"); if (_ts) _ts.onclick = () => window.screenshotWindow(win, "終端機");
  win.querySelector("#term-close").onclick = () => { win.style.display = "none"; };
  const head = win.querySelector("#term-head");
  let drag = null;
  head.addEventListener("pointerdown", (e) => { if (e.target.tagName === "BUTTON") return; const r = win.getBoundingClientRect(); drag = { dx: e.clientX - r.left, dy: e.clientY - r.top }; head.setPointerCapture(e.pointerId); });
  head.addEventListener("pointermove", (e) => { if (!drag) return; win.style.left = Math.max(0, Math.min(innerWidth - 80, e.clientX - drag.dx)) + "px"; win.style.top = Math.max(0, Math.min(innerHeight - 60, e.clientY - drag.dy)) + "px"; });
  head.addEventListener("pointerup", () => { if (drag) window.saveWinRect(win, "roleplayer-term-rect"); drag = null; });
  window.makeResizable(win, "roleplayer-term-rect");
  return win;
};
function renderTerminal() {
  // 只把指令和結果印進終端機，不自動打開視窗；開不開由使用者決定
  const win = window.ensureTermWin();
  const body = win.querySelector("#term-body");
  body.textContent = termEntries.map(e => "$ " + e.cmd + "\n" + String(e.out == null ? "" : e.out)).join("\n");
  body.scrollTop = body.scrollHeight;
  const thumb = $("#term-thumb");
  if (thumb && win.style.display !== "flex") thumb.style.background = "#c05621";
}
window.showTerminal = function(cmd, out){ termEntries.push({ cmd, out }); window.saveTerm(); renderTerminal(); };
$("#term-thumb").onclick = () => {
  const win = window.ensureTermWin();
  const thumb = $("#term-thumb"); if (thumb) thumb.style.background = "transparent";
  if (win.style.display === "flex") { win.style.display = "none"; return; }
  if (!termEntries.length) win.querySelector("#term-body").textContent = "（尚無指令，跟電腦專家說「打開終端機」）";
  else renderTerminal();
  win.style.display = "flex";
  const body = win.querySelector("#term-body"); body.scrollTop = body.scrollHeight;
};
window.showPlot = async function(path) {
  // 繪圖結果呈現在板書視窗（終端機是終端機，板書是板書，不另做繪圖工具）
  try {
    const win = $("#board-win"), body = $("#board-body");
    if (!win || !body) return false;
    $("#board-title").textContent = "📝 板書：繪圖結果";
    window.wantBoard = false;
    body.innerHTML = "";
    if (/\.html?$/i.test(path)) {
      const frame = document.createElement("iframe");
      frame.src = window.fileUrl(path);
      frame.setAttribute("sandbox", "allow-scripts");
      frame.style.cssText = "width:100%;height:62vh;border:none;border-radius:8px;background:#fff";
      body.appendChild(frame);
    } else if (/\.(mp4|webm)$/i.test(path)) {
      const vid = document.createElement("video");
      vid.src = window.fileUrl(path);
      vid.autoplay = true; vid.loop = true; vid.muted = true; vid.playsInline = true; vid.controls = true;
      vid.style.cssText = "max-width:100%;max-height:62vh;display:block;margin:auto;border-radius:10px";
      body.appendChild(vid);
    } else {
      const r = await fetch(window.fileUrl(path));
      if (!r.ok) return false;
      const blob = await r.blob();
      const img = document.createElement("img");
      img.src = URL.createObjectURL(blob);
      img.style.cssText = "max-width:100%;height:auto;border-radius:8px";
      img.alt = path;
      body.appendChild(img);
    }
    window.lastPlotPath = path; window.plotShownAt = Date.now(); window.pushBoardHist({ kind: "plot", path });
    const cap = document.createElement("div");
    cap.style.cssText = "color:#5a7aa8;font-size:12px;margin-top:6px;word-break:break-all";
    cap.textContent = path;
    body.appendChild(cap);
    win.style.display = "flex";
    const thumb = $("#board-thumb"); if (thumb) thumb.style.display = "none";
    document.body.classList.add("board-open");
    return true;
  } catch { return false; }
};
window.runTerminal = async function(cmd) {
  cmd = String(cmd || "").trim()
    .replace(/^[>$]\s+/, "").replace(/^cmd>\s*/i, "")
    .replace(/[‘’]/g, "'").replace(/[“”]/g, '"')
    .replace(/\\u([0-9a-fA-F]{4})/g, (m, h) => String.fromCharCode(parseInt(h, 16)))
    .slice(0, 20000) || "pwd; ls -la";
  const entry = { cmd, out: "（執行中…）" };
  termEntries.push(entry); window.saveTerm(); renderTerminal();
  try {
    const r = await fetch("/api/terminal", { method: "POST", headers: { "content-type": "application/json", ...window.authHeaders() }, body: JSON.stringify({ cmd }) });
    const d = await r.json().catch(() => ({}));
    entry.out = (d.out != null && d.out !== "") ? d.out : "（無輸出）";
    (window.pendingToolNotes = window.pendingToolNotes || []).push("$ " + cmd.slice(0, 300) + "\n" + String(entry.out).slice(0, 500));
    if (!r.ok) entry.out = "終端機錯誤 HTTP " + r.status + "\n" + entry.out;
  } catch (e) { entry.out = "終端機連線錯誤：" + e.message; }
  // 繪圖協定：輸出裡的 [[IMAGE:路徑]] 或 /workspace 下的圖檔路徑，自動呈現在繪圖結果視窗
  const imgPaths = [...String(entry.out).matchAll(/\[\[(?:PLOT|IMAGE):(\/workspace\/[\w./-]+\.(?:html?|png|jpg|jpeg|gif|svg|webp|mp4|webm))\]\]/gi)].map(m => m[1]);
  if (!imgPaths.length) {
    const m = String(entry.out).match(/\/workspace\/[\w./-]+\.(?:html?|png|jpg|jpeg|gif|svg|webp|mp4|webm)/i) ||
              cmd.match(/savefig\(\s*["'](\/workspace\/[\w./-]+\.(?:png|jpg|jpeg|gif|svg|webp))["']/i);
    if (m && !/error|traceback/i.test(entry.out)) imgPaths.push(m[1] || m[0]);
  }
  entry.out = String(entry.out).replace(/\[\[(?:PLOT|IMAGE):[^\]]+\]\]/g, "（成果已顯示在板書裡）");
  window.debugLog("tool", "終端機執行", "$ " + cmd + "\n--- 輸出 ---\n" + entry.out);
  renderTerminal();
  if (imgPaths.length) {
    const rank = (p) => /\.html?$/i.test(p) ? 4 : /\.(mp4|webm)$/i.test(p) ? 3 : /\.svg$/i.test(p) ? 2 : 1;
    const best = [...new Set(imgPaths)].sort((a, b2) => rank(a) - rank(b2)).pop();
    await window.showPlot(best);
  }
  return entry.out;
};
// 通用工具標記解析：不綁任何一家模型，也不綁單一工具。
// 模型可能用各種格式呼叫 run_terminal / write_board：<terminal>/<board> 標籤、XML invoke/parameter、
// JSON tool_call、GLM arg_key/arg_value、Llama <function=...>、特殊 token <|...|> 或 ]<]xxx[>[、
// code fence、函數呼叫寫法、$ 指令行。全部攔截、分派到對應工具，標記不顯示、不念出。
const KNOWN_CMDS = ["python3","python","apk","pip3","pip","ls","cat","echo","pwd","date","uname","whoami","git","curl","wget","mkdir","cd","touch","cp","mv","rm","grep","sed","awk","head","tail","wc","df","free","ps","env","id","hostname","bash","sh","chmod","tar","unzip","zip","jq","find","which","printf","for","while","node","npm"];
function repairCmd(cmd) {
  let c = String(cmd || "").trim().replace(/^\$\s+/, "");
  const first = (c.match(/^[a-z][\w.-]*/i) || [""])[0].toLowerCase();
  if (first && !KNOWN_CMDS.includes(first)) {
    const fixed = KNOWN_CMDS.find(k => k.length > first.length && k.endsWith(first));
    if (fixed) c = fixed + c.slice(first.length);
  }
  return c;
}
function looksLikeShell(s) {
  const t = String(s || "").trim();
  if (t.length < 2 || t.length > 2000) return false;
  const first = (t.match(/^[a-z][\w.-]*/i) || [""])[0].toLowerCase();
  if (KNOWN_CMDS.includes(first)) return true;
  if (KNOWN_CMDS.some(k => k.length > first.length && first.length >= 3 && k.endsWith(first))) return true;
  return /(;|&&|\|\||<<|>>|\s>\s|\s\|\s)/.test(t) && /[a-z]/.test(t) && !/^[\u4e00-\u9fff，。：；、\s]+$/.test(t);
}
function parseJsonLoose(s) {
  const t = String(s || "").trim();
  const start = t.indexOf("{"), end = t.lastIndexOf("}");
  if (start < 0 || end <= start) return null;
  try { return JSON.parse(t.slice(start, end + 1)); } catch { return null; }
}
function toolFromJson(s) {
  const o = parseJsonLoose(s);
  if (!o || typeof o !== "object") return null;
  const find = (x) => {
    if (!x || typeof x !== "object") return null;
    let args = x.arguments ?? x.args ?? x.parameters ?? x.params ?? x.input ?? x;
    if (typeof args === "string") args = parseJsonLoose(args) || {};
    const name = String(x.name || x.tool || x.function || "");
    if (name || args.cmd || args.command || args.content || args.markdown) return { name, args };
    for (const v of Object.values(x)) { const r = find(v); if (r) return r; }
    return null;
  };
  return find(o);
}
function argsFromTags(inner) {
  const args = {};
  for (const m of inner.matchAll(/<parameter[^>]*name=["']([\w-]+)["'][^>]*>([\s\S]*?)<\/parameter>/gi)) args[m[1]] = m[2].trim();
  for (const m of inner.matchAll(/<arg_key>\s*([\w-]+)\s*<\/arg_key>\s*<arg_value>([\s\S]*?)<\/arg_value>/gi)) args[m[1]] = m[2].trim();
  return args;
}
window.extractTools = function(reply, allowCodeFence) {
  const text = String(reply || "");
  const terminalCmds = [];
  let board = null;
  const addCmd = (c) => { c = repairCmd(c); if (c && looksLikeShell(c) && !terminalCmds.includes(c)) terminalCmds.push(c); };
  const setBoard = (topic, content) => { content = String(content || "").trim(); if (content && !board) board = { topic: String(topic || "板書").trim() || "板書", content }; };
  const dispatch = (name, args, plain) => {
    const n = String(name || "").toLowerCase();
    args = args || {};
    if (/board|whiteboard/.test(n)) { setBoard(args.topic || args.title, args.content || args.text || args.markdown || args.body || plain); return true; }
    if (/terminal|shell|bash|command|exec/.test(n)) { addCmd(args.cmd || args.command || args.shell || args.script || plain); return true; }
    if (args.cmd || args.command || args.shell || args.script) { addCmd(args.cmd || args.command || args.shell || args.script); return true; }
    if (args.content || args.markdown) { setBoard(args.topic || args.title, args.content || args.markdown); return true; }
    return false;
  };
  // 1) 明確標籤
  for (const m of text.matchAll(/<(terminal|cmd|command|shell|run_terminal)>([\s\S]*?)<\/\1>/gi)) addCmd(m[2]);
  for (const m of text.matchAll(/<(board|whiteboard|write_board)(?:\s+topic=["']([^"']*)["'])?\s*>([\s\S]*?)<\/\1>/gi)) setBoard(m[2], m[3]);
  // 2) 工具區塊（invoke / tool_call / function_call / function=），依工具名分派
  for (const m of text.matchAll(/<invoke[^>]*name=["']([\w.-]+)["'][^>]*>([\s\S]*?)<\/invoke>/gi)) {
    const args = argsFromTags(m[2]); const tj = toolFromJson(m[2]);
    dispatch(m[1], Object.keys(args).length ? args : (tj && tj.args), m[2].replace(/<[^>]+>/g, "").trim());
  }
  for (const m of text.matchAll(/<(tool_call|function_call|function_calls)>([\s\S]*?)<\/\1>/gi)) {
    const inner = m[2];
    const tj = toolFromJson(inner);
    const args = argsFromTags(inner);
    const nameM = inner.match(/^\s*(run_terminal|write_board|terminal|board)\b/i) || inner.match(/<invoke[^>]*name=["']([\w.-]+)["']/i);
    if (!dispatch((tj && tj.name) || (nameM && nameM[1]), Object.keys(args).length ? args : (tj && tj.args),
        inner.replace(/^\s*(run_terminal|write_board)\s*/i, "").replace(/<[^>]+>/g, "").trim())) {
      for (const seg of inner.split(/\n+/)) addCmd(seg.replace(/^run_terminal\s*/i, ""));
    }
  }
  for (const m of text.matchAll(/<function(?:\s+name)?=["']?([\w.-]+)["']?>([\s\S]*?)<\/function>/gi)) {
    const tj = toolFromJson(m[2]); dispatch(m[1], tj && tj.args, m[2]);
  }
  // 3) 獨立參數標籤
  if (!terminalCmds.length) for (const m of text.matchAll(/<parameter[^>]*name=["'](?:cmd|command|shell|script)["'][^>]*>([\s\S]*?)<\/parameter>/gi)) addCmd(m[1]);
  if (!board && /write_board|board/i.test(text)) {
    const args = argsFromTags(text);
    if (args.content || args.markdown) setBoard(args.topic || args.title, args.content || args.markdown);
  }
  // 4) code fence
  for (const m of text.matchAll(/```(tool_call|function_call|json|bash|sh|shell|zsh|board|whiteboard|svg)?\s*\n([\s\S]*?)```/gi)) {
    const lang = (m[1] || "").toLowerCase(), body = m[2].trim();
    if (["tool_call","function_call","json"].includes(lang)) { const tj = toolFromJson(body); if (tj) dispatch(tj.name, tj.args, ""); }
    else if (["board","whiteboard"].includes(lang)) setBoard("板書", body);
    else if (lang === "svg") setBoard("板書", "```svg\n" + body + "\n```");
    else if (allowCodeFence && ["bash","sh","shell","zsh"].includes(lang)) addCmd(body);
  }
  // 5) 原始 SVG 圖
  const svgM = text.match(/<svg[\s\S]*?<\/svg>/i);
  if (svgM && !board) setBoard("板書", "```svg\n" + svgM[0] + "\n```");
  // 6) 函數呼叫寫法
  for (const m of text.matchAll(/run_terminal\s*\(\s*(?:cmd\s*=\s*)?["']([\s\S]*?)["']\s*\)/gi)) addCmd(m[1]);
  for (const m of text.matchAll(/write_board\s*\(\s*(?:topic\s*=\s*["']([^"']*)["']\s*,\s*)?(?:content\s*=\s*)?["']([\s\S]*?)["']\s*\)/gi)) setBoard(m[1], m[2]);
  // 7) 裸 JSON 工具物件
  if (!terminalCmds.length && !board && /\{\s*"(name|tool|cmd|command|content)"\s*:/.test(text)) {
    const tj = toolFromJson(text); if (tj) dispatch(tj.name, tj.args, "");
  }
  // 8) 特殊 token 之間夾的工具呼叫/指令（任何模型）
  const hasSpecial = /<\|[^>]*\|>|\]<\][^\[]*\[>\[|<｜[^>]*｜>|tool_call|function_call|<invoke/i.test(text);
  if (!terminalCmds.length && !board && hasSpecial) {
    const segs = text.split(/<\|[^>]*\|>|\]<\][^\[]*\[>\[|<｜[^>]*｜>|<\/?(invoke|parameter|tool_call|function_call|function_calls|arg_key|arg_value)[^>]*>/gi)
      .map(x => (x || "").trim()).filter(Boolean);
    for (const seg of segs) {
      const tj = toolFromJson(seg);
      if (tj && dispatch(tj.name, tj.args, "")) break;
      const nameM = seg.match(/^(run_terminal|write_board)\b\s*([\s\S]*)$/i);
      if (nameM && dispatch(nameM[1], {}, nameM[2])) break;
      addCmd(seg); if (terminalCmds.length) break;
    }
  }
  // 9) $ 指令行
  if (!terminalCmds.length && allowCodeFence) for (const m of text.matchAll(/^\$\s+(.+)$/gim)) addCmd(m[1]);
  // 清理：拿掉所有工具標記/特殊 token/工具本體，剩下的才是要說的話
  let clean = text
    .replace(/<(\w+:)?(think|thinking|reasoning|thought|reflection)>[\s\S]*?<\/(\w+:)?\2>/gi, "")
    .replace(/\[(think|thinking|reasoning)\][\s\S]*?\[\/(think|thinking|reasoning)\]/gi, "")
    .replace(/<\|?(\w+:)?(think|thinking|reasoning|thought)\|?>/gi, "")
    .replace(/<\/?(\w+:)?(think|thinking|reasoning|thought|reflection)[^>]*>/gi, "")
    .replace(/<(terminal|cmd|command|shell|run_terminal|board|whiteboard|write_board|tool_call|function_call|function_calls)(\s[^>]*)?>[\s\S]*?<\/\1>/gi, "")
    .replace(/<invoke[^>]*>[\s\S]*?<\/invoke>/gi, "")
    .replace(/<function(?:\s+name)?=["']?[\w.-]+["']?>[\s\S]*?<\/function>/gi, "")
    .replace(/<parameter[^>]*>[\s\S]*?<\/parameter>/gi, "")
    .replace(/<arg_key>[\s\S]*?<\/arg_value>/gi, "")
    .replace(/```(tool_call|function_call|json|bash|sh|shell|zsh|board|whiteboard|svg)?\s*\n[\s\S]*?```/gi, "")
    .replace(/<svg[\s\S]*?<\/svg>/gi, "")
    .replace(/(run_terminal|write_board)\s*\([\s\S]*?\)/gi, "")
    .replace(/\[\[IMAGE:[^\]]+\]\]/g, "")
    .replace(/<\|[^>]*\|>/g, "")
    .replace(/\]<\]?[^\[]*\[>\[/g, "")
    .replace(/<｜[^>]*｜>/g, "")
    .replace(/<\/?(invoke|parameter|tool_call|function_call|function_calls|arg_key|arg_value)[^>]*>/gi, "")
    .trim();
  const handled = terminalCmds.length || board;
  if (handled && clean && ((terminalCmds.length && clean.includes(terminalCmds[0].slice(0, 20))) ||
      (board && clean.includes(board.content.slice(0, 20))) ||
      /tool_call|function_call|invoke|parameter|```|\$\s|python3|apk add|\/workspace\/|\/tmp\/|<\|/.test(clean))) clean = "";
  return { terminalCmds, board, clean, hadMarkup: hasSpecial || !!handled };
};
window.extractTerminal = function(reply, allowCodeFence) {
  const ex = window.extractTools(reply, allowCodeFence);
  return { cmds: ex.terminalCmds, board: ex.board, clean: ex.clean, hadMarkup: ex.hadMarkup };
};
window.cleanToolMarkup = function(reply) { return window.extractTools(reply, false).clean; };
window.terminalFallbackCmd = function(text) {
  const t = String(text || "");
  const explicit = t.match(/(?:執行|跑|run)[:：\s]+([a-z][\w./-]*(?:\s+[^\s，。；;]+)*)/i);
  if (explicit) return explicit[1].trim();
  if (/\buname\b|系統版本|什麼系統/.test(t)) return "uname -a";
  if (/\bdate\b|幾點|日期|時間/.test(t)) return "date";
  if (/\bwhoami\b|我是誰|身分/.test(t)) return "whoami; id";
  if (/\bpwd\b|在哪|目前目錄|工作目錄/.test(t)) return "pwd";
  if (/\bls\b|列出|檔案|目錄裡|有什麼/.test(t)) return "ls -la";
  return "pwd; ls -la";
};
// 真正的 tool call 執行：模型呼叫 run_terminal/write_board，系統自動顯示在終端機/板書視窗
window.executeToolCalls = async function(calls) { if (!window.toolsAllowed()) return calls.map(c => ({ id: c.id, name: c.name, content: "使用者已關閉工具，請直接用文字回答，不要使用工具。" }));
  const results = [];
  for (const call of (calls || []).slice(0, 3)) {
    let args = call.args || {};
    if (typeof args === "string") { try { args = JSON.parse(args); } catch { args = { cmd: args }; } }
    window.debugLog("tool", "tool call：" + call.name, args);
    if (call.name === "run_terminal") {
      setStatus("🖥️ 正在使用終端機中，請稍等…");
      if (true) { // 所有角色都可使用終端機
        const out = await window.runTerminal(args.cmd || args.command || "pwd; ls -la");
        results.push({ id: call.id, name: call.name, content: String(out).slice(0, 4000) });
      } else results.push({ id: call.id, name: call.name, content: "只有電腦專家能使用終端機" });
    } else if (call.name === "search_web") {
      const q = args.query || args.q || "";
      showBoard("Bing 搜尋：" + q, `<iframe src="https://www.bing.com/search?mkt=zh-TW&setlang=zh-Hant&q=${encodeURIComponent(q)}" style="width:100%;height:70vh;border:none;border-radius:8px"></iframe>`);
      let items = [];
      try { const r = await fetch("/api/search?q=" + encodeURIComponent(q)); items = (await r.json()).items || []; } catch {}
      results.push({ id: call.id, name: call.name, content: items.length ? items.map((it, i) => `${i + 1}. ${it.title}\n${it.snippet}\n${it.url}`).join("\n\n") : "Bing 搜尋頁已開在板書，使用者看得到結果；你這邊沒有摘要，請根據常識回答或請使用者看板書" });
    } else if (call.name === "set_avatar") {
      const msg = await window.setCharacterAvatar(args.path || args.source || args.file || "");
      results.push({ id: call.id, name: call.name, content: msg });
    } else if (call.name === "write_board") {
      setStatus("📝 正在使用板書中，請稍等…");
      if (window.plotShownAt && Date.now() - window.plotShownAt < 120000) {
        results.push({ id: call.id, name: call.name, content: "板書已有繪圖成果，不要覆蓋；直接用一句話回覆使用者即可" });
        continue;
      }
      showBoard(args.topic || args.title || "板書", args.content || args.text || "");
      setStatus("📝 已經在板書上面呈現了");
      window.wantBoard = false;
      results.push({ id: call.id, name: call.name, content: "已顯示在板書視窗" });
    } else {
      results.push({ id: call.id, name: call.name, content: "未知工具" });
    }
  }
  return results;
};
window.handleTerminalReply = async function(userText, reply) {
  const wantsTerminal = /終端機|terminal|指令|命令列|shell|執行|跑一下|看一下檔案|列出檔案|建立.*(程式|檔案|表)|寫.*(程式|python)|python/i.test(userText || "");
  const wantsBoard = /板書|版書|白板|畫上去|寫在板書|畫圖|圖表/.test(userText || "");
  const ex = window.extractTools(reply, wantsTerminal);
  window.debugLog("output", "模型原始回覆（" + (typeof current !== "undefined" ? current.name : "?") + "）", reply);
  window.debugLog("tool", "工具解析結果", { terminalCmds: ex.terminalCmds, board: ex.board, clean: ex.clean, wantsTerminal, wantsBoard });
  const isComputer = true; // 所有角色都可使用終端機
  let didTerminal = false, didBoard = false;
  if (isComputer && ex.terminalCmds.length) {
    for (const cmd of ex.terminalCmds.slice(0, 3)) await window.runTerminal(cmd);
    didTerminal = true;
  } else if (isComputer && wantsTerminal && !ex.board) {
    await window.runTerminal(window.terminalFallbackCmd(userText));
    didTerminal = true;
  }
  if (ex.board) { showBoard(ex.board.topic, ex.board.content); didBoard = true; }
  else if (wantsBoard && !didTerminal && ex.clean && (ex.clean.length > 40 || /\n|\||\$|```/.test(ex.clean))) {
    // 模型沒用工具格式、直接把板書內容寫在回覆裡：內容上板書，說話只講一句
    showBoard("板書", ex.clean); didBoard = true; ex.clean = "";
  }
  if (didTerminal || didBoard) window.wantBoard = false;
  const bad = !ex.clean || /Ctrl\+Alt\+T|無法.*桌面|沒有.*工具|請.*自己開啟|tool_call|function_call|invoke|```|<\|/.test(ex.clean);
  if ((didTerminal || didBoard) && bad)
    return didTerminal && didBoard ? "好了，終端機和板書都處理好了。" : didTerminal ? "好了，結果在終端機視窗裡。" : "好了，寫在板書上了。";
  return ex.clean || (ex.hadMarkup ? "好了。" : reply);
};

// ===== 互動資訊觀察視窗：提示詞、輸入、模型原始輸出、工具、錯誤全部記錄 =====
window.__debugEntries = [];
window.debugKey = () => "roleplayer-debug-log-" + (typeof current !== "undefined" && current ? current.id : "default");
window.loadDebugFor = function() { try { window.__debugEntries = JSON.parse(localStorage.getItem(window.debugKey()) || "[]"); } catch { window.__debugEntries = []; } if (document.querySelector("#debug-win")?.style.display === "flex") window.renderDebug(); };
try { window.__debugEntries = JSON.parse(localStorage.getItem("roleplayer-debug-log-" + (localStorage.getItem("roleplayer-current") || "default")) || "[]"); } catch {}
window.debugLog = function(type, title, content) {
  try {
    let text = typeof content === "string" ? content : JSON.stringify(content, null, 1);
    text = String(text == null ? "" : text)
      .replace(/AIza[\w-]{10,}/g, "AIza***")
      .replace(/Bearer\s+[\w.-]+/g, "Bearer ***")
      .replace(/sk-[\w-]{10,}/g, "sk-***")
      .slice(0, 30000);
    const entry = { t: new Date().toLocaleTimeString("zh-TW", { hour12: false }), type, title, text };
    window.__debugEntries.push(entry);
    window.__debugEntries = window.__debugEntries.slice(-300);
    try { localStorage.setItem(window.debugKey(), JSON.stringify(window.__debugEntries)); } catch {}
    console.log("[debug]", type, title);
    if (document.querySelector("#debug-win")?.style.display === "flex") window.renderDebug();
  } catch {}
};
window.ensureDebugWin = function() {
  let win = document.querySelector("#debug-win");
  if (win) return win;
  win = document.createElement("div");
  win.id = "debug-win";
  win.style.cssText = "display:none;position:fixed;right:12px;top:64px;width:min(560px,94vw);height:72vh;min-width:260px;min-height:200px;max-width:96vw;max-height:88vh;background:#fff;border:1px solid #b8cce4;border-radius:14px;box-shadow:0 8px 28px #0003;z-index:9;overflow:hidden;flex-direction:column";
  win.innerHTML = '<div id="debug-head" style="display:flex;align-items:center;gap:6px;padding:8px 12px;background:linear-gradient(90deg,#6a5a8a,#554a78);color:#fff;cursor:move;touch-action:none;flex:none">'
    + '<span style="flex:1;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">🐛 互動資訊</span>'
    + '<select id="debug-filter" style="border:none;border-radius:6px;padding:3px 6px;font-size:13px"><option value="">全部</option><option value="input">輸入/提示詞</option><option value="output">模型輸出</option><option value="tool">工具</option><option value="error">錯誤</option></select>'
    + '<button id="debug-copy" title="複製全部" style="background:none;border:none;color:#fff;font-size:15px;cursor:pointer;padding:0 4px">📋</button>'
    + '<button id="debug-download" title="下載" style="background:none;border:none;color:#fff;font-size:15px;cursor:pointer;padding:0 4px">⬇️</button>'
    + '<button id="debug-clear" title="清除" style="background:none;border:none;color:#fff;font-size:15px;cursor:pointer;padding:0 4px">🗑️</button>'
    + '<button id="debug-shot" title="截圖這個視窗" style="background:none;border:none;color:#fff;font-size:16px;cursor:pointer;padding:0 4px">📸</button><button id="debug-close" title="關閉" style="background:none;border:none;color:#fff;font-size:16px;cursor:pointer;padding:0 4px">✕</button></div>'
    + '<div id="debug-body" style="overflow:auto;padding:10px 12px;flex:1;font-size:13px;line-height:1.55"></div>';
  document.body.appendChild(win);
  const head = win.querySelector("#debug-head");
  let drag = null;
  head.addEventListener("pointerdown", (e) => { if (["BUTTON","SELECT"].includes(e.target.tagName)) return; const r = win.getBoundingClientRect(); drag = { dx: e.clientX - r.left, dy: e.clientY - r.top }; head.setPointerCapture(e.pointerId); });
  head.addEventListener("pointermove", (e) => { if (!drag) return; win.style.left = Math.max(0, Math.min(innerWidth - 80, e.clientX - drag.dx)) + "px"; win.style.top = Math.max(0, Math.min(innerHeight - 60, e.clientY - drag.dy)) + "px"; win.style.right = "auto"; });
  head.addEventListener("pointerup", () => { if (drag) window.saveWinRect(win, "roleplayer-debug-rect"); drag = null; });
  window.makeResizable(win, "roleplayer-debug-rect");
  win.querySelector("#debug-shot").onclick = () => window.screenshotWindow(win, "互動資訊");
  win.querySelector("#debug-close").onclick = () => { win.style.display = "none"; };
  win.querySelector("#debug-filter").onchange = () => window.renderDebug();
  win.querySelector("#debug-clear").onclick = () => { window.__debugEntries = []; localStorage.removeItem(window.debugKey()); window.renderDebug(); };
  const allText = () => window.__debugEntries.map(e => `[${e.t}] [${e.type}] ${e.title}\n${e.text}`).join("\n\n");
  win.querySelector("#debug-copy").onclick = async () => { try { await navigator.clipboard.writeText(allText()); } catch {} };
  win.querySelector("#debug-download").onclick = () => {
    const a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob([allText()], { type: "text/plain" }));
    a.download = "roleplayer-debug.txt"; a.click();
  };
  return win;
};
window.renderDebug = function() {
  const win = window.ensureDebugWin();
  const body = win.querySelector("#debug-body");
  const filter = win.querySelector("#debug-filter").value;
  const colors = { input: "#2b6cb0", output: "#276749", tool: "#975a16", error: "#c53030", info: "#555" };
  const labels = { input: "輸入", output: "輸出", tool: "工具", error: "錯誤", info: "資訊" };
  body.innerHTML = "";
  const entries = window.__debugEntries.filter(e => !filter || e.type === filter);
  if (!entries.length) body.textContent = "（尚無記錄，跟 AI 對話後這裡會顯示提示詞、輸入、原始輸出與工具執行）";
  for (const e of entries) {
    const div = document.createElement("div");
    div.style.cssText = "border-bottom:1px solid #e2e8f0;padding:7px 0";
    const head = document.createElement("div");
    head.style.cssText = "font-weight:700;color:" + (colors[e.type] || "#333");
    head.textContent = `${e.t} [${labels[e.type] || e.type}] ${e.title}`;
    const pre = document.createElement("pre");
    pre.style.cssText = "margin:4px 0 0;white-space:pre-wrap;word-break:break-word;font-size:12.5px;color:#222;max-height:260px;overflow:auto;background:#f7fafc;border-radius:8px;padding:8px";
    pre.textContent = e.text;
    div.appendChild(head); div.appendChild(pre); body.appendChild(div);
  }
  body.scrollTop = body.scrollHeight;
};
window.toggleDebug = function() {
  const win = window.ensureDebugWin();
  if (win.style.display === "flex") { win.style.display = "none"; return; }
  win.style.display = "flex"; window.renderDebug();
};
window.addEventListener("error", (e) => window.debugLog("error", "頁面錯誤", (e.message || "") + " " + (e.filename || "") + ":" + (e.lineno || "")));
window.addEventListener("unhandledrejection", (e) => window.debugLog("error", "未處理的 Promise 錯誤", String(e.reason && e.reason.message || e.reason || "")));

$("#debug-thumb").onclick = () => window.toggleDebug();

// 視窗截圖：截完先暫存縮圖，使用者按「送給 AI」才送出
window.stageScreenshot = function(dataUrl, label) {
  window.stagedShot = dataUrl;
  window.lastShot = dataUrl;
  let bar = document.getElementById("shot-stage");
  if (!bar) {
    bar = document.createElement("div"); bar.id = "shot-stage";
    bar.style.cssText = "position:fixed;left:50%;transform:translateX(-50%);bottom:calc(120px + env(safe-area-inset-bottom));z-index:30;display:flex;align-items:center;gap:10px;background:#fff;border:1px solid #b8cce4;border-radius:14px;box-shadow:0 6px 24px #0004;padding:8px 12px";
    bar.innerHTML = '<img id="shot-stage-img" style="height:56px;border-radius:8px;display:block">'
      + '<span id="shot-stage-label" style="font-size:14px;color:#33507e"></span>'
      + '<button id="shot-send" style="background:linear-gradient(135deg,#5a7aa8,#4a6a98);color:#fff;border:none;border-radius:999px;padding:8px 16px;font-size:15px;cursor:pointer">送給 AI</button>'
      + '<button id="shot-cancel" style="background:none;border:1px solid #b8cce4;color:#33507e;border-radius:999px;padding:8px 14px;font-size:15px;cursor:pointer">取消</button>';
    document.body.appendChild(bar);
    bar.querySelector("#shot-send").onclick = () => window.sendStagedScreenshot();
    bar.querySelector("#shot-cancel").onclick = () => { window.stagedShot = null; bar.style.display = "none"; setStatus("截圖已取消，沒有送給 AI"); };
  }
  bar.querySelector("#shot-stage-img").src = dataUrl;
  bar.querySelector("#shot-stage-label").textContent = "📸 " + (label || "截圖");
  bar.style.display = "flex";
  setStatus("📸 已截圖，按「送給 AI」才會送出");
};
window.sendStagedScreenshot = function() {
  const dataUrl = window.stagedShot;
  if (!dataUrl) return;
  window.stagedShot = null;
  const bar = document.getElementById("shot-stage"); if (bar) bar.style.display = "none";
  const b64 = dataUrl.split(",")[1];
  try {
    const d = document.createElement("div"); d.className = "msg user";
    d.innerHTML = "📸 截圖<br>";
    const img = document.createElement("img"); img.src = dataUrl;
    img.style.cssText = "max-width:240px;border-radius:10px;display:block;margin-top:4px";
    d.appendChild(img); chatEl.appendChild(d); chatEl.scrollTop = chatEl.scrollHeight;
  } catch {}
  window.debugLog && window.debugLog("input", "截圖送給 AI", Math.round(b64.length * 3 / 4 / 1024) + " KB");
  if (live && live.ws.readyState === 1) {
    live.ws.send(JSON.stringify({ realtimeInput: { video: { data: b64, mimeType: "image/jpeg" } } }));
    live.ws.send(JSON.stringify({ realtimeInput: { text: "（系統訊息：主角剛送了一張截圖給你。請看截圖內容回應主角，只描述真的看到的，不要編造）" } }));
    setStatus("📸 截圖已送給 AI");
    return;
  }
  window.pendingShot = dataUrl;
  const box = $("#text");
  if (box && !box.value.trim()) box.value = "請看這張截圖，告訴我你看到什麼。";
  setStatus("📸 截圖已附上，送出中…");
  sendText();
};
window.screenshotWindow = async function(win, label) {
  if (!win) return;
  setStatus("📸 截圖中…");
  // 畫面擷取：截到的就是使用者眼睛看到的區域（板書 iframe 捲動位置讀不到時最準）
  if (navigator.mediaDevices && navigator.mediaDevices.getDisplayMedia) {
    try {
      const stream = await navigator.mediaDevices.getDisplayMedia({ video: true, audio: false, preferCurrentTab: true, selfBrowserSurface: "include" });
      const track = stream.getVideoTracks()[0];
      const video = document.createElement("video");
      video.srcObject = stream; video.muted = true;
      await video.play();
      await new Promise(r => setTimeout(r, 300));
      const rect = win.getBoundingClientRect();
      const scaleX = video.videoWidth / window.innerWidth;
      const scaleY = video.videoHeight / window.innerHeight;
      const cv = document.createElement("canvas");
      cv.width = Math.max(1, Math.round(rect.width * scaleX));
      cv.height = Math.max(1, Math.round(rect.height * scaleY));
      cv.getContext("2d").drawImage(video, rect.left * scaleX, rect.top * scaleY, rect.width * scaleX, rect.height * scaleY, 0, 0, cv.width, cv.height);
      track.stop(); stream.getTracks().forEach(t => t.stop());
      window.stageScreenshot(cv.toDataURL("image/jpeg", 0.85), label);
      return;
    } catch (e) {
      window.debugLog && window.debugLog("error", "畫面擷取失敗，改用元件截圖", String(e && e.message || e));
    }
  }
  try {
    if (!window.htmlToImage) throw new Error("截圖元件未載入");
    // 板書裡的互動 HTML 在沙箱 iframe（不透明來源），截圖元件讀不到內容會黑屏：
    // 把那份 HTML 抓回來、去掉 script、渲染到暫時區塊再截
    // 板書是圖片檔：直接送原圖，不截圖（最可靠）
    if (win.id === "board-win" && window.lastPlotPath && /\.(png|jpg|jpeg|gif|webp|svg)$/i.test(window.lastPlotPath)) {
      const r = await fetch(window.fileUrl(window.lastPlotPath));
      if (r.ok) {
        const blob = await r.blob();
        const dataUrl = await new Promise(res => { const fr = new FileReader(); fr.onload = () => res(fr.result); fr.readAsDataURL(blob); });
        window.debugLog && window.debugLog("input", "板書截圖（原圖）", window.lastPlotPath + " " + Math.round(blob.size / 1024) + " KB");
        window.stageScreenshot(dataUrl, label);
        return;
      }
    }
    const frame = win.querySelector("iframe");
    if (frame && /\/api\/terminal-file/.test(frame.src || "")) {
      const r = await fetch(frame.src);
      if (r.ok) {
        const html = await r.text();
        const doc = new DOMParser().parseFromString(html, "text/html");
        doc.querySelectorAll("script,iframe,object,embed,link").forEach(n => n.remove());
        doc.querySelectorAll("*").forEach(n => { [...n.attributes].forEach(a => { if (/^on/i.test(a.name)) n.removeAttribute(a.name); }); });
        const tmp = document.createElement("div"); tmp.id = "board-shot-tmp";
        const rect = frame.getBoundingClientRect();
        tmp.style.cssText = "position:fixed;left:50%;top:8%;transform:translateX(-50%);z-index:9999;overflow:hidden;box-shadow:0 8px 32px #0006;width:" + rect.width + "px;height:" + rect.height + "px;background:#fff;box-sizing:content-box;padding:12px 16px";
        let styleText = [...doc.querySelectorAll("style")].map(n => n.textContent).join("\n");
        styleText = styleText
          .replace(/([\d.]+)vmin/g, (m, n) => (parseFloat(n) * Math.min(rect.width, rect.height) / 100) + "px")
          .replace(/([\d.]+)vmax/g, (m, n) => (parseFloat(n) * Math.max(rect.width, rect.height) / 100) + "px")
          .replace(/([\d.]+)vw/g, (m, n) => (parseFloat(n) * rect.width / 100) + "px")
          .replace(/([\d.]+)vh/g, (m, n) => (parseFloat(n) * rect.height / 100) + "px");
        styleText = styleText.replace(/(^|[}\s,])html\s*,\s*body\s*\{/g, "$1#board-shot-tmp{").replace(/(^|[}\s,])body\s*\{/g, "$1#board-shot-tmp{").replace(/(^|[}\s,])html\s*\{/g, "$1#board-shot-tmp{");
        tmp.innerHTML = "<style>#board-shot-tmp{margin:0}" + styleText + "</style>" + doc.body.innerHTML;
        document.body.appendChild(tmp);
        try {
          await Promise.all([...tmp.querySelectorAll("img")].map(im => im.complete ? Promise.resolve() : new Promise(res => { im.onload = im.onerror = res; setTimeout(res, 3000); })));
          await new Promise(res => setTimeout(res, 300));
          // 只截目前看到的區域：套用 iframe 捲動偏移
          try {
            const fdoc = frame.contentDocument;
            const sx = fdoc ? (fdoc.documentElement.scrollLeft || fdoc.body.scrollLeft || 0) : 0;
            const sy = fdoc ? (fdoc.documentElement.scrollTop || fdoc.body.scrollTop || 0) : 0;
            if (sx || sy) { tmp.style.paddingLeft = (16 - sx) + "px"; tmp.style.paddingTop = (12 - sy) + "px"; }
          } catch {}
          const dataUrl = await window.htmlToImage.toJpeg(tmp, { quality: 0.85, pixelRatio: 1.5, backgroundColor: "#ffffff", style: { position: "static", left: "0", top: "0", transform: "none" } });
          window.stageScreenshot(dataUrl, label);
          return;
        } finally { tmp.remove(); }
      }
    }
    // 板書影片：直接抓目前影格
    const vid = win.querySelector("video");
    if (vid && vid.videoWidth) {
      const cv = document.createElement("canvas");
      cv.width = vid.videoWidth; cv.height = vid.videoHeight;
      cv.getContext("2d").drawImage(vid, 0, 0);
      window.stageScreenshot(cv.toDataURL("image/jpeg", 0.85), label);
      return;
    }
    const dataUrl = await window.htmlToImage.toJpeg(win, { quality: 0.85, pixelRatio: 1.5, backgroundColor: "#ffffff" });
    window.stageScreenshot(dataUrl, label);
  } catch (e) {
    window.debugLog && window.debugLog("error", "視窗截圖失敗 " + label, String(e && e.message || e));
    setStatus("截圖失敗：" + (e && e.message || e));
  }
};

// 傳送盒：使用者把檔案丟進來，傳到 Docker 沙箱 /workspace/inbox/，AI 可直接取用
window.ensureInboxWin = function() {
  let win = document.getElementById("inbox-win");
  if (win) return win;
  win = document.createElement("div"); win.id = "inbox-win";
  win.style.cssText = "position:fixed;left:60px;top:80px;width:360px;height:320px;z-index:21;display:none;flex-direction:column;background:#fff;border-radius:14px;box-shadow:0 8px 32px #0005;overflow:hidden";
  win.innerHTML = '<div id="inbox-head" style="display:flex;align-items:center;gap:8px;padding:8px 12px;background:linear-gradient(90deg,#5a7aa8,#4a6a98);color:#fff;cursor:move;touch-action:none;flex:none">'
    + '<span style="flex:1;font-size:15px">📦 傳送盒（每人自己的資料夾）</span>'
    + '<button id="inbox-close" title="關閉" style="background:none;border:none;color:#fff;font-size:16px;cursor:pointer;padding:0 4px">✕</button></div>'
    + '<div id="inbox-drop" style="margin:12px;padding:22px 12px;border:2px dashed #b8cce4;border-radius:12px;text-align:center;color:#5a7aa8;font-size:15px;cursor:pointer">把檔案拖到這裡、點我選檔案，或直接貼上（Ctrl+V / Cmd+V）<br><span style="font-size:12px">傳到 Docker 主機，AI 可以直接取用</span></div>'
    + '<input id="inbox-file" type="file" multiple style="display:none">'
    + '<div id="inbox-list" style="flex:1;overflow:auto;padding:0 14px 12px;font-size:14px;color:#33507e"></div>';
  document.body.appendChild(win);
  const head = win.querySelector("#inbox-head");
  let drag = null;
  head.addEventListener("pointerdown", (e) => { if (e.target.closest("button")) return; const r = win.getBoundingClientRect(); drag = { x: e.clientX - r.left, y: e.clientY - r.top }; head.setPointerCapture(e.pointerId); });
  head.addEventListener("pointermove", (e) => { if (!drag) return; win.style.left = (e.clientX - drag.x) + "px"; win.style.top = (e.clientY - drag.y) + "px"; });
  head.addEventListener("pointerup", () => { if (drag) window.saveWinRect(win, "roleplayer-inbox-rect"); drag = null; });
  window.makeResizable(win, "roleplayer-inbox-rect");
  win.querySelector("#inbox-close").onclick = () => { win.style.display = "none"; };
  const drop = win.querySelector("#inbox-drop"), fileInput = win.querySelector("#inbox-file");
  drop.onclick = () => fileInput.click();
  fileInput.onchange = () => { for (const f of fileInput.files) window.uploadToInbox(f); fileInput.value = ""; };
  drop.addEventListener("dragover", (e) => { e.preventDefault(); drop.style.background = "#eef4fc"; });
  drop.addEventListener("dragleave", () => { drop.style.background = ""; });
  drop.addEventListener("drop", (e) => { e.preventDefault(); drop.style.background = ""; for (const f of e.dataTransfer.files) window.uploadToInbox(f); });
  return win;
};
window.refreshInbox = async function() {
  const list = document.getElementById("inbox-list"); if (!list) return;
  try {
    const r = await fetch("/api/terminal", { method: "POST", headers: { "content-type": "application/json", ...window.authHeaders() }, body: JSON.stringify({ cmd: "ls -la /workspace/inbox/" + ((typeof current !== "undefined" && current) ? current.id : "") + "/ 2>/dev/null | tail -n +2" }) });
    const d = await r.json();
    list.textContent = "";
    const lines = String(d.out || "").trim().split("\n").filter(x => x && !x.startsWith("total"));
    if (!lines.length) { list.textContent = "（傳送盒是空的）"; return; }
    for (const line of lines) {
      const parts = line.trim().split(/\s+/);
      const name = parts.slice(8).join(" "), size = parts[4];
      const row = document.createElement("div");
      row.style.cssText = "display:flex;align-items:center;gap:6px;padding:5px 0;border-bottom:1px solid #e3ecf7";
      const label = document.createElement("span");
      label.style.cssText = "flex:1;word-break:break-all";
      label.textContent = "📄 " + name + "（" + Math.round(size / 1024) + " KB）";
      const ren = document.createElement("button"); ren.textContent = "✏️"; ren.title = "重新命名";
      ren.style.cssText = "background:none;border:none;cursor:pointer;font-size:15px;padding:2px 4px";
      ren.onclick = async () => {
        const nn = prompt("重新命名", name);
        if (!nn || nn === name) return;
        const clean = nn.replace(/[^\w.\-\u4e00-\u9fff]+/g, "_");
        await fetch("/api/terminal", { method: "POST", headers: { "content-type": "application/json", ...window.authHeaders() }, body: JSON.stringify({ cmd: "mv '/workspace/inbox/" + current.id + "/" + name.replace(/'/g, "") + "' '/workspace/inbox/" + current.id + "/" + clean + "'" }) });
        setStatus("📦 已重新命名：" + clean);
        window.refreshInbox();
      };
      const del = document.createElement("button"); del.textContent = "🗑️"; del.title = "刪除";
      del.style.cssText = "background:none;border:none;cursor:pointer;font-size:15px;padding:2px 4px";
      del.onclick = async () => {
        if (!confirm("刪除傳送盒裡的「" + name + "」？")) return;
        await fetch("/api/terminal", { method: "POST", headers: { "content-type": "application/json", ...window.authHeaders() }, body: JSON.stringify({ cmd: "rm -f '/workspace/inbox/" + current.id + "/" + name.replace(/'/g, "") + "'" }) });
        setStatus("📦 已刪除：" + name);
        window.refreshInbox();
      };
      row.appendChild(label); row.appendChild(ren); row.appendChild(del);
      list.appendChild(row);
    }
  } catch { list.textContent = "（讀不到傳送盒清單）"; }
};
window.uploadToInbox = async function(file) {
  if (!file) return;
  if (file.size > 20 * 1024 * 1024) { setStatus("檔案太大（上限 20MB）：" + file.name); return; }
  setStatus("📦 傳送中：" + file.name + "…");
  try {
    const r = await fetch("/api/upload?name=" + encodeURIComponent(((typeof current !== "undefined" && current) ? current.id + "/" : "") + file.name), { method: "POST", headers: window.authHeaders(), body: file });
    const d = await r.json().catch(() => ({}));
    if (!r.ok || !d.ok) throw new Error(d.error || ("HTTP " + r.status));
    setStatus("📦 已傳到傳送盒：" + d.path);
    window.debugLog && window.debugLog("input", "傳送盒上傳", d.path + "（" + Math.round(file.size / 1024) + " KB）");
    try {
      const note = "📦 已把「" + file.name + "」傳到傳送盒（" + d.path + "）";
      addMsg("me", note);
      if (typeof history !== "undefined") { history.push({ role: "user", content: note }); saveHistory(); }
      if (typeof live !== "undefined" && live && live.ws.readyState === 1)
        live.ws.send(JSON.stringify({ realtimeInput: { text: "（系統訊息：主角剛把檔案「" + file.name + "」傳到傳送盒 " + d.path + "，你可以用終端機取用）" } }));
    } catch {}
    window.refreshInbox();
  } catch (e) { setStatus("傳送失敗：" + e.message); }
};
// 傳送盒貼上：視窗開著時 Ctrl+V / Cmd+V，圖片/檔案/文字直接上傳
document.addEventListener("paste", (e) => {
  const win = document.getElementById("inbox-win");
  if (!win || win.style.display !== "flex") return;
  const items = [...(e.clipboardData?.items || [])];
  const files = items.filter(i => i.kind === "file").map(i => i.getAsFile()).filter(Boolean);
  if (files.length) {
    e.preventDefault();
    for (const f of files) {
      const name = f.name && f.name !== "image.png" ? f.name : "paste-" + new Date().toISOString().replace(/[:.]/g, "-") + "." + ((f.type.split("/")[1] || "bin").replace("jpeg", "jpg"));
      window.uploadToInbox(new File([f], name, { type: f.type }));
    }
    return;
  }
  const text = e.clipboardData?.getData("text/plain");
  if (text && text.trim()) {
    e.preventDefault();
    const name = "paste-" + new Date().toISOString().replace(/[:.]/g, "-") + ".txt";
    window.uploadToInbox(new File([text], name, { type: "text/plain" }));
  }
});
(() => { const b = document.getElementById("inbox-thumb"); if (b) b.onclick = () => { const w = window.ensureInboxWin(); const open = w.style.display !== "flex"; w.style.display = open ? "flex" : "none"; if (open) window.refreshInbox(); }; })();

// 工具記錄存進歷史：AI 之後看得到自己跑過什麼指令、結果是什麼
window.flushToolNotes = function() {
  const notes = window.pendingToolNotes || [];
  window.pendingToolNotes = [];
  if (!notes.length || typeof current === "undefined") return;
  // 工具記錄存檔案，不進 context：/workspace/logs/<角色>.md，需要時自己翻
  const id = String(current.id).replace(/[^\w-]/g, "_");
  const text = "\n## " + new Date().toISOString() + " " + current.name + "\n" + notes.join("\n---\n") + "\n";
  const b64 = btoa(unescape(encodeURIComponent(text)));
  fetch("/api/terminal", { method: "POST", headers: { "content-type": "application/json" },
    body: JSON.stringify({ cmd: "mkdir -p /workspace/logs && echo " + b64 + " | base64 -d >> /workspace/logs/" + id + ".md" }) }).catch(() => {});
};

window.loadBoardHistFor = function(id) {
  try {
    const saved = JSON.parse(localStorage.getItem("roleplayer-board-hist-" + id) || "[]");
    window.boardHist = saved.slice(-6);
    window.boardHistIdx = window.boardHist.length - 1;
    window.updateBoardNav();
    if (saved.length) window.renderBoardHist(); else { const el = document.querySelector("#board-body"); if (el) el.innerHTML = ""; const ti = document.querySelector("#board-title"); if (ti) ti.textContent = "📝 板書"; }
  } catch {}
};

// ⛶ maximize button for floating windows
setInterval(() => {
  document.querySelectorAll("#board-win, #term-win, #debug-win, #inbox-win, #tv-win").forEach(win => {
    if (win.querySelector(".win-max")) return;
    const head = win.firstElementChild; if (!head) return;
    const btn = document.createElement("button");
    btn.className = "win-max"; btn.textContent = "⤢"; btn.title = "放大到最大";
    btn.style.cssText = "background:none;border:none;color:inherit;font-size:15px;cursor:pointer;padding:0 4px";
    btn.onclick = () => {
      if (win.dataset.maxed) {
        const p = JSON.parse(win.dataset.prev || "{}");
        win.style.left = p.l || ""; win.style.top = p.t || ""; win.style.width = p.w || ""; win.style.height = p.h || "";
        delete win.dataset.maxed; btn.textContent = "⤢";
      } else {
        win.dataset.prev = JSON.stringify({ l: win.style.left, t: win.style.top, w: win.style.width, h: win.style.height });
        win.style.left = "4px"; win.style.top = "4px"; win.style.width = "calc(100vw - 8px)"; win.style.height = "calc(100dvh - 8px)";
        win.style.maxWidth = "none"; win.style.maxHeight = "none";
        win.dataset.maxed = "1"; btn.textContent = "⤡";
      }
    };
    const close = head.querySelector("button:last-of-type");
    if (close) head.insertBefore(btn, close); else head.appendChild(btn);
    if (!win.querySelector(".win-copy")) {
      const cp = document.createElement("button");
      cp.className = "win-copy"; cp.textContent = "📋"; cp.title = "複製視窗文字";
      cp.style.cssText = "background:none;border:none;color:inherit;font-size:14px;cursor:pointer;padding:0 4px";
      cp.onclick = async () => {
        const sel = window.getSelection && window.getSelection().toString();
        const text = sel || win.innerText || "";
        try { await navigator.clipboard.writeText(text); setStatus("📋 已複製 " + text.length + " 字"); }
        catch { setStatus("複製失敗，請手動選取"); }
      };
      head.insertBefore(cp, btn);
    }
    win.style.userSelect = "text";
  });
}, 800);
