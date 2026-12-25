'use strict';

const NAMES = ['toggle', 'topmost', 'loop'];
const btn = {
  toggle: document.getElementById('key-toggle'),
  topmost: document.getElementById('key-topmost'),
  loop: document.getElementById('key-loop'),
};
const volumeInput = document.getElementById('volume');
const volumeValue = document.getElementById('volume-value');
const msg = document.getElementById('msg');

let current = { toggle: 'F7', topmost: 'F8', loop: 'F9' };
let defaults = { toggle: 'F7', topmost: 'F8', loop: 'F9' };
let defaultVolume = 0.35;
let capturing = null;

/* ------------------------------------------------------------------ */
/* 初始化                                                               */
/* ------------------------------------------------------------------ */

function paintAll() {
  for (const name of NAMES) {
    btn[name].textContent = current[name];
    btn[name].classList.remove('capturing');
  }
}

function showMessage(text) {
  msg.textContent = text || '';
}

(async () => {
  const data = await window.murmurSettings.get();
  if (data) {
    current = { ...data.hotkeys };
    defaults = { ...data.defaults };
    defaultVolume = Number.isFinite(data.defaultVolume) ? data.defaultVolume : 0.35;
    const percent = Math.round((Number(data.volume) || defaultVolume) * 100);
    volumeInput.value = String(percent);
    volumeValue.textContent = `${percent}%`;
  }
  paintAll();
})();

/* ------------------------------------------------------------------ */
/* 快捷键录制                                                           */
/* ------------------------------------------------------------------ */

const KEY_MAP = {
  ' ': 'Space',
  Tab: 'Tab',
  Backspace: 'Backspace',
  Delete: 'Delete',
  Insert: 'Insert',
  Home: 'Home',
  End: 'End',
  PageUp: 'PageUp',
  PageDown: 'PageDown',
  Enter: 'Return',
  ArrowUp: 'Up',
  ArrowDown: 'Down',
  ArrowLeft: 'Left',
  ArrowRight: 'Right',
  PrintScreen: 'PrintScreen',
};

const MODIFIER_KEYS = new Set(['Control', 'Alt', 'Shift', 'Meta', 'CapsLock']);

function toAccelerator(event) {
  const mods = [];
  if (event.ctrlKey) mods.push('Ctrl');
  if (event.altKey) mods.push('Alt');
  if (event.shiftKey) mods.push('Shift');
  if (event.metaKey) mods.push('Super');

  let key = event.key;
  if (MODIFIER_KEYS.has(key)) return null;

  if (Object.prototype.hasOwnProperty.call(KEY_MAP, key)) {
    key = KEY_MAP[key];
  } else if (/^F([1-9]|1[0-9]|2[0-4])$/.test(key)) {
    // F1 - F24 原样
  } else if (/^[a-zA-Z0-9]$/.test(key)) {
    key = key.toUpperCase();
  } else if (key.length === 1) {
    return null;
  }
  return mods.concat(key).join('+');
}

/** 单字母 / 数字 / Shift+字母 会抢掉正常输入，直接拦下 */
function riskyReason(accel) {
  const parts = accel.split('+');
  const key = parts.pop();
  if (!/^[A-Z0-9]$/.test(key)) return null;
  if (parts.length === 0) {
    return '单独一个字母或数字会让你打不出字，请加 Ctrl / Alt，或改用 F 键';
  }
  if (parts.length === 1 && parts[0] === 'Shift') {
    return 'Shift+字母 会导致打不出大写字母，请加 Ctrl / Alt，或改用 F 键';
  }
  return null;
}

function startCapture(name) {
  capturing = name;
  showMessage('');
  for (const n of NAMES) btn[n].classList.toggle('capturing', n === name);
  btn[name].textContent = '按下按键…';
}

function endCapture() {
  if (!capturing) return;
  const name = capturing;
  capturing = null;
  btn[name].classList.remove('capturing');
  btn[name].textContent = current[name];
}

window.addEventListener('keydown', (event) => {
  if (event.key === 'Escape') {
    event.preventDefault();
    event.stopPropagation();
    if (capturing) endCapture();
    else window.murmurSettings.close();
    return;
  }
  if (!capturing) return;
  event.preventDefault();
  event.stopPropagation();

  if (event.ctrlKey && event.key === 'Tab') return; // 留给窗口切换

  const accel = toAccelerator(event);
  if (!accel) return;

  const risky = riskyReason(accel);
  if (risky) {
    showMessage(risky);
    return;
  }
  const duplicated = NAMES.some((n) => n !== capturing && current[n].toLowerCase() === accel.toLowerCase());
  if (duplicated) {
    showMessage('这个键已经用于其他功能了');
    return;
  }

  current[capturing] = accel;
  showMessage('');
  endCapture();
}, true);

for (const name of NAMES) {
  btn[name].addEventListener('click', () => {
    if (capturing === name) {
      endCapture();
      return;
    }
    startCapture(name);
  });
}

/* ------------------------------------------------------------------ */
/* 音量                                                                 */
/* ------------------------------------------------------------------ */

volumeInput.addEventListener('input', () => {
  volumeValue.textContent = `${volumeInput.value}%`;
});

/* ------------------------------------------------------------------ */
/* 重置 / 保存                                                          */
/* ------------------------------------------------------------------ */

document.getElementById('reset').addEventListener('click', () => {
  current = { ...defaults };
  const percent = Math.round(defaultVolume * 100);
  volumeInput.value = String(percent);
  volumeValue.textContent = `${percent}%`;
  showMessage('');
  paintAll();
});

document.getElementById('save').addEventListener('click', async () => {
  if (capturing) endCapture();
  const result = await window.murmurSettings.save({
    hotkeys: current,
    volume: Number(volumeInput.value) / 100,
  });
  if (result && result.ok) {
    window.murmurSettings.close();
  } else {
    showMessage((result && result.error) || '保存失败');
  }
});

document.getElementById('close').addEventListener('click', () => {
  window.murmurSettings.close();
});

document.getElementById('home-link').addEventListener('click', (event) => {
  event.preventDefault();
  window.murmurSettings.openHome();
});
