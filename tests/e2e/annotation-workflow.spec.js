import { expect, test } from "@playwright/test"
import path from "node:path"

const samplePath = path.resolve("public/sample-conversations.json")
const userTurnsPath = path.resolve("tests/fixtures/user-turns-conversations.json")

test.beforeEach(async ({ page }) => {
  await page.goto("/")
  await page.evaluate(() => localStorage.clear())
  await page.reload()
})

test("imports, annotates, filters, jumps, exports, and restores progress", async ({ page }) => {
  await page.getByTestId("file-input").setInputFiles(samplePath)
  await expect(page.getByText("sample-conversations.json")).toBeVisible()
  await expect(page.getByText("总回复").locator("..").getByText("7")).toBeVisible()

  await page.getByRole("button", { name: "1 准确" }).click()
  await page.getByRole("button", { name: "信息缺失" }).click()
  await page.getByPlaceholder("记录判断依据、异常点或需复核原因").fill("首条回复可接受，补充记录。")

  await page.getByRole("button", { name: "下一条" }).click()
  await expect(page.getByText("第 2 / 7")).toBeVisible()
  await page.getByRole("button", { name: "上一条" }).click()
  await expect(page.getByRole("button", { name: "1 准确" })).toHaveClass(/selected/)
  await expect(page.getByPlaceholder("记录判断依据、异常点或需复核原因")).toHaveValue("首条回复可接受，补充记录。")

  await page.getByPlaceholder("搜索问题、回复、备注").fill("优惠券")
  await expect(page.getByText("为什么优惠券用不了？")).toBeVisible()
  await page.getByPlaceholder("编号").fill("3")
  await page.getByRole("button", { name: "跳转" }).click()
  await expect(page.getByText("第 3 / 7")).toBeVisible()

  const csvDownload = page.waitForEvent("download")
  await page.getByRole("button", { name: "导出 CSV" }).click()
  expect((await csvDownload).suggestedFilename()).toMatch(/annotation-results-.*\.csv/)

  const jsonDownload = page.waitForEvent("download")
  await page.getByRole("button", { name: "导出 JSON" }).click()
  expect((await jsonDownload).suggestedFilename()).toMatch(/annotation-results-.*\.json/)

  await page.reload()
  await expect(page.getByText("sample-conversations.json")).toBeVisible()
  await page.getByPlaceholder("搜索问题、回复、备注").fill("")
  await page.getByPlaceholder("编号").fill("1")
  await page.getByRole("button", { name: "跳转" }).click()
  await expect(page.getByRole("button", { name: "1 准确" })).toHaveClass(/selected/)
})

test("annotates only the selected reply for id and turns input", async ({ page }) => {
  await page.getByTestId("file-input").setInputFiles(userTurnsPath)
  await expect(page.getByText("user-turns-conversations.json")).toBeVisible()
  await expect(page.getByText("总回复").locator("..").getByText("15")).toBeVisible()

  await page.getByRole("button", { name: "1 准确" }).click()
  await page.getByRole("button", { name: "信息缺失" }).click()
  await page.getByPlaceholder("记录判断依据、异常点或需复核原因").fill("只标注第一条。")
  await expect(page.locator(".stat-tile.done strong")).toHaveText("1")
  await expect(page.locator(".stat-tile.todo strong")).toHaveText("14")

  await page.getByRole("button", { name: "下一条" }).click()
  await expect(page.getByText("第 2 / 15")).toBeVisible()
  await expect(page.getByRole("button", { name: "1 准确" })).not.toHaveClass(/selected/)
  await expect(page.getByPlaceholder("记录判断依据、异常点或需复核原因")).toHaveValue("")

  await page.getByRole("button", { name: "上一条" }).click()
  await expect(page.getByText("第 1 / 15")).toBeVisible()
  await expect(page.getByRole("button", { name: "1 准确" })).toHaveClass(/selected/)
  await expect(page.getByPlaceholder("记录判断依据、异常点或需复核原因")).toHaveValue("只标注第一条。")

  await page.getByRole("button", { name: "已标注" }).click()
  await expect(page.locator(".reply-list-item")).toHaveCount(1)
  await expect(page.locator(".reply-list-item").first()).toContainText("#1")

  await page.getByRole("button", { name: "未标注" }).click()
  await expect(page.locator(".reply-list-item")).toHaveCount(14)
  await expect(page.locator(".reply-list-item").first()).toContainText("#2")
})
