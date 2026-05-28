<template>
  <div class="page-stack">
    <section class="page-hero compact">
      <div>
        <p class="eyebrow">HTTP POST 实践</p>
        <h1>能耗数据上报</h1>
        <p>提交教学楼每日用电量、用水量和备注信息，提交结果会写入本地 Mock 数据。</p>
      </div>
      <RouterLink class="secondary-button" to="/overview">返回总览</RouterLink>
    </section>

    <section class="content-panel">
      <div class="section-heading">
        <div>
          <h2>上报表单</h2>
          <p>必填字段完整且水电用量不为负数后，可发起 POST 请求。</p>
        </div>
      </div>

      <StateView
        v-if="loadError"
        type="error"
        title="教学楼列表加载失败"
        :description="loadError"
        show-retry
        @retry="loadBuildings"
      />
      <StateView v-else-if="loading" type="loading" title="表单加载中" description="正在获取教学楼选项" />
      <ReportForm
        v-else
        ref="formRef"
        :buildings="buildings"
        :submitting="submitting"
        @submit="handleSubmit"
      />
    </section>
  </div>
</template>

<script setup>
import { onMounted, ref } from "vue"
import { createReport, getBuildings } from "../api/energy"
import ReportForm from "../components/ReportForm.vue"
import StateView from "../components/StateView.vue"

const loading = ref(true)
const submitting = ref(false)
const loadError = ref("")
const buildings = ref([])
const formRef = ref(null)

async function loadBuildings() {
  loading.value = true
  loadError.value = ""

  try {
    const data = await getBuildings()
    buildings.value = Array.isArray(data) ? data : []
  } catch (err) {
    loadError.value = err?.message || "请确认 Mock 服务已启动"
  } finally {
    loading.value = false
  }
}

async function handleSubmit(payload) {
  submitting.value = true

  try {
    await createReport(payload)
    formRef.value?.setMessage("提交成功，已同步到教学楼能耗列表", "success")
    formRef.value?.resetForm()
  } catch (err) {
    formRef.value?.setMessage(err?.message || "提交失败，请稍后重试", "error")
  } finally {
    submitting.value = false
  }
}

onMounted(loadBuildings)
</script>
