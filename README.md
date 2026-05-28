# 学校教学楼水电能耗可视化平台

这是一个基于 Vue 3 + Vite 的课程实践项目，用于展示学校教学楼水电能耗数据。系统包含总览页、详情页和数据上报页，使用 ECharts 展示折线图、柱状图、饼图，并通过 Node.js API 服务读写 PostgreSQL 数据库。

## 技术栈

| 分类 | 技术 |
| --- | --- |
| 前端框架 | Vue 3 |
| 构建工具 | Vite |
| 路由 | Vue Router |
| 图表 | ECharts |
| HTTP 请求 | axios |
| 后端 API | Node.js + Express |
| 数据库 | PostgreSQL |
| 数据库部署 | Docker |

## 运行方式

安装依赖：

```bash
npm install
```

启动数据库并导入初始数据：

```bash
npm run db:up
npm run db:seed
npm run api
```

启动前端服务：

```bash
npm run dev
```

默认访问：

```text
http://localhost:5173/overview
```

## 页面说明

| 页面 | 路由 | 功能 |
| --- | --- | --- |
| 总览页 | `/overview` | 统计卡片、趋势折线图、教学楼柱状图、区域占比饼图、教学楼列表 |
| 详情页 | `/building/:id` | 单楼基础信息、当前指标、趋势图、月度对比图 |
| 数据上报页 | `/report` | 表单校验、POST 提交、提交状态反馈 |

## API 与数据库

Vite 会将 `/api` 代理到 `http://localhost:3001`，后端服务会读写 PostgreSQL 数据库。

| 方法 | 接口 | 用途 |
| --- | --- | --- |
| GET | `/api/overview` | 获取总览数据 |
| GET | `/api/buildings` | 获取教学楼列表 |
| GET | `/api/buildings/:id` | 获取教学楼详情 |
| POST | `/api/reports` | 提交能耗上报 |

数据库启动和初始化：

```bash
npm run db:up
npm run db:seed
```

后端启动：

```bash
npm run api
```

数据表：

| 表名 | 用途 |
| --- | --- |
| `buildings` | 教学楼基础信息 |
| `energy_daily` | 每栋楼每天的水电能耗最终值 |
| `reports` | 每一次表单上报的历史记录 |

## 性能优化说明

1. 路由懒加载：`src/router/index.js` 中所有页面组件使用 `import()` 动态导入，减少首屏加载体积。
2. ECharts 按需引入：`src/plugins/echarts.js` 只注册折线图、柱状图、饼图、Tooltip、Legend、Grid 和 Canvas 渲染器。
3. 前端接口短缓存：`src/api/energy.js` 对总览数据和教学楼列表做 60 秒内存缓存，减少页面切换时的重复请求。
4. 后端接口短缓存：`server/index.js` 对总览、教学楼列表、教学楼详情做 30 秒内存缓存，上报成功后自动清空缓存。
5. 数据库索引优化：`server/schema.sql` 为日期查询、单楼趋势、最新上报和区域查询补充索引。
6. 错误提示优化：前端会显示数据库未启动、表未初始化、API 未启动等更明确的错误提示。

## 浏览器兼容性测试方案

| 浏览器 | 测试内容 |
| --- | --- |
| Chrome 最新版 | 页面布局、图表渲染、接口请求、表单提交 |
| Edge 最新版 | 路由跳转、详情页刷新、图表自适应 |
| Firefox 最新版 | tooltip 展示、响应式布局、错误状态 |

测试步骤：

1. 分别在 Chrome、Edge、Firefox 中访问 `/overview`。
2. 检查统计卡片、折线图、柱状图、饼图和教学楼列表是否正常。
3. 点击“查看详情”，检查是否进入正确详情页。
4. 刷新详情页，检查是否能根据路由参数重新加载。
5. 访问 `/report`，测试表单校验和 POST 提交。
6. 打开 Network 面板，检查 GET/POST 请求方法、状态码和响应内容。
7. 调整窗口宽度，检查图表和布局是否自适应。

## 项目结构

```text
src/
  api/
    energy.js
  components/
    BuildingTable.vue
    ChartPanel.vue
    EnergyBarChart.vue
    EnergyLineChart.vue
    EnergyPieChart.vue
    ReportForm.vue
    StateView.vue
    StatCard.vue
  plugins/
    echarts.js
  router/
    index.js
  views/
    BuildingDetail.vue
    Overview.vue
    Report.vue
  App.vue
  main.js
  styles.css
server/
  db.js
  index.js
  schema.sql
  seed.js
  start-postgres.js
mock/
  db.json  # 仅作为数据库初始化种子数据
```
