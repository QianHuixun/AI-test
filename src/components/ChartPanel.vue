<template>
  <section class="chart-panel">
    <div class="section-heading">
      <div>
        <h2>{{ title }}</h2>
        <p v-if="subtitle">{{ subtitle }}</p>
      </div>
    </div>

    <StateView v-if="loading" type="loading" title="数据加载中" description="正在请求图表数据" />
    <StateView
      v-else-if="error"
      type="error"
      title="图表加载失败"
      :description="error"
      show-retry
      @retry="$emit('retry')"
    />
    <StateView v-else-if="empty" type="empty" title="暂无图表数据" description="当前接口没有返回可展示的数据" />
    <div v-else class="chart-slot">
      <slot />
    </div>
  </section>
</template>

<script setup>
import StateView from "./StateView.vue"

defineProps({
  title: {
    type: String,
    required: true
  },
  subtitle: {
    type: String,
    default: ""
  },
  loading: {
    type: Boolean,
    default: false
  },
  error: {
    type: String,
    default: ""
  },
  empty: {
    type: Boolean,
    default: false
  }
})

defineEmits(["retry"])
</script>
