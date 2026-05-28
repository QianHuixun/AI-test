<template>
  <article class="stat-card">
    <span class="stat-label">{{ label }}</span>
    <strong class="stat-value">{{ formattedValue }}</strong>
    <span class="stat-unit">{{ unit }}</span>
  </article>
</template>

<script setup>
import { computed } from "vue"

const props = defineProps({
  label: {
    type: String,
    required: true
  },
  value: {
    type: Number,
    required: true
  },
  unit: {
    type: String,
    required: true
  }
})

const formattedValue = computed(() => props.value.toLocaleString("zh-CN"))
</script>
