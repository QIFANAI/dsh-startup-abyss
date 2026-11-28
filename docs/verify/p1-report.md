# ABYSS UI · P1 皮肤底座验收报告

> 日期：2026-11-25｜范围：隔离 verify host（`DSH_HOME=out/verify-home`，port 57126）
> 状态：**P1 通过（隔离环境）**；未安装到 desktop profile，未改真实 `~/.dsh`。
> 用户反馈：**空态双环不要** → 已从 `lib/skin.css`、P0 mock、规划文档移除，截图已重出。

---

## 1. 环境

| 项 | 值 |
|---|---|
| DSH | 0.2.2-rc.5（`DeepSeek Harness.exe`） |
| Host | `out/verify-home`；profile `verify`；插件以 junction 指向项目根 |
| URL | `http://127.0.0.1:57126/?token=…`（`out/verify-home/current-token.txt`） |
| 插件 | `dsh-startup-abyss@0.8.0`（未安装；仅 verify profile link） |
| Splash | `enabled:false` 做皮肤截图；`enabled:true` 单独做 handoff 测试 |
| 视口 | 1550×830、DPR 1、Chrome headless（CDP） |

启动/停止：

```powershell
pwsh -File tools\verify-host-abyss.ps1 -Start -Port 57126
pwsh -File tools\verify-host-abyss.ps1 -Stop -Port 57126
```

---

## 2. 本阶段新增/修改

| 文件 | 内容 |
|---|---|
| `lib/skin.css` | token 覆盖、7 面清空、背景层、guardian/immersive/stage、侧栏/顶栏/输入卡玻璃、交接、reduced/浅色降级 |
| `lib/skin.js` | 配置归一化、背景 video/poster、场景检测、三种构图、prime/reveal、设置页 API、诊断 |
| `lib/index.js` | `/skin.js` `/skin.css` `/ui-assets/*` 路由；`skin` 配置默认与归一化；skin+splash 注入（含分号隔离） |
| `lib/splash.js` | `__DSH_ABYSS_SPLASH_ACTIVE__`；开始时 `Skin.prime()`；`finish()` 时 `Skin.reveal()` |
| `lib/assets/` | `bg-1080.mp4`（19.0s/1080p24/CRF25/9.17MB）、`bg-ambient.mp4`（283KB）、poster / poster-blur |
| `package.json` | 0.8.0 |
| `tools/verify-host-abyss.ps1` | 隔离 host 启停 |
| `tools/p1-probe.mjs` | 实机截图 / 探针 / 零位移 / handoff |
| `tools/p1-modes.mjs` | ambient/poster/accent/reduced 模式 |
| `tools/p1-handoff.mjs` | 真 splash → skip → reveal |

> 安装链路未动：真实 desktop profile 仍是 `0.7.0`，没有执行 `install-abyss.ps1`。

---

## 3. 实测证据（`out/p1-probe.json`）

### 3.1 挂载

| 项 | 值 |
|---|---|
| html class | `abyss-skin abyss-revealed` |
| attrs | `data-abyss-level=glass`、`composition=guardian`、`bg=clear`、`motion=full`、`scene=hero` |
| ambient | `#dsh-abyss-ambient`，7 个子层，rect 0/0/1550/830，opacity 1 |
| video | `readyState=4`、`paused=false`、`duration=19`、`src=/dsh-abyss/ui-assets/bg-1080.mp4` |
| composer | 1 个；`::before` 为 conic-gradient；`backdrop-filter=blur(28px) saturate(1.35)` |
| sidebar | `backdrop-filter=blur(22px) saturate(1.2)`；右缘 inset 冷光 |

### 3.2 7 面清空

`body`、`.mP3x-q_frame`、`sidebarCol`、`centerCol`、`bottomRow`、`rightbarCol`、`[data-composer-seat]`、`[data-conversation-region=chat]`、`mainPanel`、`#root` 均为透明/皮肤接管；body/frame computed `backgroundColor=rgba(0,0,0,0)`。

### 3.3 零布局位移

10 个关键元素（侧栏、header、输入卡、输入座位、会话区、center、frame、phase、tablist、#root）在「皮肤开 → exit → 皮肤关」前后 `boundingRect` 最大差：

```
layoutMax = 0.00 px
```

### 3.4 三种构图

| 构图 | 证据 |
|---|---|
| guardian | 默认；`focusX=84 / focusY=68`；scale 1.68 / translate 34vw / 18vh；截图 `out/p1-guardian.png` |
| immersive | `apply({composition:'immersive'})`；人物居中、轻压暗；截图 `out/p1-immersive.png` |
| stage | `apply({composition:'stage'})`；右 38% 竖幅、左深水渐变、左缘 mask；截图 `out/p1-stage.png` |

三档都通过 `window.__DSH_ABYSS_SKIN__.apply()` 即时切换，不刷新、不重启。

### 3.5 背景模式 / 降级（`out/p1-modes.json`）

| 模式 | 结果 |
|---|---|
| clear | 1080p24 / 19s video，`readyState=4` |
| ambient | `bg-ambient.mp4`（960×540 预模糊），`readyState=4` |
| poster | video `display:none`/paused；poster `display:block` |
| accent | ambient `display:none`；composer 环 `display:none` |
| reduced-motion | 系统 emulate `reduce` → `data-abyss-motion=reduced`、`bg=poster`、video hidden/paused |

> 切换 video 源时出现 2 次 `net::ERR_ABORTED`（Media），是 `video.load()` 中断旧请求的预期行为，不是资源 404；主 probe `networkFailed=[]`。

### 3.6 交接（`out/p1-handoff.json`）

| 阶段 | 结果 |
|---|---|
| splash 启动 | `#dsh-abyss-root iframe` 存在；`html=abyss-booting abyss-skin`；`__DSH_ABYSS_SPLASH_ACTIVE__=true` |
| skip 前 | iframe 在；`abyss-booting`；`revealed=false`；背景 video paused |
| Esc skip 后 | iframe/ splash root 移除；`html=abyss-skin abyss-revealed`；`booting=false`；`scene=hero`；video `paused=false / currentTime=2.51 / readyState=4` |
| 异常 | `exceptions=[]`、`networkFailed=[]` |

> 说明：这条走的是真实 `splash.js finish('skip') → Skin.reveal()`；自然播完的 `done` 走同一个 `finish()`，18s 全程自然播放在 P5 再做一次。

### 3.7 截图

| 文件 | 内容 |
|---|---|
| `out/p1-guardian.png` | 默认守望 |
| `out/p1-immersive.png` | 沉浸居中 |
| `out/p1-stage.png` | 右侧舞台 |
| `out/p1-focus.png` | 输入卡聚焦 |
| `out/p1-bright.png` | 亮度 72/76 对比试拍（默认 70/74） |
| `out/p1-ambient.png` / `p1-poster.png` | 背景模式 |
| `out/p1-accent.png` | 仅 token 档 |
| `out/p1-reduced.png` | 系统 reduced-motion |
| `out/p1-splash.png` / `p1-handoff.png` | 启动交接前/后 |
| `_shots/UI_P1_总览.png` | 四视图总览 |

---

## 4. 已知问题 / 未验

| # | 项 | 状态 |
|---|---|---|
| 1 | 会话消息流、工具卡、代码块、弹层、菜单 | **P2**；P1 只做了底座 |
| 2 | 真实 desktop Electron / Windows 原生 titlebar | **P5**；verify 是 web 渲染 |
| 3 | 18s 启动动画自然播完的完整交接 | P5；P1 已测 skip 路径同一 `finish()` |
| 4 | 正文对比度正式测量 | P5；P1 目视通过，未标 PASS |
| 5 | headless 掉帧 | P1 探针 4–6 帧（软件渲染）；真实 GPU 待测 |
| 6 | verify host 首次登录弹窗 | 测试脚本自动点右上角关闭；真实 desktop 已有账号，不是皮肤问题 |
| 7 | stage 右侧人物裁切 | 设计选择；如不喜欢可切 guardian/immersive |
| 8 | `role=dialog` / `data-menu-material` 细节 | P2 复核；当前 token + inset 边已生效 |
| 9 | 空态双环 | **已移除**（2026-11-25 用户反馈）；P0/P1 截图与规划同步 |

---

## 5. 结论

P1 底座在隔离环境成立：

- 皮肤可开/可关，7 面清空，布局零位移（0.00px）。
- 三种构图、三种背景模式、accent/reduced 降级均可即时切换。
- 启动层与皮肤交接链路走通；视频在交接后恢复播放。
- 无 JS 异常；主探针无网络失败。

**可以进 P2**：会话流、用户气泡、过程组、工具卡、代码/表格、菜单/弹窗、运行行与消息入场。
