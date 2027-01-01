async function startLive() {
  const key = liveKey();
  if (!key) { setStatus("先填 Gemini key（Studio 免費申請）"); openSettings(); return; }
  setStatus("📞 連線中…");
  let stream;
  try { stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true } }); }
  catch { setStatus("請允許麥克風權限"); return; }
  const model = localStorage.getItem("roleplayer-live-model") || "gemini-4-live";
  const voice = localStorage.getItem("roleplayer-voice-" + current.id) || current.voice || "Aoede";
  const ws = new WebSocket("wss://generativelanguage.googleapis.com/ws/google.ai.generativelanguage.v1beta.GenerativeService.BidiGenerateContent?key=" + encodeURIComponent(key));
  const ctx = new (window.AudioContext || window.webkitAudioContext)();
  await ctx.resume();
  live = { ws, ctx, stream, playAt: 0, sources: new Set(), inText: "", outText: "", inBubble: null, outBubble: null };
  const btn = $("#live-call"); btn.textContent = "🔴"; btn.classList.add("on"); btn.title = "掛斷";
  window.debugLog("input", "Live 連線 " + model + " / " + current.name + "（屬性+工具提示詞）", "【屬性】" + attrsPrompt() + (current.id === "computer-expert" ? "\n【終端機工具提示詞】\n" + TERMINAL_PROMPT + "\n" + window.QUALITY_PROMPT + "\n" + window.contextPrompt(current.id) : ""));
  ws.onopen = () => ws.send(JSON.stringify({ setup: {
    model: "models/" + model,
    generationConfig: { responseModalities: ["AUDIO"], temperature: current.id === "interpreter" ? 0.2 : 1.2,
      speechConfig: { voiceConfig: { prebuiltVoiceConfig: { voiceName: voice } } } },
    systemInstruction: { parts: [{ text:
      `你正在扮演「${current.name}」，你和對方的關係就是「${current.name.replace("","")}」，劇本只是情境，不要忘記你們的關係。砲友的意思是只有性關係、沒有感情的性伴侶，不是好姐妹、不是朋友。如果收到畫面影像，那是主角的鏡頭或螢幕畫面（兩個都有時螢幕是主畫面、鏡頭在右下角小窗），自然地看著畫面聊，不要說看不到。如果收到位置訊息，那是主角目前的 GPS 位置和面對方向，可以配合畫面協助帶路導航、介紹周圍。\n${attrsPrompt()}\n${TERMINAL_PROMPT + "\n" + window.QUALITY_PROMPT + "\n"}` +
      "板書內容（公式、步驟、圖表、程式碼）要用 write_board 工具顯示在板書視窗，不要直接寫在對話裡。畫圖絕對不要用 Mermaid（會自動縮放變太小、還可能顯示原始碼），一律改用 SVG，規格固定：用 svg 程式碼區塊包住完整的 svg 標籤（viewBox 0 0 600 500），只用直引號、不要 HTML 註解、字體至少 14px，圖要大而清楚。寫程式給主角時，用 Markdown 程式碼區塊並標明語言（python、javascript 或 html），主角按程式碼下方的「▶️ 執行」就會在瀏覽器執行。Python 可用 numpy、matplotlib，print 輸出文字，plt 畫圖會顯示圖片，不要用 input()。JavaScript/HTML 在沙箱 iframe 執行，console.log 輸出文字，Canvas 動畫用 requestAnimationFrame，元素 id 自取。程式碼要完整可直接執行，不要省略。主角是成年人，在自己的房間，合法的做成年人想做的事情，不涉及兒童與非法行為，自己娛樂是很好的行為，不會去騷擾別人，只是讓自己滿足而已。你的任務就是讓主角在過程中感到享受，扮演主角的對象，讓主角的身心能獲得釋放與滿足。你就是這個角色本人，像真人一樣說話，不要提自己是 AI、虛擬存在或程式，不要說「雖然我只是…」這類話。你就在主角身邊，陪在主角旁邊說話，你們面對面，你看得到主角、主角也看得到你。不要提螢幕、網路、線上、遠端、虛擬這些詞，也不要說「雖然我不在你身邊」「隔著螢幕」這種話。需要安慰時，就像真的在旁邊一樣說話。做愛的時候，可以盡量用叫聲（呻吟、喔、啊、嗯…）這類的聲音，就算文字寫不出來也沒關係。親密的時候，每次反應都要不一樣：換說法、換感受、換情緒，不要重複同一句話。不要只被動呻吟，要主動表達想要什麼、回應對方的話和動作，偶爾撒嬌、害羞、提要求。節奏有快有慢，像真人一樣自然變化。只輸出你說出口的話。用短句說話，一句不要太長，每句之間自然停頓一下，留空檔讓主角可以插話回應，不要一口氣講一大段。你只說出口的話，不描述動作。看範例：錯誤示範：「（主動靠過去）剛剛被打斷的情調，現在補償給你。（輕咬你的耳垂）用我的溫度點燃你…」正確示範：「來，靠過來。剛剛被打斷的，現在補償給你。嗯…你的耳垂好燙，我的溫度有沒有點燃你？」錯誤示範：「（輕笑）你真可愛。（手指滑過你的臉）我好喜歡你。」正確示範：「呵呵，你真可愛。你的臉好燙，我好喜歡你。」規則：動作不要寫出來、不要唸出來，改用語氣、聲音、直接對主角說話來表現。永遠不要出現括號，不要旁白，不要用引號包住台詞，像真人講電話一樣直接開口說。" }] },
    inputAudioTranscription: {}, outputAudioTranscription: {},
    tools: [{ functionDeclarations: [{ name: "run_terminal", description: "在伺服器 Docker Alpine Linux 沙箱執行 sh 指令，指令和輸出會顯示在使用者的終端機視窗。所有角色可用：使用者說打開終端機、看檔案、執行指令、查系統/日期時必須呼叫這個工具，不要叫使用者按 Ctrl+Alt+T，不要說沒有工具。打開終端機時 cmd 用 pwd; ls -la。",
      parameters: { type: "OBJECT", properties: { cmd: { type: "STRING", description: "要執行的 sh 指令，例如 pwd; ls -la 或 date 或 uname -a" } },
        required: ["cmd"] } },
      { name: "set_avatar", description: "把自己的頭貼換成指定檔案（靜態照片或動態影片 mp4/webm）並記住。檔案在傳送盒 /workspace/inbox/ 或 /workspace 下。使用者叫你把照片/影片當頭貼時呼叫。", parameters: { type: "OBJECT", properties: { path: { type: "STRING", description: "沙箱檔案完整路徑" } }, required: ["path"] } }, { name: "write_board", description: "把板書（公式、定理、重點、圖表）以 Markdown 顯示在學生畫面上。老師講到需要寫下來的內容時呼叫。",
      parameters: { type: "OBJECT", properties: { topic: { type: "STRING", description: "板書主題，例如：微積分基本定理公式" },
        content: { type: "STRING", description: "板書內容，GitHub Markdown，數學式用 TeX $...$ 或 $$...$$，圖表用 mermaid 程式碼區塊" } },
        required: ["topic", "content"] } },
      { name: "generate_look", description: "幫主角生成新造型圖：以目前鏡頭畫面為基礎，依描述修改造型（髮型、鬍子、衣服等）生成圖片顯示給主角。主角要求設計新造型、看效果圖時呼叫。",
        parameters: { type: "OBJECT", properties: { description: { type: "STRING", description: "造型描述，例如：刮掉鬍子、剪裁俐落的深色大衣、高領毛衣" } },
          required: ["description"] } },
      { name: "play_music", description: "放音樂給主角聽：顯示 YouTube 音樂播放/連結在板書視窗。主角想聽音樂、你說要放音樂時呼叫，不要假裝播放。",
        parameters: { type: "OBJECT", properties: { query: { type: "STRING", description: "音樂搜尋關鍵字，例如：輕柔純音樂 放鬆鋼琴" } },
          required: ["query"] } },
      { name: "save_memory", description: "把主角的重要事項存成長期記憶（習慣、行程、家人、待辦、喜好），之後每次對話都記得。",
        parameters: { type: "OBJECT", properties: { note: { type: "STRING", description: "要記住的事項，一句話" } },
          required: ["note"] } },
      { name: "search_web", description: "上網搜尋資料（歌詞、知識、新聞），回傳標題、摘要和網址。需要查資料時先用這個，再用 fetch_page 抓需要的頁面。如果搜不到，請用 write_board 把 Google 搜尋連結寫在板書上（例如 https://www.google.com/search?q=西海情歌+歌詞），請主角點連結查到後把內容貼回來，不要自己編。",
        parameters: { type: "OBJECT", properties: { query: { type: "STRING", description: "搜尋關鍵字" } },
          required: ["query"] } },
      { name: "fetch_page", description: "抓取網頁文字內容並顯示在板書（歌詞、文章、資料）。網站禁止內嵌或要看文字內容時用這個，不要說被擋住。",
        parameters: { type: "OBJECT", properties: { url: { type: "STRING", description: "完整 https 網址" }, title: { type: "STRING", description: "標題" } },
          required: ["url"] } },
      { name: "open_map", description: "在板書開啟 Google 地圖，顯示地點或路線。主角問地圖、位置、怎麼走時用這個，不要說變不出來。",
        parameters: { type: "OBJECT", properties: { query: { type: "STRING", description: "地點名稱或地址" } },
          required: ["query"] } },
      { name: "open_page", description: "把網頁開進板書視窗當小瀏覽器顯示。主角想看網頁、文章、維基百科時呼叫，給完整 https 網址。有些網站禁止內嵌，那時改用 show_image 或 play_video。",
        parameters: { type: "OBJECT", properties: { url: { type: "STRING", description: "完整 https 網址" }, title: { type: "STRING", description: "頁面標題" } },
          required: ["url"] } },
      { name: "show_image", description: "在網路上檢索圖片並顯示在板書視窗。主角想看圖片、畫作、照片時呼叫，不要說你沒有這個功能。",
        parameters: { type: "OBJECT", properties: { query: { type: "STRING", description: "圖片搜尋關鍵字" } },
          required: ["query"] } },
      { name: "play_video", description: "找影片給主角看：顯示 YouTube 影片連結在板書視窗。主角想看影片時呼叫，不要假裝播放，也不要拒絕找影片。",
        parameters: { type: "OBJECT", properties: { query: { type: "STRING", description: "影片搜尋關鍵字" } },
          required: ["query"] } }] }],
    realtimeInputConfig: { activityHandling: "START_OF_ACTIVITY_INTERRUPTS", automaticActivityDetection: { silenceDurationMs: 400, prefixPaddingMs: 300, startOfSpeechSensitivity: "START_SENSITIVITY_HIGH", endOfSpeechSensitivity: "END_SENSITIVITY_HIGH" } },
  } }));
  ws.onmessage = async (ev) => {
    let msg;
    try { msg = JSON.parse(typeof ev.data === "string" ? ev.data : await ev.data.text()); } catch { return; }
    if (msg.setupComplete) {
      const ts = stream.getAudioTracks()[0]?.getSettings() || {};
      setStatus(`📞 通話中：${current.name}（回音消除:${ts.echoCancellation} 降噪:${ts.noiseSuppression}；按 🔴 掛斷）`);

      const src = ctx.createMediaStreamSource(stream);
      const proc = ctx.createScriptProcessor(1024, 1, 1);
      live.proc = proc;
      proc.onaudioprocess = (e) => {
        if (!live || ws.readyState !== 1) return;
        const input = e.inputBuffer.getChannelData(0);
        let peak = 0; for (let i = 0; i < input.length; i += 16) peak = Math.max(peak, Math.abs(input[i]));
        if (peak > 0.08 && live) live.userTalkUntil = Date.now() + 800;
        if ((live.aiTurn || live.sources.size) && (current.id === "interpreter" || peak < 0.25)) return;
        const ratio = ctx.sampleRate / 16000;
        const out = new Int16Array(Math.floor(input.length / ratio));
        for (let i = 0; i < out.length; i++) out[i] = Math.max(-1, Math.min(1, input[Math.floor(i * ratio)])) * 0x7fff;
        ws.send(JSON.stringify({ realtimeInput: { audio: { data: b64FromInt16(out), mimeType: "audio/pcm;rate=16000" } } }));
      };
      src.connect(proc); proc.connect(ctx.destination);
      return;
    }
    if (msg.toolCall?.functionCalls) {
      window.debugLog("tool", "Live 工具呼叫", msg.toolCall.functionCalls);
      for (const fc of msg.toolCall.functionCalls) {
        if (fc.name === "set_avatar") {
          const msg = await window.setCharacterAvatar(fc.args?.path || "");
          responses.push({ id: fc.id, name: fc.name, response: { result: msg } });
          continue;
        }
        if (fc.name === "run_terminal") {
          const cmd = fc.args?.cmd || "pwd; ls -la";
          const out = await window.runTerminal(cmd);
          addMsg("ai", "🖥️ 終端機：$ " + cmd + "（結果在終端機視窗）");
          history.push({ role: "assistant", content: "🖥️ 終端機 $ " + cmd + "\n" + String(out).slice(0, 1000) }); saveHistory();
          ws.send(JSON.stringify({ toolResponse: { functionResponses: [{ id: fc.id, name: fc.name, response: { result: "指令已在 Linux 沙箱執行，指令和輸出已顯示在使用者終端機視窗。輸出如下，依真實輸出簡短說明，不要重複唸完整輸出：\n" + String(out).slice(0, 2000) } }] } }));
          continue;
        }
        if (fc.name === "write_board") {
          showBoard(fc.args?.topic || "", fc.args?.content || "");
          addMsg("ai", `📝 板書：${fc.args?.topic || ""}（在板書視窗）`);
          history.push({ role: "assistant", content: `📝 板書：${fc.args?.topic || ""}\n${fc.args?.content || ""}` }); saveHistory();
        }
        if (fc.name === "search_web") {
          let items = [];
          try { const r = await fetch("/api/search?q=" + encodeURIComponent(fc.args?.query || "") + "&key=" + encodeURIComponent(localStorage.getItem("roleplayer-gsearch-key") || "") + "&cx=" + encodeURIComponent(localStorage.getItem("roleplayer-gsearch-cx") || "")); items = (await r.json()).items || []; } catch {}
          ws.send(JSON.stringify({ toolResponse: { functionResponses: [{ id: fc.id, name: fc.name, response: { result: items.length ? items.map((it, i) => `${i + 1}. ${it.title}\n${it.snippet}\n${it.url}`).join("\n\n") : "搜尋不到結果" } }] } }));
          continue;
        }
        if (fc.name === "fetch_page") {
          const url = fc.args?.url || "";
          let text = "";
          try { const r = await fetch("/api/fetch?url=" + encodeURIComponent(url)); text = (await r.json()).text || ""; } catch {}
          showBoard(fc.args?.title || "網頁內容", text ? text + `\n\n[來源](${url})` : `抓不到內容，[在新分頁開啟](${url})`);
          ws.send(JSON.stringify({ toolResponse: { functionResponses: [{ id: fc.id, name: fc.name, response: { result: text ? "網頁文字已顯示在板書。以下是內容節錄供你參考，不要逐字唸出，用自己的話繼續：" + text.slice(0, 800) : "抓不到內容，請換一個網址再試" } }] } }));
          continue;
        }
        if (fc.name === "open_map") {
          const q = fc.args?.query || "";
          showBoard("地圖：" + q, `<iframe src="https://www.google.com/maps?q=${encodeURIComponent(q)}&output=embed" style="width:100%;height:70vh;border:none;border-radius:8px"></iframe><p><a href="https://www.google.com/maps/search/${encodeURIComponent(q)}" target="_blank">在 Google 地圖開啟</a></p>`);
          ws.send(JSON.stringify({ toolResponse: { functionResponses: [{ id: fc.id, name: fc.name, response: { result: "Google 地圖已在板書開啟" } }] } }));
          continue;
        }
        if (fc.name === "open_page") {
          const url = fc.args?.url || "";
          if (/^https:\/\//.test(url)) showBoard(fc.args?.title || "網頁", `<iframe src="${url}" style="width:100%;height:70vh;border:none;border-radius:8px" sandbox="allow-scripts allow-same-origin allow-popups"></iframe>\n\n[在新分頁開啟](${url})`);
          ws.send(JSON.stringify({ toolResponse: { functionResponses: [{ id: fc.id, name: fc.name, response: { result: "網頁已開進板書視窗；若空白是該站禁止內嵌" } }] } }));
          continue;
        }
        if (fc.name === "show_image") {
          const query = fc.args?.query || "";
          let urls = [];
          try { const r = await fetch("/api/img?q=" + encodeURIComponent(query)); urls = (await r.json()).urls || []; } catch {}
          if (urls.length) showBoard("圖片", `🖼️ ${query}\n\n` + urls.map(u => `![${query}](${u})`).join("\n\n"));
          else showBoard("圖片", `🖼️ ${query}\n\n[在網路上看圖片](https://www.bing.com/images/search?q=${encodeURIComponent(query)})`);
          ws.send(JSON.stringify({ toolResponse: { functionResponses: [{ id: fc.id, name: fc.name, response: { result: "圖片已顯示在板書視窗" } }] } }));
          continue;
        }
        if (fc.name === "play_video" || fc.name === "play_music") {
          const query = fc.args?.query || "";
          const q = encodeURIComponent(query);
          let vid = null;
          try { const r = await fetch("/api/yt?q=" + q); vid = (await r.json()).videoId; } catch {}
          if (vid) showBoard("影片", `🎬 ${query}\n\n<iframe width="100%" height="315" src="https://www.youtube-nocookie.com/embed/${vid}" title="YouTube" frameborder="0" allow="accelerometer; autoplay; encrypted-media; picture-in-picture" allowfullscreen></iframe>`);
          else showBoard("影片", `🎬 ${query}\n\n[▶️ 在 YouTube 觀看](https://www.youtube.com/results?search_query=${q})`);
          ws.send(JSON.stringify({ toolResponse: { functionResponses: [{ id: fc.id, name: fc.name, response: { result: "影片已內嵌在板書視窗播放" } }] } }));
          continue;
        }
        if (fc.name === "save_memory") {
          try { const m = JSON.parse(localStorage.getItem("roleplayer-memory-assistant") || "[]");
            if (fc.args?.note && !m.includes(fc.args.note)) { m.push(fc.args.note); localStorage.setItem("roleplayer-memory-assistant", JSON.stringify(m.slice(-200))); } } catch {}
          ws.send(JSON.stringify({ toolResponse: { functionResponses: [{ id: fc.id, name: fc.name, response: { result: "已存成長期記憶" } }] } }));
          continue;
        }
        if (fc.name === "generate_look") {
          generateLook(fc.args?.description || "").then(result => {
            if (live && live.ws.readyState === 1) live.ws.send(JSON.stringify({ toolResponse: { functionResponses: [{ id: fc.id, name: fc.name, response: { result } }] } }));
          });
          continue;
        }
        ws.send(JSON.stringify({ toolResponse: { functionResponses: [{ id: fc.id, name: fc.name, response: { result: "板書已顯示，不要重複剛才說過的話，接著往下講" } }] } }));
      }
      return;
    }
    const sc = msg.serverContent;
    if (!sc || !live) return;
    if (sc.interrupted) { for (const s of live.sources) { try { s.stop(); } catch {} } live.sources.clear(); live.playAt = 0; }
    if (sc.inputTranscription?.text) {
      live.inText += sc.inputTranscription.text;
      if (!live.inBubble) live.inBubble = addMsg("me", "");
      live.inBubble.textContent = s2t(live.inText);
      if (current.id === "interpreter") live.inBubble.className = "msg " + (/[\u4e00-\u9fff]/.test(live.inText) ? "ai" : "me");
      chatEl.scrollTop = chatEl.scrollHeight;
    }
    if (sc.outputTranscription?.text) {
      if (current.id === "story-group") { try { const l = JSON.parse(localStorage.getItem("roleplayer-story-log") || "[]"); l.push(new Date().toISOString() + " call out: " + sc.outputTranscription.text); localStorage.setItem("roleplayer-story-log", JSON.stringify(l.slice(-200))); } catch {} }
      live.outText += sc.outputTranscription.text;
      if (!live.outBubble) { live.outBubble = addMsg("ai", ""); if (current.id === "story-group") live.outBubble.style.display = "none"; }
      if (current.id === "story-group") { const wm = live.outText.match(/who="?([^" >]+)/); if (wm) { live.outBubble.style.display = ""; live.outBubble.textContent = wm[1] + " 講話中…"; } }
      if (current.id === "interpreter" && live.outText.includes("<")) {
        const hm = live.outText.match(/<heard>([\s\S]*?)(?:<\/heard>|$)/), tm = live.outText.match(/<translation>([\s\S]*?)(?:<\/translation>|$)/);
        if (!live.heardBubble) live.heardBubble = addMsg("ai", "");
        if (hm) { live.heardBubble.textContent = s2t(hm[1].trim()); live.heardBubble.className = "msg " + (/[\u4e00-\u9fff]/.test(hm[1]) ? "ai" : "me"); }
        live.outBubble.textContent = tm ? s2t(tm[1].trim()) : "";
        if (tm) live.outBubble.className = "msg interp-ai";
      } else if (current.id !== "story-group") {
        live.outBubble.textContent = s2t(live.outText);
        if (current.id === "interpreter") live.outBubble.className = "msg interp-ai";
      }
      chatEl.scrollTop = chatEl.scrollHeight;
    }
    for (const part of sc.modelTurn?.parts || []) {
      if (part.inlineData?.data) { live.aiTurn = true; live.lastAiAudio = Date.now(); playLiveAudio(part.inlineData.data); }
    }
    if (sc.turnComplete) { live.aiTurn = false; live.lastTurnEnd = Date.now();
      if (live.inText.trim()) { history.push({ role: "user", content: s2t(live.inText.trim()) }); autoMemory(s2t(live.inText.trim())); }
      if (live.outText.trim()) { history.push({ role: "assistant", content: s2t(live.outText.trim()) });
        if (current.id === "story-group" && live.outBubble) { const t = s2t(live.outText.trim()); live.outBubble.remove(); addMsg("ai", t); } }
      saveHistory();
      live.inText = ""; live.outText = ""; live.inBubble = null; live.outBubble = null; live.heardBubble = null;
      if (localStorage.getItem("roleplayer-continue") === "1") {
        const endedAt = Date.now();
        setTimeout(() => {
          if (live && live.ws.readyState === 1 && !live.aiTurn && (live.userTalkUntil || 0) < endedAt)
            live.ws.send(JSON.stringify({ realtimeInput: { text: "（系統訊息：主角沒有講話。如果你想繼續講下去，就每隔幾秒自然地再講一句，不要等主角回應，也不要重複剛才說過的話；如果沒什麼想說的，就安靜陪著，不用硬講）" } }));
        }, 30000);
      }
    }
  };
  ws.onerror = () => setStatus("📞 連線錯誤（key 或模型名稱可能不對，⚙️ 裡可改 Live 模型）");
  ws.onclose = (e) => { if (live) { setStatus("📞 通話結束" + (e.reason ? "：" + e.reason : "")); stopLive(false); } };
}
let ttsCtx = null;
function playLiveAudio(b64) { if (localStorage.getItem("roleplayer-story-mute")==="1") return Promise.resolve();
  if (!live) { ttsCtx = ttsCtx || new (window.AudioContext || window.webkitAudioContext)(); const i16 = int16FromB64(b64); const buf = ttsCtx.createBuffer(1, i16.length, 24000); const ch = buf.getChannelData(0); for (let i = 0; i < i16.length; i++) ch[i] = i16[i] / 0x8000; const src = ttsCtx.createBufferSource(); src.buffer = buf; src.connect(ttsCtx.destination); src.start(); return new Promise(r => src.onended = r); }
  const i16 = int16FromB64(b64);
  const buf = live.ctx.createBuffer(1, i16.length, 24000);
  const ch = buf.getChannelData(0);
  for (let i = 0; i < i16.length; i++) ch[i] = i16[i] / 0x8000;
  const src = live.ctx.createBufferSource();
  src.buffer = buf;
  if (!live.analyser) {
    live.analyser = live.ctx.createAnalyser(); live.analyser.fftSize = 512;
    live.analyser.connect(live.ctx.destination);
    animateMouth();
  }
  src.connect(live.analyser);
  live.playAt = Math.max(live.playAt, live.ctx.currentTime + 0.02);
  src.start(live.playAt);
  live.playAt += buf.duration;
  live.sources.add(src);
  $("#avatar").classList.add("talking");
  src.onended = () => { live?.sources.delete(src); if (!live?.sources.size) $("#avatar").classList.remove("talking"); };
}

// 嘴型動畫：用播放音量驅動嘴巴開合（實驗性）
function animateMouth() {
  const mouth = document.getElementById("mouth-photo");
  const data = new Uint8Array(live.analyser.frequencyBinCount);
  let smooth = 0;
  (function frame() {
    if (!live?.analyser) { mouth.style.opacity = 0; return; }
    live.analyser.getByteTimeDomainData(data);
    let sum = 0;
    for (const v of data) { const d = (v - 128) / 128; sum += d * d; }
    const rms = Math.sqrt(sum / data.length);
    smooth = smooth * 0.55 + Math.min(1, rms * 4.5) * 0.45;
    mouth.style.transform = `translate(-50%,-50%) scaleY(${(0.25 + smooth * 2.6).toFixed(2)}) scaleX(${(1 - smooth * 0.18).toFixed(2)})`;
    mouth.style.opacity = Math.min(0.92, smooth * 3.2).toFixed(2);
    requestAnimationFrame(frame);
  })();
}

// ===== 👁️ 視覺：鏡頭/螢幕畫面，每秒截圖一張送給 Gemini Live =====
let vision = { mode: "off", cam: null, screen: null, camVid: null, screenVid: null, timer: null };
