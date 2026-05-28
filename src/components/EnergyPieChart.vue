<template>
  <div ref="chartRef" class="chart-canvas" role="img" :aria-label="title"></div>
</template>

<script setup>
import { nextTick, onBeforeUnmount, onMounted, ref, watch } from "vue"
import { init } from "echarts/core"
import "../plugins/echarts"

const props = defineProps({
  title: {
    type: String,
    default: "区域能耗占比"
  },
  data: {
    type: Array,
    default: () => []
  }
})

const chartRef = ref(null)
let chart
let resizeObserver

function renderChart() {
  if (!chartRef.value) return
  if (!chart) chart = init(chartRef.value)

  chart.setOption({
    color: ["#2563eb", "#16a34a", "#f59e0b", "#ef4444", "#7c3aed"],
    tooltip: { trigger: "item", formatter: "{b}<br />占比：{d}%<br />数值：{c}" },
    legend: { orient: "vertical", left: 0, top: 16 },
    series: [
      {
        name: "区域占比",
        type: "pie",
        radius: ["38%", "66%"],
        center: ["58%", "55%"],
        avoidLabelOverlap: true,
        label: { formatter: "{b} {d}%" },
        data: props.data
      }
    ]
  })
}

onMounted(async () => {
  await nextTick()
  renderChart()
  resizeObserver = new ResizeObserver(() => chart?.resize())
  resizeObserver.observe(chartRef.value)
})

watch(() => props.data, renderChart, { deep: true })

onBeforeUnmount(() => {
  resizeObserver?.disconnect()
  chart?.dispose()
})
</script>
