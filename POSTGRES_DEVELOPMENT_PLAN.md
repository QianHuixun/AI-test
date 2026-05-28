# PostgreSQL 数据库持久化开发文档

## 1. 需求理解

当前项目使用 `json-server` 读取 `mock/db.json` 作为临时 Mock 数据源。该方式适合课程早期演示，但数据本质上仍存放在 JSON 文件中，不是真正的数据库服务。

本次需求是将系统数据改为存入 PostgreSQL 数据库，并使用 Docker 部署 PostgreSQL。前端仍保留 Vue 3 + Vite + ECharts 方案，但数据请求不再直接访问 `json-server`，而是访问一个 Node.js API 服务，由 API 服务读写 PostgreSQL。

## 2. 改造目标

1. 使用 Docker 部署 PostgreSQL 数据库。
2. 将教学楼、每日水电能耗、上报记录等数据存入 PostgreSQL。
3. 新增后端 API 服务，替代 `json-server`。
4. 前端接口路径保持 `/api`，降低页面改动成本。
5. 保留现有页面能力：
   - 总览页统计卡片
   - 水电趋势折线图
   - 教学楼对比柱状图
   - 区域占比饼图
   - 教学楼能耗列表
   - 教学楼详情页
   - 数据上报页
6. 上报数据后，必须能在“教学楼能耗列表”和详情趋势中查看到。
7. 原 `mock/db.json` 中已有数据需要导入数据库作为初始化数据。

## 3. 推荐技术方案

### 3.1 架构

```text
浏览器
  |
  | /api/*
  v
Vite dev server proxy
  |
  v
Node.js API 服务
  |
  v
PostgreSQL Docker 容器
```

### 3.2 技术选型

| 模块 | 技术 |
| --- | --- |
| 数据库 | PostgreSQL |
| 数据库部署 | Docker Compose |
| 后端服务 | Node.js + Express |
| 数据库访问 | `pg` |
| 前端 | 保持 Vue 3 + Vite |
| 图表 | 保持 ECharts |

说明：本项目规模较小，优先使用 `Express + pg`，实现清晰、依赖少，适合课程项目展示。

## 4. 目录结构调整

建议新增以下目录和文件：

```text
docker-compose.yml
.env.example
server/
  db.js
  index.js
  seed.js
  schema.sql
  package.json 可选，如不拆包则继续使用根 package.json
```

如果不拆分前后端包，也可以直接在根 `package.json` 中新增后端脚本。

## 5. Docker PostgreSQL 部署方案

### 5.1 docker-compose.yml

```yaml
services:
  postgres:
    image: postgres:16
    container_name: campus-energy-postgres
    restart: unless-stopped
    environment:
      POSTGRES_DB: campus_energy
      POSTGRES_USER: campus_user
      POSTGRES_PASSWORD: campus_password
    ports:
      - "5432:5432"
    volumes:
      - postgres_data:/var/lib/postgresql/data

volumes:
  postgres_data:
```

### 5.2 环境变量

新增 `.env.example`：

```env
DATABASE_URL=postgres://campus_user:campus_password@localhost:5432/campus_energy
API_PORT=3001
```

本地开发时复制为 `.env`。

## 6. 数据库表设计

### 6.1 buildings 教学楼表

存储教学楼基础信息。

```sql
CREATE TABLE buildings (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  area TEXT NOT NULL,
  floors INTEGER NOT NULL,
  status TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
```

### 6.2 energy_daily 每日能耗表

存储每栋楼每天的水电数据。原来的 `todayElectricity`、`todayWater`、趋势图数据都从这里计算。

```sql
CREATE TABLE energy_daily (
  id BIGSERIAL PRIMARY KEY,
  building_id TEXT NOT NULL REFERENCES buildings(id) ON DELETE CASCADE,
  report_date DATE NOT NULL,
  electricity NUMERIC(12, 2) NOT NULL CHECK (electricity >= 0),
  water NUMERIC(12, 2) NOT NULL CHECK (water >= 0),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (building_id, report_date)
);
```

### 6.3 reports 上报记录表

保留每一次表单提交的历史记录。即使同一天同一栋楼重复上报，也可以追踪。

```sql
CREATE TABLE reports (
  id BIGSERIAL PRIMARY KEY,
  building_id TEXT NOT NULL REFERENCES buildings(id) ON DELETE CASCADE,
  report_date DATE NOT NULL,
  electricity NUMERIC(12, 2) NOT NULL CHECK (electricity >= 0),
  water NUMERIC(12, 2) NOT NULL CHECK (water >= 0),
  remark TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
```

### 6.4 推荐索引

```sql
CREATE INDEX idx_energy_daily_building_date ON energy_daily(building_id, report_date);
CREATE INDEX idx_reports_building_created_at ON reports(building_id, created_at DESC);
CREATE INDEX idx_buildings_area ON buildings(area);
```

## 7. 数据规则

1. 教学楼基础信息存入 `buildings`。
2. 每日能耗最终值存入 `energy_daily`。
3. 每次提交表单时：
   - 插入一条 `reports` 历史记录。
   - 同步 upsert 一条 `energy_daily` 数据。
4. 如果同一教学楼、同一天多次上报：
   - `reports` 保留全部提交历史。
   - `energy_daily` 更新为最新提交值。
5. 教学楼列表中的“今日用电/今日用水”从 `energy_daily` 中当天记录读取。
6. 教学楼列表中的“最近上报”从 `reports` 中每栋楼最新记录读取。
7. 本月用电、本月用水由 `energy_daily` 按自然月汇总计算。

## 8. API 设计

前端当前使用 `/api` 前缀，建议保持不变。

### 8.1 获取总览数据

```http
GET /api/overview
```

返回：

```json
{
  "todayElectricity": 2768,
  "todayWater": 642,
  "monthElectricity": 74260,
  "monthWater": 17380,
  "trend": [
    {
      "date": "2026-05-28",
      "electricity": 2768,
      "water": 642
    }
  ],
  "areaRatio": [
    {
      "name": "东区",
      "value": 32
    }
  ]
}
```

数据来源：

- 今日总用电、用水：`energy_daily` 当天所有楼汇总。
- 本月总用电、用水：`energy_daily` 当月所有楼汇总。
- 趋势：最近 7 天或 30 天按日期汇总。
- 区域占比：`buildings` 关联 `energy_daily`，按区域汇总。

### 8.2 获取教学楼列表

```http
GET /api/buildings
```

返回：

```json
[
  {
    "id": "b1",
    "name": "第一教学楼",
    "area": "东区",
    "floors": 6,
    "status": "正常使用",
    "todayElectricity": 420,
    "todayWater": 96,
    "monthElectricity": 12500,
    "monthWater": 2800,
    "lastReportDate": "2026-05-28",
    "lastReportElectricity": 430,
    "lastReportWater": 100
  }
]
```

数据来源：

- `buildings` 基础信息。
- `energy_daily` 计算今日和本月数据。
- `reports` 查询每栋楼最新一次上报。

### 8.3 获取教学楼详情

```http
GET /api/buildings/:id
```

返回：

```json
{
  "id": "b1",
  "name": "第一教学楼",
  "area": "东区",
  "floors": 6,
  "status": "正常使用",
  "todayElectricity": 420,
  "todayWater": 96,
  "monthElectricity": 12500,
  "monthWater": 2800,
  "trend": [
    {
      "date": "2026-05-28",
      "electricity": 420,
      "water": 96
    }
  ],
  "monthly": [
    {
      "month": "2026-05",
      "electricity": 12500,
      "water": 2800
    }
  ]
}
```

数据来源：

- `buildings` 查询基础信息。
- `energy_daily` 查询最近趋势。
- `energy_daily` 按月份聚合生成月度对比。

### 8.4 提交能耗数据

```http
POST /api/reports
Content-Type: application/json
```

请求：

```json
{
  "buildingId": "b1",
  "date": "2026-05-28",
  "electricity": 430,
  "water": 100,
  "remark": "日常上报"
}
```

处理逻辑：

1. 校验教学楼是否存在。
2. 校验日期、用电量、用水量。
3. 插入 `reports`。
4. upsert `energy_daily`：

```sql
INSERT INTO energy_daily (building_id, report_date, electricity, water)
VALUES ($1, $2, $3, $4)
ON CONFLICT (building_id, report_date)
DO UPDATE SET
  electricity = EXCLUDED.electricity,
  water = EXCLUDED.water,
  updated_at = NOW();
```

响应：

```json
{
  "id": 1,
  "message": "提交成功"
}
```

## 9. 后端开发任务

### 9.1 安装依赖

建议新增：

```bash
npm install express pg cors dotenv
npm install -D nodemon
```

### 9.2 package.json 脚本调整

```json
{
  "scripts": {
    "dev": "vite --host 0.0.0.0",
    "api": "node server/index.js",
    "api:dev": "nodemon server/index.js",
    "db:up": "node server/start-postgres.js",
    "db:schema": "node -e \"import('node:fs/promises').then(async fs => { const { pool } = await import('./server/db.js'); await pool.query(await fs.readFile('./server/schema.sql', 'utf8')); await pool.end(); console.log('Database schema ready') })\"",
    "db:seed": "node server/seed.js",
    "build": "vite build"
  }
}
```

`mock` 脚本可以暂时保留作为回退，但正式验收时应使用数据库 API。

### 9.3 server/db.js

职责：

- 读取 `DATABASE_URL`。
- 创建 `pg.Pool`。
- 导出 `query` 方法。

### 9.4 server/index.js

职责：

- 启动 Express 服务。
- 注册 `/api/overview`、`/api/buildings`、`/api/buildings/:id`、`/api/reports`。
- 统一处理错误响应。

### 9.5 server/seed.js

职责：

- 读取 `mock/db.json`。
- 将 `buildings` 写入 `buildings` 表。
- 将每栋楼的 `trend` 写入 `energy_daily`。
- 将已有 `reports` 写入 `reports`。

## 10. 前端改造任务

前端页面基本不用大改，因为现有请求都走 `src/api/energy.js`。

需要调整：

1. `src/api/energy.js` 不再在前端合并 `reports` 和 `buildings`。
2. 删除前端里的 `syncBuildingReport`、`mergeLatestReports` 等临时逻辑。
3. `createReport` 只需要调用 `POST /api/reports`。
4. 上报成功后清理前端缓存，重新获取列表即可。

建议保留接口缓存：

```js
cache.delete("overview")
cache.delete("buildings")
```

## 11. Vite 代理调整

`vite.config.js` 当前已经将 `/api` 代理到 `http://localhost:3001`，可以继续使用。

```js
server: {
  proxy: {
    "/api": {
      target: "http://localhost:3001",
      changeOrigin: true
    }
  }
}
```

注意：后端 Express 本身就挂载 `/api` 路由时，不要再 `rewrite` 去掉 `/api`；如果后端路由不带 `/api`，才继续保留当前 rewrite。建议后端直接使用 `/api` 路由，减少语义混乱。

## 12. 数据迁移方案

### 12.1 启动数据库

```bash
npm run db:up
```

### 12.2 创建表

```bash
source .env
psql "$DATABASE_URL" -f server/schema.sql
```

### 12.3 导入初始数据

```bash
node server/seed.js
```

### 12.4 启动后端

```bash
npm run api:dev
```

### 12.5 启动前端

```bash
npm run dev
```

## 13. 验收标准

1. Docker 中能看到 PostgreSQL 容器正常运行。
2. `psql` 能连接到 `campus_energy` 数据库。
3. `buildings`、`energy_daily`、`reports` 三张表存在且有初始数据。
4. 访问 `/overview` 能正常显示统计卡片和图表。
5. 访问 `/building/:id` 能正常显示单楼数据。
6. 在 `/report` 提交数据后，`reports` 表新增记录。
7. 同一次提交后，`energy_daily` 对应日期数据新增或更新。
8. 回到总览页，“教学楼能耗列表”能看到最近上报数据。
9. 刷新浏览器后，上报数据仍然存在。
10. 停止并重启前后端服务后，数据库数据不丢失。

## 14. 开发顺序建议

1. 新增 `docker-compose.yml` 和 `.env.example`。
2. 新增 `server/schema.sql`，完成表结构。
3. 启动 PostgreSQL 并执行建表。
4. 新增 `server/db.js`，验证数据库连接。
5. 新增 `server/seed.js`，导入 `mock/db.json` 初始数据。
6. 新增 `server/index.js`，实现 GET 接口。
7. 实现 POST `/api/reports`，完成事务写入。
8. 调整 `vite.config.js` 代理。
9. 精简 `src/api/energy.js`，让数据合并逻辑回到后端。
10. 完整测试总览页、详情页、上报页。
11. 更新 README，说明数据库部署和启动方式。

## 15. 风险与注意事项

1. 不要再把 `mock/db.json` 当成正式数据源，它只作为初始化种子数据。
2. 表单提交建议使用数据库事务，避免 `reports` 写入成功但 `energy_daily` 更新失败。
3. 金额类字段不涉及，但能耗数据建议使用 `NUMERIC(12, 2)`，避免小数精度问题。
4. Docker volume 会持久化数据；如果需要重置数据库，需要清理 volume。
5. 前端缓存存在 60 秒 TTL，上报成功后必须主动清理缓存。
6. 课程演示时应提前启动 Docker、API 服务和前端服务。
