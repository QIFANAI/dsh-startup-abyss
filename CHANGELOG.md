# Changelog

## 0.8.1 — 2026-11-26

- 修复：覆盖安装时 `hero.mp4` 被运行中的宿主锁住、旧安装脚本先删后拷导致启动动画背景视频丢失；改为临时文件 + 原子替换，锁定则不删并报错。
- 修复：默认**不跟随系统**“减弱动效”（`skin.followSystem=false`），设置页新增「跟随系统减弱动效」开关；CSS 从 `@media (prefers-reduced-motion)` 改为 `[data-abyss-motion]`。
- 修复：桌面宿主不执行 `tapIndex`，注入改走 `webserver/index-inject` 行。
- 发布包 21 个文件 / 11 个素材，32,049,348 B。

## 0.8.0 — 2026-11-26

- 完整 UI 皮肤：动态背景、毛玻璃、输入卡流光/呼吸/旋转、HUD、颗粒/焦散/扫描线、浅色宿主。
- 设置页扩展为 4 组 41 行；新增 UI 调试组（选择器自检、布局零位移、场景强制、A/B、视频控制、诊断 JSON）。

## 0.7.0 — 2026-11-25

- 新增设置页（`settings.section`，id `startup-abyss`）与配置 API `GET/POST /dsh-abyss/config`。
- 启动层按 query 参数播放（speed / sound / vol / skip / calm）；设置页内重播。

## 0.6.0 — 2026-11-25

- 启动动画 v6：视频遮罩 `mask` → `clip-path`；边缘通道只在 1.2–3.1s 解码；不追帧（drift > 1.2s 才 seek + 看门狗自救）。
- 画质保持：hero 1080p60 CRF19、edge 1080p60 CRF26、`mix-blend-mode: screen`、150 粒子（纯 CSS）。

## 0.5.1 / 0.5.0 — 2026-11-25

- 背景素材换成 19.0s 无缝循环；UI 构图/预设/背景模式接线。

## 0.4.0 — 2026-11-25

- 启动片 18.0s 七级回波 / 13 镜定稿；双视频 + 环境音。

## 0.1.0 — 2026-11-24

- 首个可安装版本：启动动画 + 基础皮肤。
