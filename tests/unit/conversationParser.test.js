import { describe, expect, it } from "vitest"
import { normalizePayload } from "../../src/utils/conversationParser.js"
import { buildCsvContent, buildExportPayload } from "../../src/utils/exporters.js"
import userTurnsConversations from "../fixtures/user-turns-conversations.json" with { type: "json" }

describe("normalizePayload", () => {
  it("parses plain conversation arrays with assistant messages only as annotation items", () => {
    const items = normalizePayload([
      {
        conversation_id: "conv_a",
        messages: [
          { role: "user", content: "发货了吗？" },
          { role: "assistant", content: "付款后 48 小时内发货。" },
          { role: "user", content: "能催一下吗？" }
        ]
      }
    ])

    expect(items).toHaveLength(1)
    expect(items[0]).toMatchObject({
      conversationId: "conv_a",
      userQuestion: "发货了吗？",
      assistantAnswer: "付款后 48 小时内发货。"
    })
  })

  it("parses payloads wrapped by conversations", () => {
    const items = normalizePayload({
      conversations: [
        {
          id: "conv_b",
          messages: [
            { sender: "客户", text: "优惠券为什么不可用？" },
            { sender: "客服", text: "请确认有效期和使用门槛。" }
          ]
        }
      ]
    })

    expect(items).toHaveLength(1)
    expect(items[0].conversationId).toBe("conv_b")
    expect(items[0].assistantAnswer).toBe("请确认有效期和使用门槛。")
  })

  it("parses question and answer single-turn records", () => {
    const items = normalizePayload([
      {
        id: "conv_c",
        question: "怎么开发票？",
        answer: "在订单详情页申请发票。"
      }
    ])

    expect(items).toHaveLength(1)
    expect(items[0].messages).toHaveLength(2)
    expect(items[0].responseId).toBe("conv_c")
  })

  it("parses turn arrays without explicit roles", () => {
    const items = normalizePayload({
      records: [
        {
          session_id: "conv_d",
          turns: [
            { question: "退货入口在哪里？", answer: "在订单详情页申请售后。" },
            { question: "需要多久？", answer: "审核通常需要 1-3 个工作日。" }
          ]
        }
      ]
    })

    expect(items).toHaveLength(2)
    expect(items[1].userQuestion).toBe("需要多久？")
  })

  it("restores annotation exports", () => {
    const items = normalizePayload({
      items: [
        {
          conversationId: "conv_e",
          responseId: "reply_1",
          userQuestion: "积分怎么用？",
          assistantAnswer: "进入会员中心兑换。",
          messages: [],
          annotation: {
            mainLabel: "准确",
            issueTags: ["未按流程引导"],
            note: "已复核",
            updatedAt: "2026-05-29T00:00:00.000Z"
          }
        }
      ]
    })

    expect(items).toHaveLength(1)
    expect(items[0].annotation.mainLabel).toBe("准确")
    expect(items[0].annotation.issueTags).toEqual(["未按流程引导"])
  })

  it("creates independent globally unique response ids for id + turns records", () => {
    const items = normalizePayload(userTurnsConversations)
    const responseIds = items.map((item) => item.responseId)

    expect(items).toHaveLength(15)
    expect(new Set(responseIds).size).toBe(15)
    expect(responseIds.slice(0, 3)).toEqual(["001_msg_2", "002_msg_2", "003_msg_2"])

    items[0].annotation.mainLabel = "准确"
    items[0].annotation.issueTags.push("信息缺失")
    items[0].annotation.note = "只修改第一条"

    expect(items[1].annotation.mainLabel).toBe("")
    expect(items[1].annotation.issueTags).toEqual([])
    expect(items[1].annotation.note).toBe("")
  })

  it("exports unique response ids for id + turns records", () => {
    const items = normalizePayload(userTurnsConversations)
    const payload = buildExportPayload({ items, fileName: "user-turns-conversations.json" })
    const csv = buildCsvContent(items)
    const responseIds = payload.items.map((item) => item.responseId)

    expect(new Set(responseIds).size).toBe(responseIds.length)
    expect(csv).toContain('"001_msg_2"')
    expect(csv).toContain('"015_msg_2"')
  })
})
