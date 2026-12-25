<p align="center">
  <img src="assets/murmur-icon.svg" alt="murmur" width="88" height="88" />
</p>

<div align="center">

# murmur · 连绵轻响

**幽响徐来，久久萦回** —— 极简隐形音乐播放器，摸鱼听歌，不留痕迹

[![Platform](https://img.shields.io/badge/platform-Windows%2010%2F11-0078D4?style=flat-square)](#)
[![Version](https://img.shields.io/badge/version-0.1.0-success?style=flat-square)](https://github.com/McQueen979/murmur/releases)
[![License](https://img.shields.io/badge/license-MIT-blue?style=flat-square)](LICENSE)

**简体中文** | [English](README.en.md)

</div>

> **murmur** /ˈmɜːrmər/ · _n._ 持续、轻柔、模糊的低声；像溪流、晚风、隐约的乐曲。

<div align="center">
  <img src="docs/screenshots/hero.png" alt="murmur 主界面：屏幕角落的 13px 白色空心圆" width="880" />
</div>

## 目录

<table>
  <tr>
    <td valign="top">
      <a href="#项目概述">项目概述</a><br>
      <a href="#功能特性">功能特性</a><br>
      <a href="#界面预览">界面预览</a><br>
      <a href="#系统架构">系统架构</a><br>
      <a href="#技术栈">技术栈</a><br>
      <a href="#系统要求">系统要求</a>
    </td>
    <td valign="top">
      <a href="#快速开始">快速开始</a><br>
      <a href="#使用说明">使用说明</a><br>
      <a href="#数据存储与隐私">数据存储与隐私</a><br>
      <a href="#构建与打包">构建与打包</a><br>
      <a href="#项目结构">项目结构</a><br>
      <a href="#配置说明">配置说明</a>
    </td>
    <td valign="top">
      <a href="#常见问题">常见问题</a><br>
      <a href="#已知限制">已知限制</a><br>
      <a href="#项目文档">项目文档</a><br>
      <a href="#贡献指南">贡献指南</a><br>
      <a href="#许可证">许可证</a><br>
      <a href="#免责声明">免责声明</a><br>
      <a href="#致谢">致谢</a>
    </td>
  </tr>
</table>

## 项目概述

murmur 是一个面向 Windows 的极简隐形音乐播放器：上班时戴着耳机，想听歌又不想被任何人注意到。它把普通播放器会暴露你的东西统统拿掉——没有任务栏按钮、没有托盘图标、不会出现在 `Alt + Tab` / `Win + Tab` 任务视图里，不弹 Win11 媒体控制卡片，也关闭了 Chromium 的媒体会话与媒体键处理。屏幕上只留下一个 13px 的白色空心圆：播放时完全显现，暂停时降到约 35% 不透明度；`F7` / `F8` / `F9` 三个全局单键就能完成播放暂停、叫回圆环（兼一键自愈）和切换循环，全程不用切窗口、不用找鼠标。

**数据与隐私底线**：murmur 只播放你主动拖入或通过命令行传入的本地音频文件，不复制、不改写、不上传任何文件；没有账号、没有应用内网络请求、没有遥测或统计，也不需要管理员权限。它会记住上次的歌单路径和圆环位置，全部持久化数据只有本机 `%APPDATA%\murmur\config.json` 这一份 JSON，删除它即可彻底重置。应用使用 Electron 的 `contextIsolation`、`sandbox` 和白名单 preload，渲染进程不直接接触 Node.js。

## 功能特性

### 隐身与克制

- 无任务栏按钮：`skipTaskbar` + 无边框透明窗口，任务栏上不占一格。
- 无托盘图标：程序根本不创建 `Tray`，通知区域没有图标也没有气泡。
- 不进 `Alt + Tab` / `Win + Tab`：窗口类型为 `toolbar`，Windows 以 `WS_EX_TOOLWINDOW` 处理。
- 不弹媒体提示：关闭 Chromium 的 `HardwareMediaKeyHandling`、`MediaSessionService`、`GlobalMediaControls`；代价是耳机媒体键对它无效。
- 点击不抢焦点：`focusable: false`，点圆环、拖圆环都不会打断正在输入的文字或通话。
- 无边框、全透明、无阴影、不可缩放，永远置顶在普通窗口之上。

### 圆环与极简操控

- 屏幕上只有 13px 白色空心圆，不显示歌名、进度、封面或任何文字。
- 播放中完全显现；暂停时描边降到约 35% 不透明度，几乎融进背景。
- 单击圆环切换播放 / 暂停；按住拖动换位置，松手后自动记住。
- 右键圆环弹出透明小菜单：设置 / 上一首 / 下一首 / 关闭。
- `F7` 播放 / 暂停（最快老板键），`F8` 重新置顶并执行一次完整自愈，`F9` 切换单曲 / 顺序循环。
- 三个热键都可在设置窗口里逐个重绑，并校验重复、危险单键和被占用情况。

### 播放与歌单

- 把文件夹（或若干音乐文件）拖到 `murmur.exe` / 快捷方式上即可播放，子目录递归扫描。
- 支持 `mp3` / `flac` / `m4a` / `aac` / `ogg` / `oga` / `opus` / `wav` / `webm`。
- 文件名自然排序并去重，不读取标签、不依赖媒体库。
- 顺序循环 / 单曲循环两档；切换时圆环放大闪一下作为反馈。
- 坏文件自动跳过；连续失败 3 首会停下并闪烁提示，不会默默把整个歌单跳完。
- 程序已开着时再拖入新文件夹，会直接替换歌单并开始播放（单实例）。
- 重启后记住上次歌单与圆环位置，但不会自动出声，按 `F7` 才播。

### 稳定性与自愈

- 锁屏解锁、系统休眠唤醒、显示器分辨率变化后自动重新置顶、重绘并重建音频管道。
- 渲染进程崩溃或无响应时自动重建圆环窗口，恢复当前曲目与播放 / 暂停状态。
- 30 秒一次看门狗兜底；按 `F8` 也可以手动触发完整修复，不用重启。
- 配置采用“先写临时文件再改名”的原子写入；损坏的配置会先备份再回退默认值。

### 个性化

- 设置窗口可改三个全局快捷键与默认音量，保存后立即生效。
- 圆环的位置、外观（尺寸、描边、颜色、透明度）和音量持久化在本机配置中。
- 无歌可播、切换循环、播放失败时只做一次短暂闪烁，不常驻任何状态图标。

## 界面预览

<table>
  <tr>
    <td align="center" valign="top" width="50%">
      <img src="docs/screenshots/preview-playing.png" alt="播放中的圆环" width="420" /><br />
      <b>播放中</b><br />
      <sub>白色空心圆完全显现</sub>
    </td>
    <td align="center" valign="top" width="50%">
      <img src="docs/screenshots/preview-paused.png" alt="暂停时的圆环" width="420" /><br />
      <b>暂停</b><br />
      <sub>描边约 35% 不透明度</sub>
    </td>
  </tr>
  <tr>
    <td align="center" valign="top" width="50%">
      <img src="docs/screenshots/preview-menu.png" alt="右键透明小菜单" width="420" /><br />
      <b>右键菜单</b><br />
      <sub>设置 / 上一首 / 下一首 / 关闭</sub>
    </td>
    <td align="center" valign="top" width="50%">
      <img src="docs/screenshots/preview-settings.png" alt="透明设置窗口" width="420" /><br />
      <b>设置窗口</b><br />
      <sub>热键录制与默认音量</sub>
    </td>
  </tr>
</table>

> 透明窗口在文档中铺了深色底便于查看；圆环卡片按 `dot.css` 的实际参数放大展示，菜单与设置窗口来自真实渲染截图。

## 系统架构

```mermaid
flowchart TB
  subgraph USER["Windows 与用户"]
    DROP["拖入文件 / 文件夹"]
    HKEY["全局热键 F7 / F8 / F9"]
    CLICK["点击 / 拖动 / 右键圆环"]
  end

  subgraph MAIN["主进程 · src/main.js"]
    CONFIG[("config.json<br/>%APPDATA%/murmur")]
    SCAN["歌单扫描<br/>递归 · 过滤 · 去重 · 自然排序"]
    WIN["窗口管理<br/>无边框 · 透明 · 置顶 · 隐身"]
    HOTKEY["globalShortcut<br/>注册与冲突校验"]
    HEAL["自愈与看门狗<br/>unlock / resume / 30s"]
    IPC["IPC 路由<br/>状态 · 配置 · 菜单 · 设置"]
  end

  subgraph PRELOAD["Preload 白名单 · contextBridge"]
    P1["preload.js"]
    P2["preload-settings.js"]
    P3["preload-menu.js"]
  end

  subgraph RENDER["渲染进程 · sandbox + contextIsolation"]
    RING["圆环<br/>index.html · dot.js / dot.css"]
    SETTINGS["设置窗口<br/>settings.html · settings.js / settings.css"]
    MENU["右键菜单<br/>menu.html · menu.js / menu.css"]
  end

  AUDIO[("本地音频文件<br/>HTMLAudioElement")]

  DROP --> SCAN
  HKEY --> HOTKEY
  HOTKEY --> IPC
  CLICK --> RING
  SCAN --> CONFIG
  WIN --> RING
  HEAL --> WIN
  HEAL -->|recover| RING
  RING -->|state / drag / show-menu| P1
  P1 --> IPC
  IPC -->|config / playlist / cmd| P1
  P1 --> RING
  SETTINGS -->|settings:get / settings:save| P2
  P2 --> IPC
  IPC -->|设置数据| P2
  P2 --> SETTINGS
  MENU -->|menu:action| P3
  P3 --> IPC
  IPC -->|show-menu / close| P3
  P3 --> MENU
  RING -->|file:// URL| AUDIO
  IPC -->|配置保存| CONFIG
```

| 模块         | 文件                                                                                                                                               | 职责                                                                                                               |
| ------------ | -------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------ |
| 主进程       | [`src/main.js`](src/main.js)                                                                                                                       | 单实例与命令行参数解析、创建圆环 / 菜单 / 设置窗口、全局热键、歌单扫描与排序、配置读写、IPC 路由、锁屏自愈与看门狗 |
| 圆环 preload | [`src/preload.js`](src/preload.js)                                                                                                                 | 通过 `contextBridge` 暴露白名单 IPC：只允许 `cmd` / `config` / `playlist` 入、`state` / 拖拽 / 菜单 / 诊断出       |
| 设置 preload | [`src/preload-settings.js`](src/preload-settings.js)                                                                                               | 暴露 `get` / `save` / `close` 三个设置接口                                                                         |
| 菜单 preload | [`src/preload-menu.js`](src/preload-menu.js)                                                                                                       | 暴露菜单动作与关闭接口                                                                                             |
| 圆环界面     | [`src/renderer/index.html`](src/renderer/index.html)、[`dot.js`](src/renderer/dot.js)、[`dot.css`](src/renderer/dot.css)                           | 渲染 13px 空心圆，持有 `HTMLAudioElement`，处理播放 / 暂停 / 切歌 / 错误跳过 / 点击与拖动                          |
| 设置界面     | [`src/renderer/settings.html`](src/renderer/settings.html)、[`settings.js`](src/renderer/settings.js)、[`settings.css`](src/renderer/settings.css) | 快捷键录制与风险拦截、音量滑块、恢复默认、保存反馈                                                                 |
| 右键菜单     | [`src/renderer/menu.html`](src/renderer/menu.html)、[`menu.js`](src/renderer/menu.js)、[`menu.css`](src/renderer/menu.css)                         | 透明小菜单的四个动作与失焦 / `Esc` 收起                                                                            |
| 配置与元数据 | [`package.json`](package.json)、`%APPDATA%\murmur\config.json`                                                                                     | 应用入口、脚本、Electron 依赖与用户配置                                                                            |

## 技术栈

| 类别       | 技术                                                  | 用途                                                                            |
| ---------- | ----------------------------------------------------- | ------------------------------------------------------------------------------- |
| 运行时     | Electron `^45.2.3`（Chromium + Node.js）              | 跨进程桌面壳、透明无边框窗口、全局热键、系统电源事件                            |
| 界面       | HTML5 + CSS3 + 原生 JavaScript                        | 无框架、无打包器、无构建步骤；CSS 变量控制圆环外观                              |
| 样式       | 原生 CSS                                              | 透明背景、白色细描边、极淡暗色投影、`-webkit-app-region` 拖动区                 |
| 音频       | `HTMLAudioElement`                                    | 直接播放 `file://` 本地音频，可随时重建音频管道                                 |
| 系统集成   | `globalShortcut`、`powerMonitor`、`screen`            | 全局单键、解锁 / 唤醒自愈、多显示器工作区约束                                   |
| 进程通信   | `contextBridge` + `ipcMain` / `ipcRenderer`           | `nodeIntegration: false`、`contextIsolation: true`、`sandbox: true`、频道白名单 |
| 持久化     | Node.js `fs` + 本地 JSON                              | 原子写入（`.tmp` 后改名）、损坏备份、深度合并默认值                             |
| 自检与调试 | `npm run selftest`、`MURMUR_SELFTEST`、`MURMUR_DEBUG` | 检查窗口属性、热键注册、设置校验并生成截图；调试日志                            |
| 打包       | 手动复制 Electron 运行时 + `Compress-Archive`         | 免安装便携目录与 ZIP，不用 electron-builder、不联网                             |

## 系统要求

- **运行便携版**：Windows 10 / 11（64 位）；无需安装、无需 Node.js、无需管理员权限。
- **从源码运行 / 构建**：Windows 10 / 11（64 位）、Node.js **22.12 或更高版本**（Electron 45 的要求，推荐 22 LTS / 24）、npm 10+、Git。
- **网络**：首次 `npm install` 需要下载 Electron 二进制；国内网络可设置 `ELECTRON_MIRROR`。
- **桌面环境**：需要正常的 Windows 桌面会话（透明置顶窗口依赖桌面合成）。
- **不支持**：macOS、Linux、Windows 32 位；没有预编译的其它架构包。

## 快速开始

### 便携版

1. 从 [Releases](https://github.com/McQueen979/murmur/releases) 下载 `murmur-v0.1.0-win-x64.zip`。
2. 解压到任意位置（例如 `D:\Apps\murmur\`），不需要安装。
3. 运行 `murmur.exe`。程序没有数字签名，首次启动若被 SmartScreen 拦截：点「更多信息」→「仍要运行」。
4. 把装歌的**文件夹**（或几个音乐文件）拖到 `murmur.exe` 或它的快捷方式上，立刻开始播放。
5. 屏幕角落出现白色空心圆：完全显现 = 正在播放，半透明 = 暂停。按 `F7` 播放 / 暂停，`F8` 叫回圆环，`F9` 切换循环。
6. 退出：右键圆环 →「关闭」（没有托盘也没有任务栏，这是唯一退出入口）。

> 想方便拖歌：右键 `murmur.exe` →「发送到」→「桌面快捷方式」，以后把文件夹或音乐文件拖到桌面快捷方式上即可。

### 从源码运行

需要 Windows 10/11 64 位和 Node.js 22.12+。在仓库根目录执行：

```powershell
git clone https://github.com/McQueen979/murmur.git
Set-Location murmur

# 国内网络下 Electron 二进制可走镜像（可选）
$env:ELECTRON_MIRROR = 'https://npmmirror.com/mirrors/electron/'
npm install

npm start                           # 开发运行

$env:MURMUR_SELFTEST = '1'          # 自检：使用隔离的 .selftest-data，不碰真实配置
npm run selftest
```

自检会打印窗口边界、是否置顶、是否可聚焦、热键注册状态，并在仓库根目录生成 `selftest-playing.png` / `selftest-paused.png` 等截图（已被 `.gitignore` 忽略）。排查问题时可以再设置 `$env:MURMUR_DEBUG = '1'` 查看状态与自愈日志。

## 使用说明

### 圆环（主界面）

圆环是常驻的透明浮窗，也是 murmur 在屏幕上唯一可见的界面。

| 操作 / 状态                    | 表现与行为                                             |
| ------------------------------ | ------------------------------------------------------ |
| 播放中                         | 白色空心圆完全显现（`playingOpacity: 1`）              |
| 暂停                           | 同一圈描边变成约 35% 不透明度（`pausedOpacity: 0.35`） |
| 左键单击                       | 播放 / 暂停；没有歌单时圆环闪一下提示                  |
| 按住拖动                       | 移动圆环；松手后记住位置，并限制在当前显示器工作区内   |
| 切换循环 / 无歌可播 / 连续失败 | 圆环短暂放大闪一下作为反馈，不常驻图标                 |
| 右键单击                       | 弹出右键小菜单                                         |
| 启动时                         | 恢复上次歌单与位置，但不自动播放；按 `F7` 开始         |

### 右键菜单

透明底小菜单（84×116）紧贴圆环左侧显示；左侧放不下时改到右侧，并被夹在屏幕工作区内。点击菜单外部、按 `Esc` 或再次右键圆环都会收起菜单。

| 菜单项 | 行为                        |
| ------ | --------------------------- |
| 设置   | 打开透明设置窗口            |
| 上一首 | 切换到上一首曲目            |
| 下一首 | 切换到下一首曲目            |
| 关闭   | 退出 murmur（唯一退出入口） |

### 设置窗口

设置窗口是 300×240 的透明浮窗，平时不存在，只在**右键圆环 → 设置**时打开；它不出现在任务栏和 `Alt + Tab` 中。打开期间会临时释放全局热键，避免录制按键时被系统抢走；关闭后自动重新注册。

| 选项        | 说明                                                                   |
| ----------- | ---------------------------------------------------------------------- |
| 播放 / 暂停 | 点击键位按钮后按下新组合键；`Esc` 取消录制                             |
| 重新置顶    | 默认 `F8`；同时是一键完整自愈入口                                      |
| 循环 / 单曲 | 默认 `F9`；在顺序循环与单曲循环之间切换                                |
| 默认音量    | 0%–100% 滑块；保存后以 0–1 写入配置并立即作用于当前曲目                |
| 恢复默认    | 把三个快捷键与默认音量恢复为 `F7 / F8 / F9` 和 35%                     |
| 保存        | 先校验并试注册快捷键，成功则保存并自动关闭窗口；失败会在窗口内提示原因 |
| 关于        | 显示「关于 murmur · 连绵轻响」；点击项目主页链接会用系统浏览器打开仓库  |
| ✕ / `Esc`   | 不保存，直接关闭设置窗口                                               |

快捷键录制规则：

- 单字母、单个数字、`Shift + 字母` 会被拒绝——它们会抢走你正常打字。
- 三个快捷键不能重复；重复时会提示「这个键已经用于其他功能了」。
- 保存时会先试注册一遍；若被其他程序占用，会直接告诉你无法注册。

### 全局快捷键

全局生效，不用切窗口、不用点鼠标。三个键都能在设置里单独改。

| 默认键 | 作用                | 说明                                                      |
| ------ | ------------------- | --------------------------------------------------------- |
| `F7`   | 播放 / 暂停         | 按一下立刻静音，再按继续——紧急时最快的老板键              |
| `F8`   | 重新置顶显示        | 按 `Win + D` 把圆环藏起来后用它叫回来；也兼职一键完整修复 |
| `F9`   | 单曲循环 ⇄ 顺序循环 | 切换时圆环闪一下作为反馈                                  |

> 这三个键是**全局独占**的：按下去后当前程序收不到（例如 Word 的 `F7` 拼写检查会失效）。冲突就在设置里改掉。

### 播放与歌单

| 项目            | 规则                                                                                              |
| --------------- | ------------------------------------------------------------------------------------------------- |
| 支持格式        | `mp3` / `flac` / `m4a`（仅 AAC 编码）/ `aac` / `ogg` / `oga` / `opus` / `wav` / `webm`            |
| 扫描方式        | 递归扫描拖入的文件夹（最多 8 层，跳过以 `.` 开头的子目录），文件路径去重                          |
| 排序            | 按文件名自然排序，不读标签、不支持 `.m3u` 播放列表                                                |
| 换歌单          | 再拖入新文件夹 / 文件会替换当前歌单并立刻播放；不支持追加或删除单曲                               |
| 坏文件          | 自动跳过；连续失败 3 首后停止并闪烁提示                                                           |
| 锁屏 / 息屏之后 | 自动重新置顶、重绘并重建音频管道；渲染进程异常时重建窗口；30 秒看门狗兜底；按 `F8` 可手动完整修复 |

## 数据存储与隐私

### 本地文件

| 路径                                           | 内容                                                           | 生命周期                                          |
| ---------------------------------------------- | -------------------------------------------------------------- | ------------------------------------------------- |
| `%APPDATA%\murmur\config.json`                 | 全部持久化配置：外观、音量、循环模式、圆环位置、歌单路径、热键 | 首次修改时创建；删除后按默认值重建                |
| `%APPDATA%\murmur\config.json.tmp`             | 原子写入用的临时文件                                           | 仅保存瞬间存在，写完立即改名替换正式文件          |
| `%APPDATA%\murmur\config.json.broken-<时间戳>` | 配置解析失败时的备份                                           | 仅当原文件损坏时生成，可手动删除                  |
| `.selftest-data/`                              | 自检专用隔离配置目录                                           | 仅设置 `MURMUR_SELFTEST=1` 时生成（已 gitignore） |
| `selftest-*.png` / `selftest-recover.txt`      | 自检截图与恢复测试日志                                         | 仅自检时生成（已 gitignore）                      |

`%APPDATA%` 通常展开为 `C:\Users\<用户名>\AppData\Roaming\murmur`。程序不会写注册表，也不会在音乐目录里生成任何文件。

### 数据库表结构

murmur **不使用数据库**：没有 SQLite、IndexedDB、`localStorage` 或 Cookie，也不创建媒体库缓存。渲染进程不落盘任何数据；主进程只维护一份 `config.json`，其等价的数据结构如下：

| 逻辑结构 | 键         | 类型           | 说明                                                           |
| -------- | ---------- | -------------- | -------------------------------------------------------------- |
| 外观     | `dot`      | object         | 圆环尺寸、边距、颜色、描边、播放 / 暂停不透明度                |
| 音量     | `volume`   | number         | 0–1 的默认音量                                                 |
| 循环模式 | `loopMode` | string         | `list` 顺序循环 / `single` 单曲循环                            |
| 窗口位置 | `position` | object \| null | `{ x, y }`，拖动结束时保存                                     |
| 歌单     | `playlist` | string[]       | 上次歌单的绝对路径列表                                         |
| 快捷键   | `hotkeys`  | object         | `toggle` / `topmost` / `loop` 三个 Electron accelerator 字符串 |

播放状态（当前曲目索引、是否正在播放、曲名）只保存在主进程内存的 `lastState` 中，用于渲染进程崩溃后恢复，**不会写入磁盘**；退出后不记忆播放进度，下次启动会装载上次的歌单但保持静音，按 `F7` 才会从该歌单的第一首开始播放。

### 隐私说明

- **零联网**：应用代码不包含任何网络请求、自动更新、账号、遥测、埋点、广告或崩溃上报；只有开发时 `npm install` 会联网下载 Electron。
- **本地文件**：只读取你主动拖入或上次记住的音频路径，不会扫描全盘，不复制、不改写、不上传音频；曲目名只在进程间用于状态恢复，不显示在屏幕上。
- **最小权限**：不需要管理员权限；渲染进程开启 `sandbox` 与 `contextIsolation`、关闭 `nodeIntegration`，IPC 频道与设置接口都有白名单。
- **本机明文**：`config.json` 是明文 JSON，其中歌单字段会暴露本地音乐路径；分享配置、日志或截图前请先删除或打码敏感路径。
- **彻底清除**：删除 `%APPDATA%\murmur` 重置全部配置；退出 murmur 后删除解压目录和配置目录即可完整卸载。
- **隐身边界**：隐身针对任务栏、托盘和 `Alt + Tab`；屏幕共享 / 录屏 / 有人直接看你屏幕时圆环仍可能被看到，Windows 音量合成器里也会出现 `murmur`。

## 构建与打包

项目不使用 electron-builder，也没有安装包、自动更新或数字签名；发布物是手动组装的便携目录和 ZIP。在仓库根目录执行：

```powershell
# 0. 准备依赖
npm install

# 1. 清理并新建便携版目录
$dst = "dist\murmur"
if (Test-Path $dst) { Remove-Item $dst -Recurse -Force }
New-Item -ItemType Directory -Force -Path $dst | Out-Null

# 2. 复制 Electron 运行时、改名主程序并写入应用图标
Copy-Item "node_modules\electron\dist\*" $dst -Recurse -Force
Rename-Item (Join-Path $dst "electron.exe") "murmur.exe"
powershell -NoProfile -ExecutionPolicy Bypass -File "scripts\set-exe-icon.ps1" -ExePath (Join-Path $dst "murmur.exe")

# 3. 放入应用源码与图标资源，移除 Electron 默认入口
New-Item -ItemType Directory -Force -Path (Join-Path $dst "resources\app\src") | Out-Null
Copy-Item "src\*" (Join-Path $dst "resources\app\src") -Recurse -Force
New-Item -ItemType Directory -Force -Path (Join-Path $dst "resources\app\assets") | Out-Null
Copy-Item "assets\*" (Join-Path $dst "resources\app\assets") -Force
Copy-Item "package.json" (Join-Path $dst "resources\app\package.json") -Force
Remove-Item (Join-Path $dst "resources\default_app.asar") -Force -ErrorAction SilentlyContinue

# 4. 附带说明与项目许可证（不覆盖 Electron 自带的 LICENSE）
Copy-Item "README.md" $dst -Force
Copy-Item "LICENSE" (Join-Path $dst "LICENSE.murmur") -Force

# 5. 生成发布压缩包（文件名按版本调整）
$zip = "dist\murmur-v0.1.0-win-x64.zip"
if (Test-Path $zip) { Remove-Item $zip -Force }
Compress-Archive -Path $dst -DestinationPath $zip -CompressionLevel Optimal
```

| 产物                                | 说明                                |
| ----------------------------------- | ----------------------------------- |
| `dist\murmur\`                      | 免安装便携目录，可直接运行          |
| `dist\murmur\murmur.exe`            | 由 `electron.exe` 改名的主程序      |
| `dist\murmur\resources\app\`        | 应用源码（`src/`、`assets/`）与 `package.json` |
| `dist\murmur-v0.1.0-win-x64.zip`    | 发布压缩包，顶层目录为 `murmur\`    |
| `.selftest-data/`、`selftest-*.png` | 自检临时产物，不属于发布物          |

**发布前清理与检查**

1. 同步更新 [`package.json`](package.json) 的版本号、README 徽章与 ZIP 文件名。
2. 运行自检并验证菜单 / 设置（可选）：设置 `$env:MURMUR_TEST_MENU = '1'`、`$env:MURMUR_TEST_SETTINGS = '1'`、`$env:MURMUR_TEST_AUDIO = '<音频路径>'` 后再执行 `npm run selftest`。
3. 清理测试产物并确认工作区只含预期变更：

   ```powershell
   Remove-Item ".selftest-data", ".test-data", ".test-profile" -Recurse -Force -ErrorAction SilentlyContinue
   Remove-Item "selftest-*.png", "vis-*.png", "*.log" -Force -ErrorAction SilentlyContinue
   git status --short
   ```

4. `node_modules/`、`dist/` 已被 `.gitignore` 忽略，不要提交；在干净的 Windows 账户中解压 ZIP，确认无需安装即可运行。

## 项目结构

```text
murmur/
├─ src/
│  ├─ main.js                 主进程：窗口、热键、歌单扫描、配置、IPC、自愈
│  ├─ preload.js              圆环窗口的 contextBridge 白名单
│  ├─ preload-settings.js     设置窗口的 contextBridge 接口
│  ├─ preload-menu.js         右键菜单的 contextBridge 接口
│  └─ renderer/
│     ├─ index.html           圆环（透明浮窗）
│     ├─ dot.js               播放、切歌、错误处理、拖拽、点击
│     ├─ dot.css              圆环样式与透明度 / 闪烁动画
│     ├─ menu.html            右键小菜单
│     ├─ menu.js              菜单动作
│     ├─ menu.css             菜单透明样式
│     ├─ settings.html        设置窗口
│     ├─ settings.js          热键录制、校验、音量与保存
│     └─ settings.css         设置窗口样式
├─ assets/
│  ├─ murmur.ico              应用图标（Windows 多尺寸，16–256px）
│  └─ murmur.png              高清图标（1024×1024）
├─ scripts/
│  └─ set-exe-icon.ps1        将 ICO 图标写入 Windows 可执行文件资源
├─ docs/
│  └─ screenshots/
│     ├─ hero.png             主界面大图
│     ├─ preview-playing.png  播放中圆环
│     ├─ preview-paused.png   暂停圆环
│     ├─ preview-menu.png     右键菜单
│     └─ preview-settings.png 设置窗口
├─ package.json               应用元数据、脚本与 Electron 依赖
├─ package-lock.json          依赖锁定
├─ LICENSE                    MIT
├─ README.md                  中文文档
├─ README.en.md               英文文档
└─ .gitignore                 忽略依赖、构建产物与测试临时文件
```

`.gitignore` 说明：

- `node_modules/`、`dist/`：依赖与构建产物，体积大、可重建，不提交。
- `.test-data/`、`.test-profile/`、`.selftest-data/`、`selftest-*.png`、`vis-*.png`、`*.log`：测试与自检临时文件。
- `.DS_Store`、`Thumbs.db`：系统 / 编辑器杂项。
- `PUBLISH_TO_GITHUB.md`：本地发布教程，只留在本地，不提交。

## 配置说明

配置文件位于 `%APPDATA%\murmur\config.json`，必须是严格 JSON（不支持注释和尾逗号）。程序读取时会与默认值深度合并；解析失败会把原文件备份为 `config.json.broken-<时间戳>` 并回退默认值。手动修改后需要重启 murmur 生效；热键和音量推荐用设置窗口修改。

```json
{
  "dot": {
    "size": 13,
    "margin": 7,
    "color": "#ffffff",
    "ringWidth": 1.5,
    "playingOpacity": 1,
    "pausedOpacity": 0.35
  },
  "volume": 0.35,
  "loopMode": "list",
  "position": { "x": 1861, "y": 645 },
  "playlist": ["D:\\Music\\murmur\\song.flac"],
  "hotkeys": {
    "toggle": "F7",
    "topmost": "F8",
    "loop": "F9"
  }
}
```

| 字段                 | 类型           | 默认值      | 说明                                                                            |
| -------------------- | -------------- | ----------- | ------------------------------------------------------------------------------- |
| `dot`                | object         | —           | 圆环外观设置                                                                    |
| `dot.size`           | number         | `13`        | 空心圆外径（px）                                                                |
| `dot.margin`         | number         | `7`         | 圆环四周透明边距（px），也是可抓取区域；窗口边长 = `max(14, size + margin × 2)` |
| `dot.color`          | string         | `"#ffffff"` | 描边颜色                                                                        |
| `dot.ringWidth`      | number         | `1.5`       | 描边粗细（px）                                                                  |
| `dot.playingOpacity` | number         | `1`         | 播放中不透明度（0–1）                                                           |
| `dot.pausedOpacity`  | number         | `0.35`      | 暂停时不透明度（0–1）                                                           |
| `volume`             | number         | `0.35`      | 默认音量（0–1）；设置窗口以 0%–100% 展示，保存后立即作用于当前曲目              |
| `loopMode`           | string         | `"list"`    | `list` 顺序循环；`single` 单曲循环；按 `F9` 时写回                              |
| `position`           | object \| null | `null`      | 上次圆环位置 `{ "x", "y" }`；若不在任何显示器工作区内则回退到默认位置           |
| `playlist`           | string[]       | `[]`        | 上次歌单的绝对路径列表；启动时过滤不存在的文件，只装载不自动播放                |
| `hotkeys`            | object         | —           | 三个全局快捷键                                                                  |
| `hotkeys.toggle`     | string         | `"F7"`      | 播放 / 暂停                                                                     |
| `hotkeys.topmost`    | string         | `"F8"`      | 重新置顶并触发自愈                                                              |
| `hotkeys.loop`       | string         | `"F9"`      | 单曲循环 / 顺序循环切换                                                         |

> `hotkeys` 的值是 Electron accelerator 字符串（例如 `Ctrl+Alt+P`、`F10`）。设置窗口会拦截单字母、数字、`Shift + 字母`、重复键和被占用的键；手改配置会绕过这些校验，请自行确认不会影响正常输入。

## 常见问题

### 为什么按 `F7` / `F8` / `F9` 没反应，或者 Word 里的 `F7` 失效了？

全局热键是独占的：注册成功的按键不会再传给当前程序。如果键位被其他程序占用，murmur 启动时的注册会失败；右键圆环 →「设置」，把冲突的键改成带 `Ctrl` / `Alt` 的组合或其它 `F` 键，保存时会先试注册并提示是否被占用。

### 圆环找不到了怎么办？

先按 `F8`：它会把圆环重新置顶显示，并同时执行一次完整自愈。如果按了 `Win + D` 把窗口藏起来、或解锁 / 息屏后透明窗口丢失鼠标事件，`F8` 通常能直接救回来。若 `F8` 被改掉或被占用，重启 murmur 即可；程序会按上次位置或默认位置重新显示。找不到圆环时无法右键退出，只能通过任务管理器结束 `murmur.exe` 后重启。

### 第一次运行 Windows 提示“已保护你的电脑”怎么办？

`murmur.exe` 没有数字签名，SmartScreen 可能拦截首次运行。确认压缩包来自 [Releases](https://github.com/McQueen979/murmur/releases)，点「更多信息」→「仍要运行」即可。项目没有自动更新，也不会在后台下载可执行文件。

### 拖入文件夹后没有声音，或者圆环只闪一下？

检查：文件格式是否受支持（见[使用说明](#使用说明)）；`.m4a` 是否是 AAC 编码（ALAC 不支持）；Windows 默认输出设备是否正确、音量是否被系统静音；默认音量是否拖到了 0。坏文件会被跳过，连续失败 3 首后播放停止并闪烁提示。重新拖入文件夹会替换歌单并立刻播放；若仍无声，按 `F7` 或右键 →「设置」确认音量。

### 为什么任务栏、托盘里都找不到它？怎么退出？

这是设计：窗口设置了 `skipTaskbar`、类型为 `toolbar`，程序不创建托盘图标，也不出现在 `Alt + Tab` / `Win + Tab` 中。退出只有右键圆环 →「关闭」；Windows 音量合成器（右键任务栏喇叭）里仍会出现 `murmur` 这一项，这是系统行为。

### 锁屏 / 息屏解锁后圆环点不动或没声音？

murmur 会自动处理：解锁 / 唤醒时重新置顶并重建音频管道；渲染进程崩溃或无响应时重建窗口，回到原来那一首并保持播放 / 暂停状态；另有 30 秒一次看门狗。仍不听话时按 `F8` 手动执行一次完整修复，不用重启。

### 怎么换歌单 / 添加或删除单曲？

把新的文件夹或音乐文件拖到 `murmur.exe` / 桌面快捷方式上，会**替换**当前歌单并立刻开始播放；已运行时也会收到新歌单。不支持追加、删除单曲、拖拽排序或按标签排序；文件夹递归扫描后按文件名自然排序。

### 设置里为什么不能把快捷键录成单个字母或 `Shift + 字母`？

单独字母、数字和 `Shift + 字母` 会抢走正常打字（例如打不出 `A` 或大写字母），因此设置窗口直接拒绝。请加 `Ctrl` / `Alt`，或改用 `F1`–`F24` 等功能键。

### 改了 `config.json` 为什么不生效？文件写坏了怎么办？

手动修改配置后需要重启 murmur；文件必须是严格 JSON，不能带注释或尾逗号。若解析失败，程序会把坏文件备份为 `config.json.broken-<时间戳>` 并按默认值重建，不会阻塞启动。热键和音量建议用设置窗口修改，它还会校验风险键位与占用情况。

### 圆环在白色背景上看不见？

这正是它隐藏自己的方式：白色细描边在纯白背景上对比度很低，只靠一层极淡的暗色阴影维持轮廓。可以在配置里调 `dot.color`、`dot.pausedOpacity` 或 `dot.ringWidth`，或把圆环拖到深色区域；这是隐身与可见性之间的取舍。

### 怎么开机自启 / 彻底卸载？

没有内置开机自启：把快捷方式放进「启动」文件夹（`shell:startup`）即可。彻底卸载：右键圆环 →「关闭」退出，删除解压目录、桌面快捷方式，以及 `%APPDATA%\murmur` 配置目录；没有安装程序，也没有注册表项需要清理。

## 已知限制

- 只有 Windows 10 / 11（64 位）版，没有 macOS、Linux 或 Windows 32 位版本。
- 没有进度条、不能快进快退；没有随机播放，只有顺序循环与单曲循环。
- 只能手动拖入替换歌单；不支持追加、删除单曲、拖拽排序或按标签 / 专辑 / 时长排序（按文件名自然排序）。
- 不支持 `.m3u` 播放列表、`.wma` / `.ape` / `.aiff` / DSD，`.m4a` 仅支持 AAC 编码（ALAC 放不出来）。
- 文件夹扫描最多递归 8 层，并跳过以 `.` 开头的子目录。
- 不能选择音频输出设备，跟随 Windows 默认输出设备（耳机插着一般就是耳机）。
- 音量只有一个全局默认值，没有音量热键，也不能按曲目单独记音量。
- 三个默认热键全局独占，会和占用同名按键的软件冲突（可在设置里改）。
- 圆环是浮在所有窗口最上层的真实窗口，屏幕共享 / 录屏 / 有人直接看你屏幕时仍可能被看到。
- Windows 音量合成器里会出现 `murmur` 这一项。
- 白色描边在纯白背景上不太明显；浅色背景上的轮廓靠一层极淡的暗色阴影维持，`pausedOpacity` / `color` 可调。
- 没有内置开机自启，也没有托盘 / 任务栏入口；退出只能通过右键圆环菜单（找不到圆环时先按 `F8`）。
- 没有媒体键支持（媒体会话被主动禁用），没有在线音乐、歌词、封面或媒体库缓存。
- 没有数字签名、安装包或自动更新。
- 配置为明文 JSON，且没有多语言界面（仅中文界面 + 中英文文档）。

## 项目文档

| 文档                                                      | 内容                                           |
| --------------------------------------------------------- | ---------------------------------------------- |
| [README.md](README.md)                                    | 中文使用与开发文档（本文件）                   |
| [README.en.md](README.en.md)                              | English documentation                          |
| [LICENSE](LICENSE)                                        | MIT 许可证                                     |
| [package.json](package.json)                              | 版本、脚本与 Electron 依赖                     |
| [Releases](https://github.com/McQueen979/murmur/releases) | 版本发布与便携版下载（暂未单独维护 CHANGELOG） |
| [Issues](https://github.com/McQueen979/murmur/issues)     | 问题反馈与功能建议                             |

## 贡献指南

### Issue

- 提交前先搜索已有 Issue，避免重复。
- 请写明 Windows 版本、murmur 版本、复现步骤、期望结果与实际结果；涉及界面或故障时附截图。
- 需要日志时设置 `$env:MURMUR_DEBUG = '1'` 后启动，并只附上与问题相关的输出；分享前删除或打码本地音乐路径等敏感信息。

### PR

- 从最新 `main` 拉分支，一次 PR 只解决一个问题；保持改动聚焦，不做无关格式化。
- 保持隐私与隐身设计：不新增网络请求、遥测、账号、托盘 / 任务栏入口；渲染进程继续使用 `contextIsolation` + `sandbox` 和白名单 preload，不开放 `nodeIntegration`。
- 行为、配置字段或界面变化时同步更新 `README.md` / `README.en.md` 与截图。
- 提交前至少运行：

  ```powershell
  npm start
  $env:MURMUR_SELFTEST = '1'
  npm run selftest
  git status --short
  ```

- 确认 `git status` 不包含 `node_modules/`、`dist/`、`.selftest-data/`、`selftest-*.png` 等临时产物；在 PR 描述中说明改动目的、验证方式和可能的兼容性影响。

## 许可证

[MIT](LICENSE) © 2026 McQueen979

## 免责声明

本软件由 McQueen979 基于 [MIT License](LICENSE) 开源发布，官方版本可在 [GitHub 仓库](https://github.com/McQueen979/murmur) 免费获取。若通过非官方渠道获得，请注意甄别。

本软件按“现状”（AS IS）提供，不保证无错误或适用于特定用途。因使用本软件产生的风险由使用者自行承担。

## 致谢

- [Electron](https://www.electronjs.org/) —— 桌面运行时与跨平台窗口 / 系统集成能力
- [Chromium](https://www.chromium.org/) —— 渲染引擎与 `HTMLAudioElement` 音频播放
- [Node.js](https://nodejs.org/) —— 主进程与开发工具链
- [shields.io](https://shields.io/) —— README 徽章
- [npmmirror Electron 镜像](https://npmmirror.com/mirrors/electron/) —— 国内网络下的 Electron 二进制镜像
- 所有提交 Issue、PR 和反馈的使用者
