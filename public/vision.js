function visionIcon(mode) { return mode === "off" ? closedEyeSvg : mode === "cam" ? camSvg : mode === "screen" ? "🖥️" : mode === "audio" ? "🔊" : camSvg + "🖥️"; }
function visionLabel(mode) { const t = VISION_OPTS.find(o => o[0] === mode)[1]; $("#vision-btn").innerHTML = visionIcon(mode); $("#vision-btn").title = t; }
function buildVisionMenu() {
  const menu = $("#vision-menu"); menu.innerHTML = "";
  for (const [mode, label] of VISION_OPTS) {
    const b = document.createElement("button");
    b.style.cssText = "display:flex;align-items:center;gap:6px;width:100%;text-align:left;background:none;border:none;padding:8px 10px;border-radius:8px;cursor:pointer;font-size:15px";
    b.innerHTML = visionIcon(mode) + " " + label;
    if ((mode === "screen" || mode === "both" || mode === "audio") && !navigator.mediaDevices?.getDisplayMedia) { b.disabled = true; b.style.opacity = ".4"; }
    b.onclick = () => { menu.style.display = "none"; visionLabel(mode); setVision(mode); };
    menu.appendChild(b);
  }
}
buildVisionMenu(); visionLabel("off");
(() => { const cv = $("#vision-preview"); let drag = null;
  cv.style.cursor = "move"; cv.style.touchAction = "none";
  cv.addEventListener("pointerdown", (e) => { const r = cv.getBoundingClientRect(); drag = { x: e.clientX - r.left, y: e.clientY - r.top }; cv.setPointerCapture(e.pointerId); });
  cv.addEventListener("pointermove", (e) => { if (!drag) return; cv.style.left = (e.clientX - drag.x) + "px"; cv.style.top = (e.clientY - drag.y) + "px"; cv.style.right = "auto"; cv.style.bottom = "auto"; });
  cv.addEventListener("pointerup", () => drag = null);
  const thumb = $("#vision-thumb"); let tdrag = null, tmoved = false;
  const vclose = $("#vision-close");
  const syncClose = () => { if (cv.style.display === "none") { vclose.style.display = "none"; return; } const r = cv.getBoundingClientRect(); vclose.style.left = (r.right - 10) + "px"; vclose.style.top = (r.top - 10) + "px"; vclose.style.display = ""; };
  setInterval(syncClose, 500);
  vclose.onclick = () => cv.dispatchEvent(new Event("dblclick"));
  thumb.style.touchAction = "none"; thumb.style.cursor = "move";
  thumb.addEventListener("pointerdown", (e) => { const r = thumb.getBoundingClientRect(); tdrag = { x: e.clientX - r.left, y: e.clientY - r.top }; tmoved = false; thumb.setPointerCapture(e.pointerId); });
  thumb.addEventListener("pointermove", (e) => { if (!tdrag) return; tmoved = true; thumb.style.left = (e.clientX - tdrag.x) + "px"; thumb.style.top = (e.clientY - tdrag.y) + "px"; thumb.style.right = "auto"; thumb.style.bottom = "auto"; });
  thumb.addEventListener("pointerup", () => tdrag = null);
  cv.addEventListener("dblclick", () => { cv.style.display = "none"; thumb.style.display = ""; });
  thumb.onclick = () => { cv.style.display = ""; thumb.style.display = "none"; };
})();
(() => { const b = $("#continue-btn");
  const paint = () => b.style.opacity = localStorage.getItem("roleplayer-continue") === "1" ? "1" : ".55";
  paint();
  b.onclick = () => { localStorage.setItem("roleplayer-continue", localStorage.getItem("roleplayer-continue") === "1" ? "0" : "1"); paint();
    setStatus(localStorage.getItem("roleplayer-continue") === "1" ? "🔁 連續說話開：你不講話它會自己繼續講" : "🔁 連續說話關"); };
})();
$("#vision-btn").onclick = (e) => { e.stopPropagation(); const m = $("#vision-menu"); m.style.display = m.style.display === "none" ? "" : "none"; };
document.addEventListener("click", () => { $("#vision-menu").style.display = "none"; });
function stopVisionTracks() {
  for (const st of [vision.cam, vision.screen]) if (st) st.getTracks().forEach(t => t.stop());
  vision.cam = vision.screen = vision.camVid = vision.screenVid = null;
  if (vision.timer) { clearInterval(vision.timer); vision.timer = null; }
  if (vision.audioCtx) { vision.audioCtx.close().catch(() => {}); vision.audioCtx = null; }
  if (vision.geoWatch != null) { navigator.geolocation?.clearWatch(vision.geoWatch); vision.geoWatch = null; }
  if (vision.orientHandler) { removeEventListener("deviceorientationabsolute", vision.orientHandler); removeEventListener("deviceorientation", vision.orientHandler); vision.orientHandler = null; }
  $("#vision-preview").style.display = "none"; const vt = $("#vision-thumb"); if (vt) vt.style.display = "";
}
async function setVision(mode) {
  stopVisionTracks(); vision.mode = mode;
  if (mode === "off") return;
  try {
    if (mode === "cam" || mode === "both") {
      vision.cam = await navigator.mediaDevices.getUserMedia({ video: { width: { ideal: 1280 }, facingMode: "user" } });
      vision.camVid = document.createElement("video"); vision.camVid.muted = true; vision.camVid.playsInline = true;
      vision.camVid.srcObject = vision.cam; await vision.camVid.play();
    }
    if (mode === "screen" || mode === "both" || mode === "audio") {
      vision.screen = await navigator.mediaDevices.getDisplayMedia({ video: true, audio: true });
      if (mode === "audio") vision.screen.getVideoTracks().forEach(t => t.stop());
      if (mode !== "audio") { vision.screenVid = document.createElement("video"); vision.screenVid.muted = true; vision.screenVid.playsInline = true;
      vision.screenVid.srcObject = vision.screen; await vision.screenVid.play(); }
      vision.screen.getVideoTracks()[0].onended = () => { if (vision.mode === "screen") { visionLabel("off"); setVision("off"); } else if (vision.mode === "both") { visionLabel("cam"); setVision("cam"); } };
      if (vision.screen.getAudioTracks().length) {
        vision.audioCtx = new (window.AudioContext || window.webkitAudioContext)();
        const asrc = vision.audioCtx.createMediaStreamSource(vision.screen);
        const aproc = vision.audioCtx.createScriptProcessor(4096, 1, 1);
        aproc.onaudioprocess = (e) => {
          if (!live || live.ws.readyState !== 1) return;
          if (Date.now() < (live.userTalkUntil || 0) || live.aiTurn || live.sources.size) return;
          const input = e.inputBuffer.getChannelData(0);
          const ratio = vision.audioCtx.sampleRate / 16000;
          const out = new Int16Array(Math.floor(input.length / ratio));
          for (let i = 0; i < out.length; i++) out[i] = Math.max(-1, Math.min(1, input[Math.floor(i * ratio)])) * 0x7fff;
          live.ws.send(JSON.stringify({ realtimeInput: { audio: { data: b64FromInt16(out), mimeType: "audio/pcm;rate=16000" } } }));
        };
        const mute = vision.audioCtx.createGain(); mute.gain.value = 0; asrc.connect(aproc); aproc.connect(mute); mute.connect(vision.audioCtx.destination);
      }
    }
  } catch { setStatus("畫面分享被取消或不支援"); visionLabel("off"); stopVisionTracks(); vision.mode = "off"; return; }
  // GPS 位置 + 羅盤方向（帶路導航用）
  vision.pos = null; vision.compass = null; vision.lastLocSent = 0;
  if (navigator.geolocation && current.id === "navigator") vision.geoWatch = navigator.geolocation.watchPosition(
    (pos) => { vision.pos = pos.coords; }, () => {}, { enableHighAccuracy: true, maximumAge: 5000 });
  vision.orientHandler = (e) => {
    if (e.webkitCompassHeading != null) vision.compass = e.webkitCompassHeading;
    else if (e.alpha != null) vision.compass = (360 - e.alpha) % 360;
  };
  if (typeof DeviceOrientationEvent !== "undefined" && DeviceOrientationEvent.requestPermission) DeviceOrientationEvent.requestPermission().catch(() => {});
  addEventListener("deviceorientationabsolute", vision.orientHandler);
  addEventListener("deviceorientation", vision.orientHandler);
  const cv = $("#vision-preview"); cv.style.display = mode === "audio" ? "none" : "";
  const draw = () => {
    const ctx2 = cv.getContext("2d");
    if (vision.screenVid) {
      cv.width = 1280; cv.height = 720;
      ctx2.drawImage(vision.screenVid, 0, 0, 1280, 720);
      if (vision.camVid) { ctx2.drawImage(vision.camVid, 1280 - 328, 720 - 248, 320, 240); ctx2.strokeStyle = "#fff"; ctx2.lineWidth = 4; ctx2.strokeRect(1280 - 328, 720 - 248, 320, 240); }
    } else if (vision.camVid) {
      cv.width = 1280; cv.height = 960;
      ctx2.drawImage(vision.camVid, 0, 0, 1280, 960);
    } else return;
    if (live && live.ws.readyState === 1 && !live.aiTurn && !live.sources.size && Date.now() - (live.lastTurnEnd || 0) > 1500) cv.toBlob(async (blob) => {
      if (!blob || !live || live.ws.readyState !== 1) return;
      const buf = new Uint8Array(await blob.arrayBuffer());
      let bin = ""; for (let i = 0; i < buf.length; i += 8192) bin += String.fromCharCode(...buf.subarray(i, i + 8192));
      live.ws.send(JSON.stringify({ realtimeInput: { video: { data: btoa(bin), mimeType: "image/jpeg" } } }));
    }, "image/jpeg", 0.85);
    if (live && live.ws.readyState === 1 && !live.aiTurn && current.id === "navigator" && vision.pos && Date.now() - vision.lastLocSent > 15000) {
      vision.lastLocSent = Date.now();
      const dirs = ["北", "東北", "東", "東南", "南", "西南", "西", "西北"];
      const head = vision.compass != null ? vision.compass : vision.pos.heading;
      const headTxt = head != null && !isNaN(head) ? `，面對${dirs[Math.round(head / 45) % 8]}方（${Math.round(head)}°）` : "";
      live.ws.send(JSON.stringify({ realtimeInput: { text: `（系統訊息：主角目前位置 緯度 ${vision.pos.latitude.toFixed(5)}、經度 ${vision.pos.longitude.toFixed(5)}${headTxt}）` } }));
    }
  };
  draw(); vision.timer = setInterval(draw, 3000);
  if (live && live.ws.readyState === 1) live.ws.send(JSON.stringify({ realtimeInput: { text: mode === "audio" ? "（系統訊息：主角只分享聲音，你聽得到聲音，但看不到任何畫面，不要說你看到畫面）" : "（系統訊息：主角開啟了畫面分享，你現在看得到即時畫面了。影片的旁白和聲音是背景，不要回應影片旁白、不要一直評論影片在播放，安靜陪主角看，主角問你才回答）" } }));
  setStatus(mode === "audio" ? "🔊 聲音分享中（AI 只聽得到聲音，看不到畫面）" : "👁️ 畫面分享中" + (vision.screen?.getAudioTracks().length ? "（含分頁音訊，AI 聽得到影片聲音）" : "") + "（通話時每三秒截圖一張給 AI，AI 講話時暫停送圖）");
}


