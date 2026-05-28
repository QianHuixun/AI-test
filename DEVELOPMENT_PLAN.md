# 学校教学楼水电能耗可视化平台开发计划

## 1. 总体方案

本项目使用 Vue 3 + Vite 搭建前端系统，使用 Vue Router 实现总览页、详情页、数据上报页，使用 ECharts 展示水电能耗趋势、教学楼对比和区域占比，使用 JSON-SERVER 提供本地 Mock API。

默认页面：

| 页面 | 路由 | 说明 |
| --- | --- | --- |
| 总览页 | `/overview` | 展示校园整体能耗数据 |
| 详情页 | `/building/:id` | 展示单个教学楼能耗详情 |
| 数据上报页 | `/report` | 提交水电能耗数据 |

## 2. 开发任务

1. 初始化 Vue 3 + Vite 项目。
2. 安装并配置 `vue-router`、`echarts`、`axios`、`json-server`。
3. 建立 `src/api`、`src/router`、`src/components`、`src/views`、`mock` 目录。
4. 配置 JSON-SERVER Mock 数据和本地代理。
5. 封装 API 请求，统一处理接口地址和缓存。
6. 开发总览页、详情页、数据上报页。
7. 拆分统计卡片、图表、状态展示、表格和表单组件。
8. 实现路由懒加载、ECharts 按需引入、接口短缓存。
9. 补充 README 运行说明、性能优化说明和浏览器兼容性测试方案。

## 3. 接口计划

| 方法 | 接口 | 用途 |
| --- | --- | --- |
| GET | `/api/overview` | 获取总览统计、趋势和区域占比 |
| GET | `/api/buildings` | 获取教学楼列表 |
| GET | `/api/buildings/:id` | 获取教学楼详情 |
| POST | `/api/reports` | 提交能耗上报记录 |

## 4. 测试计划

1. 启动 `npm run mock` 和 `npm run dev` 后访问 `/overview`。
2. 检查统计卡片、折线图、柱状图、饼图和教学楼列表。
3. 点击列表中的“查看详情”，确认能进入 `/building/:id`。
4. 刷新详情页，确认可重新请求并渲染数据。
5. 访问 `/report`，测试必填校验、非负数校验和 POST 提交。
6. 在 Network 面板检查 GET/POST 请求、状态码和响应内容。
7. 在 Chrome、Edge、Firefox 中检查布局、图表、路由和表单。

## 5. 验收标准

1. 项目可通过 `npm install`、`npm run mock`、`npm run dev` 正常运行。
2. 至少包含总览页和详情页两个核心路由。
3. 至少包含折线图、柱状图、饼图三类 ECharts 图表。
4. 图表数据来自 Mock API。
5. 实现 GET 查询和 POST 提交。
6. 完成 loading、error、empty 状态处理。
7. 至少实现并说明 2 项性能优化策略。
8. 提供浏览器兼容性测试说明。
