import { describe, expect, it } from "vitest"
import { parseJsonWithRepair, repairLooseStringQuotes } from "../../src/utils/jsonParser.js"

describe("parseJsonWithRepair", () => {
  it("parses valid json without changing normal behavior", () => {
    expect(parseJsonWithRepair('[{"content":"正常 JSON"}]')).toEqual([{ content: "正常 JSON" }])
  })

  it("repairs loose quotes inside content values", () => {
    const payload =
      '[{"id":"004","turns":[{"role":"assistant","content":"您可以在APP的"设置-账号安全"中操作。"}]}]'

    const parsed = parseJsonWithRepair(payload)

    expect(parsed[0].turns[0].content).toBe('您可以在APP的"设置-账号安全"中操作。')
  })

  it("keeps structural quotes as json delimiters", () => {
    const repaired = repairLooseStringQuotes('{"role":"assistant","content":"APP的"设置"入口"}')

    expect(repaired).toBe('{"role":"assistant","content":"APP的\\"设置\\"入口"}')
  })
})
