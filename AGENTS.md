# AniLog AI 维护入口

本文件是后续 AI/自动化代理进入仓库时必须先读的项目约束。完整背景、架构、数据流、构建、发布说明见 [`docs/MAINTAINER_HANDOFF.md`](docs/MAINTAINER_HANDOFF.md)。

## 当前状态

- 当前正式版：`v0.8.0`，使用 React + Tauri 2 + Rust，共享 Windows/Android 业务核心，GitHub Latest；Android `versionCode=27`。
- 维护者于 2026-12-26 授权发布 `v0.8.0`（彻底修复 Android 端在右上角手动同步期间点击底栏切页或操作时界面的阻塞卡死问题：拆分 Android 原生桥接网络调用出 `call_lock`、将桥接/缓存相关 Tauri 命令全部改为 `async fn` 并经 `spawn_blocking` 卸载、将 `AniLogPlugin` 配置与安全存储命令移出 Android 主 UI 线程，同时为 Android Bangumi 集数同步补齐 3 次连续失败熔断与 35 秒读取超时，并修复同步完成后跨 tab 误触发季度强刷）。季度运行时映射与日期展示契约见 [`docs/CATALOG_MAPPING.md`](docs/CATALOG_MAPPING.md)；换季不应依赖硬编码作品或重新发包。
- 当前维护安排：保留 `v0.7.5`–`v0.7.9` 的同步、历史、通知、网络生命周期、运行时别名映射、AniList API 跟进、Bangumi 请求容错加固与追番总集数回填；公开默认 Bangumi 反代仍为 `https://sh1n.cc.cd/v0`。后续工作不得移动已发布的 `v0.7.5`–`v0.8.0` 标签或覆盖附件。
- Android 正式附件仅发布 `arm64-v8a`；Standard 与 Original 均不得回退为 universal APK。
- `electron/` 和 `android/` 继续作为 v0.5 回退实现保留；删除旧架构必须另行规划，不得夹带在普通修改中。
- 开始工作前先运行 `git status --short`，保留用户已有修改，不要擅自清理或重置。
- 当前维护主工作区是 `D:\AniList`；不要在 `C:\Users\Yang\.codex\worktrees` 下继续开发。若 Codex 自动创建了临时 worktree，先确认它是否为空/过时，再回到 `D:\AniList`。

## 强约束

- 标准版使用 Cargo feature `standard`；Original 使用 `original`。两者不能同时启用。
- Original 的 Rust、前端和 Android 三层都不得请求 Bangumi；标准版默认 Bangumi 反代为 `https://sh1n.cc.cd/v0`。
- 取消追番只删除对应作品的未完成任务；已完成任务必须作为观看历史保留。
- 共用 AniList ID 的 Bangumi 分篇必须按各自 subject/episode 保留任务；日期级日程不得触发精确通知，不得仅凭 `episode >= nextEpisode` 删除已播任务。
- Android 前后台必须传递完整任务记录及时间戳；自动补回的 `statusSource=airing` 待看任务不得覆盖已完成记录，手动撤销仍按更新时间合并。
- 有逐集证据确认尚未播出的完成记录进入 `completionReview`，保留原始记录，但不计入已看进度或自动写回。只有用户确认核对结果才可恢复计数或撤销完成；不得自动删除历史或猜测云端进度。
- WebDAV 只同步 `following`、`tasks`、`followingDeletedAt`，不得同步设备设置、通知开关、缓存或凭据。
- WebDAV 凭据不得进入状态 JSON、日志、提交、Issue 或文档。Windows 密码使用 Credential Manager，Android 密码使用 Android Keystore。
- Android 的 `createWatchTasks=false` 只关闭手机端自动创建观看任务，不得关闭播出通知。
- Android 后台依赖 AlarmManager/WorkManager，不要求进程常驻；不要改造成高频轮询。
- Android 每次 beta、rc、正式发布都必须递增 `bundle.android.versionCode`，并使用与 v0.5.0 相同的发布证书，否则无法覆盖升级。不得提交密钥、alias、密码或本机签名路径。
- `src-tauri/tauri.android-original.conf.json` 不是 Original 实际包名的唯一依据；`ANILOG_ANDROID_EDITION=original` 会在 Gradle 中切换为 `io.anilog.android.original`。
- 不要为了统一数字而直接统一旧浏览器实现与 Rust 实现的 Bangumi resolver version；两条实现需分别分析。
- AniList 请求分级与缓存契约见 [`docs/ANILIST_REQUEST_POLICY.md`](docs/ANILIST_REQUEST_POLICY.md)；缓存不进 WebDAV，跨 Android 前后台传递时保留原始获取时间。

## 修改与验证

- 依赖曾为释放磁盘空间而清理；首次构建先执行 `npm ci`。
- Android 正式构建必须使用 Android Studio JBR 21（本机路径见维护交接文档）；JDK 17 会出现 Java 21 源版本错误，JDK 25 会在 Gradle/AGP 最后阶段失败。
- 标准版 Rust：`cargo test --manifest-path src-tauri/Cargo.toml --features standard`。
- Original Rust：`cargo test --manifest-path src-tauri/Cargo.toml --no-default-features --features original`。
- Windows 开发：`npm run tauri:dev` / `npm run tauri:dev:original`。
- Windows 构建：`npm run tauri:build` / `npm run tauri:build:original`。
- 改共享状态、任务、同步、通知或跨平台桥接时，必须验证两个 edition 和 Windows/Android 两端。
- 只改文档时检查 Markdown 链接和 `git diff --check`，无需恢复依赖或重新打包。
- Android Standard/Original 共享 APK 输出目录，必须串行构建并立即复制改名；不能把后一次构建覆盖的 APK 当成前一个 edition。
- 发布前阅读 [`docs/MAINTAINER_HANDOFF.md`](docs/MAINTAINER_HANDOFF.md) 和 [`docs/RELEASING.md`](docs/RELEASING.md)，并确认使用的是 Tauri 正式流程还是 v0.5 回退流程。

## 安全边界

- 不把 WebDAV 账户、应用专用密码、签名密钥及其本机路径或用户状态提交到 Git。
- 不自动提交、推送、合并 PR、发布 Release 或标记 Latest，除非用户明确授权。
- 构建产物可清理，但 `release/tauri-v*` 中已有安装包（如 `v0.7.6`–`v0.8.0` 正式包与历史验收包）是本机发布或回退备份且受 Git 忽略。删除前应再次征得用户同意。
