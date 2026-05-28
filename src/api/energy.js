import axios from "axios"

const http = axios.create({
  baseURL: "/api",
  timeout: 8000,
  headers: {
    "Content-Type": "application/json"
  }
})

const cache = new Map()
const CACHE_TTL = 60 * 1000

function getApiErrorMessage(error) {
  if (error.code === "ECONNABORTED") {
    return "请求超时，请确认后端 API 和数据库运行正常"
  }

  if (!error.response) {
    return "无法连接后端 API，请先启动 npm run api"
  }

  const serverMessage = error.response.data?.message
  if (serverMessage) return serverMessage

  if (error.response.status === 500) {
    return "服务器内部错误，请确认 PostgreSQL 已启动并已执行 npm run db:seed"
  }

  return `请求失败，状态码 ${error.response.status}`
}

http.interceptors.response.use(
  (response) => response,
  (error) => {
    error.message = getApiErrorMessage(error)
    return Promise.reject(error)
  }
)

async function getWithCache(key, request) {
  const cached = cache.get(key)
  const now = Date.now()

  if (cached && now - cached.time < CACHE_TTL) {
    return cached.data
  }

  const data = await request()
  cache.set(key, { data, time: now })
  return data
}

export function getOverview() {
  return getWithCache("overview", async () => {
    const { data } = await http.get("/overview")
    return data
  })
}

export function getBuildings() {
  return getWithCache("buildings", async () => {
    const { data } = await http.get("/buildings")
    return data
  })
}

export async function getBuildingDetail(id) {
  const { data } = await http.get(`/buildings/${id}`)
  return data
}

export async function createReport(payload) {
  const { data } = await http.post("/reports", payload)
  cache.delete("overview")
  cache.delete("buildings")
  return data
}
