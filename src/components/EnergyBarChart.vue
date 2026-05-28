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
    default: "能耗对比"
  },
  data: {
    type: Array,
    default: () => []
  },
  nameKey: {
    type: String,
    default: "name"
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
    grid: { left: 46, right: 24, top: 52, bottom: 48 },
    xAxis: {
      type: "category",
      data: props.data.map((item) => item[props.nameKey]),
      axisLabel: { interval: 0, rotate: props.data.length > 5 ? 24 : 0 }
    },
    yAxis: { type: "value" },
    series: [
      {
        name: "用电量(kWh)",
        type: "bar",
        data: props.data.map((item) => item.electricity ?? item.todayElectricity ?? item.monthElectricity)
      },
      {
        name: "用水量(t)",
        type: "bar",
        data: props.data.map((item) => item.water ?? item.todayWater ?? item.monthWater)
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
