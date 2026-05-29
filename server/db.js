import dotenv from "dotenv"
import pg from "pg"

dotenv.config()

const { Pool } = pg

export const pool = new Pool({
  connectionString:
    process.env.DATABASE_URL || "postgres://annotator_user:annotator_password@localhost:5432/conversation_annotator"
})

export async function withTransaction(callback) {
  const client = await pool.connect()
  try {
    await client.query("BEGIN")
    const result = await callback(client)
    await client.query("COMMIT")
    return result
  } catch (error) {
    await client.query("ROLLBACK")
    throw error
  } finally {
    client.release()
  }
}
