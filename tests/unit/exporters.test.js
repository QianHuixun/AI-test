import { describe, expect, it } from "vitest"
import { buildCsvContent, buildExportPayload } from "../../src/utils/exporters.js"

const item = {
  conversationId: "conv_1",
  responseId: "reply_1",
  userQuestion: "包含,逗号的问题",
  assistantAnswer: "包含\n换行和\"引号\"的回复",
  annotation: {
    mainLabel: "部分准确",
    issueTags: ["信息缺失", "语气不合适"],
    note: "需要复核",
    updatedAt: "2026-05-29T00:00:00.000Z"
  }
}

describe("exporters", () => {
  it("builds export payload summary", () => {
    const payload = buildExportPayload({
      items: [item],
      fileName: "sample.json",
      exportedAt: "2026-05-29T01:00:00.000Z"
    })

    expect(payload.sourceFile).toBe("sample.json")
    expect(payload.total).toBe(1)
    expect(payload.annotated).toBe(1)
    expect(payload.items[0].annotation.mainLabel).toBe("部分准确")
  })

  it("builds csv with stable headers and escaped values", () => {
    const csv = buildCsvContent([item])

    expect(csv.split("\n")[0]).toBe(
      '"conversation_id","response_id","user_question","assistant_answer","main_label","issue_tags","note","updated_at"'
    )
    expect(csv).toContain('"包含,逗号的问题"')
    expect(csv).toContain('"包含\n换行和""引号""的回复"')
    expect(csv).toContain('"信息缺失|语气不合适"')
  })
})
