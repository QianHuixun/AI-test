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
    default: "水电能耗趋势"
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
    color: ["#2563eb", "#16a34a"],
    tooltip: { trigger: "axis" },
    legend: { top: 0, data: ["用电量(kWh)", "用水量(t)"] },
    grid: { left: 46, right: 24, top: 52, bottom: 38 },
    xAxis: {
      type: "category",
      boundaryGap: false,
      data: props.data.map((item) => item.date)
    },
    yAxis: { type: "value" },
    series: [
      {
        name: "用电量(kWh)",
        type: "line",
        smooth: true,
        data: props.data.map((item) => item.electricity)
      },
      {
        name: "用水量(t)",
        type: "line",
        smooth: true,
        data: props.data.map((item) => item.water)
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
