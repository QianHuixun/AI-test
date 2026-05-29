import dotenv from "dotenv"
import { createApp } from "./app.js"

dotenv.config()

const port = Number(process.env.API_PORT || 3001)
const app = createApp()

app.listen(port, () => {
  console.log(`Annotation API listening on http://localhost:${port}`)
})
