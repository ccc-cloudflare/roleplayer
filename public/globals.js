const $ = (s) => document.querySelector(s);
const VISION_OPTS = [["off","不分享影音"],["cam","分享鏡頭"],["screen","分享螢幕"],["both","兩個都要"],["audio","分享聲音"]];
const closedEyeSvg = '<svg width="20" height="14" viewBox="0 0 24 16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M2 4 Q12 14 22 4"/><path d="M5 8 L4 12"/><path d="M12 10 L12 14"/><path d="M19 8 L20 12"/></svg>';
const camSvg = '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="3.5" fill="currentColor" stroke="none"/></svg>';
