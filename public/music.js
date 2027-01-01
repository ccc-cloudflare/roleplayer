function transcribeLocal(pcm, rate) {
  const frame = 2048, hop = 512, notes = [];
  const pitches = [];
  for (let start = 0; start + frame < pcm.length; start += hop) {
    let rms = 0; for (let i = 0; i < frame; i++) rms += pcm[start + i] * pcm[start + i];
    rms = Math.sqrt(rms / frame);
    if (rms < 0.02) { pitches.push(0); continue; }
    const minP = Math.floor(rate / 1000), maxP = Math.floor(rate / 80);
    let best = 0, bestVal = 0;
    for (let lag = minP; lag <= maxP; lag++) {
      let sum = 0; for (let i = 0; i < frame - lag; i += 2) sum += pcm[start + i] * pcm[start + i + lag];
      if (sum > bestVal) { bestVal = sum; best = lag; }
    }
    if (!best) { pitches.push(0); continue; }
    const freq = rate / best;
    pitches.push(Math.round(69 + 12 * Math.log2(freq / 440)));
  }
  // median filter
  const med = pitches.map((v, i) => { const w = pitches.slice(Math.max(0, i - 2), i + 3).filter(x => x > 0).sort((a, b) => a - b); return w.length ? w[Math.floor(w.length / 2)] : 0; });
  const secPerHop = hop / rate;
  let cur = 0, curStart = 0;
  for (let i = 0; i <= med.length; i++) {
    const v = i < med.length ? med[i] : 0;
    if (v !== cur) {
      if (cur > 0 && (i - curStart) * secPerHop >= 0.12)
        notes.push([+(curStart * secPerHop).toFixed(2), cur, +((i - curStart) * secPerHop).toFixed(2), 80]);
      cur = v; curStart = i;
    }
  }
  // 合併同音高小間隔，延長到下一個音（連奏）
  const merged = [];
  for (const n of notes) {
    const last = merged[merged.length - 1];
    if (last && last[1] === n[1] && n[0] - (last[0] + last[2]) < 0.25) last[2] = +(n[0] + n[2] - last[0]).toFixed(2);
    else merged.push([...n]);
  }
  for (let i = 0; i < merged.length - 1; i++) {
    const gap = merged[i + 1][0] - (merged[i][0] + merged[i][2]);
    if (gap > 0 && gap < 1.0) merged[i][2] = +(merged[i][2] + gap).toFixed(2);
  }
  return { bpm: 60, notes: merged };
}

// 🎹 鋼琴伴奏：Gemini 寫音符，Web Audio 合成播放
let pianoCtx = null;
function playNotes(notes, bpm) {
  pianoCtx = pianoCtx || new (window.AudioContext || window.webkitAudioContext)();
  const ctx = pianoCtx, spb = 60 / (bpm || 72), t0 = ctx.currentTime + 0.1;
  for (const [t, n, d, v] of notes) {
    const f = 440 * Math.pow(2, (n - 69) / 12), start = t0 + t * spb, dur = Math.max(d * spb, 0.15);
    const gain = ctx.createGain();
    const lp = ctx.createBiquadFilter(); lp.type = "lowpass"; lp.frequency.value = 1800;
    gain.connect(lp); lp.connect(ctx.destination);
    const amp = (v || 70) / 127 * 0.3;
    gain.gain.setValueAtTime(0.0001, start);
    gain.gain.exponentialRampToValueAtTime(amp, start + 0.06);
    gain.gain.setValueAtTime(amp, start + Math.max(dur - 0.08, 0.07));
    gain.gain.exponentialRampToValueAtTime(0.0001, start + dur + 0.05);
    const vib = ctx.createOscillator(); vib.frequency.value = 5.5;
    const vibGain = ctx.createGain(); vibGain.gain.value = f * 0.006;
    vib.connect(vibGain); vib.start(start); vib.stop(start + dur + 0.1);
    for (const [mult, a] of [[1, 1], [2, 0.35], [3, 0.12], [4, 0.05]]) {
      const o = ctx.createOscillator(); o.type = "sine"; o.frequency.value = f * mult;
      vibGain.connect(o.frequency);
      const g = ctx.createGain(); g.gain.value = a;
      o.connect(g); g.connect(gain); o.start(start); o.stop(start + dur + 0.1);
    }
  }
}

$("#text").addEventListener("keydown", (e) => {
  if (e.key === "Enter" && !e.isComposing && e.keyCode !== 229) { e.preventDefault(); sending = false; sendText(); }
});



// 每個角色的影片頭像（性別對應）
const AVATARS = {
  "ai-wife": "avatar-girlfriend", "ai-girlfriend": "avatar-girlfriend",
  "ai-husband": "avatar-husband", "ai-boyfriend": "avatar-husband",
  "ai-ambiguous-gf": "avatar-girlfriend", "ai-crush-gf": "avatar-girlfriend", "ai-mistress": "avatar-girlfriend", "ai-fwb-f": "avatar-girlfriend",
  "ai-math-teacher": "avatar-husband", "ai-history-teacher": "avatar-husband", "ai-physics-teacher": "avatar-husband", "ai-geography-teacher": "avatar-husband", "ai-law-expert": "avatar-husband", "ai-finance-expert": "avatar-husband", "ai-fitness-expert": "avatar-husband", "ai-tech-expert": "avatar-husband", "ai-father": "avatar-husband", "ai-grandfather": "avatar-husband", "ai-elder-brother": "avatar-husband", "ai-younger-brother": "avatar-husband", "ai-uncle": "avatar-husband", "ai-boss": "avatar-husband", "ai-colleague-m": "avatar-husband", "ai-subordinate-m": "avatar-husband", "ai-client": "avatar-husband", "ai-ceo": "avatar-husband", "ai-classmate-m": "avatar-husband", "ai-neighbor-m": "avatar-husband", "ai-friend-m": "avatar-husband", "ai-landlord": "avatar-husband", "ai-stranger": "avatar-husband", "ai-president": "avatar-husband", "ai-premier": "avatar-husband", "ai-legislator-m": "avatar-husband", "ai-mayor": "avatar-husband", "ai-candidate": "avatar-husband", "ai-otaku-m": "avatar-husband", "ai-bold-m": "avatar-husband", "ai-lively-m": "avatar-husband", "ai-shy-m": "avatar-husband", "ai-cool-m": "avatar-husband", "ai-gentle-m": "avatar-husband", "ai-programmer": "avatar-husband", "ai-engineer": "avatar-husband", "ai-police": "avatar-husband", "ai-firefighter": "avatar-husband", "ai-chef": "avatar-husband", "ai-driver": "avatar-husband", "ai-farmer": "avatar-husband", "ai-actor": "avatar-husband", "ai-male-dancer": "avatar-husband", "ai-doctor-m": "avatar-husband", "ai-teacher-m": "avatar-husband", "ai-singing-teacher": "avatar-girlfriend", "ai-ex-wife": "avatar-girlfriend", "ai-ex-husband": "avatar-husband",
  "ai-normal-gf": "avatar-girlfriend", "ai-normal-bf": "avatar-husband",
  "ai-ambiguous-bf": "avatar-husband", "ai-crush-bf": "avatar-husband", "ai-lover": "avatar-husband", "ai-fwb-m": "avatar-husband",
};
