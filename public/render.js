function loadPyodideOnce() {
  if (!pyodidePromise) pyodidePromise = new Promise((resolve, reject) => {
    const sc = document.createElement("script");
    sc.src = "https://cdn.jsdelivr.net/pyodide/v0.26.4/full/pyodide.js";
    sc.onload = async () => { try { resolve(await loadPyodide({ indexURL: "https://cdn.jsdelivr.net/pyodide/v0.26.4/full/" })); } catch (e) { reject(e); } };
    sc.onerror = reject;
    document.head.appendChild(sc);
  });
  return pyodidePromise;
}
async function runPython(code, outEl) {
  outEl.textContent = "⏳ 載入 Python 中（第一次要下載，之後就快了）…";
  try {
    const py = await loadPyodideOnce();
    await py.loadPackagesFromImports(code);
    let out = "";
    py.setStdout({ batched: (t) => out += t + "\n" });
    py.setStderr({ batched: (t) => out += t + "\n" });
    await py.runPythonAsync(code);
    let img = "";
    try {
      img = await py.runPythonAsync(`
import io, base64
_img = ""
try:
    import matplotlib.pyplot as plt
    if plt.get_fignums():
        buf = io.BytesIO()
        plt.savefig(buf, format="png", bbox_inches="tight")
        _img = base64.b64encode(buf.getvalue()).decode()
        plt.close("all")
except Exception:
    pass
_img`);
    } catch {}
    outEl.innerHTML = "";
    if (out.trim()) { const pre = document.createElement("pre"); pre.textContent = out; outEl.appendChild(pre); }
    if (img) { const im = document.createElement("img"); im.src = "data:image/png;base64," + img; im.style.maxWidth = "100%"; outEl.appendChild(im); }
    if (!out.trim() && !img) outEl.textContent = "✅ 執行完成（沒有輸出）";
  } catch (e) { outEl.textContent = "❌ " + e.message; }
}
function runJS(code, outEl, isHtml) {
  code = code.replace(/[‘’]/g, "'").replace(/[“”]/g, '"');
  outEl.innerHTML = "";
  const frame = document.createElement("iframe");
  frame.sandbox = "allow-scripts";
  frame.style.cssText = "width:100%;height:440px;border:1px solid #ccc;border-radius:10px;background:#fff";
  const log = document.createElement("pre");
  const html = isHtml ? code : `<!DOCTYPE html><html><body><script>
    const send=(t)=>parent.postMessage({rpLog:String(t)},"*");
    console.log=(...a)=>send(a.join(" "));
    window.onerror=(m)=>send("❌ "+m);
    try{ ${code.replace(/<\/script>/gi, "<\\/script>")} }catch(e){ send("❌ "+e.message); }
  <\/script></body></html>`;
  frame.srcdoc = html;
  const onMsg = (e) => { if (e.data && e.data.rpLog !== undefined) log.textContent += e.data.rpLog + "\n"; };
  window.addEventListener("message", onMsg);
  setTimeout(() => window.removeEventListener("message", onMsg), 60000);
  outEl.appendChild(frame); outEl.appendChild(log);
}
function addRunButtons(el) {
  el.querySelectorAll("pre code").forEach(codeEl => {
    const cls = codeEl.className || "", code = codeEl.textContent;
    const isHtml = /html/.test(cls) || /^\s*<!DOCTYPE html/i.test(code) || /^\s*<html/i.test(code);
    const isJS = !isHtml && (/javascript|\bjs\b/.test(cls) || /\b(const|let|var|function|document\.|requestAnimationFrame|console\.log)\b/.test(code));
    const isPy = !isHtml && !isJS && (/python|\bpy\b/.test(cls) || /^\s*(import |from |print\(|def )/m.test(code));
    if (!isHtml && !isJS && !isPy) return;
    if (codeEl.dataset.runBtn) return; codeEl.dataset.runBtn = "1";
    const btn = document.createElement("button");
    btn.textContent = "▶️ 執行";
    btn.style.cssText = "display:block;margin:6px 0;background:#2e9e5b;color:#fff;border:0;border-radius:999px;padding:5px 16px;cursor:pointer;font-size:14px";
    const out = document.createElement("div");
    btn.onclick = async () => { btn.disabled = true; btn.style.opacity = "0.5";
      if (isPy) await runPython(code, out); else runJS(code, out, isHtml);
      btn.disabled = false; btn.style.opacity = ""; };
    codeEl.closest("pre").after(out); codeEl.closest("pre").after(btn);
  });
}

function renderMarkdown(el, text) {
  try {
    const svgs = [];
    text = text.replace(/```svg\n([\s\S]*?)```/g, (m, svg) => { svgs.push(svg); return "\n\n@@SVG" + (svgs.length - 1) + "@@\n\n"; });
    text = text.replace(/<svg[\s\S]*?<\/svg>/g, (m) => { svgs.push(m); return "\n\n@@SVG" + (svgs.length - 1) + "@@\n\n"; });
    let html = window.marked ? marked.parse(text) : text;
    html = html.replace(/@@SVG(\d+)@@/g, (m, i) => svgs[+i].replace(/[\u201c\u201d]/g, '"').replace(/<!--[^>]*-->/g, "").replace(/<svg([^>]*)>/, '<svg$1 style="width:100%;height:auto;display:block">'));
    el.innerHTML = html;
    // TeX: $$...$$ 和 $...$
    if (window.katex) {
      el.innerHTML = el.innerHTML
        .replace(/\$\$([\s\S]+?)\$\$/g, (m, tex) => { try { return katex.renderToString(tex, { displayMode: true }); } catch { return m; } })
        .replace(/\$([^$\n]+?)\$/g, (m, tex) => { try { return katex.renderToString(tex); } catch { return m; } });
    }
    // Mermaid
    el.querySelectorAll("code.language-mermaid").forEach(code => {
      const pre = code.closest("pre"); if (!pre) return;
      const div = document.createElement("div"); div.className = "mermaid"; div.textContent = code.textContent;
      pre.replaceWith(div);
    });
    if (window.mermaid) { mermaid.initialize({ startOnLoad: false, theme: "default" }); mermaid.run({ nodes: el.querySelectorAll(".mermaid") }).catch(() => {}); }
    el.querySelectorAll("a[href]").forEach(a => { a.target = "_blank"; a.rel = "noopener"; });
    addRunButtons(el);
  } catch { el.textContent = text; }
}
// ===== 📝 板書浮動視窗：可拖曳、縮放、縮成旁邊小圖示 =====
let suppressBoard=false;
