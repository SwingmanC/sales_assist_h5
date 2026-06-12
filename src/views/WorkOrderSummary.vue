<template>
  <div class="summary-page">
    <van-nav-bar title="工单草稿" left-text="返回" left-arrow @click-left="handleBack" fixed placeholder />

    <template v-if="draft">
      <!-- 客户信息（可编辑） -->
      <van-cell-group inset title="客户信息">
        <van-field v-model="customerInfo.name" label="姓名" placeholder="请输入" />
        <van-field v-model="customerInfo.phone" label="手机号" placeholder="请输入" type="tel" />
        <van-field v-model="customerInfo.gender" label="性别" placeholder="请输入" />
        <van-field v-model="customerInfo.occupation" label="职业" placeholder="请输入" />
        <van-field v-model="customerInfo.address" label="地址" placeholder="请输入" />
      </van-cell-group>

      <!-- 客户特征（AI 识别） -->
      <van-cell-group inset title="客户特征（AI 识别）">
        <template v-if="profileFields.length > 0">
          <van-cell v-for="f in profileFields" :key="f.key" :title="f.label">
            <template #value>
              <span>{{ f.value || '未识别' }}</span>
              <van-tag v-if="f.confidence >= 0.8" type="success" size="mini" style="margin-left:6px">AI识别 ✓</van-tag>
              <van-tag v-else-if="f.value" type="warning" size="mini" style="margin-left:6px">AI识别 ?</van-tag>
            </template>
          </van-cell>
        </template>
        <van-cell v-else title="暂无" value="对话中未识别到客户特征" />
      </van-cell-group>

      <!-- 车型推荐 -->
      <van-cell-group inset title="车型推荐（AI 推荐）">
        <div v-if="draft.recommendations && draft.recommendations.length > 0" class="rec-list">
          <div v-for="(rec, i) in draft.recommendations" :key="i" class="rec-card">
            <div class="rec-models" v-if="rec.recommendedModels">
              <div v-for="(m, j) in rec.recommendedModels.slice(0, 3)" :key="j" class="model-item">
                <span class="rank">{{ j === 0 ? '🥇' : j === 1 ? '🥈' : '🥉' }}</span>
                <span class="model-name">{{ m.modelName || m.model_name || '--' }}</span>
                <van-tag type="primary" size="mini">{{ (m.matchScore * 100).toFixed(0) }}%</van-tag>
              </div>
            </div>
            <div v-if="rec.talkScript" class="rec-talk">💬 {{ rec.talkScript }}</div>
            <div v-if="rec.riskTips" class="rec-risk">⚠ {{ rec.riskTips }}</div>
          </div>
        </div>
        <van-cell v-else title="暂无" value="暂无推荐记录" />
      </van-cell-group>

      <!-- 对话内容（只读） -->
      <van-cell-group inset title="对话内容">
        <div v-if="draft.transcriptSegments && draft.transcriptSegments.length > 0" class="transcript-list">
          <div v-for="(seg, i) in draft.transcriptSegments" :key="i"
               class="t-item" :class="{ sales: seg.speakerRole === 'sales', customer: seg.speakerRole === 'customer' }">
            <span class="t-role">{{ seg.speakerRole === 'sales' ? '销售' : '客户' }}</span>
            <span class="t-content">{{ seg.content }}</span>
          </div>
        </div>
        <van-cell v-else title="暂无" value="暂无对话记录" />
      </van-cell-group>
    </template>

    <van-loading v-else class="loading-block" />

    <!-- 底部按钮 -->
    <div class="bottom-bar">
      <van-button type="primary" round block @click="handleGenerate" :loading="submitting">生成工单</van-button>
      <van-button type="default" round block class="cancel-btn" @click="handleCancel">作废工单</van-button>
    </div>

    <!-- 作废确认 -->
    <van-dialog
      v-model:show="showCancelDialog"
      title="确认作废该工单？"
      message="作废后信息不入库，无法恢复"
      show-cancel-button
      confirm-button-text="确认作废"
      confirm-button-color="#FF4D4F"
      @confirm="confirmCancel"
    />
  </div>
</template>

<script setup>
import { ref, reactive, onMounted, onBeforeUnmount } from 'vue'
import { useRoute, useRouter, onBeforeRouteLeave } from 'vue-router'
import { showToast, showDialog } from 'vant'
import { getDraft, saveDraft, generateWorkOrder, cancelWorkOrder, autoSave } from '../api/workorder'

const route = useRoute()
const router = useRouter()
const workOrderId = ref(Number(route.params.id))
const draft = ref(null)
const submitting = ref(false)
const showCancelDialog = ref(false)

const customerInfo = reactive({
  name: '', phone: '', gender: '', occupation: '', address: ''
})

const profileFields = ref([])

async function loadDraft() {
  try {
    const res = await getDraft(workOrderId.value)
    if (res.code === 200) {
      draft.value = res.data
      if (res.data.customerInfo) {
        Object.assign(customerInfo, res.data.customerInfo)
      }
      // 解析客户特征为展示列表（字段结构: {value, confidence}）
      const p = res.data.customerProfile
      const labels = {
        budget_min: '预算下限', budget_max: '预算上限', purchase_timeline: '购车周期',
        usage_scene: '使用场景', family_structure: '家庭结构', key_concerns: '关注点',
        objections: '顾虑点', payment_preference: '支付方式', preferred_energy_type: '能源偏好',
        intended_models: '意向车型'
      }
      if (p && Object.keys(p).length > 0) {
        profileFields.value = Object.keys(labels).filter(k => p[k] != null).map(k => {
          const field = p[k]
          const val = field?.value || ''
          const conf = field?.confidence || 0
          return {
            key: k, label: labels[k],
            value: Array.isArray(val) ? val.join('、') : String(val),
            confidence: conf
          }
        })
      }
    }
  } catch { /* handled */ }
}

async function doSaveDraft() {
  try {
    await saveDraft(workOrderId.value, { customerInfo: { ...customerInfo } })
  } catch { /* silent */ }
}

// ---- 退出保护 ----
function doAutoSave() {
  const payload = JSON.stringify({
    customerInfo: { ...customerInfo },
    status: draft.value?.status || 'WAIT_GENERATE'
  })
  if (navigator.sendBeacon) {
    navigator.sendBeacon(`/api/h5/work-orders/${workOrderId.value}/auto-save`, new Blob([payload], { type: 'application/json' }))
  }
}
window.addEventListener('beforeunload', doAutoSave)
onBeforeRouteLeave((to, from) => {
  if (from.name === 'WorkOrderSummary' && to.name !== 'WorkOrderDetail') {
    doAutoSave()
  }
})
onBeforeUnmount(() => {
  window.removeEventListener('beforeunload', doAutoSave)
})

// ---- 操作 ----
function handleBack() {
  router.back()
}

async function handleGenerate() {
  if (!customerInfo.name.trim() || !customerInfo.phone.trim()) {
    showDialog({ title: '提示', message: '客户姓名和电话为必填项，请填写后再生成工单' }).then(() => {})
    return
  }
  submitting.value = true
  try {
    await doSaveDraft()
    await generateWorkOrder(workOrderId.value, {
      customerName: customerInfo.name,
      customerPhone: customerInfo.phone,
      gender: customerInfo.gender,
      occupation: customerInfo.occupation,
      address: customerInfo.address
    })
    showToast('工单已生成')
  } catch {
    showToast('操作失败，请重试')
  } finally {
    submitting.value = false
    router.replace('/workorders')
  }
}

function handleCancel() {
  showCancelDialog.value = true
}

async function confirmCancel() {
  try {
    await cancelWorkOrder(workOrderId.value, {
      customerName: customerInfo.name,
      customerPhone: customerInfo.phone,
      gender: customerInfo.gender,
      occupation: customerInfo.occupation,
      address: customerInfo.address
    })
    showToast('工单已作废')
  } catch {
    showToast('操作失败')
  } finally {
    router.replace('/workorders')
  }
}

onMounted(loadDraft)
</script>

<style scoped>
.summary-page {
  min-height: 100vh;
  background: var(--color-bg);
  padding-bottom: 100px;
}

.loading-block {
  display: flex;
  justify-content: center;
  padding-top: 60px;
}

.rec-list { padding: 8px 16px; }
.rec-card {
  background: #fff; border-radius: 8px; padding: 10px 12px; margin-bottom: 8px;
}
.model-item {
  display: flex; align-items: center; gap: 6px; margin-bottom: 4px;
  font-size: 14px;
}
.model-name { flex: 1; }
.rec-talk { font-size: 13px; color: #1A6FFF; margin-top: 6px; }
.rec-risk { font-size: 12px; color: #F5A623; margin-top: 4px; }

.transcript-list { padding: 8px 16px; }
.t-item {
  margin-bottom: 8px; padding: 6px 10px; border-radius: 6px; font-size: 13px; line-height: 1.5; max-width: 85%;
}
.t-item.sales { background: #E8F2FF; }
.t-item.customer { background: #F0F9F0; margin-left: auto; }
.t-role { font-size: 11px; color: #1A6FFF; margin-right: 6px; font-weight: 500; }

.bottom-bar {
  position: fixed; bottom: 0; left: 0; right: 0;
  display: flex; gap: 10px; padding: 10px 16px;
  padding-bottom: calc(10px + env(safe-area-inset-bottom));
  background: #fff; border-top: 1px solid #EBEDF0;
}
@media (min-width: 600px) {
  .bottom-bar {
    left: calc((100vw - 600px) / 2); right: auto; width: 600px;
  }
}
.bottom-bar .van-button { flex: 1; height: 44px; font-size: 15px; }
.cancel-btn { color: #FF4D4F !important; border-color: #FF4D4F !important; }
</style>
