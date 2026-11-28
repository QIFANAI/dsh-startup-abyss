# ABYSS UI · P2 会话面验收报告

> 日期：2026-11-25｜范围：isolated verify host（`DSH_HOME=out/verify-home`，port 57126）
> 状态：**P2 第一遍通过（真实会话 DOM）**；仍未安装到 desktop profile。
> 说明：测试会话是当前项目会话的**副本**（310 turns / 151 tool cards），原始 desktop 会话未被修改。

---

## 1. 测试会话怎么来的

- 源：`~/.dsh/sessions/<workspace>-…/session-…/session.v4.jsonl.zstd`
- 复制到：`out/verify-home/sessions/<workspace>-…/…`
- `out/verify-home/storages/workspace.json` 增加 `dsh-starup-dafeiyu` 工作区（test-only）
- 结果：真实会话 `UI界面优化规划：动态背景与调试功能` 在 verify host 打开，`data-phase=active`，`data-chat-flow` 8，`data-message-bubble` 4，`data-tool` 151，`data-turn-process` 7。

> 这个副本用于渲染验收，不写回源会话。

---

## 2. 本阶段新增

| 文件 | 内容 |
|---|---|
| `lib/skin.css` | P2 会话面：用户气泡环/流光、markdown、代码块、表格、过程组、工具卡、附件卡、错误态、运行行、菜单、入场动画 |
| `lib/skin.js` | `markEntered()`：只给新增 `[data-chat-flow-key]` 加 `data-abyss-enter`；跟随尾部才动画；460ms 自动移除 |
| `tools/p2-open-session.mjs` | 打开副本会话并截图 |
| `tools/p2-dom.mjs` / `p2-rows.mjs` | 真实 DOM 探针（kind/class/rect/outerHTML） |
| `tools/p2-detail.mjs` | 展开过程组/工具卡截图 |
| `tools/p2-table.mjs` / `p2-markdown.mjs` | 表格/代码样式验证（含合成节点） |
| `tools/p2-menu.mjs` | 菜单材质截图/探针 |
| `tools/p2-layout.mjs` | 会话页零位移 + computed style |

---

## 3. 实测证据

### 3.1 真实 DOM 结构

`p2-rows.json` / `p2-dom.json`：

```
kinds = user, turn-process, context, assistant-step, tool-call,
        model-retry, steering, turn-tail, turn-error
user bubble class = _bubble_1sgyj_1, [data-message-bubble]
assistant markdown = _markdown_13jw0_5
tool root = [data-tool][data-state=ok|error], [data-tool="pwsh"]
process = [data-process-activity], [data-turn-process]
turn tail = [data-turn-tail] / [data-presented-file]
```

### 3.2 计算样式（`p2-layout.json`）

| 面 | 证据 |
|---|---|
| 用户气泡 | `background-image = linear-gradient(rgba(46,155,255,.14), rgba(46,155,255,.075))`；`box-shadow` 1px 青边 + 10/30 影；radius 19px；`::before` conic 环正在跑 `abyss-bubble-turn`/`abyss-bubble-breathe` |
| 过程组 | bg `rgba(111,232,255,.024)`；1px 青边；radius 8px |
| 工具卡（展开） | `p2-detail` 展开后 bg `rgba(111,232,255,.035)`；1px 边；807.8×286.5 |
| 附件卡 | bg `rgba(111,232,255,.035)`；1px 边；radius 10px |
| 错误态 | bg `rgba(255,107,122,.07)`；左 2px 红 + 1px 红边；radius 10px |
| 输入卡 | 渐变深蓝 + 28px 圆角 + 青环（P1 已验） |

### 3.3 零位移（chat）

10 个关键元素：user 行、气泡、过程组、过程标题、工具卡、附件、错误、输入卡、会话滚动容器、active phase。

```
layoutMax = 0.00 px
```

### 3.4 代码块 / 表格（合成节点）

真实会话当前视口没有代码块；表格存在但虚拟列表滚动位置不稳。用**合成节点**验证 CSS（不写入会话）：

- table：`box-shadow = inset 0 0 0 1px rgba(111,232,255,.08)`，th bg `rgba(111,232,255,.04)`。
- code block：bg `rgba(2,10,20,.62)`，1px 边 + 左 2px 青线。
- 截图：`out/p2-markdown-synth.png`；合成节点测完已从 DOM 移除。

### 3.5 菜单

`p2-menu.mjs` 探针：菜单 surface `box-shadow = inset 0 0 0 1px rgba(111,232,255,.10) + 0 18px 50px rgba(0,0,0,.45)`；截图 `out/p2-menu.png`。

### 3.6 异常

- `p2-layout.json`：`exceptions=[]`
- `p2-open-session` / `p2-detail` / `p2-menu`：`exceptions=[]`，主探针 `networkFailed=[]`

---

## 4. 截图

| 文件 | 内容 |
|---|---|
| `out/p2-chat-open.png` | 真实会话：气泡/附件/错误/输入卡 |
| `out/p2-process-expanded.png` | 过程组展开 |
| `out/p2-tool-open.png` | 工具卡展开（error 状态） |
| `out/p2-menu.png` | 菜单材质 |
| `out/p2-markdown-synth.png` | 代码/表格合成节点验证 |
| `_shots/UI_P2_总览.png` | 四视图总览 |

---

## 5. 已知问题 / 未验

| # | 项 | 状态 |
|---|---|---|
| 1 | 正常工具卡（`data-state=ok` 展开） | CSS 已落；当前视口在 y=878 外，截图未取到；P5 补 |
| 2 | 真实代码块 | 当前视口未渲染；合成节点验证 CSS；P5 用长会话补真实截图 |
| 3 | 真实表格 | DOM 有 1 个；虚拟滚动定位不稳；合成节点验证 CSS |
| 4 | 流式运行行 `[data-chat-running]` | CSS 已写；副本会话已停止，未做实时流式截图 |
| 5 | 新消息入场 `data-abyss-enter` | JS 已挂；无实时发送，未做动态录屏 |
| 6 | `role=dialog` / 快捷键弹窗 | 未单独截图；P1 token + P2 menu 边光已覆盖 |
| 7 | 对话正文对比度正式测量 | P5；目视通过 |
| 8 | 副本会话里出现“任务已停止”错误态 | 源会话在复制时被宿主重启截断；正好作为 error 态样本 |

---

## 6. 结论

P2 第一遍成立：真实会话 DOM 下，用户气泡、markdown、过程组、工具卡、附件、错误态、菜单、输入卡全部落到皮肤；**会话页布局零位移（0.00px）**；无 JS 异常。

**下一步**：P3 动效（消息入场、运行行、发送/流式/收尾、错误一次呼吸），P4 设置页与 UI 调试，P5 性能/对比度/真实流式与长会话补图，P6 打包安装。

