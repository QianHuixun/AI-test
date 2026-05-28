# 项目优化说明文档

## 1. 优化目标

本项目是学校教学楼水电能耗可视化平台，页面包含总览页、详情页、数据上报页，并使用 ECharts 展示能耗趋势、教学楼对比和区域占比。

优化目标主要包括：

1. 减少首屏加载压力，提升页面打开速度。
2. 降低图表和列表对首屏渲染的影响。
3. 减少重复请求，提高页面切换效率。
4. 提升数据库查询性能。
5. 提高接口错误提示的可读性，方便调试和演示。
6. 去除无用依赖，避免旧 Mock 方案与数据库方案混用。

## 2. 路由懒加载优化

### 优化位置

`src/router/index.js`

### 优化方式

页面组件使用动态导入：

```js
component: () => import("../views/Overview.vue")
```

### 优化效果

不同页面的代码会按需加载，用户首次进入系统时不需要一次性加载所有页面组件，减少首屏 JavaScript 体积。

## 3. ECharts 按需引入

### 优化位置

`src/plugins/echarts.js`

### 优化方式

只注册项目实际使用的图表和组件：

- 折线图 `LineChart`
- 柱状图 `BarChart`
- 饼图 `PieChart`
- 标题、图例、提示框、网格组件
- Canvas 渲染器

### 优化效果

避免完整引入 ECharts 全量模块，减少图表相关代码体积。

## 4. LCP 首屏渲染优化

### 优化位置

`src/views/Overview.vue`

### 优化背景

Lighthouse 中 LCP 约为 3.5 秒，主要原因是总览页首屏同时加载：

- 统计数据
- 教学楼列表
- 多个 ECharts 图表
- 图表依赖代码

这些内容会增加首屏渲染压力。

### 优化方式

1. 首屏优先渲染页面标题、说明文字和统计卡片。
2. 图表和教学楼列表延后挂载。
3. `EnergyLineChart`、`EnergyPieChart`、`EnergyBarChart`、`BuildingTable` 改为异步组件。
4. 使用 `requestAnimationFrame` 和 `requestIdleCallback`，让浏览器先完成首屏绘制，再加载图表区域。
5. 总览数据和教学楼列表分开请求，总览统计可先展示，不再等待列表数据一起完成。

### 优化效果

首屏不再立即初始化 ECharts，浏览器可以更快绘制最大内容区域，有助于降低 LCP。

构建后图表和表格已拆分为独立 chunk，例如：

```text
EnergyLineChart-*.js
EnergyPieChart-*.js
EnergyBarChart-*.js
BuildingTable-*.js
```

## 5. 前端接口短缓存

### 优化位置

`src/api/energy.js`

### 优化方式

对总览数据和教学楼列表增加 60 秒内存缓存：

```js
const CACHE_TTL = 60 * 1000
```

上报成功后清理缓存：

```js
cache.delete("overview")
cache.delete("buildings")
```

### 优化效果

用户在总览页、详情页、上报页之间切换时，短时间内不需要重复请求相同数据，减少接口压力并提升页面响应速度。

## 6. 后端接口短缓存

### 优化位置

`server/index.js`

### 优化方式

后端对以下接口增加 30 秒内存缓存：

- `GET /api/overview`
- `GET /api/buildings`
- `GET /api/buildings/:id`

上报成功后清空缓存，保证新数据能及时展示：

```js
clearApiCache()
```

### 优化效果

减少重复 SQL 聚合查询，提升总览页和列表页接口响应速度。

## 7. 数据库索引优化

### 优化位置

`server/schema.sql`

### 优化方式

为常用查询字段增加索引：

```sql
CREATE INDEX IF NOT EXISTS idx_energy_daily_building_date
  ON energy_daily(building_id, report_date);

CREATE INDEX IF NOT EXISTS idx_energy_daily_report_date
  ON energy_daily(report_date);

CREATE INDEX IF NOT EXISTS idx_energy_daily_building_date_desc
  ON energy_daily(building_id, report_date DESC);

CREATE INDEX IF NOT EXISTS idx_reports_building_latest
  ON reports(building_id, created_at DESC, id DESC);

CREATE INDEX IF NOT EXISTS idx_buildings_area
  ON buildings(area);
```

### 优化效果

提升以下场景的查询效率：

1. 查询某一天全校能耗。
2. 查询某栋楼近 7 日趋势。
3. 查询某栋楼月度汇总。
4. 查询每栋楼最新上报记录。
5. 按区域统计能耗占比。

## 8. 后端 SQL 聚合优化

### 优化位置

`server/index.js`

### 优化方式

总览统计、教学楼列表、详情趋势和月度对比都由后端 SQL 聚合生成，前端不再负责拼接 `reports` 和 `buildings` 数据。

### 优化效果

1. 前端代码更简单。
2. 数据计算集中在后端，结果更一致。
3. 便于数据库通过索引优化查询。
4. 刷新页面后仍能从 PostgreSQL 读取持久化数据。

## 9. 图表响应式优化

### 优化位置

`src/components/EnergyLineChart.vue`

`src/components/EnergyBarChart.vue`

`src/components/EnergyPieChart.vue`

### 优化方式

图表组件使用 `ResizeObserver` 监听容器尺寸变化，并调用：

```js
chart.resize()
```

### 优化效果

浏览器窗口变化、布局换行或容器尺寸变化时，图表可以自动适配，避免图表错位、溢出或显示不完整。

## 10. 固定图表容器高度

### 优化位置

`src/styles.css`

### 优化方式

图表容器设置固定高度：

```css
.chart-slot {
  min-height: 340px;
}

.chart-canvas {
  width: 100%;
  height: 340px;
}
```

### 优化效果

图表加载前后页面高度保持稳定，减少布局跳动，有利于 CLS 指标。

## 11. 错误提示优化

### 优化位置

`src/api/energy.js`

`server/index.js`

### 优化方式

前端统一处理接口错误，根据不同情况显示更清晰的提示：

- API 未启动
- 请求超时
- 数据库未启动
- 数据库表未初始化
- 普通服务器错误

后端也针对数据库连接失败、表不存在等情况返回明确错误信息。

### 优化效果

调试和演示时更容易定位问题，不再只显示 `Request failed with status code 500`。

## 12. 依赖清理优化

### 优化位置

`package.json`

### 优化方式

项目已改为 PostgreSQL + Express API 后，移除旧的 `json-server` 依赖和 `mock` 启动脚本。

### 优化效果

1. 减少无用依赖。
2. 避免 `json-server` 和新 API 同时占用 `3001` 端口。
3. 避免数据来源混乱。

## 13. 组件拆分优化

### 优化位置

`src/components`

### 优化方式

将页面拆分为多个独立组件：

- `StatCard`
- `ChartPanel`
- `EnergyLineChart`
- `EnergyBarChart`
- `EnergyPieChart`
- `BuildingTable`
- `ReportForm`
- `StateView`

### 优化效果

1. 降低单个页面复杂度。
2. 提高组件复用性。
3. 便于后续维护和扩展。
4. 配合异步组件后，可以进一步拆分首屏代码。

## 14. Docker 镜像源优化

### 优化位置

`server/start-postgres.js`

### 优化方式

启动 PostgreSQL 容器时，优先使用 `postgres:16`，如果 Docker Hub 拉取失败，则自动尝试备用镜像源：

```js
const imageCandidates = ["postgres:16", "docker.m.daocloud.io/library/postgres:16"]
```

### 优化效果

降低 Docker Hub 网络超时导致数据库无法启动的概率，提高本地开发环境启动成功率。

## 15. 验证方式

已执行以下验证：

```bash
npm install
npm run build
node --check server/index.js
node --check server/start-postgres.js
npm run db:schema
```

接口验证：

```text
/api/health -> 200 OK
/api/overview -> 200 OK
```

## 16. 后续可继续优化方向

1. 生产环境使用 Nginx 托管静态资源，并为 `/assets` 设置长期缓存。
2. 图表区域进一步改为进入视口后再渲染。
3. 为表格增加分页、筛选或虚拟滚动。
4. 增加接口请求日志和错误日志文件。
5. 增加 Lighthouse 生产模式测试截图，作为性能优化报告附件。

