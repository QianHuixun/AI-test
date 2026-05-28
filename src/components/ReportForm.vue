<template>
  <form class="report-form" @submit.prevent="handleSubmit">
    <label>
      教学楼
      <select v-model="form.buildingId">
        <option value="">请选择教学楼</option>
        <option v-for="building in buildings" :key="building.id" :value="building.id">
          {{ building.name }}
        </option>
      </select>
    </label>

    <label>
      上报日期
      <input v-model="form.date" type="date" />
    </label>

    <label>
      用电量(kWh)
      <input v-model.number="form.electricity" type="number" min="0" step="0.1" placeholder="请输入用电量" />
    </label>

    <label>
      用水量(t)
      <input v-model.number="form.water" type="number" min="0" step="0.1" placeholder="请输入用水量" />
    </label>

    <label class="form-full">
      备注
      <textarea v-model.trim="form.remark" rows="4" placeholder="可填写巡检说明或特殊情况"></textarea>
    </label>

    <p v-if="message" class="form-message" :class="messageType">{{ message }}</p>

    <div class="form-actions">
      <button class="primary-button" type="submit" :disabled="submitting">
        {{ submitting ? "提交中" : "提交上报" }}
      </button>
      <button class="secondary-button" type="button" :disabled="submitting" @click="resetForm">
        清空
      </button>
    </div>
  </form>
</template>

<script setup>
import { reactive, ref } from "vue"

const props = defineProps({
  buildings: {
    type: Array,
    default: () => []
  },
  submitting: {
    type: Boolean,
    default: false
  }
})

const emit = defineEmits(["submit"])

const today = new Date().toISOString().slice(0, 10)
const message = ref("")
const messageType = ref("error")

const form = reactive({
  buildingId: "",
  date: today,
  electricity: null,
  water: null,
  remark: ""
})

function validate() {
  if (!form.buildingId) return "请选择教学楼"
  if (!form.date) return "请选择上报日期"
  if (form.electricity === null || form.electricity === "") return "请输入用电量"
  if (form.water === null || form.water === "") return "请输入用水量"
  if (Number(form.electricity) < 0 || Number(form.water) < 0) return "用电量和用水量不能为负数"
  return ""
}

function handleSubmit() {
  const error = validate()
  if (error) {
    message.value = error
    messageType.value = "error"
    return
  }

  message.value = ""
  emit("submit", {
    buildingId: form.buildingId,
    date: form.date,
    electricity: Number(form.electricity),
    water: Number(form.water),
    remark: form.remark
  })
}

function resetForm() {
  form.buildingId = ""
  form.date = today
  form.electricity = null
  form.water = null
  form.remark = ""
  message.value = ""
}

function setMessage(text, type = "success") {
  message.value = text
  messageType.value = type
}

defineExpose({ resetForm, setMessage })
</script>
