import fs from "node:fs/promises"
import path from "node:path"
import { fileURLToPath } from "node:url"
import { pool } from "./db.js"

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const rootDir = path.resolve(__dirname, "..")

async function readJson(filePath) {
  const content = await fs.readFile(filePath, "utf8")
  return JSON.parse(content)
}

async function seed() {
  const schema = await fs.readFile(path.join(__dirname, "schema.sql"), "utf8")
  const db = await readJson(path.join(rootDir, "mock", "db.json"))
  const client = await pool.connect()

  try {
    await client.query("BEGIN")
    await client.query(schema)
    await client.query("TRUNCATE reports, energy_daily, buildings RESTART IDENTITY CASCADE")

    for (const building of db.buildings || []) {
      await client.query(
        `
          INSERT INTO buildings (id, name, area, floors, status)
          VALUES ($1, $2, $3, $4, $5)
        `,
        [building.id, building.name, building.area, building.floors, building.status]
      )

      for (const item of building.trend || []) {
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
          [building.id, item.date, item.electricity, item.water]
        )
      }

      for (const item of building.monthly || []) {
        await client.query(
          `
            INSERT INTO energy_daily (building_id, report_date, electricity, water)
            VALUES ($1, $2, $3, $4)
            ON CONFLICT (building_id, report_date)
            DO NOTHING
          `,
          [building.id, `${item.month}-01`, item.electricity, item.water]
        )
      }
    }

    for (const report of db.reports || []) {
      await client.query(
        `
          INSERT INTO reports (building_id, report_date, electricity, water, remark)
          VALUES ($1, $2, $3, $4, $5)
        `,
        [report.buildingId, report.date, report.electricity, report.water, report.remark || ""]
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
        [report.buildingId, report.date, report.electricity, report.water]
      )
    }

    await client.query("COMMIT")
    console.log("Database seeded from mock/db.json")
  } catch (error) {
    await client.query("ROLLBACK")
    throw error
  } finally {
    client.release()
    await pool.end()
  }
}

seed().catch((error) => {
  console.error(error)
  process.exit(1)
})
