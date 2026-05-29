import cors from "cors"
import express from "express"
import {
  createExportJob,
  getDatasetItems,
  getDatasets,
  healthCheck,
  importDataset,
  updateAnnotationItem
} from "./repository.js"

export function createApp() {
  const app = express()

  app.use(cors())
  app.use(express.json({ limit: "25mb" }))

  app.get("/api/health", async (_request, response, next) => {
    try {
      const db = await healthCheck()
      response.json({ ok: true, db })
    } catch (error) {
      next(error)
    }
  })

  app.post("/api/datasets/import", async (request, response, next) => {
    try {
      const { fileName, rawJson, items } = request.body
      if (!Array.isArray(items) || !items.length) {
        response.status(400).json({ error: "items is required" })
        return
      }

      const result = await importDataset({ fileName, rawJson, items })
      response.status(201).json(result)
    } catch (error) {
      next(error)
    }
  })

  app.get("/api/datasets", async (_request, response, next) => {
    try {
      response.json({ datasets: await getDatasets() })
    } catch (error) {
      next(error)
    }
  })

  app.get("/api/datasets/:id/items", async (request, response, next) => {
    try {
      response.json({ items: await getDatasetItems(Number(request.params.id)) })
    } catch (error) {
      next(error)
    }
  })

  app.patch("/api/annotation-items/:responseId", async (request, response, next) => {
    try {
      const { datasetId, annotation } = request.body
      if (!datasetId || !annotation) {
        response.status(400).json({ error: "datasetId and annotation are required" })
        return
      }

      const item = await updateAnnotationItem({
        datasetId: Number(datasetId),
        responseId: request.params.responseId,
        annotation
      })
      if (!item) {
        response.status(404).json({ error: "annotation item not found" })
        return
      }
      response.json({ item })
    } catch (error) {
      next(error)
    }
  })

  app.post("/api/datasets/:id/exports", async (request, response, next) => {
    try {
      const { exportType, itemCount, annotatedCount, fileName } = request.body
      const job = await createExportJob({
        datasetId: Number(request.params.id),
        exportType,
        itemCount,
        annotatedCount,
        fileName
      })
      response.status(201).json({ job })
    } catch (error) {
      next(error)
    }
  })

  app.use((error, _request, response, _next) => {
    console.error(error)
    response.status(500).json({ error: error.message || "Internal server error" })
  })

  return app
}
