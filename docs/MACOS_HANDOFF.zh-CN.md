# Daymark · macOS 开发交接

> 给接手的 ChatGPT / Codex：请在 Mac 上直接继续开发。先核对代码版本和运行现状，再修复与 Windows 已确定行为不一致的地方。**两个平台的核心功能必须一致。凡是需要改变产品行为、保留平台差异或新增 Mac 专属交互的地方，逐项给出方案，等我确认后再改该项。** 其他已明确的工作可以继续。

## 1. 先确认你拿到的代码

- 仓库为 [HITgyh/daymark](https://github.com/HITgyh/daymark)，主分支为 `master`。Windows 本轮基线为 [bf1f4eb](https://github.com/HITgyh/daymark/commit/bf1f4eb6884bc3d4752c561b6d219ea94bd82ac3)，本地标签为 `v0.1.4`。可对照 [上一版至本轮的差异](https://github.com/HITgyh/daymark/compare/eccafec...bf1f4eb)。
- React、TypeScript、Zustand、Rust、SQLite 由两端共享。Windows 的三阶段修改及最后一次下拉菜单美化都已在该提交中。**先验证共享实现，避免在 Mac 上重复写一套。**
- Windows 已通过 39 项前端测试、44 项 Rust 测试及生产构建。尚未在 Mac 真机验收，不能据此判断 Mac 已完成。
- 本次同步指代码和功能。两台电脑的待办数据仍各自保存在本机，请勿用 Windows 数据库覆盖 Mac 数据。

在已有 Mac 仓库中先执行以下检查。若尚未克隆，可先执行 `git clone https://github.com/HITgyh/daymark.git` 并进入 `daymark`。

```sh
git status -sb
git remote -v
git fetch origin --tags
git log -5 --oneline --decorate
git branch -a --contains bf1f4eb
git diff --stat eccafec bf1f4eb
```

若 Mac 正在干净的 `master` 上且落后于远端，执行 `git pull --ff-only origin master`。有本地修改或分支分叉时先保留并检查 Mac 独有工作，避免强制重置、覆盖或重复应用补丁。用 `git merge-base --is-ancestor bf1f4eb HEAD` 确认当前分支已包含基线，退出码 0 表示包含。若远端缺少该提交，先核实来源和等价改动。

## 2. 按 Windows 实际行为逐项验收

| 范围 | Mac 必须达到的行为 |
| --- | --- |
| 普通任务 | 只填标题即可保存。支持无日期、今天、明天及自选日期。清除截止日期时同时清除截止时间。无日期任务不逾期、不进入今日或未来预览。重复任务仍需规则起始日期。 |
| 收件箱与未安排 | 收件箱是未归类任务的清单，可以有日期。未安排按截止日期为空跨清单筛选。工作清单中无日期的任务同时出现在工作和未安排，只有一条记录。 |
| 大窗口 | 侧栏有收件箱、今日、即将到来、未安排、全部任务、已完成和我的清单。今日单独展示逾期。清单可直达、查看未完成数量、创建、改名、改色。收件箱受保护，其他预设清单可删除，删除时转移任务、重复规则和默认清单设置。 |
| 小窗口 | 能在今日、即将到来、收件箱、未安排、全部任务和个人清单之间切换。重启记住选择，清单已删除则回到今日。搜索限当前视图，空清单不混入其他任务。支持快速添加、编辑、完成、删除。 |
| 事项集菜单 | 沿用自定义 `ViewPicker`，与应用共用圆角、主题色、图标、清单色点、选中勾和悬停状态。检查浅色和深色、长名称、小窗口、滚动、键盘选择、Esc 和点击外部收起。 |
| 今日预览 | 今日没有未完成任务时，包括今日已全部完成时，按日期分组预览最近 **6 条**未来未完成任务。跨日期合计 6 条，不限天数，不修改原日期。逾期另列、不占名额。已完成可展开。手动切到即将到来可以查看更远的任务。 |
| 重复任务 | 保留 30 天滚动生成，对稀疏规则补足未来预览。验证半年后才开始的年重复任务、结束日期、完成和删除后的补位，以及已删除实例不会重生。 |
| 数据 | SQLite 和 JSON 导出格式均已升至 v3。用副本验证旧库升级、无日期任务导入导出、删除预设清单后恢复备份不会重新出现。 |

两个窗口都应按创建入口设置默认值，用户可以手动修改。

| 创建位置 | 默认截止日期 | 默认清单 |
| --- | --- | --- |
| 今日 | 今天 | 设置中的默认清单 |
| 即将到来顶部或小窗口快速添加 | 明天 | 设置中的默认清单 |
| 大窗口的具体日期分组 | 该组日期 | 设置中的默认清单 |
| 收件箱或个人清单 | 无日期 | 当前清单 |
| 未安排或全部任务 | 无日期 | 设置中的默认清单 |

## 3. 第一项需要单独讨论的差异：Mac 菜单栏面板

Mac 有三个窗口。桌面小窗口为 `widget`，大窗口为 `manager`，点击菜单栏图标出现的附加面板为 `panel`。**请分别打开验证，尤其不要把 panel 当成桌面小窗口。** Mac 默认可能静默启动，先从菜单栏选择「打开小窗口」。

已确认 `src-tauri/src/commands/mod.rs` 的 `get_widget_data` 按窗口标签分流，`src-tauri/src/database/tasks.rs` 的 `widget_for_window` 为 panel 保留了旧规则。该面板当前只读，今天完全没有任务时才预览明后两天。今日全部完成或下一条任务在 5 天后时，面板与桌面小窗口可能显示不同的结果。

请把以下两个决定分开询问我，给出你的建议和影响。下列建议尚未批准。

1. **面板显示哪些任务？** 建议与两端桌面小窗口共享今日预览查询，包括今日全完成、不限天数、最多 6 条及逾期独立展示。面板继续限制高度并允许滚动。另一个方案是只保留打开统一小窗口的快捷入口，代价是少一次直接预览。
2. **面板允许哪些操作？** 建议先保留只读预览，提供进入完整小窗口和大窗口的入口。需要讨论是否也要在面板切换事项集、勾选完成或快速添加，以及是否跟随桌面窗口当前清单。若加入编辑，需处理面板失焦关闭、键盘焦点和误触。

未确认前，不要直接删掉 panel 分支或把旧行为当成已接受的长期差异。确认后同步修改 Rust 查询、面板文案、空状态、尺寸逻辑和相关测试。其他平台差异也逐项说明 Windows 行为、Mac 实测、原因、推荐方案、备选方案和影响。不要为适配 Mac 缩减 Windows 功能。

## 4. Mac 实机工作顺序

1. 核对环境。参考 README，使用 Xcode Command Line Tools、Rust stable 和 npm，Node.js 建议与 CI 一致使用 24。确认当前 Mac 架构、系统版本和已有安装。
2. 首次运行新版前，退出旧版 Daymark，包括菜单栏进程。先备份 `~/Library/Application Support/com.daymark.app/`，如有 SQLite 的 WAL 和 SHM 文件一并保留。尽量用隔离的测试账户或数据副本做迁移及替换导入测试。不要让旧版再写入已升级的数据库。
3. 先执行以下命令，记录原始失败项，再开始改动。

   ```sh
   npm ci
   npm test
   npm run build
   cargo test --manifest-path src-tauri/Cargo.toml
   npm run tauri dev
   ```

4. 用同一组测试数据验收。先建一条逾期、两条今日、一条工作清单无日期任务。再分别在 5、5、10、40、90、365、520 天后创建 7 条任务。完成两条今日任务后，应显示 6 条未来任务，最远到第 365 天。再完成一条预览任务，第 520 天的任务应补入。切到工作清单快速添加，检查未安排视图及重启后的选择。单独记录 panel 结果。
5. 检查 Mac 原生行为，包括菜单栏定位和失焦关闭、Dock 显隐与重新打开、关闭和退出、窗口置顶与拖动缩放、登录启动、跨午夜刷新、多个窗口数据同步。重点检查 WKWebView 中菜单浮层被裁切、透明背景、滚动和键盘焦点。按 [手工检查清单](MANUAL_TEST_CHECKLIST.md) 补测。
6. 修复确定性问题后重跑测试，退出开发实例，再执行 `CI=true npm run tauri build`。检查 `src-tauri/target/release/bundle/macos/Daymark.app` 和 `src-tauri/target/release/bundle/dmg/*.dmg`，在 Mac 上实际打开构建出的应用验证。当前采用临时签名，未做 Apple 公证。
7. 最后用中文汇报已同步功能、Mac 实测结果、待我决定的差异、修改文件、测试和产物路径。未实测项目明确标出。共享代码有变动时列出 Windows 需要回归的项目。

## 5. 快速定位

| 关注点 | 文件 |
| --- | --- |
| 窗口路由、原生菜单、托盘与 Dock | `src/App.tsx`、`src-tauri/src/lib.rs`、`src-tauri/src/tray/mod.rs`、`src-tauri/tauri.macos.conf.json` |
| 桌面小窗口和选择器 | `src/pages/WidgetPage.tsx`、`src/components/widget/ViewPicker.tsx`、`QuickAdd.tsx`、`WidgetTaskRow.tsx` |
| 菜单栏面板 | `src/pages/PanelPage.tsx`、`src/pages/PanelPage.test.tsx`、`src-tauri/src/commands/mod.rs` |
| 大窗口、任务默认值和编辑 | `src/pages/ManagerPage.tsx`、`src/components/manager/`、`src/lib/taskViews.ts`、`src/components/tasks/TaskEditorDialog.tsx` |
| 数据刷新、类型和文案 | `src/stores/appStore.ts`、`src/types/index.ts`、`src/lib/i18n.ts` |
| 数据库与查询 | `src-tauri/src/database/` 中的 `mod.rs`、`tasks.rs`、`series.rs`、`categories.rs`、`models.rs`、`export.rs` |
| 回归测试 | `src/pages/TaskViews.test.tsx`、`src/components/tasks/TaskEditorDialog.test.tsx`、上述 Rust 模块的单元测试 |

**发布提醒**：基线 Git 标签是 `v0.1.4`，但 `package.json` 和 `src-tauri/tauri.conf.json` 仍是 `0.1.3`。当前工作只涉及 macOS 适配与本地验证。不要顺手修改标签、发布 Release 或手动运行 GitHub Actions。现有 `.github/workflows/ci.yml` 的手动运行也会进入发布流程，可能覆盖已有同名附件。
