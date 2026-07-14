# Changelog

## 0.5.7 (2026-07-14)

### Bug Fixes

- **macOS 双击/右键"用 WriteFlow 打开"无效**：主进程原用 `did-finish-load` 当"渲染就绪"信号，但该事件触发时 React 尚未 mount、`open-file-path` 监听器还没挂上，主进程 `send` 出去的文件 IPC 被丢弃（dev 模式时序不同故不复现，打包后才暴露）。改由渲染进程 mount 后主动发 `renderer:ready`，主进程收到前排队的文件路径、收到后回放。同时 `open-file`/`second-instance`/启动 argv 三条入口统一走 `openFileInRenderer`；app 最小化时补 `restore()` 再 `focus()`，窗口能正常弹起 (`index.ts`, `preload/index.ts`, `App.tsx`)
- **OS 打开文件 IPC 监听器泄漏**：`onOpenFilePath` 未返回 disposer，随 `openFileTab` identity 变化（语言切换、tab 切换）会累积重复监听器，一次打开触发多次 `openFileTab`。补返回 disposer 并在 `useEffect` 中 cleanup，与 `onMenuAction`/`onFileChanged` 对齐 (`preload/index.ts`, `App.tsx`)

## 0.5.6 (2026-07-13)

### Bug Fixes

- **macOS 右键"用 WriteFlow 打开"无效**：macOS 通过 `open-file` 事件传递文件路径，而非 argv。新增 `app.on('open-file')` 处理器并缓存待打开路径，同时补充 `electron-builder.yml` 的 mac `fileAssociations`，使双击/打开方式 .md 能正常进入编辑器 (`index.ts`, `electron-builder.yml`)
- **打开文件后误报"已被外部程序修改"**：watcher 注册时 macOS FSEvents 易在初始回调一次 `change` 事件，无快照对比导致首事件直接弹"外部修改"提示。`startWatching` 记录 baseline `mtime+size`，收到 `change` 后 stat 对比，未变化则忽略；保存后亦刷新 baseline (`fileWatcher.ts`)

## 0.5.5 (2026-07-06)

### New Features

- **应用内菜单栏（Windows/Linux）**：在没有全局菜单栏的平台，窗口顶部新增应用内菜单栏（文件/编辑/视图/帮助），含新建、打开、保存、另存为、撤销/重做、全选、切换侧边栏、关于等项 (`MenuBar.tsx`, `Layout.tsx`)

### Improvements

- **macOS 维持原生菜单栏**：应用内菜单栏仅在非 macOS 平台渲染，mac 上仍使用系统顶部原生菜单栏，避免重复 (`Layout.tsx`)

## 0.5.4 (2026-07-05)

### Docs

- **macOS 未签名应用 quarantine 处理说明**：补充从 GitHub 下载的未签名包提示"已损坏/无法验证"时的 `xattr -dr com.apple.quarantine` 解决方案 (`README.md`)

## 0.5.3 (2026-06-13)

### Bug Fixes

- **保存文件时误报"已被外部程序修改"**：保存自己打开的文件时仍弹出"已被外部程序修改，是否重新加载？"提示。保存期间暂停该文件的监听，避开 WriteFlow 自身写入触发的事件 (`fileWatcher.ts`, `ipc.ts`)
- **关于对话框博客链接更新**：博客地址更新为 jaqen.cc (`AboutDialog.tsx`)

## 0.5.2 (2026-06-07)

### Bug Fixes

- **重复打开同一文件创建多个 tab**：快速连续打开同一文件时去重检查失败。改用 ref 保存最新 tabs 状态避免 stale closure (`useTabManager.ts`)

## 0.5.1 (2026-05-30)

### Bug Fixes

- **大纲栏点击标题不跳转**：点击左侧大纲栏标题无法滚动到对应位置。原因是 ProseMirror `scrollIntoView` 作用于非滚动容器，改为手动计算并滚动外层容器 (`Sidebar.tsx`)

## 0.5.0 (2026-05-30)

### New Features

- **代码块复制按钮**：悬停代码块右上角出现复制按钮，点击将代码复制到剪贴板，按钮短暂显示复制成功反馈
- **代码块语言标签**：悬停代码块时右上角显示语言名称（如 JAVASCRIPT），方便识别代码类型

## 0.4.1 (2026-05-18)

### Bug Fixes

- **HTML 行内标签导致打开文件崩溃**：包含 `<xxx>` 行内 HTML 标签的 Markdown 文件打开时 ProseMirror 解析失败。改进 DOM parser 容错处理 (`schema.ts`)
- **编辑器视图同步**：修复切换标签页时大纲不更新的问题

## 0.4.0 (2026-05-16)

### New Features

- **外部文件变更检测**：当文件被外部程序修改时自动提示重新加载，避免覆盖他人的更改

## 0.3.1 (2026-05-16)

### Improvements

- 新增 macOS Intel (x64) 安装包构建
- README 添加百度网盘下载链接（国内用户加速）
- 下载表格补充各平台说明（哪个文件对应哪个系统）
- GitHub 仓库设置优化（开启 Discussions、关闭 Wiki/Projects、添加 Topics）

## 0.3.0 (2026-05-14)

### New Features

- **右键"打开方式"**：注册 `.md` 和 `.markdown` 文件关联，安装后可右键用 WriteFlow 打开文件
- **单实例运行**：已打开时再次双击 .md 文件，会在已有窗口中新开标签页

## 0.2.2 (2026-05-14)

### Bug Fixes

- **关闭未保存文档后下次启动又出现**：关闭 untitled 标签页时未清除备份，导致重启后自动恢复 (`useTabManager.ts`)

## 0.2.1 (2026-05-13)

### Bug Fixes

- **打包后页面空白（工具栏/侧边栏消失）**：渲染进程中 `require()` 在生产环境不可用，改为 ES import。影响文件：`markdown.ts`、`schema.ts`
- **关于页面版本号不更新**：版本号从硬编码改为从 `package.json` 动态读取

### Improvements

- 开源准备：协议从 MIT 更换为 GPL v3
- 补全 `package.json` 仓库元数据（repository、bugs、homepage、keywords）
- 重写 CONTRIBUTING.md，补充项目结构、代码规范、PR 要求
- GitHub Issue/PR 模板更新
- README 添加 GitHub Release badge、微信二维码
- 添加测试框架（Vitest），覆盖 outline、wordCount、markdown 解析、i18n 完整性
- 添加 GitHub Actions CI（三平台构建）
- `.gitignore` 补充 `docs/superpowers/` 和 `test_selfcheck.html`

## 0.2.0 (2026-05-12)

### New Features

- **代码块语法高亮**：集成 highlight.js，支持多语言高亮，亮色/暗色双主题配色
- **数学公式**：支持 `$...$` 行内公式和 `$$...$$` 块级公式，KaTeX 渲染
- **任务列表**：支持 `- [ ]` / `- [x]` 待办事项，可点击 checkbox 切换状态
- **脚注**：支持 `[^1]` 脚注引用和定义（markdown-it-footnote）
- **Tab/Shift+Tab 列表缩进**：在列表项中用 Tab 缩进、Shift+Tab 反缩进
- **表格表头**：区分 `<th>` 和 `<td>`，表头自动加粗高亮
- **跨平台打包**：新增 macOS (dmg) 和 Linux (AppImage) 构建目标

### Bug Fixes

- **图片保存路径不可移植**：保存 md 文件时 `local://` 绝对路径自动转回相对路径
- **关闭所有文件后侧边栏未隐藏**：无标签页时自动隐藏侧边栏

### Improvements

- **保存失败提示**：保存/另存为失败时弹出提示（三语 i18n）
- 清理废弃代码（`EditorView.tsx`、`useFileIO.ts`）

## 0.1.1 (2026-05-10)

### Bug Fixes

- **打包后页面空白**：生产环境 renderer 文件被 electron-builder 移至 `extraResources`，主进程仍从 asar 内部路径加载导致找不到 HTML 文件。改用 `process.resourcesPath` 定位 (`src/main/index.ts`)
- **工具栏插入图片无法显示**：Electron 安全策略阻止 `file://` 协议加载本地图片。注册自定义 `local://` 协议绕过限制，支持中文路径 (`src/main/index.ts`)
- **Markdown 文件中相对路径图片无法显示**：`![](./images/pic.png)` 等相对路径基于 HTML 页面而非 md 文件解析。打开文件时自动根据 md 文件目录转为 `local://` 绝对路径 (`src/renderer/src/editor/markdown.ts`)
- **应用图标缺失**：`resources/icon.png` 为 1x1 像素占位文件，替换为正式图标
- **关闭所有文件后侧边栏未隐藏**：没有打开标签页时侧边栏仍显示旧大纲内容，改为无标签页时自动隐藏 (`src/renderer/src/components/Layout.tsx`)

### Other

- 禁用代码签名（`signAndEditExecutable: false`），避免 Windows 符号链接权限错误

## 0.1.0 (2026-05-09)

### Features

- WYSIWYG 所见即所得编辑（ProseMirror，类 Typora 块切换）
- 多标签页支持
- 大纲导航侧边栏
- 明暗主题切换
- 国际化（简体中文 / English / 繁体中文）
- 自动备份与静默恢复
- GFM 表格支持
- 文件管理（打开 / 保存 / 另存为 / 拖拽打开）
- 格式化工具栏、状态栏、快捷键
- 关于对话框、快捷键帮助面板
