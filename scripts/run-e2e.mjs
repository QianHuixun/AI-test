import { spawn } from "node:child_process"

const baseURL = "http://127.0.0.1:15173"
const server = spawn("node", ["scripts/e2e-server.mjs"], {
  stdio: "inherit"
})

try {
  await waitForServer()
  const exitCode = await runPlaywright()
  process.exitCode = exitCode
} finally {
  server.kill("SIGTERM")
}

async function waitForServer() {
  const startedAt = Date.now()
  while (Date.now() - startedAt < 120000) {
    if (server.exitCode !== null) {
      throw new Error(`E2E server exited early with code ${server.exitCode}`)
    }

    try {
      const response = await fetch(baseURL)
      if (response.ok) return
    } catch {
      // Keep waiting until Vite and API are both ready.
    }
    await new Promise((resolve) => setTimeout(resolve, 300))
  }
  throw new Error("E2E server did not become ready in time")
}

function runPlaywright() {
  return new Promise((resolve) => {
    const child = spawn("npx", ["playwright", "test", "--config", "playwright.config.js"], {
      stdio: "inherit"
    })
    child.on("exit", (code) => resolve(code || 0))
  })
}
