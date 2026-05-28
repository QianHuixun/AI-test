<template>
  <div class="table-wrap">
    <table class="data-table">
      <thead>
        <tr>
          <th>教学楼</th>
          <th>区域</th>
          <th>今日用电(kWh)</th>
          <th>今日用水(t)</th>
          <th>本月用电(kWh)</th>
          <th>本月用水(t)</th>
          <th>最近上报日期</th>
          <th>最近上报用电(kWh)</th>
          <th>最近上报用水(t)</th>
          <th>操作</th>
        </tr>
      </thead>
      <tbody>
        <tr v-for="building in buildings" :key="building.id">
          <td>{{ building.name }}</td>
          <td>{{ building.area }}</td>
          <td>{{ building.todayElectricity.toLocaleString("zh-CN") }}</td>
          <td>{{ building.todayWater.toLocaleString("zh-CN") }}</td>
          <td>{{ building.monthElectricity.toLocaleString("zh-CN") }}</td>
          <td>{{ building.monthWater.toLocaleString("zh-CN") }}</td>
          <td>{{ building.lastReportDate || "-" }}</td>
          <td>{{ formatNumber(building.lastReportElectricity) }}</td>
          <td>{{ formatNumber(building.lastReportWater) }}</td>
          <td>
            <RouterLink class="table-action" :to="`/building/${building.id}`">查看详情</RouterLink>
          </td>
        </tr>
      </tbody>
    </table>
  </div>
</template>

<script setup>
defineProps({
  buildings: {
    type: Array,
    default: () => []
  }
})

function formatNumber(value) {
  return typeof value === "number" ? value.toLocaleString("zh-CN") : "-"
}
</script>
