'use strict';
const viewer = byId('viewer');
const controls = byId('controls');
const full = byId('full');
let hideTimer;
function wake() {
  viewer.setAttribute('data-awake', '');
  clearTimeout(hideTimer);
  hideTimer = setTimeout(() => {
    if (!controls.matches(':hover') && !controls.matches(':active')) viewer.removeAttribute('data-awake');
  }, 1700);
}
viewer.addEventListener('pointermove', wake);
viewer.addEventListener('pointerdown', wake);
viewer.addEventListener('pointerleave', () => viewer.removeAttribute('data-awake'));
controls.addEventListener('pointerleave', wake);
document.addEventListener('keydown', event => {
  if (!event.altKey && !event.ctrlKey && !event.metaKey && event.key.toLowerCase() === 'f' && !event.repeat && !canvas.hidden) {
    event.preventDefault();
    toggleFullscreen();
  }
});
async function toggleFullscreen() {
  try {
    if (document.fullscreenElement) await document.exitFullscreen();
    else await viewer.requestFullscreen();
  } catch {
    byId('status').textContent = '全画面に切り替えられませんでした。';
  }
}
document.addEventListener('fullscreenchange', () => {
  const active = Boolean(document.fullscreenElement);
  full.textContent = active ? '全画面解除' : '全画面';
  full.title = active ? '全画面解除（F / Esc）' : '全画面（F）';
  full.setAttribute('aria-pressed', String(active));
  wake();
});
full.onclick = toggleFullscreen;
canvas.ondblclick = toggleFullscreen;
byId('another').onclick = () => byId('file').click();
