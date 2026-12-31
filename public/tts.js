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
  const key = liveKey();
  if(key){
    for(const model of ["gemini-2.5-flash-preview-tts","gemini-3.1-flash-tts-preview"]){
      try{
        const res = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${encodeURIComponent(key)}`,{method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify({contents:[{parts:[{text:"Say exactly this, nothing else: "+text}]}],generationConfig:{responseModalities:["AUDIO"],speechConfig:{voiceConfig:{prebuiltVoiceConfig:{voiceName}}}}})});
        if(!res.ok){ ttsLog("tts "+model+" HTTP "+res.status); if(res.status===429) break; continue; }
        const d = await res.json();
        const data = d.candidates?.[0]?.content?.parts?.find(x=>x.inlineData)?.inlineData?.data;
        if(data){ await playLiveAudio(data); return true; }
        ttsLog("tts "+model+" no audio in response");
      }catch(e){ ttsLog("tts "+model+" error "+(e&&e.message)); }
    }
  }
  if(await speakEdgeFallback(text, voiceName)) return true;
  setStatus("發音失敗");
  return false;
}
