<template>
  <div class="page-stack">
    <section class="page-toolbar">
      <RouterLink class="secondary-button" to="/overview">返回总览</RouterLink>
      <RouterLink class="primary-button" to="/report">上报数据</RouterLink>
    </section>

    <StateView
      v-if="error"
      type="error"
      title="详情数据加载失败"
      :description="error"
      show-retry
      @retry="loadData"
    />

    <StateView v-else-if="loading" type="loading" title="详情加载中" description="正在读取教学楼能耗详情" />

    <StateView v-else-if="!building?.id" type="empty" title="暂无教学楼数据" description="请从总览页选择教学楼查看详情" />

    <template v-else>
      <section class="detail-header">
        <div>
          <p class="eyebrow">{{ building.area }}</p>
          <h1>{{ building.name }}</h1>
          <p>{{ building.floors }} 层，当前状态：{{ building.status }}</p>
        </div>
        <span class="status-pill">{{ building.status }}</span>
      </section>

      <section class="stat-grid" aria-label="单楼核心指标">
        <StatCard label="今日用电量" :value="building.todayElectricity" unit="kWh" />
        <StatCard label="今日用水量" :value="building.todayWater" unit="t" />
        <StatCard label="本月用电量" :value="building.monthElectricity" unit="kWh" />
        <StatCard label="本月用水量" :value="building.monthWater" unit="t" />
      </section>

      <section class="dashboard-grid">
        <ChartPanel
          title="单楼水电趋势"
          subtitle="展示该教学楼近 7 日水电变化"
          :empty="!building.trend?.length"
        >
          <EnergyLineChart :data="building.trend" />
        </ChartPanel>

        <ChartPanel
          title="月度水电对比"
          subtitle="展示该教学楼不同月份用量变化"
          :empty="!building.monthly?.length"
        >
          <EnergyBarChart :data="building.monthly" name-key="month" />
        </ChartPanel>
      </section>
    </template>
  </div>
</template>

<script setup>
import { onMounted, ref, watch } from "vue"
import { getBuildingDetail } from "../api/energy"
import ChartPanel from "../components/ChartPanel.vue"
import EnergyBarChart from "../components/EnergyBarChart.vue"
import EnergyLineChart from "../components/EnergyLineChart.vue"
import StateView from "../components/StateView.vue"
import StatCard from "../components/StatCard.vue"

const props = defineProps({
  id: {
    type: String,
    required: true
  }
})

const loading = ref(true)
const error = ref("")
const building = ref(null)

async function loadData() {
  loading.value = true
  error.value = ""

  try {
    building.value = await getBuildingDetail(props.id)
  } catch (err) {
    error.value = err?.response?.status === 404 ? "未找到对应教学楼" : err?.message || "请确认 Mock 服务已启动"
  } finally {
    loading.value = false
  }
}

onMounted(loadData)
watch(() => props.id, loadData)
</script>
