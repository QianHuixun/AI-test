import "dotenv/config"
import cors from "cors"
import express from "express"
import { pool, query } from "./db.js"

const app = express()
const port = Number(process.env.API_PORT || 3001)
const host = process.env.API_HOST || "127.0.0.1"
const apiCache = new Map()
const API_CACHE_TTL = 30 * 1000

app.use(cors())
app.use(express.json())

function getCached(key) {
  const cached = apiCache.get(key)
  if (!cached) return null

  if (Date.now() - cached.time > API_CACHE_TTL) {
    apiCache.delete(key)
    return null
  }

  return cached.data
}

function setCached(key, data) {
  apiCache.set(key, { data, time: Date.now() })
}

function clearApiCache() {
  apiCache.clear()
}

function getLocalDate() {
  const date = new Date()
  const year = date.getFullYear()
  const month = String(date.getMonth() + 1).padStart(2, "0")
  const day = String(date.getDate()).padStart(2, "0")
  return `${year}-${month}-${day}`
}

function getMonthRange(dateText = getLocalDate()) {
  const [year, month] = dateText.split("-").map(Number)
  const start = `${year}-${String(month).padStart(2, "0")}-01`
  const nextMonth = month === 12 ? 1 : month + 1
  const nextYear = month === 12 ? year + 1 : year
  const end = `${nextYear}-${String(nextMonth).padStart(2, "0")}-01`
  return { start, end }
}

function toNumber(value) {
  return Number(value || 0)
}

function mapBuilding(row) {
  return {
    id: row.id,
    name: row.name,
    area: row.area,
    floors: row.floors,
    status: row.status,
    todayElectricity: toNumber(row.today_electricity),
    todayWater: toNumber(row.today_water),
    monthElectricity: toNumber(row.month_electricity),
    monthWater: toNumber(row.month_water),
    lastReportDate: row.last_report_date || "",
    lastReportElectricity: row.last_report_electricity === null ? null : toNumber(row.last_report_electricity),
    lastReportWater: row.last_report_water === null ? null : toNumber(row.last_report_water)
  }
}

app.get("/api/health", async (_req, res, next) => {
  try {
    await query("SELECT 1")
    res.json({ status: "ok" })
  } catch (error) {
    next(error)
  }
})

app.get("/api/overview", async (_req, res, next) => {
  const cached = getCached("overview")
  if (cached) {
    res.json(cached)
    return
  }

  const today = getLocalDate()
  const { start, end } = getMonthRange(today)

  try {
    const [todayResult, monthResult, trendResult, areaResult] = await Promise.all([
      query(
        `
          SELECT
            COALESCE(SUM(electricity), 0) AS electricity,
            COALESCE(SUM(water), 0) AS water
          FROM energy_daily
          WHERE report_date = $1
        `,
        [today]
      ),
      query(
        `
          SELECT
            COALESCE(SUM(electricity), 0) AS electricity,
            COALESCE(SUM(water), 0) AS water
          FROM energy_daily
          WHERE report_date >= $1 AND report_date < $2
        `,
        [start, end]
      ),
      query(
        `
          SELECT
            TO_CHAR(days.day, 'YYYY-MM-DD') AS date,
            COALESCE(SUM(e.electricity), 0) AS electricity,
            COALESCE(SUM(e.water), 0) AS water
          FROM generate_series($1::date - INTERVAL '6 days', $1::date, INTERVAL '1 day') AS days(day)
          LEFT JOIN energy_daily e ON e.report_date = days.day
          GROUP BY days.day
          ORDER BY days.day
        `,
        [today]
      ),
      query(
        `
          SELECT
            b.area AS name,
            COALESCE(SUM(e.electricity + e.water), 0) AS value
          FROM buildings b
          LEFT JOIN energy_daily e
            ON e.building_id = b.id
            AND e.report_date >= $1
            AND e.report_date < $2
          GROUP BY b.area
          ORDER BY value DESC, b.area
        `,
        [start, end]
      )
    ])

    const payload = {
      todayElectricity: toNumber(todayResult.rows[0]?.electricity),
      todayWater: toNumber(todayResult.rows[0]?.water),
      monthElectricity: toNumber(monthResult.rows[0]?.electricity),
      monthWater: toNumber(monthResult.rows[0]?.water),
      trend: trendResult.rows.map((row) => ({
        date: row.date,
        electricity: toNumber(row.electricity),
        water: toNumber(row.water)
      })),
      areaRatio: areaResult.rows.map((row) => ({
        name: row.name,
        value: toNumber(row.value)
      }))
    }

    setCached("overview", payload)
    res.json(payload)
  } catch (error) {
    next(error)
  }
})

app.get("/api/buildings", async (_req, res, next) => {
  const cached = getCached("buildings")
  if (cached) {
    res.json(cached)
    return
  }

  const today = getLocalDate()
  const { start, end } = getMonthRange(today)

  try {
    const result = await query(
      `
        SELECT
          b.id,
          b.name,
          b.area,
          b.floors,
          b.status,
          COALESCE(today.electricity, 0) AS today_electricity,
          COALESCE(today.water, 0) AS today_water,
          COALESCE(monthly.electricity, 0) AS month_electricity,
          COALESCE(monthly.water, 0) AS month_water,
          TO_CHAR(latest.report_date, 'YYYY-MM-DD') AS last_report_date,
          latest.electricity AS last_report_electricity,
          latest.water AS last_report_water
        FROM buildings b
        LEFT JOIN energy_daily today
          ON today.building_id = b.id AND today.report_date = $1
        LEFT JOIN LATERAL (
          SELECT
            COALESCE(SUM(electricity), 0) AS electricity,
            COALESCE(SUM(water), 0) AS water
          FROM energy_daily
          WHERE building_id = b.id
            AND report_date >= $2
            AND report_date < $3
        ) monthly ON TRUE
        LEFT JOIN LATERAL (
          SELECT report_date, electricity, water
          FROM reports
          WHERE building_id = b.id
          ORDER BY created_at DESC, id DESC
          LIMIT 1
        ) latest ON TRUE
        ORDER BY b.id
      `,
      [today, start, end]
    )

    const payload = result.rows.map(mapBuilding)
    setCached("buildings", payload)
    res.json(payload)
  } catch (error) {
    next(error)
  }
})

app.get("/api/buildings/:id", async (req, res, next) => {
  const cacheKey = `building:${req.params.id}`
  const cached = getCached(cacheKey)
  if (cached) {
    res.json(cached)
    return
  }

  const today = getLocalDate()
  const { start, end } = getMonthRange(today)

  try {
    const buildingResult = await query(
      `
        SELECT
          b.id,
          b.name,
          b.area,
          b.floors,
          b.status,
          COALESCE(today.electricity, 0) AS today_electricity,
          COALESCE(today.water, 0) AS today_water,
          COALESCE(monthly.electricity, 0) AS month_electricity,
          COALESCE(monthly.water, 0) AS month_water,
          TO_CHAR(latest.report_date, 'YYYY-MM-DD') AS last_report_date,
          latest.electricity AS last_report_electricity,
          latest.water AS last_report_water
        FROM buildings b
        LEFT JOIN energy_daily today
          ON today.building_id = b.id AND today.report_date = $2
        LEFT JOIN LATERAL (
          SELECT
            COALESCE(SUM(electricity), 0) AS electricity,
            COALESCE(SUM(water), 0) AS water
          FROM energy_daily
          WHERE building_id = b.id
            AND report_date >= $3
            AND report_date < $4
        ) monthly ON TRUE
        LEFT JOIN LATERAL (
          SELECT report_date, electricity, water
          FROM reports
          WHERE building_id = b.id
          ORDER BY created_at DESC, id DESC
          LIMIT 1
        ) latest ON TRUE
        WHERE b.id = $1
      `,
      [req.params.id, today, start, end]
    )

    if (!buildingResult.rowCount) {
      res.status(404).json({ message: "未找到对应教学楼" })
      return
    }

    const [trendResult, monthlyResult] = await Promise.all([
      query(
        `
          SELECT
            TO_CHAR(report_date, 'YYYY-MM-DD') AS date,
            electricity,
            water
          FROM energy_daily
          WHERE building_id = $1
            AND report_date <= $2
          ORDER BY report_date DESC
          LIMIT 7
        `,
        [req.params.id, today]
      ),
      query(
        `
          SELECT
            TO_CHAR(DATE_TRUNC('month', report_date), 'YYYY-MM') AS month,
            SUM(electricity) AS electricity,
            SUM(water) AS water
          FROM energy_daily
          WHERE building_id = $1
          GROUP BY DATE_TRUNC('month', report_date)
          ORDER BY DATE_TRUNC('month', report_date)
        `,
        [req.params.id]
      )
    ])

    const payload = {
      ...mapBuilding(buildingResult.rows[0]),
      trend: trendResult.rows
        .reverse()
        .map((row) => ({ date: row.date, electricity: toNumber(row.electricity), water: toNumber(row.water) })),
      monthly: monthlyResult.rows.map((row) => ({
        month: row.month,
        electricity: toNumber(row.electricity),
        water: toNumber(row.water)
      }))
    }

    setCached(cacheKey, payload)
    res.json(payload)
  } catch (error) {
    next(error)
  }
})

app.post("/api/reports", async (req, res, next) => {
  const { buildingId, date, electricity, water, remark = "" } = req.body || {}
  const electricityValue = Number(electricity)
  const waterValue = Number(water)

  if (!buildingId || !date || !Number.isFinite(electricityValue) || !Number.isFinite(waterValue)) {
    res.status(400).json({ message: "请提交完整的教学楼、日期、用电量和用水量" })
    return
  }

  if (electricityValue < 0 || waterValue < 0) {
    res.status(400).json({ message: "用电量和用水量不能为负数" })
    return
  }

  const client = await pool.connect()

  try {
    await client.query("BEGIN")

    const buildingResult = await client.query("SELECT id FROM buildings WHERE id = $1", [buildingId])
    if (!buildingResult.rowCount) {
      await client.query("ROLLBACK")
      res.status(404).json({ message: "未找到对应教学楼" })
      return
    }

    const reportResult = await client.query(
      `
        INSERT INTO reports (building_id, report_date, electricity, water, remark)
        VALUES ($1, $2, $3, $4, $5)
        RETURNING id
      `,
      [buildingId, date, electricityValue, waterValue, remark]
    )

    await client.query(
      `
        INSERT INTO energy_daily (building_id, report_date, electricity, water)
        VALUES ($1, $2, $3, $4)
        ON CONFLICT (building_id, report_date)
        DO UPDATE SET
          electricity = EXCLUDED.electricity,
          water = EXCLUDED.water,
          updated_at = NOW()
      `,
      [buildingId, date, electricityValue, waterValue]
    )

    await client.query("COMMIT")
    clearApiCache()
    res.status(201).json({ id: Number(reportResult.rows[0].id), message: "提交成功" })
  } catch (error) {
    await client.query("ROLLBACK")
    next(error)
  } finally {
    client.release()
  }
})

app.use((error, _req, res, _next) => {
  console.error(error)

  if (error.code === "ECONNREFUSED") {
    res.status(503).json({ message: "数据库连接失败，请确认 PostgreSQL 容器已启动" })
    return
  }

  if (error.code === "42P01") {
    res.status(500).json({ message: "数据库表不存在，请先执行 npm run db:seed" })
    return
  }

  res.status(500).json({ message: "服务器内部错误，请查看 API 控制台日志" })
})

app.listen(port, host, () => {
  console.log(`API server listening on http://${host}:${port}`)
})
