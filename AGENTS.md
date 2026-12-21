# Folio 简历内容维护

- 唯一日常入口是 `output/Folio.exe`。用户只要求修改简历内容时，直接修改该软件内的当前简历，不要重新构建、打包、创建新的软件目录或另建简历。旧版本子目录只作历史参考。
- 优先使用 Folio 实时 MCP 的 `read_resume` 和 `apply_resume_edits`。若本次环境未加载该 MCP，可直接用同一接口 `node tools/folio-control.mjs`，写入时传 `--stdin` 和 JSON，或在 Node 中导入 `tools/folio-control.mjs` 的 `control`。协议和示例见 README。
- 先核对当前文档和目标条目，使用读取到的 `documentId`、`revision` 预览并提交最小修改，读回验证。优先局部替换以保留富文本。发生冲突或超时先重新读取，不覆盖用户改动。不要用旧的导出文件覆盖软件内的数据。
- 含个人联系方式、照片的文件只留在本地；除非用户要求，不进行外发或另存副本。
