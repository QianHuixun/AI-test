<script setup>
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from "vue"
import {
  fetchDatasetItems,
  fetchDatasets,
  importDataset,
  recordExport,
  updateAnnotation
} from "./api/persistence.js"
import { emptyAnnotation, normalizePayload, normalizeRole } from "./utils/conversationParser.js"
import { buildCsvContent, buildExportPayload } from "./utils/exporters.js"
import { parseJsonWithRepair } from "./utils/jsonParser.js"
import { filters, issueLabels, mainLabels } from "./utils/labels.js"

const STORAGE_KEY = "customer-service-annotation-state-v2"

const items = ref([])
const datasetId = ref(null)
const currentIndex = ref(0)
const activeFilter = ref("all")
const fileName = ref("")
const importError = ref("")
const saveStatus = ref("等待导入")
const searchQuery = ref("")
const jumpNumber = ref("")
const noteTextarea = ref(null)
const lastExport = ref(null)
const apiStatus = ref("数据库未连接")

const totalCount = computed(() => items.value.length)
const doneCount = computed(() => items.value.filter((item) => isAnnotated(item)).length)
const todoCount = computed(() => totalCount.value - doneCount.value)
const progress = computed(() => {
  if (!totalCount.value) return 0
  return Math.round((doneCount.value / totalCount.value) * 100)
})

const visibleItems = computed(() => {
  const keyword = searchQuery.value.trim().toLowerCase()
  return items.value
    .map((item, index) => ({ ...item, index }))
    .filter((item) => {
      if (activeFilter.value === "done" && !isAnnotated(item)) return false
      if (activeFilter.value === "todo" && isAnnotated(item)) return false
      if (!keyword) return true

      const searchable = [
        item.conversationId,
        item.responseId,
        item.userQuestion,
        item.assistantAnswer,
        item.annotation?.mainLabel,
        item.annotation?.issueTags?.join(" "),
        item.annotation?.note
      ]
        .join(" ")
        .toLowerCase()

      return searchable.includes(keyword)
    })
})

const currentItem = computed(() => items.value[currentIndex.value] || null)
const currentVisiblePosition = computed(() => {
  return visibleItems.value.findIndex((item) => item.index === currentIndex.value)
})

const mainLabelStats = computed(() => {
  return mainLabels.map((label) => ({
    label,
    count: items.value.filter((item) => item.annotation?.mainLabel === label).length
  }))
})

const issueTagStats = computed(() => {
  return issueLabels
    .map((label) => ({
      label,
      count: items.value.filter((item) => item.annotation?.issueTags?.includes(label)).length
    }))
    .filter((item) => item.count > 0)
})

onMounted(() => {
  restoreState()
  loadLatestDataset()
  window.addEventListener("keydown", handleShortcut)
})

onBeforeUnmount(() => {
  window.removeEventListener("keydown", handleShortcut)
})

watch(
  [datasetId, currentIndex, activeFilter, fileName, searchQuery],
  () => {
    persistState()
  },
  { deep: true }
)

function isAnnotated(item) {
  return Boolean(item?.annotation?.mainLabel)
}

function restoreState() {
  const stored = localStorage.getItem(STORAGE_KEY)
  if (!stored) return

  try {
    const state = JSON.parse(stored)
    datasetId.value = state.datasetId || null
    currentIndex.value = clampIndex(Number(state.currentIndex) || 0)
    activeFilter.value = state.activeFilter || "all"
    fileName.value = state.fileName || ""
    searchQuery.value = state.searchQuery || ""
    saveStatus.value = "等待导入"
  } catch {
    localStorage.removeItem(STORAGE_KEY)
  }
}

function persistState() {
  const state = {
    datasetId: datasetId.value,
    currentIndex: currentIndex.value,
    activeFilter: activeFilter.value,
    fileName: fileName.value,
    searchQuery: searchQuery.value
  }

  localStorage.setItem(STORAGE_KEY, JSON.stringify(state))
}

function clampIndex(index) {
  if (!items.value.length) return 0
  return Math.min(Math.max(index, 0), items.value.length - 1)
}

function handleFileUpload(event) {
  const file = event.target.files?.[0]
  if (!file) return

  const reader = new FileReader()
  reader.onload = () => {
    parseJsonContent(String(reader.result || ""), file.name)
    event.target.value = ""
  }
  reader.onerror = () => {
    importError.value = "文件读取失败"
  }
  reader.readAsText(file, "utf-8")
}

async function loadSampleData() {
  try {
    const response = await fetch("/sample-conversations.json")
    if (!response.ok) throw new Error("示例数据加载失败")
    await parseJsonContent(await response.text(), "sample-conversations.json")
  } catch (error) {
    importError.value = error.message || "示例数据加载失败"
  }
}

async function parseJsonContent(content, sourceName) {
  try {
    const raw = parseJsonWithRepair(content)
    const parsedItems = normalizePayload(raw)
    if (!parsedItems.length) {
      throw new Error("未识别到可标注的客服回复")
    }

    saveStatus.value = "正在写入数据库"
    const result = await importDataset({
      fileName: sourceName,
      rawJson: raw,
      items: parsedItems
    })
    datasetId.value = result.dataset.id
    items.value = result.items
    currentIndex.value = 0
    activeFilter.value = "all"
    searchQuery.value = ""
    jumpNumber.value = ""
    fileName.value = sourceName
    importError.value = ""
    apiStatus.value = "数据库已连接"
    saveStatus.value = "导入完成，已写入数据库"
  } catch (error) {
    importError.value = error.message || "JSON 解析失败"
    saveStatus.value = "导入失败"
  }
}

async function loadLatestDataset() {
  try {
    const { datasets } = await fetchDatasets()
    if (!datasets.length) {
      apiStatus.value = "数据库已连接"
      return
    }

    const preferredDataset = datasets.find((dataset) => dataset.id === datasetId.value) || datasets[0]
    const { items: storedItems } = await fetchDatasetItems(preferredDataset.id)
    datasetId.value = preferredDataset.id
    items.value = storedItems
    fileName.value = preferredDataset.fileName
    currentIndex.value = clampIndex(currentIndex.value)
    apiStatus.value = "数据库已连接"
    saveStatus.value = "已从数据库恢复"
  } catch (error) {
    apiStatus.value = "数据库未连接"
    saveStatus.value = "数据库未连接，仅可本地导出"
  }
}

function setCurrent(index) {
  currentIndex.value = clampIndex(index)
}

function setFilter(filter) {
  activeFilter.value = filter
  if (!visibleItems.value.some((item) => item.index === currentIndex.value) && visibleItems.value.length) {
    currentIndex.value = visibleItems.value[0].index
  }
}

function goPrevious() {
  if (!visibleItems.value.length) return
  const position = currentVisiblePosition.value
  const nextPosition = position <= 0 ? 0 : position - 1
  currentIndex.value = visibleItems.value[nextPosition].index
}

function goNext() {
  if (!visibleItems.value.length) return
  const position = currentVisiblePosition.value
  const nextPosition = position < 0 ? 0 : Math.min(position + 1, visibleItems.value.length - 1)
  currentIndex.value = visibleItems.value[nextPosition].index
}

function jumpToNumber() {
  const target = Number(jumpNumber.value)
  if (!Number.isInteger(target)) return
  currentIndex.value = clampIndex(target - 1)
  if (!visibleItems.value.some((item) => item.index === currentIndex.value)) {
    activeFilter.value = "all"
    searchQuery.value = ""
  }
}

function setMainLabel(label) {
  if (!currentItem.value) return
  currentItem.value.annotation.mainLabel = label
  markUpdated("正在保存当前标签")
}

function toggleIssueTag(label) {
  if (!currentItem.value) return
  const issueTags = currentItem.value.annotation.issueTags
  const index = issueTags.indexOf(label)
  if (index >= 0) {
    issueTags.splice(index, 1)
  } else {
    issueTags.push(label)
  }
  markUpdated("正在保存问题标签")
}

function markUpdated(status = "已自动保存") {
  if (!currentItem.value) return
  currentItem.value.annotation.updatedAt = new Date().toISOString()
  saveStatus.value = status
  persistCurrentAnnotation()
}

async function clearAnnotations() {
  items.value = items.value.map((item) => ({
    ...item,
    annotation: emptyAnnotation()
  }))
  if (datasetId.value) {
    await Promise.all(
      items.value.map((item) =>
        updateAnnotation({
          datasetId: datasetId.value,
          responseId: item.responseId,
          annotation: item.annotation
        })
      )
    )
  }
  saveStatus.value = "已清空标注"
}

async function exportJson() {
  if (!items.value.length) return
  const name = `annotation-results-${timestampForFile()}.json`
  const payload = buildExportPayload({
    items: items.value,
    fileName: fileName.value
  })

  downloadFile(JSON.stringify(payload, null, 2), name, "application/json;charset=utf-8")
  lastExport.value = { type: "JSON", name, count: items.value.length, annotated: doneCount.value }
  await recordExportJob("JSON", name)
}

async function exportCsv() {
  if (!items.value.length) return
  const name = `annotation-results-${timestampForFile()}.csv`
  downloadFile(`\uFEFF${buildCsvContent(items.value)}`, name, "text/csv;charset=utf-8")
  lastExport.value = { type: "CSV", name, count: items.value.length, annotated: doneCount.value }
  await recordExportJob("CSV", name)
}

async function persistCurrentAnnotation() {
  if (!datasetId.value || !currentItem.value) return
  const item = currentItem.value
  try {
    await updateAnnotation({
      datasetId: datasetId.value,
      responseId: item.responseId,
      annotation: item.annotation
    })
    apiStatus.value = "数据库已连接"
    saveStatus.value = "已保存到数据库"
  } catch (error) {
    apiStatus.value = "数据库保存失败"
    saveStatus.value = error.message || "数据库保存失败"
  }
}

async function recordExportJob(exportType, name) {
  if (!datasetId.value) return
  try {
    await recordExport({
      datasetId: datasetId.value,
      exportType,
      itemCount: items.value.length,
      annotatedCount: doneCount.value,
      fileName: name
    })
  } catch (error) {
    saveStatus.value = error.message || "导出记录保存失败"
  }
}

function timestampForFile() {
  return new Date().toISOString().replace(/[:.]/g, "-")
}

function downloadFile(content, name, type) {
  const blob = new Blob([content], { type })
  const url = URL.createObjectURL(blob)
  const link = document.createElement("a")
  link.href = url
  link.download = name
  document.body.appendChild(link)
  link.click()
  link.remove()
  URL.revokeObjectURL(url)
}

function handleShortcut(event) {
  if (event.altKey && event.key === "ArrowLeft") {
    event.preventDefault()
    goPrevious()
  }
  if (event.altKey && event.key === "ArrowRight") {
    event.preventDefault()
    goNext()
  }
  if (event.altKey && event.key.toLowerCase() === "n") {
    event.preventDefault()
    nextTick(() => noteTextarea.value?.focus())
  }
  if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "s") {
    event.preventDefault()
    markUpdated("已保存当前标注")
  }
  if ((event.ctrlKey || event.metaKey) && /^[1-7]$/.test(event.key)) {
    event.preventDefault()
    setMainLabel(mainLabels[Number(event.key) - 1])
  }
}
</script>

<template>
  <div class="app-shell">
    <header class="topbar">
      <div class="brand">
        <span class="brand-mark">质</span>
        <div>
          <h1>对话质量打标工具</h1>
          <p>智能客服回复人工质检工作台</p>
        </div>
      </div>

      <div class="toolbar">
        <label class="icon-button import-button" title="导入 conversations.json">
          <span aria-hidden="true">+</span>
          <span>导入 JSON</span>
          <input data-testid="file-input" type="file" accept=".json,application/json" @change="handleFileUpload" />
        </label>
        <button class="icon-button" type="button" title="加载示例数据" @click="loadSampleData">
          <span aria-hidden="true">◎</span>
          <span>示例数据</span>
        </button>
        <button class="icon-button" type="button" :disabled="!items.length" title="导出 JSON" @click="exportJson">
          <span aria-hidden="true">{}</span>
          <span>导出 JSON</span>
        </button>
        <button class="icon-button" type="button" :disabled="!items.length" title="导出 CSV" @click="exportCsv">
          <span aria-hidden="true">CSV</span>
          <span>导出 CSV</span>
        </button>
      </div>
    </header>

    <main class="workspace">
      <section class="stats-strip" aria-label="标注进度">
        <div class="stat-tile">
          <span>总回复</span>
          <strong>{{ totalCount }}</strong>
        </div>
        <div class="stat-tile done">
          <span>已标注</span>
          <strong>{{ doneCount }}</strong>
        </div>
        <div class="stat-tile todo">
          <span>未标注</span>
          <strong>{{ todoCount }}</strong>
        </div>
        <div class="progress-tile">
          <div>
            <span>完成率</span>
            <strong>{{ progress }}%</strong>
          </div>
          <div class="progress-track">
            <span :style="{ width: `${progress}%` }"></span>
          </div>
        </div>
        <div class="status-tile">
          <span>当前文件</span>
          <strong>{{ fileName || "未导入" }}</strong>
          <small>{{ apiStatus }} · {{ saveStatus }}</small>
        </div>
      </section>

      <p v-if="importError" class="error-banner">{{ importError }}</p>

      <section v-if="lastExport" class="export-banner" aria-label="导出结果预览">
        <div>
          <span>{{ lastExport.type }} 导出完成</span>
          <strong>{{ lastExport.name }}</strong>
        </div>
        <p>共 {{ lastExport.count }} 条客服回复，已标注 {{ lastExport.annotated }} 条。</p>
      </section>

      <section v-if="!items.length" class="empty-state">
        <div>
          <span class="empty-mark">JSON</span>
          <h2>导入客服对话后开始标注</h2>
          <p>支持数组、conversations、messages、question / answer 和已导出的标注 JSON。</p>
          <button class="icon-button primary empty-action" type="button" @click="loadSampleData">加载示例数据</button>
        </div>
      </section>

      <section v-else class="annotation-grid">
        <aside class="reply-list" aria-label="客服回复列表">
          <div class="panel-heading">
            <h2>回复列表</h2>
            <button class="text-button danger" type="button" @click="clearAnnotations">清空标注</button>
          </div>

          <div class="search-tools">
            <input v-model="searchQuery" type="search" placeholder="搜索问题、回复、备注" aria-label="搜索问题、回复、备注" />
            <div class="jump-row">
              <input v-model="jumpNumber" type="number" min="1" :max="totalCount" placeholder="编号" aria-label="跳转编号" @keyup.enter="jumpToNumber" />
              <button class="icon-button compact" type="button" @click="jumpToNumber">跳转</button>
            </div>
          </div>

          <div class="segmented-control">
            <button
              v-for="filter in filters"
              :key="filter.value"
              type="button"
              :class="{ active: activeFilter === filter.value }"
              @click="setFilter(filter.value)"
            >
              {{ filter.label }}
            </button>
          </div>

          <div class="list-scroll">
            <button
              v-for="item in visibleItems"
              :key="item.responseId"
              type="button"
              class="reply-list-item"
              :class="{ active: item.index === currentIndex, done: isAnnotated(item) }"
              @click="setCurrent(item.index)"
            >
              <span class="item-number">#{{ item.index + 1 }}</span>
              <span class="item-title">{{ item.userQuestion || "无用户问题" }}</span>
              <span class="item-label">{{ item.annotation.mainLabel || "未标注" }}</span>
            </button>
          </div>
        </aside>

        <section class="conversation-panel" aria-label="对话内容">
          <div class="panel-heading">
            <div>
              <h2>对话内容</h2>
              <p>{{ currentItem.conversationId }} / {{ currentItem.responseId }}</p>
            </div>
            <span class="badge" :class="{ success: isAnnotated(currentItem) }">
              {{ currentItem.annotation.mainLabel || "未标注" }}
            </span>
          </div>

          <div class="message-scroll">
            <article
              v-for="(message, messageIndex) in currentItem.messages"
              :key="`${currentItem.responseId}-${messageIndex}`"
              class="message"
              :class="[
                normalizeRole(message.role) === 'assistant' ? 'assistant' : 'user',
                messageIndex === currentItem.assistantMessageIndex ? 'target' : ''
              ]"
            >
              <header>
                <span>{{ normalizeRole(message.role) === "assistant" ? "客服" : "用户" }}</span>
                <time v-if="message.time">{{ message.time }}</time>
              </header>
              <p>{{ message.content }}</p>
            </article>
          </div>
        </section>

        <aside class="annotation-panel" aria-label="标注面板">
          <div class="panel-heading">
            <div>
              <h2>质量标注</h2>
              <p>第 {{ currentIndex + 1 }} / {{ totalCount }} 条</p>
            </div>
          </div>

          <div class="field-group">
            <h3>主标签</h3>
            <div class="label-grid">
              <button
                v-for="(label, labelIndex) in mainLabels"
                :key="label"
                type="button"
                class="choice"
                :class="{ selected: currentItem.annotation.mainLabel === label }"
                @click="setMainLabel(label)"
              >
                {{ labelIndex + 1 }} {{ label }}
              </button>
            </div>
          </div>

          <div class="field-group">
            <h3>问题标签</h3>
            <div class="label-grid">
              <button
                v-for="label in issueLabels"
                :key="label"
                type="button"
                class="choice secondary"
                :class="{ selected: currentItem.annotation.issueTags.includes(label) }"
                @click="toggleIssueTag(label)"
              >
                {{ label }}
              </button>
            </div>
          </div>

          <label class="note-field">
            <span>备注</span>
            <textarea
              ref="noteTextarea"
              v-model="currentItem.annotation.note"
              rows="6"
              placeholder="记录判断依据、异常点或需复核原因"
              @input="markUpdated"
            ></textarea>
          </label>

          <section class="stats-panel" aria-label="标签统计">
            <h3>标签统计</h3>
            <div class="mini-stat-list">
              <span v-for="stat in mainLabelStats" :key="stat.label">
                {{ stat.label }} <strong>{{ stat.count }}</strong>
              </span>
            </div>
            <div v-if="issueTagStats.length" class="mini-stat-list issue">
              <span v-for="stat in issueTagStats" :key="stat.label">
                {{ stat.label }} <strong>{{ stat.count }}</strong>
              </span>
            </div>
          </section>

          <div class="navigation-row">
            <button class="icon-button" type="button" :disabled="currentVisiblePosition <= 0" @click="goPrevious">
              <span aria-hidden="true">&lt;</span>
              <span>上一条</span>
            </button>
            <button
              class="icon-button primary"
              type="button"
              :disabled="currentVisiblePosition === visibleItems.length - 1"
              @click="goNext"
            >
              <span>下一条</span>
              <span aria-hidden="true">&gt;</span>
            </button>
          </div>

          <p class="save-line">
            {{ saveStatus }}
            <span v-if="currentItem.annotation.updatedAt"> · {{ currentItem.annotation.updatedAt }}</span>
          </p>
        </aside>
      </section>
    </main>
  </div>
</template>
