import { chromium } from "@playwright/test"
import { mkdir, readFile } from "node:fs/promises"
import { createServer } from "vite"
import { createApp } from "../server/app.js"
import { pool } from "../server/db.js"

const screenshotDir = "docs/screenshots"

await mkdir(screenshotDir, { recursive: true })

const schema = await readFile(new URL("../server/schema.sql", import.meta.url), "utf8")
await pool.query(schema)

const apiServer = createApp().listen(3002)
const server = await createServer({
  server: {
    host: "127.0.0.1",
    port: 15174,
    strictPort: true,
    proxy: {
      "/api": {
        target: "http://localhost:3002",
        changeOrigin: true
      }
    }
  }
})

try {
  await server.listen()
  const baseURL = server.resolvedUrls.local[0]
  const browser = await chromium.launch()
  const page = await browser.newPage({ viewport: { width: 1440, height: 960 } })

  await page.goto(baseURL)
  await page.evaluate(() => localStorage.clear())
  await page.reload()
  await page.screenshot({ path: `${screenshotDir}/01-empty-state.png`, fullPage: true })

  await page.getByRole("button", { name: "示例数据" }).first().click()
  await page.getByRole("button", { name: "1 准确" }).click()
  await page.getByRole("button", { name: "信息缺失" }).click()
  await page.getByPlaceholder("记录判断依据、异常点或需复核原因").fill("示例截图：回复基本准确，但可以补充订单路径。")
  await page.screenshot({ path: `${screenshotDir}/02-annotation-workspace.png`, fullPage: true })

  const downloadPromise = page.waitForEvent("download")
  await page.getByRole("button", { name: "导出 CSV" }).click()
  await downloadPromise
  await page.screenshot({ path: `${screenshotDir}/03-export-result.png`, fullPage: true })

  await browser.close()
} finally {
  await server.close()
  await new Promise((resolve) => apiServer.close(resolve))
  await pool.end()
}
