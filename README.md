# Folio 简历工坊

Windows x64 本地简历编辑器，需要 WebView2。首次打开和「我的简历 → 新建」均为空白字段和通用模块。不内置个人履历，不读取同目录的简历文件，不内置聊天助手、模型服务或 API 密钥设置。浏览器预览与桌面版的数据分开保存。

## 使用与分享

日常入口为 `output/Folio.exe`。已有用户继续读取本机保存的简历。**对外只发送 `Folio-Windows-x64.zip`**，其中只有 `Folio.exe` 和 `QuickStart.txt`。分享版使用独立应用标识，按当前 Windows 用户保存，后续启动恢复本机编辑记录。不要发送项目目录、历史版本、运行记录、导出或备份。

1. 直接点击纸面填写。选中文字可调整格式、列表、对齐和链接。点击「基本信息」添加联系方式、证件照和求职意向。
2. 拖动左侧模块或纸面左边的六点手柄，蓝线表示插入位置。Esc 取消。聚焦模块名称后 Alt + 方向键上下移动。隐藏模块和分页符可在左侧排序。Ctrl + Z 撤销，Ctrl + Y 重做，Ctrl + S 保存。
3. 「全局样式 → 页面设置 → 自动紧凑分页」按原有顺序和模块间距，把放得下的条目接到前一页。开启时暂时忽略模块的「另起一页」，保留单独添加的分页符；关闭后恢复原来的模块分页设置。超长条目应手动拆分。浮动元素按页定位，排版后请检查遮挡。模板切换保留内容，打印可在系统中选择灰度。
4. 桌面 PDF 保留文字与链接。PNG 按页导出。TXT 为纯文本。浏览器直接下载 PDF 为图片版，可用打印获取文字版。JSON 备份可导入编辑，包含照片和隐藏内容，不宜用于投递。支持按段落导入 TXT / Markdown，文件上限 32 MB。

## 本地字体

「全局样式 → 字体与排版 → 导入字体」支持单个不超过 32 MB 的 TTF、OTF、WOFF、WOFF2 文件。导入后应用到当前简历。选中文字后，可从顶部字体菜单直接导入并只应用于选区，或选择「本地字体」中的已有字体。相同文件重复导入不会产生副本。字体仅保存在当前应用的本机字体库，不安装到 Windows，不随分享包或 JSON 备份传递。换设备时请重新导入相同文件。移除前请先替换其他简历和局部文字中使用的字体。

## 本地 MCP

桌面版首次打开会显示可跳过的教程，也可从「连接工具 → 查看接入教程」重看：

1. 点「复制给 AI」，把包含本机程序路径的配置说明粘贴给自己的 AI。支持且有权限的工具可代配；不能代配时，展开教程中的「手动配置」按命令/参数、JSON 或 Codex CLI 方式配置。普通网页聊天不能直接配置本机连接。
2. 配置后保持 Folio 打开，点「打开练习验证 → 复制验证指令」，发给同一个 AI。以 Folio 显示「已连通」为准；AI 的文字回复不算验证。此后可直接退出，也可继续练习预览和保存。

练习是虚构内容，不写入简历列表；退出后恢复原简历及其撤销记录。可以手动导出练习 PDF；MCP 本身不导出文件。

练习指令含仅在本次窗口有效的 `practiceId`。带该参数的请求不会读取或修改正式简历。练习保存还必须匹配刚刚在 Folio 中确认的预览。此确认只用于教程；正式简历仍按下述 MCP 权限工作。

在「连接工具」复制本机配置，添加到支持 stdio 的客户端。如采用分项设置，命令为本机程序的绝对路径，参数只有 `--mcp`。不需要 Node.js、开发环境或额外服务器。路径变更后重新配置。完整操作见 `tools/QuickStart.txt`。

`read_resume` 返回当前文档的 `documentId`、`revision`、可见正文模块与条目 ID。基本信息栏、隐藏项、图片和浮动元素不在接口内。正文中自行填写的个人信息仍能被读取。仅连接可信工具，外部客户端可能向云端发送正文。移除客户端中的服务即可断开。

`apply_resume_edits` 需匹配文档和版本，MCP 默认只预览。明确给出 `dryRun: false` 会直接写入，客户端应配置逐次确认。编辑器运行时直接更新窗口，未运行时操作本地最近使用的文档。一批操作可一次撤销。发生版本冲突、切换文档或超时时，先重新读取。

```json
{
  "documentId": "当前文档ID", "revision": "刚读取的版本号", "dryRun": true,
  "operations": [
    { "op": "replace_text", "id": "条目ID", "find": "唯一的原文片段", "replace": "新内容" },
    { "op": "move_section", "id": "模块ID", "targetId": "目标模块ID", "position": "before" }
  ]
}
```

`replace_text` 保留原文格式。`update_item` 可修改 `title`、`date`、`tags`、`body`（纯文本覆盖）。`add_item` 需要 `sectionId`；`remove_item` 删除最后一项时一并删除空模块。`rename_section`、`add_section`、`remove_section` 用于模块管理。`move_section` 支持 `before` 和 `after`。

开发环境仍可用 `node tools/folio-control.mjs` 读取日常入口的当前简历；用 `--stdin` 传入上述对象并增加 `"action":"apply"`，请始终显式指定 `dryRun`。兼容适配器 `node tools/folio-mcp.mjs --live` 操作同一入口；将 `--live` 换为指定 JSON 备份路径则使用独立草稿工具，不影响原件。

## 开发与验证

需要 Node.js 22.12+、Rust MSVC、Visual Studio C++ 生成工具和 WebView2。安装依赖 `npm ci`，运行 `npm run desktop` 或 `npm run dev`。`npm test` 使用本机 Chrome 验证排序、历史、打印、导出、窗口联动和备份工具。桌面批量导出命令 `Folio.exe --export-pdf resume.json` 在原文件旁创建同名 PDF，要求支持硬链接，不覆盖已有文件。

在 PowerShell 中执行 `./tools/share.ps1` 生成分发包，使用独立的 `studio.folio.editor` 存储。解压到 `tmp/share-check` 后执行 `node tests/desktop.mjs`，在隔离环境验证分发程序的 MCP。`./tools/share.ps1 -Personal` 仅构建日常入口版本（`studio.folio.resume`），产物为 `src-tauri/target/release/folio-resume.exe`。只在修改软件功能时更新程序；编辑简历内容不需要构建。
