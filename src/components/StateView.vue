<template>
  <div class="state-view" :class="`state-${type}`">
    <p class="state-title">{{ title }}</p>
    <p v-if="description" class="state-description">{{ description }}</p>
    <button v-if="showRetry" class="secondary-button" type="button" @click="$emit('retry')">
      重试
    </button>
  </div>
</template>

<script setup>
defineProps({
  type: {
    type: String,
    default: "empty"
  },
  title: {
    type: String,
    required: true
  },
  description: {
    type: String,
    default: ""
  },
  showRetry: {
    type: Boolean,
    default: false
  }
})

defineEmits(["retry"])
</script>
