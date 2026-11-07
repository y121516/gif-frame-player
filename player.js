'use strict';
const byId = id => document.getElementById(id);
const canvas = document.querySelector('canvas');
const ctx = canvas.getContext('2d');
const seek = byId('seek');
const speed = byId('speed');
let decoder, current = 0, wanted = 0, total = 0, frameMs = 100;
let generation = 0, drawing = false, playing = false, timer, controller;
let remote, permissionOrigin;

function pause() {
  playing = false;
  clearTimeout(timer);
  byId('play').textContent = '再生';
}
function reset() {
  generation++;
  pause();
  controller?.abort();
  controller = new AbortController();
  decoder?.close();
  decoder = null;
  drawing = false;
  current = -1;
  wanted = total = 0;
  byId('controls').disabled = true;
  byId('grant').hidden = true;
  canvas.hidden = true;
  byId('empty').hidden = false;
  byId('controls').hidden = true;
  document.title = 'GIF コマ送りプレーヤー';
  byId('count').textContent = '— / — コマ';
  seek.max = seek.value = 1;
  byId('status').textContent = '読み込み中…';
  return generation;
}
function schedule() {
  clearTimeout(timer);
  if (!playing) return;
  timer = setTimeout(() => {
    if (current === total - 1 && !byId('loop').checked) return pause();
    requestFrame((current + 1) % total);
  }, frameMs / Number(speed.value));
}
async function requestFrame(index) {
  wanted = Math.max(0, Math.min(index, total - 1));
  if (drawing || !decoder) return;
  const run = generation;
  drawing = true;
  try {
    while (current !== wanted) {
      const target = wanted;
      const {image} = await decoder.decode({frameIndex: target});
      try {
        if (run !== generation) return;
        if (target !== wanted) continue;
        if (canvas.width !== image.displayWidth || canvas.height !== image.displayHeight) {
          canvas.width = image.displayWidth;
          canvas.height = image.displayHeight;
        }
        ctx.clearRect(0, 0, canvas.width, canvas.height);
        ctx.drawImage(image, 0, 0);
        frameMs = image.duration > 0 ? image.duration / 1000 : 100;
        current = target;
        seek.value = current + 1;
        byId('count').textContent = (current + 1) + ' / ' + total + ' コマ';
        byId('prev').disabled = current === 0;
        byId('next').disabled = current === total - 1;
        canvas.hidden = false;
        byId('controls').hidden = false;
        byId('empty').hidden = true;
      } finally { image.close(); }
    }
    schedule();
  } catch {
    if (run === generation) {
      pause();
      byId('status').textContent = 'このコマを読み込めません。GIF ファイルの破損を確認してください。';
    }
  } finally { if (run === generation) drawing = false; }
}
async function load(getBytes, name, fromWeb = false) {
  const run = reset();
  let received = false;
  try {
    const bytes = await getBytes(controller.signal);
    if (run !== generation) return;
    received = true;
    if (!/^GIF8[79]a$/.test(new TextDecoder().decode(bytes.slice(0, 6)))) throw Error('GIF 形式ではありません。');
    decoder = new ImageDecoder({data: bytes, type: 'image/gif', preferAnimation: true});
    await decoder.tracks.ready;
    if (run !== generation) return;
    total = decoder.tracks.selectedTrack.frameCount;
    if (!total) throw Error('表示できるコマがありません。');
    document.title = name + ' — GIF コマ送りプレーヤー';
    byId('status').textContent = total === 1 ? '静止 GIF（1 コマ）' : '';
    byId('controls').disabled = false;
    byId('play').disabled = seek.disabled = total === 1;
    seek.max = total;
    await requestFrame(0);
  } catch (e) {
    if (run !== generation) return;
    byId('status').textContent = received ? '読み込み失敗：' + e.message :
      '画像を取得できません。GIF を保存して「ファイルを開く」から選択できます。';
    if (!received && fromWeb && permissionOrigin) {
      const allowed = await chrome.permissions.contains({origins: [permissionOrigin]});
      if (run === generation) byId('grant').hidden = allowed;
    }
  }
}
function local(file) {
  if (file) load(() => file.arrayBuffer(), file.name);
}
function loadRemote() {
  load(async signal => {
    const response = await fetch(remote.href, {signal, credentials: 'omit', referrerPolicy: 'no-referrer'});
    if (!response.ok) throw Error('HTTP ' + response.status);
    return response.arrayBuffer();
  }, remote.protocol === 'data:' ? '埋め込み GIF' : remote.pathname.split('/').pop() || remote.hostname, true);
}
byId('grant').onclick = async () => {
  if (await chrome.permissions.request({origins: [permissionOrigin]})) loadRemote();
};
byId('open').onclick = () => byId('file').click();
byId('file').onchange = event => {
  local(event.target.files[0]);
  event.target.value = '';
};
document.addEventListener('dragover', event => event.preventDefault());
document.addEventListener('drop', event => {
  event.preventDefault();
  local(event.dataTransfer.files[0]);
});
function move(index) {
  pause();
  requestFrame(index);
}
function toggle() {
  if (playing) { pause(); wanted = current; return; }
  if (total < 2) return;
  playing = true;
  byId('play').textContent = '一時停止';
  if (current === total - 1) requestFrame(0);
  else schedule();
}
byId('prev').onclick = () => move(wanted - 1);
byId('next').onclick = () => move(wanted + 1);
seek.oninput = () => move(Number(seek.value) - 1);
byId('play').onclick = toggle;
speed.onchange = schedule;
document.addEventListener('keydown', event => {
  if (!total || event.altKey || event.metaKey || event.ctrlKey || event.target === speed) return;
  const targets = {ArrowLeft: wanted - 1, ArrowRight: wanted + 1, Home: 0, End: total - 1};
  if (Object.hasOwn(targets, event.key)) move(targets[event.key]);
  else if (event.code === 'Space' && !event.target.matches('button,input[type=checkbox]')) {
    if (!event.repeat) toggle();
  } else return;
  event.preventDefault();
});
if (location.hash.length > 1) {
  try {
    remote = new URL(decodeURIComponent(location.hash.slice(1)));
    if (['https:', 'http:'].includes(remote.protocol)) permissionOrigin = remote.protocol + '//' + remote.hostname + '/*';
    if (permissionOrigin || /^data:image\/gif[;,]/i.test(remote.href)) loadRemote();
  } catch { byId('status').textContent = '画像 URL を読み込めません。'; }
}
