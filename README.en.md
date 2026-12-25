<p align="center">
  <img src="assets/murmur-icon.svg" alt="murmur" width="88" height="88" />
</p>

<div align="center">

# murmur

**Faint sounds drift in and linger** — A minimalist hidden music player for discreet listening, with no trace left behind.

[![version](https://img.shields.io/badge/version-0.1.0-success)](https://github.com/McQueen979/murmur/releases)
[![Electron](https://img.shields.io/badge/Electron-45-47848F?logo=electron&logoColor=white)](https://www.electronjs.org/)
[![platform](https://img.shields.io/badge/platform-Windows%2010%20%2F%2011-0078D4)](#)
[![license](https://img.shields.io/badge/license-MIT-blue)](LICENSE)

[简体中文](README.md) · [English](README.en.md)

</div>

> **murmur** /ˈmɜːrmər/ — a continuous, soft, blurred low sound; like a stream, evening wind, or a faint melody.
> A minimal music player that sits quietly in the corner of your screen and bothers no one.

---

## What is this for

You are at work with earphones on, taking calls, and you would like to listen to some music — without anyone noticing.

Ordinary players are noisy about their presence: an extra icon in the taskbar, an icon in the system tray, an extra window in `Alt + Tab`, a Windows 11 media control card that pops up whenever you press a key on your headset. Pausing or skipping a track means switching back to the player window — a window lights up, and everyone has seen it.

So murmur removes all of that. **What is left on screen is a 13 px white hollow ring**, plus three global single-key hotkeys that need neither window focus nor a mouse.

That is also where the name comes from: a murmur is a sound that is always there, soft enough not to draw attention.

## How it stays invisible

| Where an ordinary player gives you away    | murmur                                                                             |
| ------------------------------------------ | ---------------------------------------------------------------------------------- |
| Taskbar button                             | ❌ None (`skipTaskbar`)                                                            |
| System tray icon / balloon                 | ❌ None (no tray is created at all)                                                |
| `Alt + Tab` / `Win + Tab` task view        | ❌ None (tool-window style `WS_EX_TOOLWINDOW`)                                     |
| Windows 11 media card / headset media keys | ❌ The media session is disabled outright, so nothing pops up                      |
| Window frame, title bar, shadow            | ❌ Frameless, fully transparent, no shadow                                         |
| What is on screen                          | ⭕ Just one 13 px white hollow ring — no song title, no progress bar               |
| While paused                               | The ring's stroke drops to about 35% opacity and almost blends into the background |
| Clicking the ring                          | Does not steal focus, so it never interrupts what you are typing or your call      |
| Emergency stop                             | One press of `F7` mutes instantly; press again to resume                           |
| Skip / change loop mode                    | Global hotkeys — no window switching, no mouse                                     |

**Why it is built this way**

- **No taskbar, no tray, no Alt + Tab**: nobody scanning your taskbar or Alt + Tabbing finds it. It is a frameless transparent `type: 'toolbar'` window, so Windows never gives it a taskbar button and keeps it out of the window switcher.
- **No media popups**: most players make Windows show a media overlay whenever you pause or skip. murmur disables Chromium's media session and media-key handling at the source. The trade-off is that headset media keys do nothing — which is exactly the point.
- **A 13 px ring**: a hint you can hide with one hand, fully visible while playing, translucent while paused. Drag it anywhere; the position is remembered.
- **Never steals focus** (`focusable: false`): clicking or dragging the ring will not pull focus from the window you are typing in.
- **A kill switch**: `F7` silences it instantly. No animation, no mouse, no second click.

## Download

Grab `murmur-v0.1.0-win-x64.zip` from [Releases](https://github.com/McQueen979/murmur/releases) and extract it anywhere. No installation needed.

- Windows 10 / 11 (64-bit) required
- The executable is unsigned, so Windows SmartScreen may warn you the first time: click "More info" → "Run anyway"
- To make dropping music easy: right-click `murmur.exe` → Send to → Desktop (create shortcut). Then drag a folder or music files onto that shortcut

## Using it

1. Drag a **folder** of music (or a few audio files) onto `murmur.exe` or its shortcut — playback starts right away
2. If murmur is already running, the new list simply replaces the old one and starts playing
3. A white hollow ring appears in a corner of the screen: fully visible = playing, translucent = paused
4. `F7` play/pause, `F8` bring the ring back (also a one-key repair), `F9` toggle single-track loop / list loop
5. To quit: right-click the ring → "关闭" (Close). There is no tray and no taskbar button, so this is the only way out

On the next launch murmur remembers the last playlist and ring position. It stays silent until you press `F7`, then starts from the first track of that playlist.

## Hotkeys

Global, no window focus needed, no mouse. All three can be rebound in Settings.

| Default key | Action                                                                                           |
| ----------- | ------------------------------------------------------------------------------------------------ |
| `F7`        | Play / pause (instantly mutes; press again to continue — the fastest kill switch)                |
| `F8`        | Bring the ring back to the front (after `Win + D` hides it); also performs a full one-key repair |
| `F9`        | Single-track loop ⇄ list loop (the ring flashes as feedback)                                     |

> These keys are **globally exclusive**: the focused application will not receive them (e.g. Word's F7 spell check stops working). If they conflict with something you use, rebind them in Settings.

## The ring

- **Playing**: the white hollow ring is fully visible
- **Paused**: the stroke turns translucent (about 35%)
- Drag the ring to move it — the position is remembered; a single click also toggles play/pause
- Right-click the ring → a small transparent menu (84×116): **设置 (Settings) / 上一首 (Previous) / 下一首 (Next) / 关闭 (Close)**
  - Click outside, press `Esc`, or right-click again to dismiss it
  - **关闭 = quit murmur**

> There is no tray icon and no taskbar button, so the right-click menu is the only way to quit. If you cannot find the ring, press `F8`.

## Settings

Settings live in their own small transparent window (300×240); the ring itself has no buttons at all. It does not exist until you open it via **right-click the ring → 设置** and it closes itself after saving.

- Rebind the three hotkeys one by one: click a key button, then press the combination you want (`Esc` cancels)
  - Single letters, digits and `Shift + letter` are refused — they would swallow your normal typing
  - On save it registers each key once to check; if another program owns the key, it tells you
- Default volume: drag the slider; takes effect on the currently playing track immediately after saving
- About: shows **关于 murmur · 连绵轻响**; clicking the underlined **McQueen979/murmur ↗** project link opens the repository in your system browser
- `恢复默认` (Restore defaults) → `F7 / F8 / F9`; `✕` in the top-right or `Esc` closes the window

## After locking / display sleep

After the Windows screen saver ends or the session is unlocked, transparent always-on-top windows often stop receiving mouse events and the audio device gets re-enumerated so nothing makes sound. murmur repairs itself:

1. On unlock/resume → re-attach to the always-on-top layer, force the window to repaint, rebuild the audio pipeline and keep playing
2. If the renderer hangs or crashes → rebuild the window, restore the same track and the same playing/paused state
3. A watchdog checks every 30 seconds as a last resort

If it still misbehaves (ring unclickable, hotkeys silent), **press `F8`** to run a full repair by hand — no restart needed.

## Supported formats

mp3 / flac / m4a / aac / ogg / opus / wav / webm

Folders are scanned recursively and sorted naturally by file name. `.wma`, `.ape`, `.aiff`, DSD and `.m3u` playlists are not supported; `.m4a` files using ALAC (Apple Lossless) will not play (only AAC-encoded m4a works). Broken files are skipped automatically; after 3 consecutive failures the ring stops and flashes instead of silently skipping the whole playlist.

## Configuration

`%APPDATA%\murmur\config.json` (open it in Notepad):

```jsonc
{
  "dot": {
    "size": 13, // ring diameter
    "ringWidth": 1.5, // stroke width
    "color": "#ffffff", // stroke color
    "playingOpacity": 1, // opacity while playing
    "pausedOpacity": 0.35, // opacity while paused
  },
  "volume": 0.35, // 0 ~ 1
  "loopMode": "list", // list | single
  "hotkeys": { "toggle": "F7", "topmost": "F8", "loop": "F9" },
}
```

Use the **Settings** window to change hotkeys (it validates them). Manual edits to the config file take effect after a restart.

## Run from source

Windows and Node.js 20 required.

```powershell
git clone https://github.com/McQueen979/murmur.git
cd murmur

# In mainland China, Electron's binary needs a mirror
$env:ELECTRON_MIRROR='https://npmmirror.com/mirrors/electron/'
npm install

npm start            # run in development
npm run selftest     # self-test: print window properties, hotkey state, take screenshots
```

Portable build (no electron-builder, no network): copy `node_modules\electron\dist\*` into `dist\murmur\`, put `src`, `assets`, and `package.json` into `dist\murmur\resources\app\`, delete `resources\default_app.asar`, rename `electron.exe` to `murmur.exe`, and run `powershell -NoProfile -ExecutionPolicy Bypass -File scripts\set-exe-icon.ps1 -ExePath dist\murmur\murmur.exe` to embed the app icon.

## Project layout

```
murmur/
├─ src/
│  ├─ main.js            main process: window, hotkeys, playlist scan, hidden-from-taskbar, self-healing
│  ├─ preload*.js        contextBridge allow-lists (main window / settings / context menu)
│  └─ renderer/
│     ├─ index.html      the ring (transparent overlay)
│     ├─ dot.js / dot.css
│     ├─ settings.*      small transparent settings window
│     └─ menu.*          custom transparent right-click menu
├─ assets/
│  ├─ murmur.ico         application icon (Windows, 16–256 px)
│  └─ murmur.png         high-resolution icon (1024×1024)
├─ scripts/
│  └─ set-exe-icon.ps1   embeds the ICO into the Windows executable
├─ package.json
├─ LICENSE               MIT
└─ README.md / README.en.md
```

## Known limitations

- Windows 10 / 11 (64-bit) only
- No progress bar and no seeking; no shuffle — only list loop and single-track loop
- Playlists are replaced by dragging in a new folder; no append, no per-track removal, no tag-based sorting (natural file-name sort only)
- No audio output device selection; it follows the Windows default output (usually your earphones when plugged in)
- One global default volume, no volume hotkeys
- The three default hotkeys are globally exclusive and will conflict with programs using the same keys (rebind them in Settings)
- The ring is a real always-on-top window: it may still be visible during **screen sharing / screen recording / someone looking over your shoulder**
- `murmur` appears in the Windows volume mixer (right-click the speaker icon)
- The white stroke is faint on pure white backgrounds (that is how it hides itself); on light backgrounds a very faint dark shadow keeps it visible. `pausedOpacity` / `color` are adjustable
- No built-in autostart (put a shortcut in the Startup folder if you want it)
- Windows only; no macOS or Linux build

## Version

Semantic versioning; downloads are on [Releases](https://github.com/McQueen979/murmur/releases).

## License

[MIT](LICENSE) © 2026 McQueen979

## Disclaimer

This software is open-sourced by McQueen979 under the [MIT License](LICENSE). Official versions are available free of charge on the [GitHub repository](https://github.com/McQueen979/murmur). If you obtained it through an unofficial channel, please verify its source.

This software is provided “as is”, without warranty of any kind, express or implied, including but not limited to the warranties of merchantability, fitness for a particular purpose, and non-infringement. Any risk arising from the use of this software is borne by the user.
