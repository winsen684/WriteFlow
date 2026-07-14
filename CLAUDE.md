## 行为准则

> 偏向谨慎而非速度，简单任务自行判断。

### 先思考再编码
- 明确陈述假设，不确定就问
- 存在多种理解时列出来，不要默默选择
- 有更简单的方法就说出来，必要时提出反对
- 不明白就停下来，指出哪里不清楚

### 简洁优先
- 不添加未被要求的功能、抽象、灵活性
- 不为不可能出现的场景写错误处理
- 能 50 行搞定的事不要写 200 行

### 精准修改
- 不"改进"相邻代码、注释或格式
- 遵循现有风格，即使你会用不同方式写
- 只删除你的改动导致的无用代码，不清理原有死代码
- 每处改动都能直接追溯到用户的请求

### 目标驱动执行
- 将任务转化为可验证的目标
- 多步骤任务先简述计划，每步标注验证方式
- 明确的成功标准可以自主循环验证，模糊的标准需要不断澄清

## 项目踩坑记录（务必遵守）

### UI 文本语言一致性
- UI 文本要么全中文，要么全英文，绝不混用
- 通用技术术语（Markdown、UTF-8、URL）可保留英文
- 代码符号（H1、B、I、S）保持不变，但 hover 提示必须跟随当前语言
- 任何新增 UI 文本必须通过 i18n `t()` 函数，禁止硬编码

### ProseMirror EditorView 生命周期
- **不要在 useEffect 依赖数组中包含会频繁变化的回调**（如依赖 `activeTabId` 的 `markDirty`），否则每次依赖变化都会销毁重建 EditorView，导致文档内容丢失
- **用 ref 保存需要持久引用的回调和状态值**：`onTransaction` 回调通过 ref 传给 `dispatchTransaction`，`activeTabId` 通过 ref 让 `markDirty` 始终读取最新值
- **EditorView 必须绑定到始终存在于 DOM 的容器**：条件渲染（`{condition ? <div ref={...}/> : <div/>}`）会导致容器被销毁重建，EditorView 失效。用 CSS 控制显隐，始终挂载容器
- **直接调用 `view.updateState()` 不会触发 `dispatchTransaction`**：tab 切换、打开文件等操作绕过了 React 状态更新链路，导致 Sidebar（大纲）等依赖 `editorState` 的组件不刷新。每次 `updateState` 后必须手动调用 `syncState` 同步 React state

### prosemirror-markdown token 注册
- **token spec key 必须使用不带 `_open`/`_close` 后缀的基础名**：`prosemirror-markdown` 内部的 `tokenHandlers` 函数会自动将 `table: { block: 'table' }` 扩展为 `table_open` 和 `table_close` 两个 handler。如果写成 `table_open: { block: 'table' }`，实际注册的是 `table_open_open`/`table_open_close`，导致 `Token type not supported` 错误
- **`markdown-it('commonmark')` 不支持 GFM 表格**：需要用默认模式 `markdownIt({ html: false })` 才能解析 `| ... |` 表格语法

### 编辑器布局自适应
- **不要硬编码编辑区域 `max-width`**：桌面编辑器应去掉 `max-width` 限制，让内容自适应填满可用空间

### 菜单栏按平台区分
- **macOS 用系统顶部原生菜单栏，不在窗口内再画一条**：`MenuBar` 组件仅在 `window.api.platform !== 'darwin'` 时渲染（`Layout.tsx`）。mac 上 Electron 默认顶部原生菜单已提供文件/编辑/视图/帮助，窗口内重复一条不符合平台惯例且功能重叠
- 原生菜单在 `src/main/menu.ts` 由 `rebuildMenu()` 构建，i18n 跟随 `setMenuLocale`；应用内 `MenuBar.tsx` 走 `useI18n` 的 `t()` `menu.*` 键。两套文案不同步没关系，因为同一平台只会显示一套

### macOS 文件打开走 open-file 事件
- **macOS 上"打开方式/双击 .md"通过 `app.on('open-file')` 事件传路径，不在 `process.argv` 里**：argv 只对 Windows/Linux 可靠。`second-instance` 在 mac 不触发，别指望它
- **不要用 `did-finish-load` 当"渲染就绪"信号**：它只表示主框架加载完成，此时 React 尚未 mount，`ipcRenderer.on('open-file-path')` 监听器还没挂上，主进程 `send` 出去的文件 IPC 会丢失（dev 模式 Vite 时序不同所以不复现，打包后才暴露）。改用渲染进程 mount 后主动发 `renderer:ready`，收到前主进程把文件路径排队、收到后回放；见 `openFileInRenderer` + `ipcMain.on('renderer:ready')` + `App.tsx` 的 `rendererReady()` effect
- **app 已最小化/在后台时双击，必须 `restore()` 再 `focus()`**：只 `focus()` 不会把最小化窗口弹起，用户看着像"没反应"
- **`electron-builder.yml` 的 `mac.fileAssociations` 必须显式声明**：否则 .md 不注册到 WriteFlow，双击不会触发。`win.fileAssociations` 与 mac 互不继承

### 文件监听必须用 stat 快照过滤虚假事件
- **macOS `fs.watch`（FSEvents）注册时经常立即回调一次 `change`**：若无 baseline 对比，首事件会被当成"已被外部修改"误弹提示。`startWatching` 时记录 `mtimeMs+size` 作 baseline，收到 `change` 后 stat 对比，未变化则忽略
- **保存自己写入会改文件 stat，`notifySave` 后必须刷新 baseline**：否则自己 save 之后的下一个事件 mtime ≠ 旧 baseline，会被误判外部修改。`pauseWatching` 只是临时拦事件窗口，不是长期保护

### 渲染进程禁止 require()
- **`src/renderer/` 下禁止使用 `require()` 加载 npm 模块**：Electron 配置了 `contextIsolation: true` + `nodeIntegration: false`，渲染进程没有 Node.js 环境
- `require()` 在 dev 模式下被 Vite 转译所以能跑，但打包后报 `ReferenceError: require is not defined`，导致整个 JS 中断、页面空白
- 一律用 ES `import` 语句引入

### 关闭标签页时必须清理备份
- 关闭标签页时，备份清理必须同时处理有 `filePath` 和无 `filePath`（untitled）两种情况
- 无文件路径的 tab 备份 key 固定为 `'untitled'`，关闭时也必须调用 `backupRemove('untitled')`
- 否则用户关闭未保存文档后，下次启动文档又会出现

### GitHub Actions Release workflow
- **构建步骤必须传入 `GH_TOKEN: ${{ secrets.GITHUB_TOKEN }}`**：否则 electron-builder 报 `GitHub Personal Access Token is not set`
- **不要用 `publish: none`**：需要额外的 `electron-publisher-none` 包，直接提供 `GH_TOKEN` 即可
- **job 必须添加 `permissions: contents: write`**：否则 `softprops/action-gh-release` 报 `Resource not accessible by integration`
