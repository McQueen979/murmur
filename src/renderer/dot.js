'use strict';

const body = document.body;
const dot = document.getElementById('dot');

let tracks = [];          // file:// URL 列表
let index = 0;
let loopMode = 'list';    // 'list' | 'single'
let errorStreak = 0;
let volumeLevel = 0.35;

/**
 * 媒体元素做成可随时重建的：
 * 锁屏 / 息屏 / 音频设备被重新枚举之后，旧的 <audio> 会一直哑掉，
 * 重建一个才能重新拿到设备。
 */
let audio = null;

function makeAudio() {
  const element = new Audio();
  element.preload = 'auto';
  element.volume = volumeLevel;
  const guard = (handler) => () => {
    if (element !== audio) return;
    handler();
  };
  element.addEventListener('playing', guard(() => {
    errorStreak = 0;
    render();
  }));
  element.addEventListener('pause', guard(() => render()));
  element.addEventListener('play', guard(() => render()));
  element.addEventListener('ended', guard(() => {
    if (!tracks.length) return;
    if (loopMode === 'single') {
      element.currentTime = 0;
      element.play().catch(() => handleFailure());
    } else {
      next(true);
    }
  }));
  element.addEventListener('error', guard(() => {
    if (!tracks.length) return;
    handleFailure();
  }));
  return element;
}

audio = makeAudio();

/* ------------------------------------------------------------------ */
/* 状态同步                                                             */
/* ------------------------------------------------------------------ */

function render() {
  const playing = !audio.paused && !audio.ended && tracks.length > 0;
  body.classList.toggle('playing', playing);
  body.classList.toggle('paused', !playing);
  reportState(playing);
}

let stateTimer = null;
let pendingPlaying = false;

function reportState(playing) {
  pendingPlaying = playing;
  if (stateTimer) return;
  stateTimer = setTimeout(() => {
    stateTimer = null;
    const value = pendingPlaying;
    const url = tracks[index] || '';
    let title = '';
    try {
      title = decodeURIComponent(url.split('/').pop() || '');
    } catch {
      title = url.split('/').pop() || '';
    }
    window.murmur.send('state', {
      playing: !!value,
      index,
      total: tracks.length,
      title,
    });
  }, 30);
}

function flash(ms = 700) {
  body.classList.add('flash');
  clearTimeout(flash.timer);
  flash.timer = setTimeout(() => body.classList.remove('flash'), ms);
}

/* ------------------------------------------------------------------ */
/* 播放                                                                 */
/* ------------------------------------------------------------------ */

function diag(message) {
  try {
    window.murmur.send('diag', String(message));
  } catch { /* ignore */ }
}

function load(i, autoplay) {
  if (!tracks.length) return;
  index = ((i % tracks.length) + tracks.length) % tracks.length;
  audio.src = tracks[index];
  render();
  if (autoplay) {
    audio.play().then(() => diag(`play-ok #${index}`)).catch((err) => {
      diag(`play-fail #${index} ${err && err.name} ${err && err.message}`);
      handleFailure();
    });
  }
}

function handleFailure() {
  errorStreak += 1;
  diag(`handleFailure streak=${errorStreak} index=${index} total=${tracks.length}`);
  // 连续挂掉几首就停下并提示，不默默把整个歌单跳一遍
  const limit = Math.min(3, Math.max(1, tracks.length));
  if (errorStreak >= limit) {
    errorStreak = 0;
    audio.pause();
    render();
    flash(400);
    return;
  }
  load(index + 1, true);
}

function next(autoplay = true) {
  if (!tracks.length) return;
  errorStreak = 0;
  load(index + 1, autoplay);
}

function prev(autoplay = true) {
  if (!tracks.length) return;
  errorStreak = 0;
  load(index - 1, autoplay);
}

function toggle() {
  if (!tracks.length) {
    flash(400);
    return;
  }
  if (audio.paused) {
    if (!audio.currentSrc) load(index, true);
    else audio.play().catch(() => handleFailure());
  } else {
    audio.pause();
  }
}

/** 重建媒体管道：锁屏唤醒后音频设备可能换过，旧元素会一直没声 */
function rebuildAudio(autoplay) {
  const old = audio;
  const keepIndex = index;
  try {
    old.pause();
    old.removeAttribute('src');
    old.load();
  } catch { /* ignore */ }
  audio = makeAudio();
  diag(`rebuildAudio autoplay=${autoplay} index=${keepIndex}`);
  if (tracks.length) load(keepIndex, autoplay);
  else render();
}

/* ------------------------------------------------------------------ */
/* 主进程来的指令                                                        */
/* ------------------------------------------------------------------ */

window.murmur.on('config', (cfg) => {
  if (!cfg) return;
  const d = cfg.dot || {};
  const root = document.documentElement.style;
  if (Number.isFinite(d.size)) root.setProperty('--dot-size', `${d.size}px`);
  if (typeof d.color === 'string') root.setProperty('--ring-color', d.color);
  if (Number.isFinite(d.ringWidth)) root.setProperty('--ring-width', `${d.ringWidth}px`);
  if (Number.isFinite(d.playingOpacity)) root.setProperty('--opacity-playing', String(d.playingOpacity));
  if (Number.isFinite(d.pausedOpacity)) root.setProperty('--opacity-paused', String(d.pausedOpacity));
  if (Number.isFinite(cfg.volume)) {
    volumeLevel = Math.min(1, Math.max(0, cfg.volume));
    audio.volume = volumeLevel;
  }
  if (cfg.loopMode === 'single' || cfg.loopMode === 'list') loopMode = cfg.loopMode;
});

window.murmur.on('playlist', (payload) => {
  if (!payload || !Array.isArray(payload.urls)) return;
  const changed = payload.urls.join('\u0000') !== tracks.join('\u0000');
  tracks = payload.urls.slice();
  errorStreak = 0;
  if (!tracks.length) {
    audio.removeAttribute('src');
    audio.load();
    index = 0;
    render();
    return;
  }
  const startIndex = Number.isInteger(payload.startIndex) ? payload.startIndex : 0;
  if (changed) index = Math.min(Math.max(0, startIndex), tracks.length - 1);
  load(index, !!payload.autoplay);
  if (payload.autoplay) flash();
});

window.murmur.on('cmd', (name, arg) => {
  switch (name) {
    case 'toggle':
      toggle();
      break;
    case 'loop-mode':
      if (arg === 'single' || arg === 'list') loopMode = arg;
      flash();
      break;
    case 'next':
      next(!audio.paused);
      break;
    case 'prev':
      prev(!audio.paused);
      break;
    case 'recover': {
      // 锁屏/息屏唤醒后由主进程叫醒：重建媒体管道，保持原来是否在播
      const wasPlaying = !audio.paused;
      rebuildAudio(wasPlaying);
      break;
    }
    case 'debug-force':
      body.classList.toggle('playing', arg === 'playing');
      break;
    default:
      break;
  }
});

/* ------------------------------------------------------------------ */
/* 拖动 / 点击                                                          */
/* ------------------------------------------------------------------ */

let dragging = false;
let moved = false;
let origin = null;

dot.addEventListener('pointerdown', (event) => {
  if (event.button !== 0) return;
  dragging = true;
  moved = false;
  origin = { x: event.screenX, y: event.screenY };
  body.classList.add('dragging');
  try {
    dot.setPointerCapture(event.pointerId);
  } catch { /* ignore */ }
  window.murmur.send('drag:start');
});

dot.addEventListener('pointermove', (event) => {
  if (!dragging || !origin) return;
  if (Math.abs(event.screenX - origin.x) > 2 || Math.abs(event.screenY - origin.y) > 2) {
    moved = true;
  }
});

function endDrag(event) {
  if (!dragging) return;
  dragging = false;
  body.classList.remove('dragging');
  try {
    dot.releasePointerCapture(event.pointerId);
  } catch { /* ignore */ }
  window.murmur.send('drag:end');
  if (!moved) toggle();
  origin = null;
}

dot.addEventListener('pointerup', endDrag);
dot.addEventListener('pointercancel', endDrag);

/* 右键菜单（退出入口） */
window.addEventListener('contextmenu', (event) => {
  event.preventDefault();
  window.murmur.send('show-menu');
});

/* 初始化 */
body.classList.add('paused');
render();
