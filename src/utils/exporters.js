import { mainLabels } from "./labels.js"

export const csvHeaders = [
  "conversation_id",
  "response_id",
  "user_question",
  "assistant_answer",
  "main_label",
  "issue_tags",
  "note",
  "updated_at"
]

export function buildExportPayload({ items, fileName, exportedAt = new Date().toISOString() }) {
  return {
    sourceFile: fileName,
    exportedAt,
    total: items.length,
    annotated: items.filter((item) => Boolean(item.annotation?.mainLabel)).length,
    accuracyLabels: mainLabels,
    items
  }
}

export function buildCsvContent(items) {
  const rows = items.map((item) => [
    item.conversationId,
    item.responseId,
    item.userQuestion,
    item.assistantAnswer,
    item.annotation?.mainLabel || "",
    Array.isArray(item.annotation?.issueTags) ? item.annotation.issueTags.join("|") : "",
    item.annotation?.note || "",
    item.annotation?.updatedAt || ""
  ])

  return [csvHeaders, ...rows].map((row) => row.map(escapeCsvValue).join(",")).join("\n")
}

export function escapeCsvValue(value) {
  const text = String(value ?? "")
  return `"${text.replace(/"/g, '""')}"`
}
