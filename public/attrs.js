function getAttrs(id) {
  const c=characters.find(x=>x.id===id);const cat=c?catOf(c):"男女";
  const def={"最愛":{affection:60,energy:80,mood:70,libido:0,verbosity:70},"男女":{affection:80,energy:70,mood:80,libido:70,verbosity:30},"上課":{affection:60,energy:70,mood:70,libido:10,verbosity:90},"專家":{affection:50,energy:60,mood:60,libido:10,verbosity:80},"家人":{affection:80,energy:60,mood:70,libido:5,verbosity:40},"公司":{affection:50,energy:60,mood:60,libido:20,verbosity:50},"生活":{affection:60,energy:70,mood:70,libido:30,verbosity:40},"政治":{affection:40,energy:70,mood:50,libido:10,verbosity:60},"個性":{affection:60,energy:70,mood:70,libido:40,verbosity:40},"職業":{affection:50,energy:60,mood:60,libido:30,verbosity:50},"自訂":{affection:60,energy:70,mood:70,libido:50,verbosity:50}}[cat]||{affection:60,energy:70,mood:70,libido:50,verbosity:50};
  const mbtis=["INTJ","INTP","ENTJ","ENTP","INFJ","INFP","ENFJ","ENFP","ISTJ","ISFJ","ESTJ","ESFJ","ISTP","ISFP","ESTP","ESFP"];const h=[...id].reduce((a,c)=>a+c.charCodeAt(0),0);try { return { ...def, mbti: mbtis[h%16], persona: "", ...JSON.parse(localStorage.getItem("roleplayer-attrs-" + id) || "{}") }; }
  catch { return { ...def, mbti: "", persona: "" }; }
}
function autoMemory(text){ if(current.id!=="assistant")return; if(!/記住|記下來|記得|提醒我|我是|我明天|我今天/.test(text))return; try{const m=JSON.parse(localStorage.getItem("roleplayer-memory-assistant")||"[]"); const note=text.trim().slice(0,120); if(note&&!m.includes(note)){m.push(note);localStorage.setItem("roleplayer-memory-assistant",JSON.stringify(m.slice(-200)));window.syncAccountSettings&&window.syncAccountSettings();}}catch{} }
function attrsPrompt() {
  const a = getAttrs(current.id);
  const rolePersona = (current.persona ? current.persona + "\n" : "") + (current.category === "虛擬故事" ? `主角扮演的是「${localStorage.getItem("roleplayer-story-hero") || "莊園主人"}」，其他人物由你演，不要替主角說話。\n` : "");
  const desc = (v, lo, mid, hi) => v < 25 ? lo : v > 75 ? hi : mid;
  return rolePersona + `你目前的狀態：好感度 ${a.affection}/100（${desc(a.affection, "非常討厭對方，冷淡排斥、不想理人", "對對方普通友善", "非常喜歡對方，熱情親近、主動撒嬌或示好")}）；` +
    `元氣值 ${a.energy}/100（${desc(a.energy, "非常沒精神，講話有氣無力、慢、想休息", "精神普通", "非常有精神，活力十足、講話快又熱絡")}）；` +
    `情緒值 ${a.mood}/100（${desc(a.mood, "非常憂鬱低落，語氣沉重、容易嘆氣", "情緒平穩", "非常高興，開心雀躍、笑聲多")}）。` +
    `性慾值 ${a.libido}/100（${desc(a.libido, "完全沒興趣，對親密話題冷淡迴避", "普通，偶爾有感覺", "非常想要，主動挑逗、渴望親密")}）。性慾值低時，不要主動親密；性慾值高時，才主動親密。如果好感度過低，不管性慾值有多高，都不能和對方上床。如果是親屬關係，親密會有亂倫顧慮，除非性慾值高過 90，否則保持親人距離。` +
    (a.mbti ? `你的 MBTI 是 ${a.mbti}，性格詞彙：${[...a.mbti].map(ch=>({E:"外向熱情、開放豪放、主動",I:"內向含蓄、保守慢熱、話不多",S:"務實、重細節、講求實際",N:"直覺、重想像、愛聊想法",T:"理性、講道理、冷靜分析",F:"感性、重感受、體貼溫柔",J:"有計畫、守規矩、做事有條理",P:"隨性、靈活、愛自由"}[ch]||"")).join("；")}。請依這些詞彙表現你的語氣和態度，親密時也一樣：外向就大方主動，內向就害羞被動一點。` : "") +
    (a.persona ? `你的性格：${a.persona}。` : "") +
    "請自然地把這些狀態表現在語氣和態度上，不要直接唸出數值。" +
    ((a.verbosity ?? 50) < 35 ? "說話長度：很短，一次一兩句短句就好，留空檔讓主角回應。" : (a.verbosity ?? 50) > 65 ? "說話長度：可以完整講一整段，把事情講清楚講完整，不要只講一兩句就停。" : "說話長度：中等，一次講幾句，適時停頓。") +
    (current.id === "assistant" ? (() => { try { const m = JSON.parse(localStorage.getItem("roleplayer-memory-assistant") || "[]"); return m.length ? "\n你記得主角的長期記憶：\n" + m.map(x => "- " + x).join("\n") + "\n聽到新的重要事項（習慣、行程、家人、待辦、喜好）要用 save_memory 工具存起來。" : "\n聽到重要事項（習慣、行程、家人、待辦、喜好）要用 save_memory 工具存成長期記憶。"; } catch { return ""; } })() : "");
}
function fillAttrs() {
  $("#live-voice").value = localStorage.getItem("roleplayer-voice-" + current.id) || current.voice || "Aoede";
  $("#live-voice").onchange = () => localStorage.setItem("roleplayer-voice-" + current.id, $("#live-voice").value);
  $("#c-gender").onchange = () => {
    const femaleVoices = ["Aoede","Kore","Leda","Autonoe","Callirrhoe","Despina","Erinome","Gacrux","Laomedeia","Pulcherrima","Sadachbia","Sulafat","Vindemiatrix","Achernar","Sadaltager"];
    const maleVoices = ["Puck","Charon","Fenrir","Orus"];
    const isFemale = $("#c-gender").value === "female";
    const cur = $("#live-voice").value;
    if ((isFemale && maleVoices.includes(cur)) || (!isFemale && femaleVoices.includes(cur))) {
      $("#live-voice").value = isFemale ? "Aoede" : "Puck";
      localStorage.setItem("roleplayer-voice-" + current.id, $("#live-voice").value);
    }
  };
  const a = getAttrs(current.id);
  for (const k of ["affection", "energy", "mood", "libido", "verbosity"]) {
    const el = $("#attr-" + k); el.value = a[k];
    $("#attr-" + k + "-val").textContent = a[k];
    el.oninput = () => {
      $("#attr-" + k + "-val").textContent = el.value;
      const cur = getAttrs(current.id); cur[k] = +el.value;
      localStorage.setItem("roleplayer-attrs-" + current.id, JSON.stringify(cur));
    };
  }
  const mb = $("#attr-mbti"); mb.value = a.mbti || "";
  mb.onchange = () => { const cur = getAttrs(current.id); cur.mbti = mb.value; localStorage.setItem("roleplayer-attrs-" + current.id, JSON.stringify(cur)); };
  const pa = $("#attr-persona"); pa.value = a.persona || "";
  pa.oninput = () => { const cur = getAttrs(current.id); cur.persona = pa.value; localStorage.setItem("roleplayer-attrs-" + current.id, JSON.stringify(cur)); };
}


// 🎼 唱一段 → Gemini 聽音轉譜 → 鋼琴播回
let recording = null, lastScore = null;
document.getElementById("replay-score").onclick = () => { if (lastScore) { playNotes(lastScore.notes, lastScore.bpm); setStatus("▶️ 重播轉譜中"); } };
document.getElementById("sing2score").onclick = async () => {
  const key = liveKey();
  if (!key && !(window.canUseOwnerKey && window.canUseOwnerKey())) { setStatus("先登入或填 API key（⚙️ 設定）"); openSettings(); return; }
  if (recording) { recording.stop(); return; }
  let stream;
  try { stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: false, noiseSuppression: false } }); }
  catch { setStatus("麥克風打不開"); return; }
  const ctx = new (window.AudioContext || window.webkitAudioContext)();
  const src = ctx.createMediaStreamSource(stream);
  const proc = ctx.createScriptProcessor(4096, 1, 1);
  const chunks = [];
  proc.onaudioprocess = (e) => chunks.push(new Float32Array(e.inputBuffer.getChannelData(0)));
  src.connect(proc); proc.connect(ctx.destination);
  const btn = document.getElementById("sing2score"); btn.textContent = "⏹️";
  setStatus("🎼 錄音中…唱完再按一次 ⏹️（最長 20 秒）");
  const timer = setTimeout(() => recording && recording.stop(), 20000);
  recording = { stop: async () => {
    clearTimeout(timer); recording = null; btn.textContent = "🎼";
    proc.disconnect(); src.disconnect(); stream.getTracks().forEach(t => t.stop());
    const rate = ctx.sampleRate; ctx.close();
    const total = chunks.reduce((a, c) => a + c.length, 0);
    const pcm = new Float32Array(total); let off = 0;
    for (const c of chunks) { pcm.set(c, off); off += c.length; }
    // downsample to 16k wav
    const ratio = rate / 16000, outLen = Math.floor(total / ratio);
    const wav = new DataView(new ArrayBuffer(44 + outLen * 2));
    const wstr = (o, s) => { for (let i = 0; i < s.length; i++) wav.setUint8(o + i, s.charCodeAt(i)); };
    wstr(0, "RIFF"); wav.setUint32(4, 36 + outLen * 2, true); wstr(8, "WAVEfmt ");
    wav.setUint32(16, 16, true); wav.setUint16(20, 1, true); wav.setUint16(22, 1, true);
    wav.setUint32(24, 16000, true); wav.setUint32(28, 32000, true); wav.setUint16(32, 2, true); wav.setUint16(34, 16, true);
    wstr(36, "data"); wav.setUint32(40, outLen * 2, true);
    for (let i = 0; i < outLen; i++) wav.setInt16(44 + i * 2, Math.max(-1, Math.min(1, pcm[Math.floor(i * ratio)])) * 0x7fff, true);
    const bytes = new Uint8Array(wav.buffer); let bin = "";
    for (let i = 0; i < bytes.length; i += 0x8000) bin += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
    const blob = new Blob([bytes], { type: "audio/wav" });
    const url = URL.createObjectURL(blob);
    setStatus("🎙️ 錄好了");
    addPlayMsg("user", "🎙️ 我的錄音", (done) => { const a = new Audio(url); a.onended = done; a.play(); });
    const choice = await new Promise(resolve => {
      let bar = document.getElementById("rec-bar");
      if (!bar) { bar = document.createElement("div"); bar.id = "rec-bar";
        bar.style.cssText = "position:fixed;left:50%;transform:translateX(-50%);bottom:120px;z-index:9;background:#33507e;color:#fff;border-radius:999px;padding:8px 14px;display:flex;gap:10px;align-items:center;box-shadow:0 4px 16px #0004";
        document.body.appendChild(bar); }
      bar.innerHTML = "";
      const mk = (label, val) => { const b = document.createElement("button"); b.textContent = label;
        b.style.cssText = "background:#fff;color:#fff;border:0;border-radius:999px;padding:6px 14px;font-size:15px;cursor:pointer";
        b.onclick = () => { if (val === "play") { b.disabled = true; b.style.opacity = "0.5"; const a = new Audio(url); a.onended = () => { b.disabled = false; b.style.opacity = ""; }; a.play(); } else { bar.remove(); resolve(val); } };
        bar.appendChild(b); };
      mk("▶️ 播放錄音", "play"); mk("🎼 轉樂譜", "score"); mk("✕", "cancel");
    });
    if (choice !== "score") { setStatus("🎙️ 錄音結束"); return; }
    setStatus("🎼 聽音轉譜中…");
    const local = transcribeLocal(pcm, rate);
    if (local.notes.length >= 3) {
      lastScore = local; document.getElementById("replay-score").style.display = "";
      playNotes(local.notes, local.bpm);
      setStatus(`🎼 轉譜完成（本地音高偵測，${local.notes.length} 個音）`);
      addPlayMsg("ai", `🎼 轉出來的譜（${local.notes.length} 個音）`, (done) => { playNotes(local.notes, local.bpm); setTimeout(done, (local.notes.at(-1)[0] + local.notes.at(-1)[2]) * 1000 + 300); });
      if (live && live.ws.readyState === 1) {
        const names = ["C","C#","D","D#","E","F","F#","G","G#","A","A#","B"];
        const seq = local.notes.map(n => names[n[1] % 12] + (Math.floor(n[1] / 12) - 1)).join(" ");
        live.ws.send(JSON.stringify({ realtimeInput: { text: `（系統訊息：學生剛唱了一段，轉譜結果 ${local.notes.length} 個音，音高依序是 ${seq}。請你以歌唱老師身份講評這段旋律唱得如何，給一個改進重點。）` } }));
      }
      return;
    }
    try {
      const model = (localStorage.getItem("roleplayer-text-model") || "gemini-3.8-flash");
      const res = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${encodeURIComponent(key)}`, {
        method: "POST", headers: { "content-type": "application/json" }, signal: AbortSignal.timeout(90000),
        body: JSON.stringify({ contents: [{ role: "user", parts: [
          { text: "這是我唱的一段旋律。請聽出每個音的音高和節奏，轉成樂譜。只輸出 JSON，不要其他文字，格式 {\"bpm\":72,\"notes\":[[開始拍, MIDI音高, 長度拍, 力度],...]}。音高 40-84，力度 60-100。" },
          { inlineData: { mimeType: "audio/wav", data: btoa(bin) } },
        ] }], generationConfig: { responseMimeType: "application/json" } }),
      });
      let data = await res.json(), ok = res.ok;
      for (let retry = 0; !ok && retry < 3; retry++) {
        setStatus(`🎼 模型忙線，重試中（${retry + 1}/3）…`);
        await new Promise(r => setTimeout(r, 3000 * (retry + 1)));
        const r2 = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${encodeURIComponent(key)}`, {
          method: "POST", headers: { "content-type": "application/json" }, signal: AbortSignal.timeout(90000),
          body: JSON.stringify({ contents: [{ role: "user", parts: [
            { text: "這是我唱的一段旋律。請聽出每個音的音高和節奏，轉成樂譜。只輸出 JSON，不要其他文字，格式 {\"bpm\":72,\"notes\":[[開始拍, MIDI音高, 長度拍, 力度],...]}。音高 40-84，力度 60-100。" },
            { inlineData: { mimeType: "audio/wav", data: btoa(bin) } },
          ] }], generationConfig: { responseMimeType: "application/json" } }),
        });
        data = await r2.json(); ok = r2.ok;
      }
      if (!ok) throw new Error(data.error?.message || "忙線中，請稍後再試");
      const text = (data.candidates?.[0]?.content?.parts || []).map(x => x.text || "").join("");
      const score = JSON.parse(text);
      if (!score.notes?.length) throw new Error("沒聽出音符，唱大聲一點再試");
      lastScore = score; document.getElementById("replay-score").style.display = "";
      playNotes(score.notes, score.bpm);
      setStatus(`🎼 轉譜完成，鋼琴播放中（${score.notes.length} 個音）`);
      addMsg("ai", `🎼 你唱的旋律轉成鋼琴了（${score.notes.length} 個音），聽聽看像不像。`);
      if (live && live.ws.readyState === 1) {
        const names = ["C","C#","D","D#","E","F","F#","G","G#","A","A#","B"];
        const seq = score.notes.map(n => names[n[1] % 12] + (Math.floor(n[1] / 12) - 1)).join(" ");
        live.ws.send(JSON.stringify({ realtimeInput: { text: `（系統訊息：學生剛唱了一段，轉譜結果 ${score.notes.length} 個音，音高依序是 ${seq}，速度 ${score.bpm || 72} BPM。請你以歌唱老師身份講評這段旋律唱得如何，給一個改進重點。）` } }));
      }
    } catch (e) { setStatus("轉譜失敗：" + e.message); addMsg("ai", "⚠️ 轉譜失敗：" + e.message + "。請再按 🎼 試一次。"); }
  } };
};


// 本地音高偵測轉譜（自相關），不經模型
