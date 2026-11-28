# ABYSS UI · P4 设置页 + UI 调试验收报告

> 日期：2026-11-25｜范围：isolated verify host（`out/verify-home`，port 57126）
> 状态：**P4 第一遍通过（真实 verify host / 真实会话副本）**；未安装到 desktop。
> 配置路径：`out/verify-home/dsh-startup-abyss.json`（真实 desktop 未被修改）

---

## 1. 本阶段交付

| 文件 | 内容 |
|---|---|
| `lib/client.js` | 重写设置页：启动动画 / 界面皮肤 / UI 调试 / 诊断与关于，共 4 组、40 行控件；即时 apply + 220ms 防抖保存 |
| `lib/index.js` | `/dsh-abyss/config` 增加 `facts`；POST 支持嵌套 `skin` 合并；原子写 + `.bak`；reset 完整回默认 |
| `lib/skin.js` | `setDebug()` / `forceScene()` / `setVideo()` / `abToggle()` / `flash()`；选择器自检、布局 Δ、一次性 FPS 采样 |
| `lib/skin.css` | 设置页配套；调试虚线框（宿主元素 outline，避免全屏透明层）；强制场景样式 |
| `tools/p4-settings.mjs` / `p4-controls.mjs` / `p4-debug-chat.mjs` / `p4-overlay.mjs` | 设置页打开、控件、调试、关闭设置后的叠层 |

---

## 2. 设置页

- 入口：账号菜单 → 设置 → 深海回响 ABYSS。
- 4 组：
  1. **启动动画**：启用、播放时机、速度、声音、音量、跳过、减弱动态、重播。
  2. **界面皮肤**：启用、档位、预设、构图、背景模式、不透明度、亮度、focusX/Y、玻璃、模糊、颗粒、焦散、扫描线、动效档、视差、焦点压暗、流光、呼吸、旋转、HUD 角标、浅色宿主。
  3. **UI 调试**：叠层、场景强制、A/B、背景视频、调试指标、选择器自检、布局零位移、复制诊断。
  4. **诊断与关于**：版本、宿主画像、当前场景、恢复默认、重新读取。
- 改动即时 `Skin.apply()`；状态行显示「已保存 · 即时生效」；220ms 防抖写盘。
- 配置 API：
  - `GET /dsh-abyss/config` → `{ok, config, defaults, version, file, facts}`
  - `POST` → 保存/ reset，返回 `{ok, config, defaults, facts}`
  - `facts`：`platform/arch/profile/node/pluginVersion/configFile/logFile`

### 2.1 实测（`p4-controls.json`）

| 项 | 结果 |
|---|---|
| 设置页 | `panel=true`，39+ 行（调试指标行加入后 40 行） |
| FocusX 滑块 | 拖到 88 → 诊断 `skin.focusX=88`，状态「已保存 · 即时生效」 |
| A/B | 200ms 时 `abyss-skin=false`、ambient 移除；1.3s 后恢复 `true` |
| 视频暂停 | `paused=true`，`readyState=4`，`duration=19` |
| Debug 叠层 | 最终为 outline 虚线框 + 设置页内诊断；初版浮层已移除，详见 §3.3 |

### 2.2 配置写盘（直接 API 验证）

```
GET  facts.profile      = desktop
GET  facts.pluginVersion= 0.8.0
GET  facts.configFile   = ...\out\verify-home\dsh-startup-abyss.json
POST focusX=86           -> savedFocusX=86, fileFocusX=86, .bak=true
POST reset               -> 恢复 defaults
```

`.bak` 在主写前生成；主写用临时文件 + rename，Windows 目标被占用时退回覆盖写。

---

## 3. UI 调试

### 3.1 选择器 / 布局（`p4-debug-chat.json`）

真实会话（310 turns / 151 tools）打开设置页 + Debug：

```
必修选择器：8/8 命中
可选选择器：2/4 命中（[data-chat-running]、[data-menu-material] 空闲时不存在）
布局零位移：0 px
场景：chat · 构图 guardian · 动效 full
```

必需 8 个：composer-card / composer-input / phase / chat-flow / chat-flow-key / message-bubble / process-activity / turn-process。  
可选 4 个：chat-running / presented-file / dialog / menu-material。

### 3.2 场景强制

- `forceScene('streaming')`：`data-abyss-force="streaming"`，`data-abyss-streaming` 置位，composer 环转蓝青。
- 不落盘，再点一次取消；取消时 `data-abyss-finished` 走 800ms 收尾。
- `hero/chat/focus/sending/dialog` 同理；只改皮肤状态，不动宿主布局。

### 3.3 调试叠层性能修正

初版浮层诊断条（fixed 全屏透明层 + 7 个 box）在 headless 软件渲染下把 rAF 从 **144fps 压到 ~15fps**；仅去掉浮层、保留虚线框后恢复：

| 场景 | FPS |
|---|---|
| 设置页打开，Debug 关 | 143.3 |
| 设置页打开，Debug 开（仅 outline） | **117.8** |
| 关闭设置，outline 仍开 | **110–126** |
| 初版浮层（已移除） | ~15 |

因此最终形态：
- **不在页面上放浮层诊断条**；诊断数据进设置页「UI 调试」组。
- 叠层仅用宿主元素的 `outline: 1px dashed` 标记：侧栏 / 顶栏 / 会话 / 输入卡 / 运行行 / dialog / menu。
- 设置弹窗打开时 outline 自动隐藏（避免 backdrop + 叠层软件渲染掉帧）；关闭设置后显示。
- FPS 为**一次性 rAF 采样**，不是持续监控，避免自身影响帧率。

---

## 4. 截图

| 文件 | 内容 |
|---|---|
| `out/p4-settings.png` | 设置页顶部：启动 + 皮肤 |
| `out/p4-debug-chat.png` | 设置页 UI 调试组：8/8 必需、2/4 可选、FPS 117.8、layout 0 |
| `out/p4-debug-overlay.png` | 关闭设置后的虚线框（侧栏/顶栏/会话/输入卡） |
| `out/p4-force-overlay.png` | 强制 streaming + 虚线框 |
| `_shots/UI_P4_总览.png` | 四视图总览 |

---

## 5. 已知问题 / 未验

| # | 项 | 状态 |
|---|---|---|
| 1 | 真实 desktop Electron 性能 | P5；当前是 headless 软件渲染，117fps 仅相对回归 |
| 2 | 浮层诊断条 | 已改为设置页内诊断 + outline；如用户坚持浮层，P5 需另做低开销实现 |
| 3 | 复制诊断 JSON | 按钮已接 clipboard；headless 权限未验 |
| 4 | 重播启动动画 | 0.7.0 既有能力，P4 未重新录屏 |
| 5 | 可选选择器缺失 | `chat-running`/`menu-material` 空闲时本来就无；设置页显示「可选」而非失败 |
| 6 | 配置写失败提示 | Host 写失败静默，前端不一定收到错误；P5 加错误回执 |
| 7 | 对话框/弹窗单独截图 | P5 |
| 8 | 安装到 desktop | P6；当前 desktop 仍 0.7.0 |

---

## 6. 结论

P4 第一遍成立：

- 设置页 4 组 40 行，全部接 `Skin.apply()` 即时生效；配置原子写 + `.bak`。
- 选择器自检（8 必需 + 4 可选）、布局 Δ、场景强制、A/B、视频控制、诊断 JSON 均可用。
- 调试叠层改为「设置页内诊断 + 宿主元素虚线框」，解决初版浮层在软件渲染下 15fps 的回归；关闭设置后 110–126fps。
- 仍未安装到真实 desktop。

**下一步 P5**：真实 Electron GPU 性能、真实流式/新消息、正文对比度、正常工具卡/代码块/表格截图、负向与交接全链路；P6 打包安装与回滚。

