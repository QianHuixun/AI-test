import "dotenv/config"
import pg from "pg"

const { Pool } = pg

const connectionString =
  process.env.DATABASE_URL || "postgres://campus_user:campus_password@localhost:5432/campus_energy"

export const pool = new Pool({ connectionString })

export function query(text, params) {
  return pool.query(text, params)
}
