import { pool, withTransaction } from "./db.js"

export async function importDataset({ fileName, rawJson, items }) {
  return withTransaction(async (client) => {
    const datasetResult = await client.query(
      "INSERT INTO datasets (file_name, raw_json, total_items) VALUES ($1, $2, $3) RETURNING id, file_name, total_items, created_at",
      [fileName || "conversations.json", JSON.stringify(rawJson), items.length]
    )
    const dataset = toDataset(datasetResult.rows[0])
    const seenConversations = new Set()
    const seenMessages = new Set()

    for (const item of items) {
      if (!seenConversations.has(item.conversationId)) {
        seenConversations.add(item.conversationId)
        await client.query(
          `INSERT INTO conversations (dataset_id, conversation_id, original)
           VALUES ($1, $2, $3)
           ON CONFLICT (dataset_id, conversation_id) DO NOTHING`,
          [dataset.id, item.conversationId, JSON.stringify(item.original || null)]
        )
      }

      for (const [messageIndex, message] of (item.messages || []).entries()) {
        const messageKey = String(message.id || `msg_${messageIndex + 1}`)
        const dedupeKey = `${item.conversationId}:${messageIndex}:${messageKey}`
        if (seenMessages.has(dedupeKey)) continue
        seenMessages.add(dedupeKey)

        await client.query(
          `INSERT INTO messages (dataset_id, conversation_id, message_key, role, content, message_order, message_time)
           VALUES ($1, $2, $3, $4, $5, $6, $7)
           ON CONFLICT (dataset_id, conversation_id, message_order, message_key) DO NOTHING`,
          [
            dataset.id,
            item.conversationId,
            messageKey,
            message.role || "unknown",
            message.content || "",
            messageIndex,
            message.time || null
          ]
        )
      }

      await client.query(
        `INSERT INTO annotation_items (
          dataset_id, conversation_id, response_id, user_question, assistant_answer, messages,
          assistant_message_index, original, main_label, issue_tags, note, updated_at
        )
        VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10::text[], $11, $12)
        ON CONFLICT (dataset_id, response_id) DO NOTHING`,
        [
          dataset.id,
          item.conversationId,
          item.responseId,
          item.userQuestion || "",
          item.assistantAnswer,
          JSON.stringify(item.messages || []),
          item.assistantMessageIndex || 0,
          JSON.stringify(item.original || null),
          item.annotation?.mainLabel || "",
          item.annotation?.issueTags || [],
          item.annotation?.note || "",
          item.annotation?.updatedAt || null
        ]
      )
    }

    return {
      dataset,
      items: await getDatasetItems(dataset.id, client)
    }
  })
}

export async function getDatasets() {
  const result = await pool.query(
    `SELECT
      d.id,
      d.file_name,
      d.total_items,
      d.created_at,
      COUNT(ai.id) FILTER (WHERE ai.main_label <> '')::int AS annotated_count
     FROM datasets d
     LEFT JOIN annotation_items ai ON ai.dataset_id = d.id
     GROUP BY d.id
     ORDER BY d.created_at DESC`
  )
  return result.rows.map(toDataset)
}

export async function getDatasetItems(datasetId, client = pool) {
  const result = await client.query(
    `SELECT *
     FROM annotation_items
     WHERE dataset_id = $1
     ORDER BY id ASC`,
    [datasetId]
  )
  return result.rows.map(toAnnotationItem)
}

export async function updateAnnotationItem({ datasetId, responseId, annotation }) {
  return withTransaction(async (client) => {
    const currentResult = await client.query(
      `SELECT *
       FROM annotation_items
       WHERE dataset_id = $1 AND response_id = $2
       FOR UPDATE`,
      [datasetId, responseId]
    )
    if (!currentResult.rowCount) return null

    const current = currentResult.rows[0]
    const oldAnnotation = rowToAnnotation(current)
    const newAnnotation = {
      mainLabel: annotation.mainLabel || "",
      issueTags: Array.isArray(annotation.issueTags) ? annotation.issueTags : [],
      note: annotation.note || "",
      updatedAt: annotation.updatedAt || new Date().toISOString()
    }

    const updatedResult = await client.query(
      `UPDATE annotation_items
       SET main_label = $1,
           issue_tags = $2::text[],
           note = $3,
           updated_at = $4
       WHERE dataset_id = $5 AND response_id = $6
       RETURNING *`,
      [newAnnotation.mainLabel, newAnnotation.issueTags, newAnnotation.note, newAnnotation.updatedAt, datasetId, responseId]
    )

    await client.query(
      `INSERT INTO annotation_history (annotation_item_id, old_annotation, new_annotation)
       VALUES ($1, $2, $3)`,
      [current.id, JSON.stringify(oldAnnotation), JSON.stringify(newAnnotation)]
    )

    return toAnnotationItem(updatedResult.rows[0])
  })
}

export async function createExportJob({ datasetId, exportType, itemCount, annotatedCount, fileName }) {
  const result = await pool.query(
    `INSERT INTO export_jobs (dataset_id, export_type, item_count, annotated_count, file_name)
     VALUES ($1, $2, $3, $4, $5)
     RETURNING id, dataset_id, export_type, item_count, annotated_count, file_name, created_at`,
    [datasetId, exportType, itemCount, annotatedCount, fileName]
  )
  return {
    id: Number(result.rows[0].id),
    datasetId: Number(result.rows[0].dataset_id),
    exportType: result.rows[0].export_type,
    itemCount: result.rows[0].item_count,
    annotatedCount: result.rows[0].annotated_count,
    fileName: result.rows[0].file_name,
    createdAt: result.rows[0].created_at
  }
}

export async function healthCheck() {
  const result = await pool.query("SELECT NOW() AS now")
  return result.rows[0]
}

function toDataset(row) {
  return {
    id: Number(row.id),
    fileName: row.file_name,
    totalItems: row.total_items,
    annotatedCount: row.annotated_count ?? 0,
    createdAt: row.created_at
  }
}

function toAnnotationItem(row) {
  return {
    conversationId: row.conversation_id,
    responseId: row.response_id,
    userQuestion: row.user_question || "",
    assistantAnswer: row.assistant_answer,
    messages: row.messages || [],
    assistantMessageIndex: row.assistant_message_index,
    original: row.original,
    annotation: rowToAnnotation(row)
  }
}

function rowToAnnotation(row) {
  return {
    mainLabel: row.main_label || "",
    issueTags: row.issue_tags || [],
    note: row.note || "",
    updatedAt: row.updated_at ? new Date(row.updated_at).toISOString() : ""
  }
}
