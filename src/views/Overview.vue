<template>
  <div class="page-stack">
    <section class="page-hero">
      <div>
        <p class="eyebrow">校园教学楼能耗总览</p>
        <h1>水电能耗可视化看板</h1>
        <p>集中查看教学楼水电消耗、趋势变化和区域占比，辅助后勤管理人员快速判断能耗状态。</p>
      </div>
      <RouterLink class="primary-button" to="/report">上报今日数据</RouterLink>
    </section>

    <StateView
      v-if="error"
      type="error"
      title="总览数据加载失败"
      :description="error"
      show-retry
      @retry="loadData"
    />

    <template v-else>
      <section class="stat-grid" aria-label="核心能耗指标">
        <StatCard label="今日总用电量" :value="overview.todayElectricity || 0" unit="kWh" />
        <StatCard label="今日总用水量" :value="overview.todayWater || 0" unit="t" />
        <StatCard label="本月总用电量" :value="overview.monthElectricity || 0" unit="kWh" />
        <StatCard label="本月总用水量" :value="overview.monthWater || 0" unit="t" />
      </section>

      <section v-if="showDeferredContent" class="dashboard-grid">
        <ChartPanel
          title="近 7 日水电趋势"
          subtitle="按日期展示全校教学楼用电量与用水量"
          :loading="overviewLoading"
          :empty="!overview.trend?.length"
          @retry="loadData"
        >
          <EnergyLineChart :data="overview.trend" />
        </ChartPanel>

        <ChartPanel
          title="区域能耗占比"
          subtitle="按校区统计本月能耗占比"
          :loading="overviewLoading"
          :empty="!overview.areaRatio?.length"
          @retry="loadData"
        >
          <EnergyPieChart :data="overview.areaRatio" />
        </ChartPanel>
      </section>

      <ChartPanel
        v-if="showDeferredContent"
        title="教学楼今日能耗对比"
        subtitle="横向比较各教学楼今日水电消耗"
        :loading="buildingsLoading"
        :empty="!buildings.length"
        @retry="loadData"
      >
        <EnergyBarChart :data="buildings" />
      </ChartPanel>

      <StateView
        v-if="!showDeferredContent"
        type="loading"
        title="图表准备中"
        description="正在加载能耗图表与教学楼列表"
      />

      <section v-if="showDeferredContent" class="content-panel">
        <div class="section-heading">
          <div>
            <h2>教学楼能耗列表</h2>
            <p>点击教学楼可查看单楼趋势、月度对比和详细指标。</p>
          </div>
        </div>

        <StateView v-if="buildingsLoading" type="loading" title="列表加载中" description="正在获取教学楼能耗数据" />
        <StateView v-else-if="!buildings.length" type="empty" title="暂无教学楼数据" />
        <BuildingTable v-else :buildings="buildings" />
      </section>
    </template>
  </div>
</template>

<script setup>
import { defineAsyncComponent, onMounted, ref } from "vue"
import { getBuildings, getOverview } from "../api/energy"
import ChartPanel from "../components/ChartPanel.vue"
import StateView from "../components/StateView.vue"
import StatCard from "../components/StatCard.vue"

const BuildingTable = defineAsyncComponent(() => import("../components/BuildingTable.vue"))
const EnergyBarChart = defineAsyncComponent(() => import("../components/EnergyBarChart.vue"))
const EnergyLineChart = defineAsyncComponent(() => import("../components/EnergyLineChart.vue"))
const EnergyPieChart = defineAsyncComponent(() => import("../components/EnergyPieChart.vue"))

const overviewLoading = ref(true)
const buildingsLoading = ref(true)
const showDeferredContent = ref(false)
const error = ref("")
const overview = ref({})
const buildings = ref([])

function deferOverviewWork() {
  const schedule = window.requestIdleCallback || ((callback) => window.setTimeout(callback, 180))
  window.requestAnimationFrame(() => {
    window.setTimeout(() => {
      schedule(() => {
        showDeferredContent.value = true
      })
    }, 120)
  })
}

async function loadData() {
  overviewLoading.value = true
  buildingsLoading.value = true
  error.value = ""

  try {
    const overviewData = await getOverview()
    overview.value = overviewData || {}
  } catch (err) {
    error.value = err?.message || "请确认 API 服务和数据库已启动"
  } finally {
    overviewLoading.value = false
  }

  try {
    const buildingData = await getBuildings()
    buildings.value = Array.isArray(buildingData) ? buildingData : []
  } catch (err) {
    if (!error.value) error.value = err?.message || "请确认 API 服务和数据库已启动"
  } finally {
    buildingsLoading.value = false
  }
}

onMounted(() => {
  deferOverviewWork()
  loadData()
})
</script>
