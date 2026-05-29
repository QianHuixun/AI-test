import { beforeAll, describe, expect, it } from "vitest"
import { readFile } from "node:fs/promises"
import { pool } from "../../server/db.js"
import { createExportJob, getDatasetItems, importDataset, updateAnnotationItem } from "../../server/repository.js"
import { normalizePayload } from "../../src/utils/conversationParser.js"
import userTurnsConversations from "../fixtures/user-turns-conversations.json" with { type: "json" }

beforeAll(async () => {
  const schema = await readFile(new URL("../../server/schema.sql", import.meta.url), "utf8")
  await pool.query(schema)
  await pool.query("TRUNCATE export_jobs, annotation_history, annotation_items, messages, conversations, datasets RESTART IDENTITY CASCADE")
})

describe("PostgreSQL persistence", () => {
  it("imports user turns records and persists independent annotation items", async () => {
    const items = normalizePayload(userTurnsConversations)
    const result = await importDataset({
      fileName: "user-turns-conversations.json",
      rawJson: userTurnsConversations,
      items
    })

    expect(result.dataset.totalItems).toBe(15)
    expect(result.items).toHaveLength(15)
    expect(new Set(result.items.map((item) => item.responseId)).size).toBe(15)

    const updated = await updateAnnotationItem({
      datasetId: result.dataset.id,
      responseId: result.items[0].responseId,
      annotation: {
        mainLabel: "准确",
        issueTags: ["信息缺失"],
        note: "只更新第一条",
        updatedAt: "2026-05-29T00:00:00.000Z"
      }
    })

    expect(updated.annotation.mainLabel).toBe("准确")

    const storedItems = await getDatasetItems(result.dataset.id)
    expect(storedItems[0].annotation.mainLabel).toBe("准确")
    expect(storedItems[1].annotation.mainLabel).toBe("")
    expect(storedItems[1].annotation.note).toBe("")

    const job = await createExportJob({
      datasetId: result.dataset.id,
      exportType: "CSV",
      itemCount: storedItems.length,
      annotatedCount: 1,
      fileName: "annotation-results.csv"
    })

    expect(job.id).toBeGreaterThan(0)
  })
})
