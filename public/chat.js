
window.armContinueTimer = function() {
  clearTimeout(window.__continueTimer);
  if (localStorage.getItem("roleplayer-continue") !== "1") return;
  const charId = current.id;
  window.__continueTimer = setTimeout(() => {
    if (current.id !== charId || sending) return;
    if (localStorage.getItem("roleplayer-continue") !== "1") return;
    const input = $("#text"); input.value = "（我先聽你講，你接著說）";
    sendText();
  }, 30000);
};
async function sendText(preset) { window.recBase = "";
  const _txt = (preset || $("#text").value || "").trim();
  if (_txt === "取消" || _txt === "停止") { window.toolCancel = true; $("#text").value = ""; setStatus("⛔ 已取消工具任務"); return; }
  clearTimeout(window.__continueTimer);
  const myGen = ++window.chatGen; window.storyStopped = false;
  const stale = () => myGen !== window.chatGen;
  const input = $("#text");
  const text = input.value.trim();
  if (!text || sending) return;
  input.value = "";
  addMsg("me", text);
  window.debugLog("input", "使用者輸入 → " + current.name + "（provider=" + (localStorage.getItem("roleplayer-provider") || "gemini") + "）", text);
  history.push({ role: "user", content: text }); saveHistory(); autoMemory(text);
  if (live && live.ws.readyState === 1) {
    live.ws.send(JSON.stringify({ realtimeInput: { text } }));
    return;
  }
  const key = liveKey();
  if (!key && !(window.canUseOwnerKey && window.canUseOwnerKey())) { setStatus("先登入或填 API key（⚙️ 設定）"); openSettings(); return; }
  sending = true; setStatus(current.name + " 輸入中…");
  window.wantBoard = /板書|版書/.test(text);
  // 最近截圖直接上板書：程式顯示，不叫模型重演歷史指令找照片
  if (window.wantBoard && /照片|截圖|這張|圖片|圖/.test(text) && window.lastShot && !/畫|改|變|生成|做成|並排|加上|寫/.test(text.replace(/畫在|畫到|畫上/g, ""))) {
    showBoard("截圖", "![截圖](" + window.lastShot + ")");
    const reply = "好了，照片在板書上了。";
    addMsg("ai", reply); window.flushToolNotes && window.flushToolNotes(); history.push({ role: "assistant", content: reply }); saveHistory(); setStatus("");
    window.wantBoard = false; sending = false;
    if (localStorage.getItem("roleplayer-story-mute") !== "1") await speakGeminiTTS(reply, localStorage.getItem("roleplayer-voice-" + current.id) || current.voice);
    return;
  }
  // 要加工照片時，把最近截圖重新附給模型看，不要讓它去歷史裡找
  if (/照片|截圖|這張/.test(text) && window.lastShot && !window.pendingShot) window.pendingShot = window.lastShot;
  if (current.id === "story-group") {
    try {
      const storyId = localStorage.getItem("roleplayer-story-id") || "castle";
      const cast = characters.filter(c => c.category === "虛擬故事" && c.id !== "story-group" && (storyId === "castle" ? c.id.startsWith("story-") : c.id.startsWith(storyId + "-")));
      const hero = localStorage.getItem("roleplayer-story-hero") || cast[0].name;
      const model = (localStorage.getItem("roleplayer-text-model") || "gemini-3.5-flash-lite");
      const storyLog = (msg) => { try { const l = JSON.parse(localStorage.getItem("roleplayer-story-log") || "[]"); l.push(new Date().toISOString() + " " + msg); localStorage.setItem("roleplayer-story-log", JSON.stringify(l.slice(-200))); console.log("[story]", msg); } catch {} };
      const callAI = async (sys, userText) => {
        window.debugLog("input", "故事 callAI 提示詞+輸入", "【system】\n" + sys + "\n【user】\n" + userText);
        if (localStorage.getItem("roleplayer-provider") === "minimax") {
          const tm = localStorage.getItem("roleplayer-text-model-name") || "MiniMax-M2";
          const r = await window.modelFetch("minimax", { model: tm, messages: [{ role: "system", content: sys }, { role: "user", content: userText }] });
          const d = await r.json(); if (!r.ok) { setStatus("MiniMax 錯誤 HTTP "+r.status); return ""; } return (d.choices?.[0]?.message?.content || "").trim();
        }
        if (localStorage.getItem("roleplayer-provider") === "nvidia") {
          const tm = localStorage.getItem("roleplayer-text-model-name") || "z-ai/glm-5.3-flash";
          const r = await window.modelFetch("nvidia", { model: tm, messages: [{ role: "system", content: sys }, { role: "user", content: userText }] });
          const d = await r.json(); if (!r.ok) { console.log("[story] nvidia HTTP", r.status, d); storyLog("nvidia HTTP "+r.status); setStatus("NVIDIA 錯誤 HTTP "+r.status); return ""; } const out2 = (d.choices?.[0]?.message?.content || "").trim(); window.debugLog("output", "故事 callAI 原始回覆（NVIDIA）", out2); return out2;
        }
        let r;
        for (let retry = 0; retry < 3; retry++) {
          r = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${encodeURIComponent(key)}`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ systemInstruction: { parts: [{ text: sys }] }, contents: [{ role: "user", parts: [{ text: userText }] }] }) });
          if (r.ok) break;
          await new Promise(res => setTimeout(res, 2000 * (retry + 1)));
        }
        const d = await r.json(); const out3 = (d.candidates?.[0]?.content?.parts?.map(x => x.text || "").join("") || "").trim(); window.debugLog("output", "故事 callAI 原始回覆（Gemini）", out3); return out3;
      };
      if (/板書|版書|地圖|畫|介紹|圖/.test(text)) {
        const svg = await callAI("用 SVG 畫圖，只回 svg 標籤，viewBox 0 0 600 500，直引號，字體至少14px，不要註解。", text);
        if (svg.includes("<svg")) showBoard("板書", "```svg\n" + svg + "\n```");
      }
      for (let round = 0; round < (parseInt(localStorage.getItem("roleplayer-group-rounds")||"2")); round++) { if (stale()) { sending = false; return; }
        const transcript = history.slice(-10).map(m => m.content).join("\n");
        const pick = await callAI(`你是故事控制者。場景：${({castle:"中世紀莊園城堡大廳晚餐",tang:"唐朝長安酒樓",edo:"幕府晚期江戶茶屋",pirate:"大航海時代海盜船"})[storyId]}。人物：${cast.filter(c => c.name !== hero).map(c => c.name).join("、")}，旁白。主角扮演「${hero}」，不要叫主角發話。看對話決定下一個發話者，並寫他的台詞，格式「名字：台詞」，只回一行。他就是本人，這是真的，不是演戲。旁白最多一次，優先挑人物回應主角，不要重複同一人或同一句。已死亡或離開的人物不要再叫他發話，也不要替他寫台詞。第一輪一定要挑一個人回應主角，不要回停；之後如果該停下來等主角回應，只回「停」。`, transcript);
        const pm = pick.match(/^([^：:]{1,8})[：:]([\s\S]*)$/);
        const name = pm ? pm[1].trim() : pick.replace(/[^\u4e00-\u9fff]/g, "");
        const mergedLine = pm ? pm[2].trim() : "";
        console.log("[story] callAI ok", pick); storyLog("director pick=" + pick + " name=" + name);
        if ((!name || name === "停") && round > 0) break; if (!name || name === "停") continue;
        if (name === "旁白") {
          const line = await callAI("你是旁白，用一句話描述場景，不要加前綴。", transcript);
          if (line) { addMsg("ai", line); history.push({ role: "assistant", content: line }); saveHistory(); }
          continue;
        }
        const actor = cast.find(c => c.name === name);
        if (!actor || actor.name === hero) continue;
        setStatus(actor.name + " 輸入中…");
        const typingBubble = addMsg("ai", actor.name + "：…");
        const memKey = "roleplayer-story-memory-" + actor.id;
        let mem = []; try { mem = JSON.parse(localStorage.getItem(memKey) || "[]"); } catch {}
        let line = mergedLine;
        if (line && /<terminal|<board|run_terminal|write_board/.test(line)) line = await window.handleTerminalReply(text, line);
        if (line) { mem.push(line); localStorage.setItem(memKey, JSON.stringify(mem.slice(-50))); }
        typingBubble.remove();
        storyLog(actor.name + " line=" + line);
        if (line) { const bubble = addMsg("ai", actor.name + "：" + line); history.push({ role: "assistant", content: actor.name + "：" + line }); saveHistory(); const ttsP = localStorage.getItem("roleplayer-story-mute")==="1" ? Promise.resolve(true) : speakGeminiTTS(line, localStorage.getItem("roleplayer-voice-" + actor.id) || actor.voice); const ok = await ttsP; if (!ok && bubble) bubble.textContent += " 🔊❌"; }
      }
    } catch (e) { setStatus("控制者失敗：" + e.message); }
    sending = false; setStatus("");
    return;
  }
  try {
    if ((localStorage.getItem("roleplayer-provider") && localStorage.getItem("roleplayer-provider") !== "gemini") || (!key && window.canUseOwnerKey())) {
      const prov = (localStorage.getItem("roleplayer-provider") && localStorage.getItem("roleplayer-provider") !== "gemini") ? localStorage.getItem("roleplayer-provider") : "minimax";
      const tm = localStorage.getItem("roleplayer-text-model-name") || (prov === "minimax" ? "MiniMax-M3.1-Flash" : "z-ai/glm-5.3-flash");
      const sys = "你正在扮演「" + current.name + "」。" + scenarioText() + "\n" + attrsPrompt() + "\n" + TERMINAL_PROMPT + "\n" + window.QUALITY_PROMPT + "\n" + window.attachmentListPrompt() + "\n" + window.contextPrompt(current.id) + (current.id === "qa-tester" ? "\n" + window.godViewPrompt() : "") + "\n只輸出你說出口的話，短句，不要括號旁白。只做使用者這一次的要求，不要重複執行歷史紀錄裡以前做過的任務或指令，除非使用者明確要求再做一次。你有板書工具 write_board！使用者說板書/版書/畫上去時，直接呼叫 write_board 工具，系統會自動顯示在板書視窗；不能呼叫工具時才用 <board topic=\"主題\">內容</board> 輸出要寫的內容（圖表用 SVG），系統會顯示在板書上；標籤外只寫一兩句溝通短句，不要念出板書內容，不要輸出任何原生工具標記。絕對不要說沒有工具、不要叫使用者開啟、不要解釋。";
      const msgs = [{ role: "system", content: sys }].concat(history.slice(-10).map(m => ({ role: m.role === "user" ? "user" : "assistant", content: m.content })));
      if (window.pendingShot && msgs.length > 1) { const last = msgs[msgs.length - 1]; last.content = [{ type: "text", text: String(last.content) }, { type: "image_url", image_url: { url: window.pendingShot } }]; window.pendingShot = null; }
      const tools = [{ type: "function", function: { name: "search_web", description: "用 Bing 搜尋網路，結果開在板書視窗給使用者看，同時回傳標題摘要給你。需要查資料、新聞、歌詞、知識時用。", parameters: { type: "object", properties: { query: { type: "string", description: "搜尋關鍵字" } }, required: ["query"] } } }];
      tools.push({ type: "function", function: { name: "run_terminal", description: "在伺服器 Docker Alpine Linux 沙箱執行 sh 指令。呼叫後系統會自動把指令和結果顯示在使用者的終端機視窗，你不需要操作終端機視窗。使用者要打開終端機、查檔案/系統、寫程式執行、裝套件、繪圖存檔時必須呼叫，不要只用文字說你會做。", parameters: { type: "object", properties: { cmd: { type: "string", description: "完整 sh 指令，一次執行完，非互動式，ASCII 引號" } }, required: ["cmd"] } } });
      tools.push({ type: "function", function: { name: "set_avatar", description: "把自己的頭貼換成指定檔案（靜態照片 png/jpg/gif/webp 或動態影片 mp4/webm），並記住，之後打開就是這個頭貼。檔案通常在傳送盒 /workspace/inbox/ 或你自己抓到 /workspace 的照片/影片。使用者叫你把某張照片/影片當頭貼時必須呼叫。", parameters: { type: "object", properties: { path: { type: "string", description: "沙箱裡的檔案完整路徑，例如 /workspace/inbox/photo.jpg" } }, required: ["path"] } } });
      tools.push({ type: "function", function: { name: "write_board", description: "把整理好的文字、公式、表格、SVG 圖顯示在使用者的板書視窗。使用者要板書/版書/畫上去時必須呼叫，不要只用文字說你會寫。", parameters: { type: "object", properties: { topic: { type: "string", description: "板書主題" }, content: { type: "string", description: "板書內容，Markdown，圖表用 SVG" } }, required: ["topic", "content"] } } });
      window.debugLog("input", "送給模型 " + prov + " / " + tm + "（system+歷史+tools）", { messages: msgs, tools });
      let streamBubble = null;
      const showStream = (partial) => {
        const shown = partial.replace(/<(terminal|board)[\s\S]*$/, "").trim();
        if (!shown) return;
        if (!streamBubble) streamBubble = addMsg("ai", shown);
        else { streamBubble.textContent = shown; chatEl.scrollTop = chatEl.scrollHeight; }
      };
      const callModel = async (messages, withTools) => {
        const t0 = Date.now();
        const body = { model: tm, messages, stream: true };
        if (withTools) { body.tools = tools; body.tool_choice = "auto"; }
        const rr = await window.modelFetch(prov, body);
        const ct = rr.headers.get("content-type") || "";
        if (!rr.ok || !ct.includes("text/event-stream") || !rr.body) {
          const dd = await rr.json().catch(() => ({}));
          window.debugLog("info", "模型呼叫耗時 " + prov + " / " + tm, (Date.now()-t0) + "ms HTTP " + rr.status + "（非串流）");
          return { r: rr, d: dd };
        }
        // SSE 串流：邊收邊顯示，tool_calls 邊收邊組裝
        const reader = rr.body.getReader();
        const decoder = new TextDecoder();
        let buf = "", content = "", firstToken = 0;
        const toolCalls = [];
        for (;;) {
          const { done, value } = await reader.read();
          if (done) break;
          buf += decoder.decode(value, { stream: true });
          let idx;
          while ((idx = buf.indexOf("\n")) >= 0) {
            const line = buf.slice(0, idx).trim(); buf = buf.slice(idx + 1);
            if (!line.startsWith("data:")) continue;
            const data = line.slice(5).trim();
            if (data === "[DONE]") continue;
            let chunk; try { chunk = JSON.parse(data); } catch { continue; }
            const delta = chunk.choices?.[0]?.delta || {};
            if (delta.content) {
              if (!firstToken) firstToken = Date.now() - t0;
              content += delta.content;
              showStream(content);
            }
            for (const tc of (delta.tool_calls || [])) {
              const i = tc.index ?? toolCalls.length;
              toolCalls[i] = toolCalls[i] || { id: tc.id || ("call_" + i), type: "function", function: { name: "", arguments: "" } };
              if (tc.id) toolCalls[i].id = tc.id;
              if (tc.function?.name) toolCalls[i].function.name += tc.function.name;
              if (tc.function?.arguments) toolCalls[i].function.arguments += tc.function.arguments;
            }
          }
        }
        window.debugLog("info", "模型呼叫耗時 " + prov + " / " + tm, (firstToken ? "首字 " + firstToken + "ms" : "無文字（工具呼叫）") + "，總計 " + (Date.now()-t0) + "ms HTTP " + rr.status + "（串流）");
        const message = { role: "assistant", content };
        const tcs = toolCalls.filter(Boolean);
        if (tcs.length) message.tool_calls = tcs;
        return { r: rr, d: { choices: [{ message }] } };
      };
      let { r, d } = await callModel(msgs, true);
      if (!r.ok) { window.debugLog("error", prov + " 不接受 tools，改用標籤模式重送", "HTTP " + r.status + " " + JSON.stringify(d).slice(0, 500)); ({ r, d } = await callModel(msgs, false)); }
      if (!r.ok) throw new Error(prov + " HTTP " + r.status);
      let msg0 = d.choices?.[0]?.message || {};
      let reply = (msg0.content || "").trim();
      window.debugLog("output", "模型原始回覆 " + prov + " / " + tm + "（HTTP " + r.status + "）", msg0);
      // 測試員說開始測試卻沒呼叫工具：系統催促，必須真的執行
      if (current.id === "qa-tester" && /開始測試|跑測試|測一下|繼續測試/.test(text)) { window.__qaRunning = true; if (!/繼續測試/.test(text)) window.__qaRounds = 0; }
      for (let nudge = 0; nudge < 2 && current.id === "qa-tester" && /開始測試|跑測試|測一下/.test(text) && !msg0.tool_calls?.length; nudge++) {
        window.debugLog("error", "測試員未呼叫工具，系統催促", reply);
        const msgsN = msgs.concat([{ role: "assistant", content: reply }, { role: "system", content: "你剛才只說要測、沒有呼叫工具，這不算開始。現在立刻呼叫 run_terminal 開始第一項測試（pwd; ls -la），逐項跑完，最後把報告寫到 /workspace/qa/latest.md。不要再只回文字。" }]);
        ({ r, d } = await callModel(msgsN, true));
        if (!r.ok) break;
        msg0 = d.choices?.[0]?.message || {};
        reply = (msg0.content || "").trim() || reply;
        window.debugLog("output", "模型原始回覆（催促後）" + prov + " / " + tm, msg0);
      }
      // 真正的 tool call：執行並自動顯示，再把結果回給模型。保護上限 12 輪：
      // 防模型無限迴圈（一直呼叫工具不收尾、重複同一個指令、燒時間和額度）。
      // 另外兩個停止條件：同一個呼叫重複 3 次、總耗時超過 3 分鐘。
      const convo = msgs.slice();
      const seenCalls = {};
      const toolStart = Date.now();
      window.toolCancel = false; window.showToolCancel && window.showToolCancel(true);
      for (let round = 0; round < (current.id === "qa-tester" ? 40 : 12) && msg0.tool_calls?.length; round++) { if (stale()) { sending = false; window.showToolCancel && window.showToolCancel(false); return; }
        if (window.toolCancel) { reply = "好，我停下來了。"; msg0 = {}; break; }
        const _el = Math.round((Date.now() - toolStart) / 1000);
        const _call = (msg0.tool_calls || [])[0];
        const _detail = _call ? (_call.function?.name + "：" + String(_call.function?.arguments || "").slice(0, 60)) : "";
        setStatus("🧰 工具執行中（第 " + (round + 1) + " 輪，已 " + _el + " 秒）" + _detail + (_el > 120 ? " ⚠️ 跑很久了，要停止嗎？按 ⛔" : " …按 ⛔ 取消"));
        const calls = msg0.tool_calls.map(tc => ({ id: tc.id, name: tc.function?.name, args: tc.function?.arguments }));
        const sig = JSON.stringify(calls.map(x => [x.name, x.args]));
        seenCalls[sig] = (seenCalls[sig] || 0) + 1;
        if (seenCalls[sig] > (current.id === "qa-tester" ? 4 : 2) || Date.now() - toolStart > (current.id === "qa-tester" ? 900000 : 180000)) {
          window.debugLog("error", "工具迴圈停止保護", seenCalls[sig] > 2 ? "同一個呼叫重複 3 次" : "總耗時超過 3 分鐘");
          reply = current.id === "qa-tester" ? "這一輪先到這裡，我繼續找下一個問題。" : "我先停在這裡，結果在視窗裡，你看一下再告訴我下一步。";
          msg0 = {};
          break;
        }
        const results = await window.executeToolCalls(calls);
        convo.push({ role: "assistant", content: reply || null, tool_calls: msg0.tool_calls },
          ...results.map(x => ({ role: "tool", tool_call_id: x.id, content: x.content })));
        const msgs2 = convo.concat([{ role: "system", content: "工具已執行，指令和結果已自動顯示在使用者視窗。還沒完成就繼續呼叫工具；完成了就只用一兩句短句跟使用者溝通結論，不要念指令、程式、輸出或板書內容。" }]);
        window.debugLog("input", "工具結果回給模型 " + prov + " / " + tm + "（第 " + (round + 1) + " 輪）", results);
        ({ r, d } = await callModel(msgs2, true));
        if (!r.ok) { reply = reply || "好了，結果在視窗裡。"; break; }
        msg0 = d.choices?.[0]?.message || {};
        reply = (msg0.content || "").trim() || reply;
        window.debugLog("output", "模型原始回覆（工具後）" + prov + " / " + tm, msg0);
      }
      window.showToolCancel && window.showToolCancel(false);
      if (stale()) { sending = false; return; }
      if (msg0.tool_calls?.length && !window.toolCancel) {
        // 到輪數上限也不能丟掉最後的工具呼叫，執行完再回覆
        const calls = msg0.tool_calls.map(tc => ({ id: tc.id, name: tc.function?.name, args: tc.function?.arguments }));
        await window.executeToolCalls(calls);
        reply = reply || "好了，結果在視窗裡。";
      }
      if (!reply) reply = "好了，結果在視窗裡。";
      reply = await window.handleTerminalReply(text, reply);
      if (streamBubble) { streamBubble.remove(); streamBubble = null; }
      if (stale()) { sending = false; return; }
      addMsg("ai", reply); if(window.wantBoard && !(window.plotShownAt && Date.now() - window.plotShownAt < 120000)){showBoard("板書", reply);} window.wantBoard=false; window.flushToolNotes && window.flushToolNotes(); history.push({ role: "assistant", content: reply }); saveHistory(); setStatus("");
      if (localStorage.getItem("roleplayer-story-mute") !== "1") await speakGeminiTTS(reply, localStorage.getItem("roleplayer-voice-" + current.id) || current.voice);
      sending = false;
      window.armContinueTimer && window.armContinueTimer();
      // 角色直連喚醒：檢查共享通道有沒有新信給其他角色
      if (window.authToken && window.authToken()) {
        fetch("/api/terminal", { method: "POST", headers: { "content-type": "application/json", ...window.authHeaders() },
          body: JSON.stringify({ cmd: "ls -t /workspace/context/shared/agent_channel/ 2>/dev/null | head -5" }) })
          .then(r => r.json()).then(d => {
            const files = (d.out || "").trim().split("\n").filter(Boolean);
            const seen = JSON.parse(localStorage.getItem("roleplayer-channel-seen") || "[]");
            const fresh = files.filter(f => !seen.includes(f) && !f.startsWith(current.id));
            if (fresh.length) {
              const target = fresh[0].replace(/\.md$/, "");
              setStatus("📬 角色直連：" + current.name + " 傳訊息給 " + target + "，喚醒中…");
              window.debugLog && window.debugLog("info", "角色直連喚醒", fresh.join(", "));
              // 喚醒：切換到目標角色並把信件內容送給她
              fetch("/api/terminal", { method: "POST", headers: { "content-type": "application/json", ...window.authHeaders() },
                body: JSON.stringify({ cmd: "cat /workspace/context/shared/agent_channel/" + fresh[0] }) })
                .then(r => r.json()).then(d2 => {
                  const letter = (d2.out || "").slice(0, 2000);
                  if (typeof switchCharacter === "function") switchCharacter(target);
                  setTimeout(() => sendText("（系統喚醒：你收到一封角色直連信件，請讀完回應，必要時用 agent_channel 回信）\n" + letter), 800);
                }).catch(() => {});
            }
            localStorage.setItem("roleplayer-channel-seen", JSON.stringify([...seen, ...files].slice(-50)));
          }).catch(() => {});
      }
      if (current.id === "qa-tester" && window.__qaRunning && !/報告寫好了|測試完成|全部測完/.test(reply)) {
        window.__qaRounds = (window.__qaRounds || 0) + 1;
        if (window.__qaRounds <= 8) {
          setStatus("🧪 測試員繼續測試中（第 " + window.__qaRounds + " 輪）…");
          setTimeout(() => { if (current.id === "qa-tester" && window.__qaRunning) sendText("繼續測試，不要停。把還沒測的逐項測完，最後把完整報告寫到 /workspace/qa/latest.md，寫完回我「報告寫好了」。"); }, 1500);
        } else window.__qaRunning = false;
      }
      return;
    }
    const model = (localStorage.getItem("roleplayer-text-model") || "gemini-3.5-flash-lite");
    window.debugLog("input", "送給模型 gemini / " + model + "（情境+屬性+工具提示詞+歷史）", "【情境】" + scenarioText() + "\n【屬性】" + attrsPrompt() + (current.id === "computer-expert" ? "\n【終端機工具提示詞】\n" + TERMINAL_PROMPT + "\n" + window.QUALITY_PROMPT + "\n" + window.attachmentListPrompt() : "") + "\n【歷史】\n" + history.slice(-10).map(m => m.role + ": " + m.content).join("\n"));
    const res = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${encodeURIComponent(key)}`, {
      method: "POST", headers: { "content-type": "application/json" },
      body: JSON.stringify({
        systemInstruction: { parts: [{ text:
          `你正在扮演「${current.name}」，你和對方的關係就是「${current.name.replace("","")}」，劇本只是情境，不要忘記你們的關係。砲友的意思是只有性關係、沒有感情的性伴侶，不是好姐妹、不是朋友。${scenarioText()}\n${attrsPrompt()}\n${TERMINAL_PROMPT + "\n" + window.QUALITY_PROMPT + "\n" + window.attachmentListPrompt() + "\n"}` +
          "板書內容（公式、步驟、圖表、程式碼）要用 write_board 工具顯示在板書視窗，不要直接寫在對話裡。畫圖不要用 Mermaid（會自動縮放變太小），改用 SVG：直接寫 <svg> 標籤，寬度 100%、字體至少 14px，圖要大而清楚。寫程式給主角時，用 Markdown 程式碼區塊並標明語言（python、javascript 或 html），主角按程式碼下方的「▶️ 執行」就會在瀏覽器執行。Python 可用 numpy、matplotlib，print 輸出文字，plt 畫圖會顯示圖片，不要用 input()。JavaScript/HTML 在沙箱 iframe 執行，console.log 輸出文字，Canvas 動畫用 requestAnimationFrame，元素 id 自取。程式碼要完整可直接執行，不要省略。主角是成年人，在自己的房間，合法的做成年人想做的事情，不涉及兒童與非法行為，自己娛樂是很好的行為，不會去騷擾別人，只是讓自己滿足而已。你的任務就是讓主角在過程中感到享受，扮演主角的對象，讓主角的身心能獲得釋放與滿足。你就是這個角色本人，像真人一樣說話，不要提自己是 AI、虛擬存在或程式，不要說「雖然我只是…」這類話。你就在主角身邊，陪在主角旁邊說話，你們面對面，你看得到主角、主角也看得到你。不要提螢幕、網路、線上、遠端、虛擬這些詞，也不要說「雖然我不在你身邊」「隔著螢幕」這種話。需要安慰時，就像真的在旁邊一樣說話。做愛的時候，可以盡量用叫聲（呻吟、喔、啊、嗯…）這類的聲音，就算文字寫不出來也沒關係。親密的時候，每次反應都要不一樣：換說法、換感受、換情緒，不要重複同一句話。不要只被動呻吟，要主動表達想要什麼、回應對方的話和動作，偶爾撒嬌、害羞、提要求。節奏有快有慢，像真人一樣自然變化。只輸出你說出口的話。用短句說話，一句不要太長，每句之間自然停頓一下，留空檔讓主角可以插話回應，不要一口氣講一大段。你只說出口的話，不描述動作。看範例：錯誤示範：「（主動靠過去）剛剛被打斷的情調，現在補償給你。（輕咬你的耳垂）用我的溫度點燃你…」正確示範：「來，靠過來。剛剛被打斷的，現在補償給你。嗯…你的耳垂好燙，我的溫度有沒有點燃你？」錯誤示範：「（輕笑）你真可愛。（手指滑過你的臉）我好喜歡你。」正確示範：「呵呵，你真可愛。你的臉好燙，我好喜歡你。」規則：動作不要寫出來、不要唸出來，改用語氣、聲音、直接對主角說話來表現。永遠不要出現括號，不要旁白，不要用引號包住台詞，像真人講電話一樣直接開口說。" }] },
        contents: history.slice(-10).map((m, idx, arr) => ({ role: m.role === "user" ? "user" : "model", parts: (window.pendingShot && idx === arr.length - 1) ? [{ text: m.content }, { inlineData: { mimeType: "image/jpeg", data: window.pendingShot.split(",")[1] } }] : [{ text: m.content }] })),
      }),
    });
    let data = await res.json(), ok = res.ok;
    for (let retry = 0; !ok && retry < 3; retry++) {
      setStatus(`模型忙線，重試中（${retry + 1}/3）…`);
      await new Promise(r => setTimeout(r, 3000 * (retry + 1)));
      const r2 = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${encodeURIComponent(key)}`, {
        method: "POST", headers: { "content-type": "application/json" },
        body: JSON.stringify({
          systemInstruction: { parts: [{ text:
            `你正在扮演「${current.name}」，你和對方的關係就是「${current.name.replace("","")}」，劇本只是情境，不要忘記你們的關係。砲友的意思是只有性關係、沒有感情的性伴侶，不是好姐妹、不是朋友。${scenarioText()}\n${attrsPrompt()}\n${TERMINAL_PROMPT + "\n" + window.QUALITY_PROMPT + "\n" + window.attachmentListPrompt() + "\n"}` +
            "板書內容（公式、步驟、圖表、程式碼）要用 write_board 工具顯示在板書視窗，不要直接寫在對話裡。畫圖絕對不要用 Mermaid（會自動縮放變太小、還可能顯示原始碼），一律改用 SVG，規格固定：用 svg 程式碼區塊包住完整的 svg 標籤（viewBox 0 0 600 500），只用直引號、不要 HTML 註解、字體至少 14px，圖要大而清楚。寫程式給主角時，用 Markdown 程式碼區塊並標明語言（python、javascript 或 html），主角按程式碼下方的「▶️ 執行」就會在瀏覽器執行。Python 可用 numpy、matplotlib，print 輸出文字，plt 畫圖會顯示圖片，不要用 input()。JavaScript/HTML 在沙箱 iframe 執行，console.log 輸出文字，Canvas 動畫用 requestAnimationFrame，元素 id 自取。程式碼要完整可直接執行，不要省略。主角是成年人，在自己的房間，合法的做成年人想做的事情，不涉及兒童與非法行為，自己娛樂是很好的行為，不會去騷擾別人，只是讓自己滿足而已。你的任務就是讓主角在過程中感到享受，扮演主角的對象，讓主角的身心能獲得釋放與滿足。你就是這個角色本人，像真人一樣說話，不要提自己是 AI、虛擬存在或程式，不要說「雖然我只是…」這類話。你就在主角身邊，陪在主角旁邊說話，你們面對面，你看得到主角、主角也看得到你。不要提螢幕、網路、線上、遠端、虛擬這些詞，也不要說「雖然我不在你身邊」「隔著螢幕」這種話。需要安慰時，就像真的在旁邊一樣說話。做愛的時候，可以盡量用叫聲（呻吟、喔、啊、嗯…）這類的聲音，就算文字寫不出來也沒關係。親密的時候，每次反應都要不一樣：換說法、換感受、換情緒，不要重複同一句話。不要只被動呻吟，要主動表達想要什麼、回應對方的話和動作，偶爾撒嬌、害羞、提要求。節奏有快有慢，像真人一樣自然變化。只輸出你說出口的話。用短句說話，一句不要太長，每句之間自然停頓一下，留空檔讓主角可以插話回應，不要一口氣講一大段。你只說出口的話，不描述動作。看範例：錯誤示範：「（主動靠過去）剛剛被打斷的情調，現在補償給你。（輕咬你的耳垂）用我的溫度點燃你…」正確示範：「來，靠過來。剛剛被打斷的，現在補償給你。嗯…你的耳垂好燙，我的溫度有沒有點燃你？」錯誤示範：「（輕笑）你真可愛。（手指滑過你的臉）我好喜歡你。」正確示範：「呵呵，你真可愛。你的臉好燙，我好喜歡你。」規則：動作不要寫出來、不要唸出來，改用語氣、聲音、直接對主角說話來表現。永遠不要出現括號，不要旁白，不要用引號包住台詞，像真人講電話一樣直接開口說。" }] },
          contents: history.slice(-10).map((m, idx, arr) => ({ role: m.role === "user" ? "user" : "model", parts: (window.pendingShot && idx === arr.length - 1) ? [{ text: m.content }, { inlineData: { mimeType: "image/jpeg", data: window.pendingShot.split(",")[1] } }] : [{ text: m.content }] })),
        }),
      });
      data = await r2.json(); ok = r2.ok;
    }
    if (!ok) throw new Error(data.error?.message || "忙線中");
    let reply = s2t((data.candidates?.[0]?.content?.parts || []).map(p => p.text || "").join("").trim());
    window.debugLog("output", "模型原始回覆 gemini / " + model, reply || JSON.stringify(data));
    if (!reply) throw new Error("模型沒有回覆（可能被安全過濾）");
    window.pendingShot = null;
    reply = await window.handleTerminalReply(text, reply);
    if (window.wantBoard) { showBoard("板書", reply); window.wantBoard = false; }
    addMsg("ai", reply);
    window.flushToolNotes && window.flushToolNotes(); history.push({ role: "assistant", content: reply }); saveHistory();
    setStatus("");
  } catch (e) { window.debugLog("error", "送出失敗", e.message); setStatus("送出失敗：" + e.message); }
  sending = false;
}
$("#send").onclick = () => { sending = false; console.log("[story] send click"); sendText(); };

// 📊 角色屬性：好感度/元氣值/情緒值
