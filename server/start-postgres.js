import { spawnSync } from "node:child_process"

const containerName = "campus-energy-postgres"
const imageCandidates = ["postgres:16", "docker.m.daocloud.io/library/postgres:16"]

function run(command, args, options = {}) {
  const result = spawnSync(command, args, { stdio: "inherit", ...options })
  return result.status === 0
}

function sleep(ms) {
  Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, ms)
}

function waitForPostgres() {
  for (let attempt = 1; attempt <= 30; attempt += 1) {
    const ready = run("docker", ["exec", containerName, "pg_isready", "-U", "campus_user", "-d", "campus_energy"], {
      stdio: "ignore"
    })

    if (ready) {
      console.log("PostgreSQL is ready")
      return true
    }

    sleep(1000)
  }

  console.error("PostgreSQL did not become ready in time")
  return false
}

const exists = run("docker", ["inspect", containerName], { stdio: "ignore" })

let ok

if (exists) {
  ok = run("docker", ["start", containerName])
} else {
  for (const image of imageCandidates) {
    ok = run("docker", [
      "run",
      "-d",
      "--name",
      containerName,
      "-e",
      "POSTGRES_DB=campus_energy",
      "-e",
      "POSTGRES_USER=campus_user",
      "-e",
      "POSTGRES_PASSWORD=campus_password",
      "-p",
      "5432:5432",
      "-v",
      "campus_energy_postgres_data:/var/lib/postgresql/data",
      image
    ])

    if (ok) break
  }
}

process.exit(ok && waitForPostgres() ? 0 : 1)
