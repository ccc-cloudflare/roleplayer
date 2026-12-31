function hideBoard(){ const w=$("#board-win"); if(w) w.style.display="none"; const t=$("#board-thumb"); if(t) t.style.display=""; document.body.classList.remove("board-open"); }
function showBoard(topic, content) {
  if (suppressBoard) return;
  const win = $("#board-win");
  $("#board-title").textContent = "📝 板書" + (topic ? "：" + topic : "");
  renderMarkdown($("#board-body"), content || "");
  $("#board-body").scrollTop = 0;
  win.style.display = "flex"; $("#board-thumb").style.display = "none"; document.body.classList.add("board-open");
}
$("#board-go").onclick = () => { let u = $("#board-url").value.trim(); if (!u) return; if (!/^https?:\/\//.test(u) && !/^[\w-]+\.[a-z]{2,}(\/|$)/i.test(u)) { showBoard("搜尋：" + u, `<iframe src="https://www.bing.com/search?mkt=zh-TW&setlang=zh-Hant&q=${encodeURIComponent(u)}" style="width:100%;height:70vh;border:none;border-radius:8px"></iframe><p><a href="https://www.google.com/search?q=${encodeURIComponent(u)}" target="_blank">用 Google 搜尋（新分頁）</a></p>`); return; } if (!/^https?:\/\//.test(u)) u = "https://" + u; showBoard("網頁", `<iframe src="${u}" style="width:100%;height:70vh;border:none;border-radius:8px" sandbox="allow-scripts allow-same-origin allow-popups"></iframe>\n\n[在新分頁開啟](${u})`); };
$("#board-url").addEventListener("keydown", (e) => { if (e.key === "Enter" && !e.isComposing) $("#board-go").click(); });
$("#board-share").onclick = () => { visionLabel("screen"); setVision("screen"); };
$("#board-min").onclick = () => { $("#board-win").style.display = "none"; $("#board-thumb").style.display = ""; document.body.classList.remove("board-open"); };
$("#board-close").onclick = () => { $("#board-win").style.display = "none"; $("#board-thumb").style.display = ""; document.body.classList.remove("board-open"); };
$("#board-thumb").onclick = () => { $("#board-win").style.display = "flex"; $("#board-thumb").style.display = "none"; document.body.classList.add("board-open"); };
(() => {
  const win = $("#board-win"), head = $("#board-head");
  try { const saved = JSON.parse(localStorage.getItem("roleplayer-board-rect") || "null");
    if (saved) { win.style.width = saved.width + "px"; win.style.height = saved.height + "px"; } } catch {}
  const saveRect = () => { const r = win.getBoundingClientRect(); localStorage.setItem("roleplayer-board-rect", JSON.stringify({ left: r.left, top: r.top, width: r.width, height: r.height })); };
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
const termEntries = [];
function renderTerminal() {
  const body = termEntries.map(e => "$ " + e.cmd + "\n" + String(e.out == null ? "" : e.out).split("```").join("` ` `")).join("\n");
  showBoard("終端機", "```\n" + body + "\n```");
  const bb = $("#board-body"); if (bb) bb.scrollTop = bb.scrollHeight;
}
window.showTerminal = function(cmd, out){ termEntries.push({ cmd, out }); renderTerminal(); };
window.runTerminal = async function(cmd) {
  cmd = String(cmd || "").trim().slice(0, 2000) || "pwd; ls -la";
  const entry = { cmd, out: "（執行中…）" };
  termEntries.push(entry); renderTerminal();
  try {
    const r = await fetch("/api/terminal", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ cmd }) });
    const d = await r.json().catch(() => ({}));
    entry.out = (d.out != null && d.out !== "") ? d.out : "（無輸出）";
    if (!r.ok) entry.out = "終端機錯誤 HTTP " + r.status + "\n" + entry.out;
  } catch (e) { entry.out = "終端機連線錯誤：" + e.message; }
  renderTerminal();
  return entry.out;
};
window.extractTerminal = function(reply) {
  const text = String(reply || "");
  let cmds = [...text.matchAll(/<terminal>([\s\S]*?)<\/terminal>/gi)].map(m => m[1].trim()).filter(Boolean);
  if (!cmds.length) cmds = [...text.matchAll(/<parameter[^>]*name=["']cmd["'][^>]*>([\s\S]*?)<\/parameter>/gi)].map(m => m[1].trim()).filter(Boolean);
  if (!cmds.length && /minimax|invoke/i.test(text)) {
    // MiniMax 有時把原生工具標記直接吐出來，指令夾在標記之間，甚至吃掉首字母
    const segs = text.split(/\]<\]minimax\[>\[|<invoke[^>]*>|<\/invoke>|<parameter[^>]*>|<\/parameter>/gi)
      .map(x => x.trim()).filter(x => x.length > 3 && /;|&&|\b(python3|apk|ls|cat|echo|pwd|date|uname|whoami|pip|git|curl|mkdir|cd)\b/.test(x));
    cmds = segs.map(x => x.replace(/^ython3\b/, "python3").replace(/^ython\b/, "python")).slice(0, 1);
  }
  let clean = text
    .replace(/<terminal>[\s\S]*?<\/terminal>/gi, "")
    .replace(/\]<\]minimax\[>\[/g, "")
    .replace(/<\/?(invoke|parameter|function_call|tool_call)[^>]*>/gi, "")
    .trim();
  // 清掉後若還剩指令/程式/標記殘骸，就不要讓它被念出來
  if (cmds.length && clean && (clean.includes(cmds[0].slice(0, 20)) || /minimax|invoke|parameter|```|\$\s|python3|apk add|\/workspace\/|\/tmp\//.test(clean))) clean = "";
  return { cmds, clean };
};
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
window.handleTerminalReply = async function(userText, reply) {
  if (typeof current === "undefined" || current.id !== "computer-expert") return reply;
  const ex = window.extractTerminal(reply);
  const wantsTerminal = /終端機|terminal|指令|命令列|shell|執行|跑一下|看一下檔案|列出檔案|建立.*(程式|檔案|表)|寫.*(程式|python)|python/i.test(userText || "");
  const toRun = ex.cmds.length ? ex.cmds : (wantsTerminal ? [window.terminalFallbackCmd(userText)] : []);
  for (const cmd of toRun.slice(0, 3)) await window.runTerminal(cmd);
  if (toRun.length && (!ex.clean || /Ctrl\+Alt\+T|無法.*桌面|沒有.*工具|請.*自己開啟|minimax|invoke|```/.test(ex.clean))) return "好了，結果在終端機視窗裡。";
  return ex.clean || (toRun.length ? "好了，結果在終端機視窗裡。" : reply);
};
