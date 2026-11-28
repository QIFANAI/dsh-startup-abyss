# ABYSS UI · P3 状态动效验收报告

> 日期：2026-11-25｜范围：isolated verify host（`out/verify-home`，port 57126）
> 状态：**P3 第一遍通过（合成 streaming 行 / 真实会话 DOM）**；未安装到 desktop。
> 说明：真实模型流式请求没有发起；streaming 用一个合成 `[data-chat-running]` 行驱动状态机，其余动效在真实会话里测。

---

## 1. 本阶段新增

| 文件 | 内容 |
|---|---|
| `lib/skin.css` | 发送 240ms 脉冲、流式环 4.8s、running 扫描、进程图标呼吸、收尾 800ms、错误一次 600ms 赤光、入场时长分档、reduced/off 关闭 |
| `lib/skin.js` | `data-abyss-sending` / `data-abyss-finished` / `data-abyss-error` 状态；streaming 结束 flash；新错误行 key 去重；`window.__DSH_ABYSS_SKIN__.flash()` |
| `tools/p3-motion.mjs` | 合成 streaming 行、发送/错误/入场触发、CDP screencast、3s 滚动 FPS/longtask |
| `out/p3-streaming.mp4` | 12s 录屏（screencast 360 帧） |
| `out/p3-streaming.gif` | 6s 摘录（4.2MB） |

---

## 2. 实测证据（`p3-motion.json`）

### 2.1 Streaming

合成行 `<span data-chat-running>ABYSS 正在解析回波 · 12.4k tok/s</span>`：

```
diagnostics.state: { scene:'chat', streaming:true, sending:false, error:false }
running: bg = linear-gradient(90deg, rgba(111,232,255,.02), rgba(111,232,255,.08), rgba(111,232,255,.02))
         shadow = inset 0 0 0 1px rgba(111,232,255,.12)
         animation = abyss-running-scan
```

屏幕截图：`out/p3-streaming.png`；录屏：`out/p3-streaming.mp4` / `.gif`。

### 2.2 Sending

设置 `data-sending` + `flash('sending')`：

```
diagnostics.state.sending = true
sendingAttr = true
```

截图：`out/p3-sending.png`（240ms 脉冲窗口内）。

### 2.3 Error

`flash('error')` 触发已有 `turn-error` 行：

```
diagnostics.state.error = true
row.animation = abyss-error-breath
row.shadow = red 2px inset + red .333 inset + 19.3px glow（600ms 峰值附近）
```

截图：`out/p3-error.png`。

### 2.4 Finish

移除合成 running 行后：

```
diagnostics.state.streaming = false
（data-abyss-finished 已在 820ms 后自动清除）
```

截图：`out/p3-finish.png`；收尾光是 800ms 一次性，不是常驻动画。

### 2.5 新消息入场

合成一条新的 `[data-chat-flow-key]` 行后 80ms：

```
enter.marked = true
```

即 `markEntered()` 只给新增行加 `data-abyss-enter`，460ms 后移除；历史行不重放。

### 2.6 长会话滚动

在 310-turn 会话（虚拟列表可见高度 2134px）上程序化滚动 3s：

| 指标 | 值 |
|---|---|
| frames | 419 |
| duration | 3006ms |
| fps | **139.4**（headless 未锁帧，仅作回归对比） |
| maxGap | 27.9ms（单帧） |
| long tasks | **0** |
| 当前动画数 | 18 |
| scrollHeight | 2134 |

> 这不是真实 GPU 的 60fps 验收；只证明当前实现没有长任务、没有随滚动新增大量动画。真实 GPU/Electron 在 P5 测。

### 2.7 异常

`exceptions=[]`；`networkFailed=[]`。

---

## 3. 截图 / 录屏

| 文件 | 内容 |
|---|---|
| `out/p3-streaming.png` | 合成 running 行 + composer 流式态 |
| `out/p3-sending.png` | 发送脉冲 |
| `out/p3-error.png` | 错误赤光 |
| `out/p3-finish.png` | 收尾后 |
| `out/p3-streaming.mp4` | 12s CDP screencast（1.75MB） |
| `out/p3-streaming.gif` | 6s 摘录（4.2MB） |
| `_shots/UI_P3_总览.png` | 四视图总览 |

---

## 4. 已知问题 / 未验

| # | 项 | 状态 |
|---|---|---|
| 1 | 真实模型 streaming | 未发起；用合成 `[data-chat-running]` 驱动。P5 用真实请求补 |
| 2 | 真实 60fps / Electron GPU | P5；当前 headless 139fps 只作回归 |
| 3 | `data-abyss-finished` 截图 | 820ms 一次性，截图时已清除；视觉收尾光有 CSS，P5 可逐帧录 |
| 4 | 发送脉冲峰值 | 截图在 260ms；峰值在 55% 处，P5 可补逐帧 |
| 5 | 错误呼吸是旧错误行触发 | 新错误 key 的去重逻辑已写，未等真实新错误 |
| 6 | 正文对比度 | P5 |
| 7 | 真实代码块/表格/正常工具卡 | P2 已列；P5 补 |

---

## 5. 结论

P3 第一遍成立：

- 发送 / 流式 / 收尾 / 错误四个状态都有独立属性与动画，且互不覆盖。
- 新消息入场只作用于新增行。
- 310-turn 会话滚动 3s 无 long task，动画数稳定（18）。
- 录屏链路可用（CDP screencast → mp4/gif）。

**下一步 P4**：设置页 + UI 调试（字体/构图/背景/动效/玻璃滑块、选择器自检、场景强制、A/B、视频控制、诊断 JSON）。仍未安装到真实 desktop。
