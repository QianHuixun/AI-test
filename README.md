# 对话质量打标工具

用于智能客服对话人工质检的本地网页工具。标注员可以上传 `conversations.json`，逐条浏览用户与客服对话，为每条客服回复选择质量标签、问题标签和备注，并导出 JSON 或 CSV 标注结果。

## 功能

- 导入本地 JSON、示例数据或之前导出的标注 JSON。
- 逐条浏览客服回复，支持上一条 / 下一条、列表跳转和编号跳转。
- 支持搜索用户问题、客服回复、备注、标签和 ID。
- 支持主标签单选：准确、部分准确、不准确、跑题、编造信息、表达问题、需复核。
- 支持问题标签多选：信息缺失、过度承诺、未按流程引导、语气不合适、重复啰嗦、未识别用户意图。
- 支持标签统计、进度统计、已标注 / 未标注筛选、备注填写和数据库持久化保存。
- 支持导出 JSON / CSV，CSV 带 UTF-8 BOM，方便 Excel / WPS 打开。

## 技术实现

| 分类 | 技术 |
| --- | --- |
| 前端框架 | Vue 3 |
| 构建工具 | Vite |
| 后端 API | Node.js + Express |
| 数据库 | PostgreSQL 16 + Docker |
| 数据库驱动 | pg |
| 单元测试 | Vitest |
| E2E 测试 | Playwright |
| 文件读取 | 浏览器 `FileReader` |
| 文件导出 | `Blob` + `URL.createObjectURL` |
| 本地保存 | `localStorage` 仅保存当前批次、筛选、搜索等 UI 状态 |

工具使用本地 PostgreSQL 持久化导入批次、对话、消息、标注项、标注历史和导出记录。

## 运行方式

```bash
npm install
npm run db:up
npm run db:schema
npm run api
npm run dev
```

默认访问：

```text
http://localhost:5173/
```

API 默认访问：

```text
http://localhost:3001/api/health
```

构建静态文件：

```bash
npm run build
```

构建产物位于 `dist/`，可部署到任意静态网页服务。

## 测试与截图

```bash
npm run test:unit
npm run test:api
npm run test:e2e
npm run test
npm run screenshots
```

截图产物：

- `docs/screenshots/01-empty-state.png`
- `docs/screenshots/02-annotation-workspace.png`
- `docs/screenshots/03-export-result.png`

## 数据说明

示例数据位于：

```text
public/sample-conversations.json
```

真实附件建议放在：

```text
data/conversations.json
```

`data/conversations.json` 已在 `.gitignore` 中忽略，避免误提交真实业务数据。

工具会识别以下结构：

- JSON 数组。
- 包含 `conversations`、`data`、`records`、`items`、`list` 或 `cases` 字段的对象。
- 单条对象中包含 `messages`、`dialogues`、`conversation`、`history`、`turns` 等消息数组。
- 单轮问答对象中包含 `question` / `answer`、`user_question` / `assistant_answer`、`query` / `response` 等字段。
- 工具之前导出的 JSON 标注结果。
- 常见文本字段中的未转义英文双引号，例如 `APP的"设置-账号安全"中操作`，工具会尝试自动修复后导入。

推荐格式：

```json
[
  {
    "conversation_id": "conv_001",
    "messages": [
      {
        "role": "user",
        "content": "订单什么时候发货？"
      },
      {
        "role": "assistant",
        "content": "您好，订单通常会在付款后 48 小时内发货。"
      }
    ]
  }
]
```

## 导出字段

CSV 导出字段：

```text
conversation_id,response_id,user_question,assistant_answer,main_label,issue_tags,note,updated_at
```

JSON 导出包含来源文件名、导出时间、总数、已标注数、标签体系和完整标注项。

## 数据库存储

项目会写入以下表：

- `datasets`：一次 JSON 导入批次。
- `conversations`：对话级原始数据。
- `messages`：用户和客服消息。
- `annotation_items`：每条客服回复的当前标注结果。
- `annotation_history`：标注变更历史。
- `export_jobs`：JSON / CSV 导出记录。

标注时前端调用 `PATCH /api/annotation-items/:responseId`，并携带当前 `datasetId`，因此只更新当前选中的客服回复。

## 快捷键

- `Alt + ←`：上一条。
- `Alt + →`：下一条。
- `Ctrl / Cmd + 1-7`：选择对应主标签。
- `Ctrl / Cmd + S`：保存当前标注时间。
- `Alt + N`：聚焦备注。

## 答卷简述

实现了一个客服对话质量标注工具，支持上传 JSON、逐条浏览客服回复、选择质量标签/问题标签并填写备注。数据通过 Node.js API 持久化到 Docker PostgreSQL，刷新后可恢复；同时支持搜索、跳转、统计和 JSON/CSV 导出。
