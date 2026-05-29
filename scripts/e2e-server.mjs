import { readFile } from "node:fs/promises"
import { createServer as createViteServer } from "vite"
import { createApp } from "../server/app.js"
import { pool } from "../server/db.js"

const schema = await readFile(new URL("../server/schema.sql", import.meta.url), "utf8")
await pool.query(schema)

const apiServer = createApp().listen(3001, () => {
  console.log("E2E API listening on http://localhost:3001")
})

const viteServer = await createViteServer({
  server: {
    host: "127.0.0.1",
    port: 15173,
    strictPort: true
  }
})

await viteServer.listen()
console.log(`E2E web listening on ${viteServer.resolvedUrls.local[0]}`)

async function shutdown() {
  await viteServer.close()
  await new Promise((resolve) => apiServer.close(resolve))
  await pool.end()
}

process.on("SIGTERM", () => {
  shutdown().finally(() => process.exit(0))
})
process.on("SIGINT", () => {
  shutdown().finally(() => process.exit(0))
})
