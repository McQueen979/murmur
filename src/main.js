'use strict';

const {
  app,
  BrowserWindow,
  globalShortcut,
  ipcMain,
  screen,
  powerMonitor,
  shell,
} = require('electron');
const fs = require('fs');
const path = require('path');
const { pathToFileURL } = require('url');

/* ------------------------------------------------------------------ */
/* 常量                                                                 */
/* ------------------------------------------------------------------ */

const AUDIO_EXT = new Set([
  '.mp3', '.flac', '.m4a', '.aac', '.ogg', '.oga', '.opus', '.wav', '.webm',
]);

const APP_ICON = path.join(__dirname, '..', 'assets', 'murmur.ico');
const HOMEPAGE_URL = 'https://github.com/McQueen979/murmur';

const DEFAULT_CONFIG = {
  // 圆点外观（白色空心圆）
  dot: {
    size: 13,               // 空心圆外径(px)
    margin: 7,              // 圆点四周透明边距(px)，同时是窗口内可抓取区域
    color: '#ffffff',       // 描边颜色
    ringWidth: 1.5,         // 描边粗细(px)
    playingOpacity: 1,      // 播放中：完全显现
    pausedOpacity: 0.35,    // 暂停：线条半透明
  },
  volume: 0.35,
  loopMode: 'list',    // 'list' 顺序循环 | 'single' 单曲循环
  position: null,      // { x, y } 记住的小圆点位置
  playlist: [],        // 记住上次的播放列表(绝对路径)
  hotkeys: {
    toggle: 'F7',      // 播放 / 暂停（也是"老板键"：立刻停）
    topmost: 'F8',     // 重新置顶显示（Win+D 被隐藏后用）
    loop: 'F9',        // 单曲循环 / 顺序播放 切换
  },
};

/* ------------------------------------------------------------------ */
/* 配置读写（先备份、原子写入，绝不破坏已有文件内容）                      */
/* ------------------------------------------------------------------ */

let configPath = null;
let config = null;

// 自检模式用独立的配置目录，绝不碰你真实使用中的配置
if (process.env.MURMUR_PROFILE) {
  try {
    app.setPath('userData', path.resolve(process.env.MURMUR_PROFILE));
  } catch { /* ignore */ }
}
if (process.env.MURMUR_SELFTEST) {
  try {
    app.setPath('userData', path.join(app.getAppPath(), '.selftest-data'));
  } catch { /* ignore */ }
}

function deepMerge(base, extra) {
  if (Array.isArray(base)) return Array.isArray(extra) ? extra : base;
  if (base && typeof base === 'object') {
    const out = { ...base };
    if (extra && typeof extra === 'object') {
      for (const key of Object.keys(extra)) {
        out[key] = deepMerge(base[key], extra[key]);
      }
    }
    return out;
  }
  return extra === undefined ? base : extra;
}

function loadConfig() {
  configPath = path.join(app.getPath('userData'), 'config.json');
  let raw = null;
  try {
    raw = JSON.parse(fs.readFileSync(configPath, 'utf8'));
  } catch (err) {
    if (err && err.code !== 'ENOENT') {
      // 文件存在但读不出来：先备份一份坏的，再从默认值重建
      try {
        fs.copyFileSync(configPath, `${configPath}.broken-${Date.now()}`);
      } catch { /* 备份失败也不阻塞启动 */ }
      console.error('[murmur] 配置读取失败，已备份原文件:', err.message);
    }
  }
  config = deepMerge(DEFAULT_CONFIG, raw || {});
  if (migrateDotStyle()) saveConfig();
}

/** 旧版蓝色实心圆配置自动升级成白色空心圆（只改外观默认值，不动其它设置） */
function migrateDotStyle() {
  const dot = config.dot;
  let changed = false;
  if (dot.color === '#a8dcff' || dot.color === '#9fd8ff') {
    dot.color = DEFAULT_CONFIG.dot.color;
    changed = true;
  }
  if (dot.size === 12) {
    dot.size = DEFAULT_CONFIG.dot.size;
    changed = true;
  }
  if (dot.playingOpacity === 0.85) {
    dot.playingOpacity = DEFAULT_CONFIG.dot.playingOpacity;
    changed = true;
  }
  if (dot.pausedOpacity === 0.06) {
    dot.pausedOpacity = DEFAULT_CONFIG.dot.pausedOpacity;
    changed = true;
  }
  if (!Number.isFinite(dot.ringWidth)) {
    dot.ringWidth = DEFAULT_CONFIG.dot.ringWidth;
    changed = true;
  }
  return changed;
}

function saveConfig() {
  if (!configPath || !config) return;
  try {
    const tmp = `${configPath}.tmp`;
    fs.writeFileSync(tmp, JSON.stringify(config, null, 2), 'utf8');
    fs.renameSync(tmp, configPath);
  } catch (err) {
    console.error('[murmur] 配置保存失败:', err.message);
  }
}

/* ------------------------------------------------------------------ */
/* 命令行参数 / 播放列表                                                */
/* ------------------------------------------------------------------ */

/** 从 argv 中挑出真实存在的文件或文件夹（跳过 exe、app 目录、选项开关） */
function extractPaths(argv) {
  const out = [];
  const appPath = path.resolve(app.getAppPath());
  const exePath = path.resolve(process.execPath);
  for (const arg of argv || []) {
    if (!arg || arg.startsWith('-')) continue;
    let resolved;
    try {
      resolved = path.resolve(arg);
    } catch {
      continue;
    }
    if (resolved === appPath || resolved === exePath) continue;
    if (path.extname(resolved).toLowerCase() === '.exe') continue;
    try {
      if (fs.existsSync(resolved)) out.push(resolved);
    } catch { /* ignore */ }
  }
  return out;
}

function walkDir(dir, out, depth = 0) {
  if (depth > 8) return;
  let entries;
  try {
    entries = fs.readdirSync(dir, { withFileTypes: true });
  } catch {
    return;
  }
  for (const ent of entries) {
    const full = path.join(dir, ent.name);
    if (ent.isDirectory()) {
      if (!ent.name.startsWith('.')) walkDir(full, out, depth + 1);
    } else if (ent.isFile() && AUDIO_EXT.has(path.extname(ent.name).toLowerCase())) {
      out.push(full);
    }
  }
}

/** 展开成音频文件列表（文件夹递归扫描），自然排序、去重 */
function scanPaths(paths) {
  const files = [];
  for (const p of paths) {
    let stat;
    try {
      stat = fs.statSync(p);
    } catch {
      continue;
    }
    if (stat.isDirectory()) walkDir(p, files);
    else if (AUDIO_EXT.has(path.extname(p).toLowerCase())) files.push(p);
  }
  const seen = new Set();
  const unique = [];
  for (const f of files) {
    const key = f.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    unique.push(f);
  }
  unique.sort((a, b) =>
    path.basename(a).localeCompare(path.basename(b), undefined, { numeric: true, sensitivity: 'base' }));
  return unique;
}

/* ------------------------------------------------------------------ */
/* 窗口                                                                 */
/* ------------------------------------------------------------------ */

let win = null;
let lastState = { playing: false, index: 0, total: 0, title: '' };
let dragTimer = null;
let pendingRestore = null;
let selftestRan = false;

function windowSize() {
  const { size, margin } = config.dot;
  return Math.max(14, Math.round(size + margin * 2));
}

/** 上次位置仍落在某个屏幕内就用它，否则给一个右上偏下的默认位置 */
function initialPosition(size) {
  const saved = config.position;
  if (saved && Number.isFinite(saved.x) && Number.isFinite(saved.y)) {
    const visible = screen.getAllDisplays().some((d) => {
      const a = d.workArea;
      return saved.x + size > a.x && saved.x < a.x + a.width
        && saved.y + size > a.y && saved.y < a.y + a.height;
    });
    if (visible) return { x: Math.round(saved.x), y: Math.round(saved.y) };
  }
  const a = screen.getPrimaryDisplay().workArea;
  return { x: a.x + a.width - size - 32, y: a.y + Math.round(a.height * 0.62) };
}

function createWindow(overridePos) {
  const size = windowSize();
  const pos = (overridePos && Number.isFinite(overridePos.x) && Number.isFinite(overridePos.y))
    ? { x: Math.round(overridePos.x), y: Math.round(overridePos.y) }
    : initialPosition(size);

  win = new BrowserWindow({
    width: size,
    height: size,
    x: pos.x,
    y: pos.y,
    show: false,
    frame: false,
    transparent: true,
    backgroundColor: '#00000000',
    hasShadow: false,
    resizable: false,
    minimizable: false,
    maximizable: false,
    fullscreenable: false,
    skipTaskbar: true,      // 不进任务栏
    alwaysOnTop: true,      // 永远浮在最前
    focusable: false,       // 点击也不会抢走你当前窗口的焦点
    acceptFirstMouse: true,
    type: 'toolbar',        // Windows: WS_EX_TOOLWINDOW → 不进 Alt+Tab / 任务视图
    icon: APP_ICON,
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
      backgroundThrottling: false,
      spellcheck: false,
    },
  });

  win.setAlwaysOnTop(true, 'screen-saver');
  win.setSkipTaskbar(true);
  // 不创建 Tray —— 托盘区完全没有它
  win.loadFile(path.join(__dirname, 'renderer', 'index.html'));

  win.once('ready-to-show', () => {
    win.setBounds({ x: pos.x, y: pos.y, width: size, height: size });
    win.showInactive();
    win.setAlwaysOnTop(true, 'screen-saver');
    if (process.env.MURMUR_DEBUG) {
      const b = win.getBounds();
      console.log(`RINGBOUNDS=${b.x},${b.y},${b.width},${b.height}`);
    }
  });
  win.on('closed', () => {
    win = null;
  });

  win.webContents.on('did-finish-load', () => {
    sendConfig();
    if (pendingRestore) {
      const restore = pendingRestore;
      pendingRestore = null;
      sendPlaylist({ autoplay: restore.autoplay, startIndex: restore.index });
    } else {
      sendPlaylist({ autoplay: false });
    }
    if (process.env.MURMUR_SELFTEST && !selftestRan) {
      selftestRan = true;
      runSelfTest();
    }
  });

  // 渲染进程崩了 / 卡死：先试着轻量自愈，不行就重建窗口
  win.webContents.on('render-process-gone', (_event, details) => {
    console.error('[murmur] 渲染进程退出:', JSON.stringify(details));
    scheduleRecover('render-process-gone');
  });
  win.webContents.on('unresponsive', () => {
    console.error('[murmur] 渲染进程无响应');
    scheduleRecover('unresponsive');
  });
}

function sendConfig() {
  if (!win) return;
  win.webContents.send('config', {
    dot: config.dot,
    volume: config.volume,
    loopMode: config.loopMode,
  });
}

/** 把当前播放列表交给渲染进程；autoplay=false 表示只装载不自动响 */
function sendPlaylist({ autoplay = false, replace = false, startIndex = 0 } = {}) {
  if (!win) return;
  const source = replace ? pendingList : (config.playlist || []);
  const list = source.filter((p) => {
    try {
      return fs.existsSync(p);
    } catch {
      return false;
    }
  });
  const urls = list.map((p) => pathToFileURL(p).href);
  win.webContents.send('playlist', { urls, autoplay, startIndex });
}

/* ------------------------------------------------------------------ */
/* 自愈：锁屏/显示器休眠后透明窗口会丢鼠标事件，音频管道也会变哑            */
/* ------------------------------------------------------------------ */

let recoverTimer = null;
let watchdog = null;

/** 轻量自愈：重新挂到置顶层、强制重绘，并让渲染进程重建音频管道 */
function selfHeal(reason, { withAudio = true } = {}) {
  if (!win || win.isDestroyed()) return;
  if (process.env.MURMUR_DEBUG) console.log('[murmur] selfHeal:', reason);
  try {
    win.setIgnoreMouseEvents(false);
    if (win.isMinimized()) win.restore();
    const bounds = win.getBounds();
    win.setAlwaysOnTop(false);
    win.setAlwaysOnTop(true, 'screen-saver');
    win.showInactive();
    win.moveTop();
    // 重新 setBounds 一次，迫使 Windows 重建分层窗口，找回鼠标事件
    win.setBounds({ x: bounds.x, y: bounds.y, width: bounds.width, height: bounds.height });
    win.webContents.setBackgroundThrottling(false);
  } catch (err) {
    console.error('[murmur] selfHeal 异常:', err.message);
  }
  if (withAudio && win && !win.isDestroyed()) win.webContents.send('cmd', 'recover');
}

/** 重量自愈：重建圆环窗口，保留位置、当前曲目与播放状态 */
function hardRecover(reason) {
  const restore = { index: lastState.index || 0, autoplay: !!lastState.playing };
  console.error('[murmur] hardRecover:', reason, JSON.stringify(restore));
  const old = win && !win.isDestroyed() ? win : null;
  const bounds = old ? old.getBounds() : null;
  pendingRestore = restore;
  // 先建新窗口，再销毁旧的：避免出现「零窗口」触发 window-all-closed 把程序退掉
  win = null;
  createWindow(bounds);
  if (old) {
    try {
      old.removeAllListeners();
      old.destroy();
    } catch { /* ignore */ }
  }
}

function pingRenderer(timeoutMs) {
  return new Promise((resolve) => {
    if (!win || win.isDestroyed()) {
      resolve(false);
      return;
    }
    let settled = false;
    const timer = setTimeout(() => {
      if (settled) return;
      settled = true;
      resolve(false);
    }, timeoutMs);
    win.webContents.executeJavaScript('1').then(() => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      resolve(true);
    }).catch(() => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      resolve(false);
    });
  });
}

/** 接到异常信号后稍等一下：能 ping 通就轻量自愈，否则重建窗口 */
function scheduleRecover(reason) {
  if (recoverTimer) return;
  recoverTimer = setTimeout(async () => {
    recoverTimer = null;
    if (!win || win.isDestroyed()) return;
    const alive = await pingRenderer(1500);
    if (alive) selfHeal(reason);
    else hardRecover(reason);
  }, 1200);
}

/** 看门狗：定时确认渲染进程还活着，必要时自动救回来 */
function startWatchdog() {
  if (watchdog) return;
  watchdog = setInterval(async () => {
    if (!win || win.isDestroyed()) return;
    const alive = await pingRenderer(4000);
    if (!alive) scheduleRecover('watchdog');
  }, 30000);
}

function bringToFront() {
  if (!win) return;
  if (win.isMinimized()) win.restore();
  win.showInactive();
  win.setAlwaysOnTop(true, 'screen-saver');
  win.moveTop();
}

function togglePlayback() {
  if (!win) return;
  bringToFront(); // 顺便让它存在感更强一点点，不影响焦点
  win.webContents.send('cmd', 'toggle');
}

function toggleLoop() {
  config.loopMode = config.loopMode === 'single' ? 'list' : 'single';
  saveConfig();
  if (process.env.MURMUR_DEBUG) {
    console.log('[loop]', config.loopMode);
  }
  if (win) win.webContents.send('cmd', 'loop-mode', config.loopMode);
}

/* ------------------------------------------------------------------ */
/* 右键小菜单（自绘，透明底白字，和设置窗口同一套样子）                     */
/* ------------------------------------------------------------------ */

let menuWin = null;
let menuVisible = false;
let menuBlurArmed = false;

const MENU_WIDTH = 84;
const MENU_ITEM_HEIGHT = 26;
const MENU_PADDING = 6;
const MENU_ITEMS = 4;

function menuHeight() {
  return MENU_ITEMS * MENU_ITEM_HEIGHT + MENU_PADDING * 2;
}

/** 紧贴圆环放（优先左侧，放不下就右侧），并夹在屏幕内 */
function placeNearRing(width, height, alignTop = true) {
  const ring = win ? win.getBounds() : screen.getPrimaryDisplay().workArea;
  const area = screen.getDisplayMatching(ring).workArea;
  let x = ring.x - width - 8;
  if (x < area.x) x = ring.x + ring.width + 8;
  if (x + width > area.x + area.width) x = area.x + area.width - width - 8;
  if (x < area.x) x = area.x + 8;

  let y = alignTop ? ring.y : ring.y + ring.height - height;
  if (y + height > area.y + area.height) y = area.y + area.height - height - 8;
  if (y < area.y) y = area.y + 8;
  return { x: Math.round(x), y: Math.round(y) };
}

function ensureMenuWin() {
  if (menuWin && !menuWin.isDestroyed()) return menuWin;
  const height = menuHeight();
  menuWin = new BrowserWindow({
    width: MENU_WIDTH,
    height,
    frame: false,
    transparent: true,
    backgroundColor: '#00000000',
    hasShadow: false,
    resizable: false,
    movable: false,
    minimizable: false,
    maximizable: false,
    fullscreenable: false,
    skipTaskbar: true,
    alwaysOnTop: true,
    show: false,
    type: 'toolbar',
    icon: APP_ICON,
    webPreferences: {
      preload: path.join(__dirname, 'preload-menu.js'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
      spellcheck: false,
    },
  });
  menuWin.setAlwaysOnTop(true, 'screen-saver');
  menuWin.loadFile(path.join(__dirname, 'renderer', 'menu.html'));
  menuWin.on('blur', () => {
    if (menuVisible && menuBlurArmed) hideMenu();
  });
  menuWin.on('closed', () => {
    menuWin = null;
    menuVisible = false;
  });
  return menuWin;
}

function hideMenu() {
  menuVisible = false;
  menuBlurArmed = false;
  if (menuWin && !menuWin.isDestroyed()) menuWin.hide();
}

function showMenu() {
  if (!win) return;
  if (menuVisible) {
    hideMenu();
    return;
  }
  const panel = ensureMenuWin();
  const height = menuHeight();
  const pos = placeNearRing(MENU_WIDTH, height, true);
  panel.setBounds({ x: pos.x, y: pos.y, width: MENU_WIDTH, height });
  menuVisible = true;
  menuBlurArmed = false;
  panel.show();
  panel.focus();
  // 等它真正拿到焦点后再启用"失焦即关"，否则可能刚弹出就被判失焦
  setTimeout(() => {
    if (menuVisible) menuBlurArmed = true;
  }, 250);
}

function runMenuAction(name) {
  if (process.env.MURMUR_DEBUG) console.log('[menu] action =', name);
  hideMenu();
  switch (name) {
    case 'settings':
      openSettings();
      break;
    case 'prev':
      if (win) win.webContents.send('cmd', 'prev');
      break;
    case 'next':
      if (win) win.webContents.send('cmd', 'next');
      break;
    case 'quit':
      app.quit();
      break;
    default:
      break;
  }
}

/* ------------------------------------------------------------------ */
/* 设置窗口（平时不存在，只在右键菜单里点开）                              */
/* ------------------------------------------------------------------ */

let settingsWin = null;

function openSettings() {
  if (settingsWin && !settingsWin.isDestroyed()) {
    settingsWin.show();
    settingsWin.focus();
    return;
  }
  // 先释放全局热键，否则按 F7 会被系统热键抢走、录不进输入框
  try {
    globalShortcut.unregisterAll();
  } catch { /* ignore */ }

  const width = 300;
  const height = 240;
  const pos = placeNearRing(width, height, false);

  settingsWin = new BrowserWindow({
    width,
    height,
    x: pos.x,
    y: pos.y,
    frame: false,
    transparent: true,
    backgroundColor: '#00000000',
    hasShadow: false,
    resizable: false,
    minimizable: false,
    maximizable: false,
    fullscreenable: false,
    skipTaskbar: true,
    show: false,
    title: 'murmur',
    type: 'toolbar',
    icon: APP_ICON,
    webPreferences: {
      preload: path.join(__dirname, 'preload-settings.js'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
      spellcheck: false,
    },
  });
  settingsWin.loadFile(path.join(__dirname, 'renderer', 'settings.html'));
  settingsWin.once('ready-to-show', () => settingsWin.show());
  settingsWin.webContents.on('render-process-gone', (_e, details) => {
    console.error('[murmur] 设置窗口渲染进程退出:', JSON.stringify(details));
  });
  if (process.env.MURMUR_DEBUG) {
    settingsWin.on('closed', () => console.log('[murmur] settings closed'));
  }
  settingsWin.on('closed', () => {
    settingsWin = null;
    registerHotkeys();
  });
}

/* ------------------------------------------------------------------ */
/* 热键                                                                 */
/* ------------------------------------------------------------------ */

/** 单字母 / 数字 / Shift+字母 会抢走正常输入，一律不许用 */
function riskyAccelerator(accel) {
  const parts = String(accel).split('+');
  const key = parts.pop() || '';
  if (!/^[A-Za-z0-9]$/.test(key)) return null;
  if (parts.length === 0) {
    return '单独一个字母或数字会让你打不出字，请加 Ctrl / Alt，或改用 F 键';
  }
  if (parts.length === 1 && parts[0] === 'Shift') {
    return 'Shift+字母 会导致打不出大写字母，请加 Ctrl / Alt，或改用 F 键';
  }
  return null;
}

function registerHotkeys() {
  try {
    globalShortcut.unregisterAll();
  } catch { /* ignore */ }
  const map = {
    toggle: togglePlayback,
    // F8 除了叫回圆环，也顺手做一次完整自愈：锁屏解锁后按它就是"一键修复"
    topmost: () => selfHeal('hotkey-topmost'),
    loop: toggleLoop,
  };
  for (const [name, action] of Object.entries(map)) {
    const accel = config.hotkeys[name];
    if (!accel) continue;
    let ok = false;
    try {
      ok = globalShortcut.register(accel, action);
    } catch (err) {
      console.error(`[murmur] 热键 ${accel} 注册异常:`, err.message);
    }
    if (!ok) {
      console.error(`[murmur] 热键 ${accel} 被其他程序占用，注册失败`);
    }
  }
}

/* ------------------------------------------------------------------ */
/* 单实例：第二次启动时把带过来的文件交给已在运行的实例                       */
/* ------------------------------------------------------------------ */

let pendingList = [];

// 允许无用户手势自动播放（拖文件进来就该马上响）
app.commandLine.appendSwitch('autoplay-policy', 'no-user-gesture-required');
// 关掉系统媒体控制/媒体键处理：Windows 不会弹出媒体浮层、托盘区也无任何信息
app.commandLine.appendSwitch('disable-features', 'HardwareMediaKeyHandling,MediaSessionService,GlobalMediaControls');

const gotLock = app.requestSingleInstanceLock();
if (!gotLock) {
  app.quit();
} else {
  app.on('second-instance', (_event, argv) => {
    const paths = extractPaths(argv);
    if (paths.length) {
      applyPaths(paths);
      bringToFront();
    } else {
      bringToFront();
    }
  });

  app.whenReady().then(() => {
    loadConfig();
    // 允许无用户手势自动播放
    createWindow();
    registerHotkeys();
    startWatchdog();

    // 息屏→解锁、系统休眠→唤醒：透明置顶窗口会丢鼠标事件，音频管道也会变哑
    powerMonitor.on('unlock-screen', () => selfHeal('unlock-screen'));
    powerMonitor.on('resume', () => selfHeal('resume'));
    // 显示器分辨率/缩放变化：只修窗口，不打断音频
    screen.on('display-metrics-changed', () => selfHeal('display-metrics-changed', { withAudio: false }));

    const paths = extractPaths(process.argv.slice(1));
    if (paths.length) applyPaths(paths);
  });
}

/** 用新拖入的文件/文件夹替换当前播放列表并立刻播放 */
function applyPaths(paths) {
  const files = scanPaths(paths);
  if (!files.length) {
    console.error('[murmur] 没有找到可播放的音频文件:', paths.join(', '));
    return;
  }
  config.playlist = files;
  saveConfig();
  pendingList = files;
  if (win) {
    if (win.webContents.isLoading()) {
      win.webContents.once('did-finish-load', () => {
        sendConfig();
        sendPlaylist({ autoplay: true, replace: true });
      });
    } else {
      sendConfig();
      sendPlaylist({ autoplay: true, replace: true });
    }
  }
}

ipcMain.on('playlist-changed', (_e, list) => {
  if (Array.isArray(list) && list.every((p) => typeof p === 'string') && list.length) {
    config.playlist = list;
    saveConfig();
  }
});

ipcMain.on('state', (_e, state) => {  if (!state || typeof state !== 'object') return;
  lastState = {
    playing: !!state.playing,
    index: Number(state.index) || 0,
    total: Number(state.total) || 0,
    title: typeof state.title === 'string' ? state.title : '',
  };
  if (process.env.MURMUR_DEBUG) {
    console.log('[state]', JSON.stringify({ ...lastState, loopMode: config.loopMode }));
  }
});

ipcMain.on('diag', (_event, message) => {
  if (process.env.MURMUR_DEBUG) console.log('[diag]', message);
});

ipcMain.on('show-menu', showMenu);

ipcMain.on('menu:action', (_event, name) => runMenuAction(name));
ipcMain.on('menu:close', hideMenu);

ipcMain.handle('settings:get', () => ({
  hotkeys: { ...config.hotkeys },
  volume: config.volume,
  defaults: { ...DEFAULT_CONFIG.hotkeys },
  defaultVolume: DEFAULT_CONFIG.volume,
}));

ipcMain.handle('settings:save', (_event, payload) => {
  if (!payload || typeof payload !== 'object') return { ok: false, error: '参数错误' };
  const names = ['toggle', 'topmost', 'loop'];
  const next = {};
  for (const name of names) {
    const value = payload.hotkeys ? payload.hotkeys[name] : null;
    if (typeof value !== 'string' || !value.trim()) {
      return { ok: false, error: '快捷键不能为空' };
    }
    next[name] = value.trim();
    const risky = riskyAccelerator(next[name]);
    if (risky) return { ok: false, error: risky };
  }
  const lowered = Object.values(next).map((v) => v.toLowerCase());
  if (new Set(lowered).size !== lowered.length) {
    return { ok: false, error: '三个快捷键不能重复' };
  }

  // 先试注册，确认没被其他程序占用
  try {
    globalShortcut.unregisterAll();
  } catch { /* ignore */ }
  const failed = [];
  for (const name of names) {
    let ok = false;
    try {
      ok = globalShortcut.register(next[name], () => {});
    } catch {
      ok = false;
    }
    if (!ok) failed.push(next[name]);
  }
  try {
    globalShortcut.unregisterAll();
  } catch { /* ignore */ }
  if (failed.length) {
    return { ok: false, error: `无法注册 ${failed.join(' / ')}，可能被其他程序占用` };
  }

  let volume = Number(payload.volume);
  if (!Number.isFinite(volume)) volume = config.volume;
  volume = Math.min(1, Math.max(0, volume));

  config.hotkeys = next;
  config.volume = volume;
  saveConfig();
  registerHotkeys();
  sendConfig();
  return { ok: true };
});

ipcMain.handle('settings:open-home', () => shell.openExternal(HOMEPAGE_URL));

ipcMain.on('settings:close', () => {
  if (settingsWin && !settingsWin.isDestroyed()) settingsWin.close();
});

ipcMain.on('drag:start', () => {
  if (!win) return;
  const start = screen.getCursorScreenPoint();
  const bounds = win.getBounds();
  const dx = start.x - bounds.x;
  const dy = start.y - bounds.y;
  if (dragTimer) clearInterval(dragTimer);
  dragTimer = setInterval(() => {
    if (!win) return;
    const cursor = screen.getCursorScreenPoint();
    const size = windowSize();
    // 夹到光标所在显示器的工作区内，防止拖丢
    const display = screen.getDisplayNearestPoint(cursor);
    const a = display.workArea;
    const x = Math.min(Math.max(cursor.x - dx, a.x), a.x + a.width - size);
    const y = Math.min(Math.max(cursor.y - dy, a.y), a.y + a.height - size);
    win.setPosition(Math.round(x), Math.round(y));
  }, 8);
});

ipcMain.on('drag:end', () => {
  if (dragTimer) {
    clearInterval(dragTimer);
    dragTimer = null;
  }
  if (!win) return;
  const b = win.getBounds();
  config.position = { x: b.x, y: b.y };
  saveConfig();
});

/* ------------------------------------------------------------------ */
/* 自检（仅开发用，正常启动不走这里）                                     */
/* ------------------------------------------------------------------ */

async function runSelfTest() {
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  try {
    await sleep(600);
    const testAudio = process.env.MURMUR_TEST_AUDIO;
    if (testAudio) {
      applyPaths([testAudio]);
      await sleep(1500);
      console.log('[selftest] state =', JSON.stringify(lastState));
    }
    const b = win.getBounds();
    console.log('[selftest] bounds =', JSON.stringify(b));
    console.log('[selftest] contentBounds =', JSON.stringify(win.getContentBounds()));
    console.log('[selftest] alwaysOnTop =', win.isAlwaysOnTop());
    console.log('[selftest] visible =', win.isVisible());
    console.log('[selftest] focusable =', win.isFocusable());
    console.log('[selftest] hotkeys =', JSON.stringify({
      toggle: globalShortcut.isRegistered(config.hotkeys.toggle),
      topmost: globalShortcut.isRegistered(config.hotkeys.topmost),
      loop: globalShortcut.isRegistered(config.hotkeys.loop),
    }));
    win.webContents.send('cmd', 'debug-force', 'playing');
    await sleep(400);
    fs.writeFileSync(path.join(app.getAppPath(), 'selftest-playing.png'), (await win.capturePage()).toPNG());
    win.webContents.send('cmd', 'debug-force', 'paused');
    await sleep(400);
    fs.writeFileSync(path.join(app.getAppPath(), 'selftest-paused.png'), (await win.capturePage()).toPNG());

    if (process.env.MURMUR_TEST_MENU) {
      showMenu();
      await sleep(900);
      if (menuWin && !menuWin.isDestroyed()) {
        fs.writeFileSync(path.join(app.getAppPath(), 'selftest-menu.png'), (await menuWin.capturePage()).toPNG());
        console.log('[selftest] menuBounds =', JSON.stringify(menuWin.getBounds()));
        hideMenu();
        await sleep(200);
      }
    }

    if (process.env.MURMUR_TEST_SETTINGS) {
      openSettings();
      await sleep(1500);      if (settingsWin && !settingsWin.isDestroyed()) {
        fs.writeFileSync(path.join(app.getAppPath(), 'selftest-settings.png'), (await settingsWin.capturePage()).toPNG());
        const capture = await settingsWin.webContents.executeJavaScript(`
          (() => {
            const out = {};
            const toggleBtn = document.getElementById('key-toggle');
            const loopBtn = document.getElementById('key-loop');
            toggleBtn.click();
            window.dispatchEvent(new KeyboardEvent('keydown', { key: 'F11', bubbles: true, cancelable: true }));
            out.recorded = toggleBtn.textContent;
            loopBtn.click();
            window.dispatchEvent(new KeyboardEvent('keydown', { key: 'F8', bubbles: true, cancelable: true }));
            out.duplicateShown = loopBtn.textContent;
            out.duplicateMsg = document.getElementById('msg').textContent;
            window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true }));
            out.afterEsc = loopBtn.textContent;
            document.getElementById('reset').click();
            out.afterReset = toggleBtn.textContent + ' / ' + loopBtn.textContent;
            return out;
          })()
        `);
        console.log('[selftest] capture =', JSON.stringify(capture));
        const result = await settingsWin.webContents.executeJavaScript(`
          (async () => {
            const before = await window.murmurSettings.get();
            const bad = await window.murmurSettings.save({ hotkeys: { toggle: 'A', topmost: 'F8', loop: 'F9' }, volume: 0.5 });
            const ok = await window.murmurSettings.save({ hotkeys: { toggle: 'Ctrl+Alt+P', topmost: 'F8', loop: 'F10' }, volume: 0.6 });
            const after = await window.murmurSettings.get();
            return { before, bad, ok, after };
          })()
        `);
        console.log('[selftest] settings =', JSON.stringify(result));
        console.log('[selftest] registered =', JSON.stringify({
          ctrlAltP: globalShortcut.isRegistered('Ctrl+Alt+P'),
          F10: globalShortcut.isRegistered('F10'),
          F9: globalShortcut.isRegistered('F9'),
        }));
        settingsWin.close();
        await sleep(400);
      }
    }
    if (process.env.MURMUR_TEST_RECOVER) {
      const lines = [];
      lines.push(`before=${JSON.stringify(lastState)}`);
      selfHeal('selftest-unlock');
      await sleep(1800);
      lines.push(`afterSelfHeal=${JSON.stringify(lastState)}`);
      hardRecover('selftest-hard');
      await sleep(3500);
      lines.push(`afterHardRecover=${JSON.stringify(lastState)} win=${win ? 'alive' : 'null'}`);
      fs.writeFileSync(path.join(app.getAppPath(), 'selftest-recover.txt'), lines.join('\n'), 'utf8');
      console.log(lines.join('\n'));
    }
    console.log('[selftest] done');
  } catch (err) {    console.error('[selftest] failed:', err);
  } finally {
    app.quit();
  }
}

/* ------------------------------------------------------------------ */
/* 生命周期                                                             */
/* ------------------------------------------------------------------ */

app.on('will-quit', () => {
  if (dragTimer) clearInterval(dragTimer);
  globalShortcut.unregisterAll();
});

app.on('window-all-closed', () => {
  // 延迟确认：重建窗口时旧窗口会先被关掉，别把程序一并退掉
  setTimeout(() => {
    if (!win || win.isDestroyed()) app.quit();
  }, 500);
});
