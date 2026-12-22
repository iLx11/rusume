# Folio 简历工坊

Folio 是一个 **Windows x64 本地简历编辑器**，用于制作、排版、预览、导出和维护多份简历。它采用 Tauri + Vue 构建，正文在浏览器编辑层中完成排版，桌面端负责本地文件导出、打印和 AI 工具接入。

项目的重点不是提供一个固定模板，而是提供一个可长期维护的简历工作台：模块、条目、富文本、图片、字体、分页和样式都可以继续编辑；需要时，支持 MCP 的 AI Agent 可以通过受控工具读取和修改简历。

> **隐私说明**：仓库和对外分发包不内置真实个人履历、照片、联系方式或备份文件。首次启动没有本地数据时，只会生成一份标注为「示例简历 · 虚构资料」的演示文档。「我的简历 → 新建」会创建空白简历。

## 功能概览

- **结构化编辑**：基本信息、个人简介、工作经历、教育经历、项目经历、专业技能和自定义模块均可编辑、隐藏、删除和重排。
- **纸面直接编辑**：点击任意页的正文即可修改；跨页条目可以直接编辑当前片段，也可以打开完整条目编辑。
- **拖动排版**：拖动左侧模块或纸面左边的六点手柄改变顺序；支持取消拖动、键盘上下移动、撤销和重做。
- **自动紧凑分页**：示例和新建简历默认开启。长条目优先沿段落、硬换行或列表项分页，避免重复标题、切断配图和产生大面积空白；已有文档保留自己的分页设置。
- **多样式模板**：简约科技、沉稳商务、清新雅致、学术经典、创意排版、暖调简历、黑白打印和工程履历等主题可切换。
- **丰富排版**：字体、字号、行距、页边距、颜色、加粗、斜体、下划线、对齐、列表、链接、局部字体和浮动元素均可调整。
- **字体导入**：支持 TTF、OTF、WOFF、WOFF2；单个字体文件最大 32 MB。字体只保存在当前应用的本机字体库，不安装到系统，也不会随分享包传递。
- **导出与备份**：支持文字版 PDF、PNG、TXT 和可编辑 JSON 备份；支持从 TXT、Markdown 和 JSON 导入。JSON 可能包含照片和隐藏内容，不应直接用于投递或公开分享。
- **AI Agent 接入**：内置 MCP stdio 服务，提供 `read_resume` 和 `apply_resume_edits` 两个工具；不绑定模型、不保存 API Key、不启动 HTTP 监听端口。

## 普通用户操作流程

### 1. 开始编辑

1. 双击 `output/Folio.exe`。
2. 首次启动会看到虚构示例，可以直接改写；需要从零开始时，进入「我的简历 → 新建」。
3. 点击纸面中的文字直接编辑。点击「基本信息」可添加求职意向、联系方式和证件照。
4. 从左侧拖动模块排序，也可以选中模块名称后使用 `Alt + ↑ / ↓` 移动。
5. 使用 `Ctrl + Z` 撤销、`Ctrl + Y` 重做、`Ctrl + S` 立即保存。

### 2. 调整样式和分页

在「全局样式」中选择模板、字体、字号、行距、模块间距、页边距和页面颜色；在「页面设置」中控制自动紧凑分页、页码和分页符。

自动紧凑分页开启时，系统会尝试把条目放入当前页的剩余空间，并在合理断点处跨页。若单个段落本身超过一页，仍需要手动拆分内容。关闭自动紧凑分页后，模块的「另起一页」设置恢复生效。

### 3. 导出和投递

- **PDF**：推荐用于投递，桌面版保留文字层和链接。
- **PNG**：按页导出，适合预览或图片投递。
- **TXT**：导出纯文本内容。
- **JSON**：用于在另一台设备继续编辑，可能包含照片、隐藏条目和布局信息。

## AI 接入：MCP 工作方式

MCP（Model Context Protocol）是一套让 AI Agent 发现并调用本地工具的标准协议。Folio 使用本地 `stdio` 进程通信：AI 客户端启动 `Folio.exe --mcp`，双方通过标准输入输出交换 JSON-RPC 消息。

```text
用户提出修改要求
        ↓
AI Agent 读取并理解简历
        ↓  MCP / tools/call
Folio.exe --mcp
        ↓
本地简历编辑器更新内容并保存
```

### 面向用户的接入流程

1. 打开 Folio 的「连接工具」或首次出现的接入教程。
2. 点击「复制给 AI」，把生成的配置文本发送给支持本地 MCP 的 AI 客户端。
3. 如果客户端不能自动配置，选择教程中的「手动配置」：服务类型选择 `stdio`，命令填写本机 `Folio.exe` 的绝对路径，参数填写一个独立的 `--mcp`。
4. 保持 Folio 打开，点击「打开练习验证 → 复制验证指令」，把验证指令发给同一个 AI。
5. 以 Folio 中显示「已连通」为准。AI 的文字回复不能代替连接验证。

教程练习使用虚构内容，不写入正式简历列表。练习请求携带仅在当前窗口有效的 `practiceId`，不会读取或修改正式简历；退出练习后恢复原文档、选择状态和撤销记录。

### 提供的 MCP 工具

#### `read_resume`

读取当前文档的可编辑正文、模块 ID、条目 ID、`documentId` 和 `revision`。为了减少隐私暴露，以下内容不通过 MCP 返回：

- 基本信息栏中的联系方式；
- 隐藏模块和隐藏条目；
- 证件照、条目图片和浮动元素；
- 页面视觉布局的全部细节。

正文中如果由用户主动填写了姓名、邮箱或其他个人信息，仍可能被读取。只连接信任的 AI 客户端，因为客户端可能把正文发送到云端模型。

#### `apply_resume_edits`

对当前简历执行一批结构化操作。调用前必须先读取最新的 `documentId` 和 `revision`；版本不匹配时拒绝写入，避免覆盖用户刚刚做出的修改。

- 默认 `dryRun: true`，只返回预览，不保存。
- 用户确认后传入 `dryRun: false` 才会写入。
- 一批操作作为一个撤销步骤保存。
- 编辑器打开时实时更新界面；未打开时操作本机最近使用的文档。
- 发生版本冲突、切换文档或超时后，应重新 `read_resume`，不能复用旧版本号。

支持的操作包括：

| 操作 | 作用 |
| --- | --- |
| `replace_text` | 替换正文中的唯一片段，尽量保留原有富文本格式 |
| `update_item` | 修改条目的标题、日期、标签或正文 |
| `add_item` | 向指定模块添加条目 |
| `remove_item` | 删除条目；删除最后一项时会移除空模块 |
| `rename_section` | 重命名模块 |
| `add_section` | 新增模块 |
| `remove_section` | 删除模块 |
| `move_section` | 将模块移动到另一个模块之前或之后 |

请求示例：

```json
{
  "documentId": "从 read_resume 获取",
  "revision": "从 read_resume 获取",
  "dryRun": true,
  "operations": [
    {
      "op": "replace_text",
      "id": "条目 ID",
      "find": "唯一的原文片段",
      "replace": "优化后的内容"
    },
    {
      "op": "move_section",
      "id": "模块 ID",
      "targetId": "目标模块 ID",
      "position": "before"
    }
  ]
}
```

### AI 接入的安全边界

- Folio 不内置 AI 模型、聊天助手或 API Key。
- MCP 服务只通过 `stdio` 通信，不开放 HTTP 端口。
- MCP 工具不能选择其他可执行文件，也不能让请求自由读写任意路径。
- 写入操作有文档 ID、版本号和默认预览保护。
- `read_resume` 只返回可见正文，不返回联系方式、图片和隐藏内容。
- 关闭或移除 AI 客户端中的 Folio 服务即可断开接入。

## 开发者说明

### 技术栈

- **桌面容器**：Tauri 2 + Rust
- **前端**：Vue 3 + TypeScript + Vite
- **数据校验**：Zod
- **本地存储**：IndexedDB（`idb-keyval`）
- **导出与排版**：浏览器打印、`pdf-lib`、`html-to-image`
- **图标**：Lucide Vue
- **AI 接入**：MCP SDK + stdio transport
- **自动化测试**：Playwright + 本机 Chrome

### 目录结构

```text
src/
  App.vue              主编辑器界面、工具栏和全局快捷键
  Canvas.vue           页面画布、缩放、预览和浮动元素
  Block.vue            简历模块和条目渲染
  Editable.vue         可编辑富文本节点
  model.ts             数据模型、默认样式、schema 和基础工厂函数
  store.ts             文档状态、本地保存、历史记录和练习隔离
  pageFlow.ts          自动分页与跨页条目计算
  controller.ts        MCP/本地控制请求的版本校验与编辑操作
  AgentGuide.vue       AI 接入教程
  AgentPractice.vue    虚构内容练习和连接验证
  export.ts            PDF、PNG、TXT、JSON 导出
  fonts.ts             本地字体导入与字体库管理
  paper.css            简历纸面样式和主题样式

src-tauri/
  src/main.rs          Tauri 命令、窗口、打印和桌面启动参数
  src/mcp.rs           stdio MCP 服务入口
  tauri.conf.json      日常个人版配置
  share.conf.json      对外分享版配置

tools/
  folio-control.mjs    本地控制适配器
  folio-mcp.mjs        Node MCP 适配器和独立草稿入口
  folio-backup.mjs     JSON 备份相关工具
  share.ps1            构建分享包和个人版
  QuickStart.txt       分享包中的小白操作说明

tests/
  check.mjs            浏览器端完整回归测试入口
  desktop.mjs          已编译分享版的 MCP 隔离验证
  live.mjs             窗口联动和本地控制测试
  pagination.mjs       自动分页、跨页编辑和打印测试
```

### 本地开发

环境要求：

- Windows x64
- Node.js 22.12 或更高版本
- Rust MSVC toolchain
- Visual Studio C++ 生成工具
- WebView2 Runtime
- 用于测试的本机 Chrome

安装依赖并启动：

```powershell
npm ci

# 仅启动前端开发服务器
npm run dev

# 启动 Tauri 桌面开发模式
npm run desktop

# 类型检查和生产前端构建
npm run build
```

### 验证和发布

```powershell
# 浏览器端完整回归：编辑、拖动、历史、分页、字体、导出、教程和响应式布局
npm test

# 构建对外分享版，并生成 Folio-Windows-x64.zip
./tools/share.ps1

# 将分享版解压到隔离目录后验证桌面 MCP
Expand-Archive -LiteralPath Folio-Windows-x64.zip -DestinationPath tmp/share-check -Force
node tests/desktop.mjs

# 只构建日常个人版；不会生成分享包
./tools/share.ps1 -Personal
```

分享包只允许包含：

```text
Folio.exe
QuickStart.txt
```

分享版使用独立的 `studio.folio.editor` 应用标识，避免与个人版的本地存储互相覆盖。个人版使用 `studio.folio.resume`。修改简历内容只应通过软件内编辑或受控控制接口完成，不要用旧导出文件覆盖应用存储。

### 开发控制接口

如果当前环境没有实时 MCP，可以使用本地控制适配器：

```powershell
# 读取日常入口的当前简历
node tools/folio-control.mjs

# 从标准输入发送一条结构化请求
Get-Content request.json -Raw | node tools/folio-control.mjs --stdin
```

`request.json` 使用与 `apply_resume_edits` 相同的结构，并且应该明确写出 `action` 和 `dryRun`。控制适配器固定调用仓库约定的 `output/Folio.exe`，请求不能指定新的可执行文件、命令行或任意输入路径。

也可以使用桌面批量导出：

```powershell
output/Folio.exe --export-pdf resume.json
```

该命令读取 JSON 备份，在原文件旁创建同名 PDF；如果目标 PDF 已存在则不会覆盖。备份文件最大 32 MB。

## 常见问题

### AI 说无法修改配置或出现 Windows 执行错误

这通常表示 AI 客户端没有权限修改自己的配置，或它的本地执行环境不能启动指定程序，不一定代表 Folio 无法运行。可以在 Folio 的接入教程中展开「手动配置」，确认：

1. 使用的是支持本地 MCP 的桌面 AI 客户端，而不是普通网页聊天；
2. 命令填写 `Folio.exe` 的绝对路径；
3. 参数是独立的一项 `--mcp`；
4. Folio 和 AI 客户端都保持在允许访问的本地目录；
5. 配置完成后重新执行「练习验证」，以 Folio 的「已连通」状态为准。

### 修改代码后为什么没有更新日常软件

`npm run dev` 和 `npm run build` 只影响开发目录。日常入口是 `output/Folio.exe`，修改软件功能后需要重新构建并替换个人版；修改简历内容则不需要重新构建。

### 为什么首次启动是示例而不是空白页

示例用于展示模块、样式、分页和导出效果，所有资料均为虚构。已有本地简历不会被示例覆盖；需要空白文档时使用「我的简历 → 新建」。

## 相关文档

- [分享包快速上手](tools/QuickStart.txt)
- [MCP 控制适配器](tools/folio-control.mjs)
- [MCP 适配器](tools/folio-mcp.mjs)
- [桌面分享版验证](tests/desktop.mjs)
