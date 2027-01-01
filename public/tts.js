
window.stripMarkdownForSpeech = function(text) {
  return String(text || "")
    .replace(/```[\s\S]*?```/g, "程式碼在畫面上。")
    .replace(/`([^`]*)`/g, "$1")
    .replace(/!\[([^\]]*)\]\([^)]*\)/g, "$1")
    .replace(/\[([^\]]*)\]\([^)]*\)/g, "$1")
    .replace(/^#{1,6}\s+/gm, "")
    .replace(/\*\*([^*]+)\*\*/g, "$1")
    .replace(/\*([^*]+)\*/g, "$1")
    .replace(/__([^_]+)__/g, "$1")
    .replace(/^>\s?/gm, "")
    .replace(/^\s*[-*+]\s+/gm, "")
    .replace(/^\s*\d+\.\s+/gm, "")
    .replace(/\|/g, " ")
    .replace(/^[-=]{3,}$/gm, "")
    .replace(/([A-Za-z0-9])-([A-Za-z0-9])/g, "$1 $2")
    .replace(/_/g, " ")
    .replace(/\(([^)]*)\)/g, "，$1，")
    .replace(/（([^）]*)）/g, "，$1，")
    .replace(/\.(md|txt|html|png|jpg|jpeg|svg|mp4|pdf|json|py|js)\b/gi, " 檔")
    .replace(/v(\d+)\.(\d+)/gi, "版本 $1 點 $2")
    .replace(/(\d)\.(\d)/g, "$1 點 $2")
    .replace(/\n{2,}/g, "。")
    .replace(/\n/g, "，")
    .trim();
};
function ttsLog(msg){ try{ const l=JSON.parse(localStorage.getItem("roleplayer-story-log")||"[]"); l.push(new Date().toISOString()+" "+msg); localStorage.setItem("roleplayer-story-log",JSON.stringify(l.slice(-200))); console.log("[story]",msg); }catch{} }
async function speakEdgeFallback(text, voiceName){
  const parts = text.split(/(?<=[。！？])/).filter(x=>x.trim());
  if (parts.length > 1) { for (const part of parts) { if (!await speakEdgeFallback(part, voiceName)) return false; } return true; }
  try{
    const res = await fetch("/api/tts",{method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify({text,voice:EDGE_FALLBACK[voiceName]||"zh-TW-HsiaoChenNeural"})});
    if(!res.ok){ ttsLog("tts edge fallback HTTP "+res.status); return false; }
    const buf = await res.arrayBuffer();
    const ctx = ttsCtx || (ttsCtx = new (window.AudioContext||window.webkitAudioContext)());
    const audio = await ctx.decodeAudioData(buf);
    await new Promise(r=>{ const s=ctx.createBufferSource(); s.buffer=audio; s.connect(ctx.destination); s.onended=r; s.start(); });
    return true;
  }catch(e){ ttsLog("tts edge fallback error "+(e&&e.message)); return false; }
}
async function speakGeminiTTS(text, voiceName="Kore"){
  if (localStorage.getItem("roleplayer-story-mute") === "1") return true;
  text = window.stripMarkdownForSpeech(text); if (!text) return true;
  // 以句為單位切分，避免長回覆 TTS 截斷/結構破損（qa 報告 A2）
  const sentences = text.split(/(?<=[。！？\n])/).map(x=>x.trim()).filter(Boolean);
  if (sentences.length > 1 && text.length > 120) {
    let ok = true;
    for (const part of sentences) { if (!await speakGeminiTTS(part, voiceName)) ok = false; }
    return ok;
  }
  const t0 = Date.now();
  const done = (ok) => { window.debugLog && window.debugLog("info", "TTS 耗時", (Date.now()-t0) + "ms ok=" + ok); return ok; };
  const key = liveKey();
  const prov = localStorage.getItem("roleplayer-provider");
  if(key && (!prov || prov === "gemini")){
    for(const model of ["gemini-2.5-flash-preview-tts","gemini-3.1-flash-tts-preview"]){
      try{
        const res = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${encodeURIComponent(key)}`,{method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify({contents:[{parts:[{text:"Say exactly this, nothing else: "+text}]}],generationConfig:{responseModalities:["AUDIO"],speechConfig:{voiceConfig:{prebuiltVoiceConfig:{voiceName}}}}})});
        if(!res.ok){ ttsLog("tts "+model+" HTTP "+res.status); if(res.status===429) break; continue; }
        const d = await res.json();
        const data = d.candidates?.[0]?.content?.parts?.find(x=>x.inlineData)?.inlineData?.data;
        if(data){ await playLiveAudio(data); return done(true); }
        ttsLog("tts "+model+" no audio in response");
      }catch(e){ ttsLog("tts "+model+" error "+(e&&e.message)); }
    }
  }
  if(await speakEdgeFallback(text, voiceName)) return done(true);
  setStatus("發音失敗");
  return done(false);
}
