# 深海回响 ABYSS · DeepSeek Harness 启动动画 + UI 皮肤

> 非官方（unofficial）DSH 插件：18.0 秒冷启动动画 + 全界面深海皮肤 + 一页可视化设置。
> **完整开源、无损无阉割**：`lib/` 内含 0.8.1 的全部 17 个运行文件与 11 个素材（含人物视频），不删素材、不降码率、不做“公开版降级”。

![启动动画](docs/screenshots/splash.png)
![ABYSS 界面](docs/screenshots/ui.png)
![设置页](docs/screenshots/settings.png)

## 这是什么

- **启动动画**：18.0 秒，13 镜 / 七级回波 / 分辨率递进。双视频（主片 + 边缘光通道，1920×1080@60）+ 18.0s 环境音；点击 / `Esc` / 空格跳过。
- **UI 皮肤**：19.0s 无缝深海动态背景（清晰 1080p / 预模糊 / 静态海报 / 关闭）、侧栏与输入卡毛玻璃、流光·呼吸·旋转、HUD 角标、颗粒 / 焦散 / 扫描线、浅色宿主观感。
- **设置页**：`设置 → 深海回响 ABYSS`，**4 组 41 行**——启动动画、界面皮肤、UI 调试、诊断与关于；改完即时生效。
- **宿主侧**：10 条路由（启动页 / 皮肤 / 配置 API / 双素材通道，支持 Range），桌面宿主走 `webserver/index-inject`，非桌面走 `tapIndex`。
- **零联网**：运行时没有任何外部请求，素材全部由插件从本地 `lib/` 读取。

## 安装

### 方式 1：组合包（推荐，给不想折腾的人）

1. 到 [Releases](https://github.com/QIFANAI/dsh-startup-abyss/releases/latest) 下载
   `deep-abyss-combo-v0.8.1.zip`（解压后是中文目录，内含全部安装/校验脚本与说明）；
2. **完全退出 DSH（含托盘）**；
3. 解压后双击 `安装.cmd`；
4. 重新打开 DSH：首屏播放启动动画，`设置 → 深海回响 ABYSS` 显示 `v0.8.1`。

组合包里带 `00-给DSH的安装说明.md`、直装/校验/卸载脚本与校验清单；也可以把 zip 直接拖进 DSH 对话框，让 agent 按说明安装。

### 方式 2：tgz（DSH 插件页 / plugin_manager）

1. 从 Releases 下载 `dsh-startup-abyss-0.8.1.tgz`（32,049,348 B）；
2. 完全退出 DSH；
3. 打开 DSH → 插件页 → **添加插件** → 选择该 tgz；或让 agent 执行
   `plugin_manager(action="install_bundle", target="file:<tgz 绝对路径>")`；
4. 完全退出 DSH 再打开。

### 方式 3：从源码构建

```powershell
git clone https://github.com/QIFANAI/dsh-startup-abyss.git
cd dsh-startup-abyss
pwsh -NoProfile -File tools\pack-abyss.ps1
# 产物：releases\dsh-startup-abyss-0.8.1.tgz
```

> 源码重建的 tgz 会因 README 不同而与 Release 里的 0.8.1 资产哈希不同；`lib/` 的 17 个文件与 11 个素材逐字节一致。

**升级提醒**：必须完全退出 DSH 再覆盖。运行中的宿主会锁住 `hero.mp4` / `bg-*.mp4`，用 pnpm 在运行中换目录会 `EPERM` 并可能把包剪残。

## 设置页

| 组 | 能调什么 |
|---|---|
| 启动动画（7） | 启用 / 播放时机（每会话·每天·每次）/ 速度 60–140% / 声音 / 音量 / 允许跳过 / 减弱动态 |
| 界面皮肤（23） | 启用 / 档位（全效·标准·极简·关闭）/ 预设（深水·冰层·单色）/ 构图（守望·沉浸·舞台）/ 背景（清晰·预模糊·海报·关闭）/ 不透明度 / 亮度 / 人物 X·Y / 玻璃 / 模糊 / 颗粒 / 焦散 / 扫描线 / 动效 / 跟随系统 / 视差 / 焦点压暗 / 流光 / 呼吸 / 旋转 / HUD / 浅色宿主 |
| UI 调试（8） | 调试叠层 / 场景强制 / A/B / 背景视频状态 / 帧率采样 / 选择器自检 / 布局零位移 / 诊断 JSON |
| 诊断与关于（3） | 版本 / 宿主画像 / 当前场景 / 重播 / 恢复默认 / 重新读取 |

配置落 `~/.dsh/dsh-startup-abyss.json`，安装与升级**不会覆盖**它；删掉即恢复默认。URL 加 `?abyss-safe=1` 可临时关皮肤。

## 仓库结构

```
lib/                    # 插件运行时（Host + 客户端 + 启动页 + 全部素材）
  index.js              #   Host：10 条路由 + 注入
  client.js             #   设置页（4 组 41 行）
  skin.js / skin.css    #   UI 皮肤
  splash.js / splash.css#   启动层
  splash/index.html     #   启动动画页（18.0s / 13 镜）
  splash/assets/        #   hero / edge / ambience / 字体 / 品牌
  assets/               #   bg-1080 / bg-ambient / 海报
docs/                   # 设计施工图、验收报告、截图、逐文件哈希
tools/                  # pack-abyss.ps1（重建 tgz）、host-smoke.mjs（挂载烟测）
package.json
cordis.patch.yml
```

## 素材与体积

- `lib/` 共 **32,240,866 B**：5 个媒体（hero 13.27 MB + edge 8.37 MB，1920×1080@60 / 14.82s；ambience 18.0s；bg-1080 9.17 MB / 19.0s；bg-ambient 283 KB）+ 2 张海报 + 品牌 SVG + 3 个 Montserrat 字体 + 代码。
- 逐文件 SHA256 见 [docs/HASHES.md](docs/HASHES.md)；可以用 `node tools/host-smoke.mjs .` 做 Host 挂载烟测。
- 字体 Montserrat 为 SIL OFL 1.1；品牌标识归 DeepSeek，仅用于还原宿主视觉；完整素材随仓库公开，相关责任由发布者承担（见 [THIRD-PARTY-NOTICES.md](THIRD-PARTY-NOTICES.md)）。
> 说明：Release 的 tgz 内 `README.md` 是 0.8.1 原始文件，其中“仅本机自用/不得分发”的旧说明写于公开发布之前；作者已授权公开，冲突时以本仓库 README 与 [THIRD-PARTY-NOTICES.md](THIRD-PARTY-NOTICES.md) 为准。

## 验证

- 0.8.1 发布包 21/21 文件与 `lib/`、与安装副本逐字节一致；11/11 素材齐全。
- 清洁房（Windows PowerShell 5.1，空 profile，路径含中文与空格）：直装 21/21，`verify.ps1` PASS 11 / FAIL 0。
- 真实 Electron 清洁房：启动层播放、`Esc` 交接、皮肤挂载、背景视频 `readyState 4 / 1920×1080`、设置页 41 行 / 4 组 / `v0.8.1`、0 个页面异常。
- 独立对抗审计：抓出并修复卸载/解压/锁文件 3 个缺陷后复测通过，结论「可交付」。

## 已知问题

- 启动页 HUD 的 `BUILD` 行是 0.8.1 源码里的静态字符串 `ABYSS · v0.1.0`，设置页显示的是 `v0.8.1`。为保持与 0.8.1 逐字节一致，本仓库未改；计划在 0.8.2 修。
- 只在 DSH 0.2.2-rc.5 / Windows 10-11 x64 实测；macOS/Linux 走 `plugin_manager` 安装，未在 mac 真机验证。
- 性能数据来自开发机（GTX 1650 Ti / 144Hz）：全效 idle 142fps、滚动 118–122.5fps；不同机器会有差异。

## 许可

- **代码**（`lib/*.js`、`lib/*.css`、`lib/splash/index.html`、`package.json`、`cordis.patch.yml`、`tools/*`）：MIT，见 [LICENSE](LICENSE)。
- **素材**：随仓库完整公开；作者承担相关第三方权利责任，不额外附加“禁止再分发/商用”的限制。
- 本项目是非官方插件，不代表 DeepSeek；使用风险自负。

---

**English**: An unofficial DeepSeek Harness plugin: an 18-second cold-boot cinematic plus a full deep-sea UI skin, with a 4-group settings page. The repository ships the complete 0.8.1 runtime and all 11 media assets (no trimming). Code is MIT; install from the Releases combo package or the tgz.
