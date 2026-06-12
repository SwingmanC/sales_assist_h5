<template>
  <div class="detail-page">
    <van-nav-bar title="工单详情" left-text="返回" left-arrow @click-left="$router.back()" fixed placeholder />

    <van-loading v-if="loading" class="loading" />
    <template v-else-if="detail">
      <!-- 1. 工单信息 -->
      <van-cell-group inset title="工单信息">
        <van-cell title="工单编号" :value="detail.workOrderNo" />
        <van-cell title="销售" :value="detail.salesUserName || '--'" />
        <van-cell title="门店" :value="detail.storeName || '--'" />
        <van-cell title="状态">
          <template #default>
            <van-tag :type="statusTagType(detail.status)">{{ detail.statusDesc || detail.status }}</van-tag>
          </template>
        </van-cell>
        <van-cell title="开始时间" :value="detail.startedAt || '--'" />
      </van-cell-group>

      <!-- 2. 客户基本信息（可编辑） -->
      <van-cell-group inset title="客户基本信息">
        <van-field v-model="customerInfo.name" label="姓名" placeholder="请输入" />
        <van-field v-model="customerInfo.phone" label="电话" placeholder="请输入" type="tel" />
        <van-field v-model="customerInfo.gender" label="性别" placeholder="请输入" />
        <van-field v-model="customerInfo.occupation" label="职业" placeholder="请输入" />
        <van-field v-model="customerInfo.address" label="住址" placeholder="请输入" />
      </van-cell-group>

      <!-- 3. 客户特征 -->
      <van-cell-group inset title="客户特征（AI 识别）">
        <template v-if="profileFields.length">
          <van-cell v-for="f in profileFields" :key="f.key" :title="f.label">
            <template #value>
              <span>{{ f.value || '未识别' }}</span>
              <van-tag v-if="f.confidence >= 0.8" type="success" size="mini" style="margin-left:6px">AI ✓</van-tag>
              <van-tag v-else-if="f.value" type="warning" size="mini" style="margin-left:6px">AI ?</van-tag>
            </template>
          </van-cell>
        </template>
        <van-cell v-else title="暂无" value="未识别到客户特征" />
      </van-cell-group>

      <!-- 4. 车型推荐 -->
      <van-cell-group inset title="车型推荐">
        <template v-if="recList.length">
          <div class="rec-list">
            <div v-for="(m, i) in recList" :key="i" class="rec-card">
              <div class="rec-rank">{{ i === 0 ? '🥇' : i === 1 ? '🥈' : '🥉' }}</div>
              <div class="rec-name">{{ m.modelName }}</div>
              <van-tag type="primary" size="small">{{ Math.round((m.matchScore || 0) * 100) }}%</van-tag>
              <div class="rec-reasons" v-if="m.matchReasons">
                <span class="rec-reason" v-for="(r, j) in m.matchReasons" :key="j">✓ {{ r.reason }}</span>
              </div>
            </div>
          </div>
          <!-- 话术 -->
          <div class="talk-item" v-if="talkScript.nextToSay">
            <span class="talk-label">💬 {{ talkScript.nextToSay }}</span>
          </div>
          <div class="talk-item" v-if="talkScript.objectionReply">
            <span class="talk-label">🛡 {{ talkScript.objectionReply }}</span>
          </div>
        </template>
        <van-cell v-else title="暂无" value="暂无推荐记录" />
      </van-cell-group>

      <!-- 5. 质检结果 -->
      <van-cell-group inset title="质检结果">
        <template v-if="detail.qaReport">
          <div class="qa-summary">
            <span class="qa-score">{{ detail.qaReport.overallScore }} 分</span>
            <van-tag :type="qaLevelTag(detail.qaReport.resultLevel)" size="medium">{{ detail.qaReport.resultLevel }}</van-tag>
          </div>
          <div class="qa-desc" v-if="detail.qaReport.summary">{{ detail.qaReport.summary }}</div>
          <div class="qa-items" v-if="detail.qaItems">
            <div v-for="item in detail.qaItems" :key="item.dimensionCode" class="qa-item">
              <div class="qa-item-head">
                <span>{{ item.dimensionName }}</span>
                <span :class="item.score >= 80 ? 'score-ok' : 'score-warn'">{{ item.score }}分</span>
              </div>
              <div class="qa-bar"><div class="qa-bar-inner" :style="{width: item.score+'%', background: item.score>=80?'#00C48C':'#F5A623'}"></div></div>
              <div v-if="item.issueDesc" class="qa-issue">⚠ {{ item.issueDesc }}</div>
              <div v-if="item.evidenceSegmentIds" class="qa-evidence">证据片段ID: {{ item.evidenceSegmentIds }}</div>
              <div v-if="item.suggestion" class="qa-suggest">💡 {{ item.suggestion }}</div>
            </div>
          </div>
          <div class="qa-improve" v-if="detail.qaReport.improvementSuggestion">
            <div class="qa-improve-title">改进建议</div>
            <div class="qa-improve-text">{{ detail.qaReport.improvementSuggestion }}</div>
          </div>
          <div class="qa-risks" v-if="riskList.length">
            <div class="qa-improve-title">风险项</div>
            <div v-for="(r, i) in riskList" :key="i" class="qa-risk-item">
              <van-tag type="danger" size="mini">{{ r.type }}</van-tag>
              <span>{{ r.desc }}</span>
              <div class="qa-risk-quote" v-if="r.quote">"{{ r.quote }}"</div>
            </div>
          </div>
        </template>
        <van-cell v-else title="状态" :value="detail.qaStatus || '未质检'" />
      </van-cell-group>

      <!-- 6. 对话详情 -->
      <van-cell-group inset title="对话详情">
        <template v-if="detail.transcripts && detail.transcripts.length">
          <div class="transcript-list">
            <div v-for="(seg, i) in detail.transcripts" :key="i"
                 class="t-item" :class="{ sales: seg.speakerRole === 'sales', customer: seg.speakerRole === 'customer' }">
              <span class="t-role">{{ seg.speakerRole === 'sales' ? '销售' : '客户' }}</span>
              <span class="t-content">{{ seg.content }}</span>
            </div>
          </div>
        </template>
        <van-cell v-else title="暂无" value="暂无对话记录" />
      </van-cell-group>
    </template>

    <van-empty v-else description="工单不存在或已删除" />

    <!-- 底部保存 -->
    <div class="bottom-bar" v-if="detail">
      <van-button type="primary" round block :loading="saving" @click="handleSave">保 存</van-button>
    </div>
  </div>
</template>

<script setup>
import { ref, reactive, computed, onMounted } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { showToast, showDialog } from 'vant'
import { getWorkOrderDetail, saveCustomerInfo } from '../api/workorder'

const router = useRouter()
const route = useRoute()
const loading = ref(true)
const saving = ref(false)
const detail = ref(null)

const customerInfo = reactive({ name: '', phone: '', gender: '', occupation: '', address: '' })

onMounted(async () => {
  try {
    const res = await getWorkOrderDetail(route.params.id)
    if (res.code === 200) {
      detail.value = res.data
      const ci = res.data.customerInfo || {}
      Object.assign(customerInfo, {
        name: ci.name || '', phone: ci.phone || '',
        gender: ci.gender || '', occupation: ci.occupation || '', address: ci.address || ''
      })
    }
  } catch { /* */ } finally { loading.value = false }
})

const profileFields = computed(() => {
  const p = detail.value?.customerProfile
  const labels = {
    budget_min: '预算下限', budget_max: '预算上限', purchase_timeline: '购车周期',
    usage_scene: '使用场景', family_structure: '家庭结构', key_concerns: '关注点',
    objections: '顾虑点', payment_preference: '支付方式', preferred_energy_type: '能源偏好',
    intended_models: '意向车型'
  }
  if (!p) return []
  return Object.keys(labels).filter(k => p[k] != null).map(k => ({
    key: k, label: labels[k],
    value: p[k]?.value != null ? String(p[k].value) : '',
    confidence: p[k]?.confidence || 0
  }))
})

const recList = computed(() => {
  const recs = detail.value?.recommendations
  if (!recs || !recs.length) return []
  return recs.flatMap(r => r.recommendedModels || [])
})

const talkScript = computed(() => {
  const recs = detail.value?.recommendations
  if (!recs || !recs.length) return {}
  return recs[0]?.talkScript || {}
})

const riskList = computed(() => {
  const r = detail.value?.qaReport?.riskItemsJson
  if (!r) return []
  try { return typeof r === 'string' ? JSON.parse(r) : r } catch { return [] }
})

async function handleSave() {
  if (!customerInfo.name.trim() || !customerInfo.phone.trim()) {
    showDialog({ title: '提示', message: '客户姓名和电话为必填项，请填写后再保存' }).then(() => {})
    return
  }
  saving.value = true
  try {
    await saveCustomerInfo(route.params.id, { ...customerInfo })
    showToast('保存成功')
    router.replace('/workorders')
  } catch { showToast('保存失败') } finally { saving.value = false }
}

function statusTagType(s) {
  return { 'IN_PROGRESS': 'primary', 'DRAFT': 'warning', 'QA_PENDING': 'warning', 'QA_DONE': 'success', 'CANCELED': '' }[s] || ''
}
function qaLevelTag(level) {
  return { '优秀': 'success', '良好': 'primary', '待改进': 'warning', '不合格': 'danger' }[level] || ''
}
</script>

<style scoped>
.detail-page { min-height: 100vh; background: var(--color-bg); padding-bottom: 60px; }
.loading { display: flex; justify-content: center; padding: 40px 0; }

.rec-list { padding: 6px 16px; }
.rec-card { background: #F8FAFF; border-radius: 8px; padding: 8px 10px; margin-bottom: 6px; }
.rec-rank { font-size: 14px; display:inline; }
.rec-name { font-size: 13px; font-weight: 600; margin: 2px 0; display:inline; margin-left:4px; }
.rec-reasons { margin-top: 2px; }
.rec-reason { display: block; font-size: 11px; color: #00C48C; line-height: 1.5; }
.talk-item { font-size: 13px; padding: 6px 16px; color: #1A6FFF; }

.transcript-list { padding: 6px 16px; }
.t-item { margin-bottom: 6px; padding: 5px 8px; border-radius: 6px; font-size: 12px; line-height: 1.5; max-width: 85%; }
.t-item.sales { background: #E8F2FF; }
.t-item.customer { background: #F0F9F0; margin-left: auto; }
.t-role { font-size: 10px; color: #1A6FFF; margin-right: 4px; font-weight: 500; }

.bottom-bar { position: fixed; bottom: 0; left: 0; right: 0; padding: 8px 16px;
  padding-bottom: calc(8px + env(safe-area-inset-bottom)); background: #fff; border-top: 1px solid #EBEDF0; }
.qa-summary { text-align: center; padding: 12px 0; }
.qa-score { font-size: 28px; font-weight: 700; color: #1A6FFF; margin-right: 8px; }
.qa-items { padding: 0 16px; }
.qa-item { padding: 8px 0; border-bottom: 1px solid #f0f0f0; }
.qa-item-head { display: flex; justify-content: space-between; font-size: 13px; margin-bottom: 4px; }
.score-ok { color: #00C48C; font-weight: 600; }
.score-warn { color: #F5A623; font-weight: 600; }
.qa-bar { height: 6px; background: #f0f0f0; border-radius: 3px; margin-bottom: 4px; }
.qa-bar-inner { height: 6px; border-radius: 3px; }
.qa-issue { font-size: 12px; color: #FF4D4F; margin-top: 2px; }
.qa-evidence { font-size: 11px; color: #8C8C8C; margin-top: 2px; }
.qa-suggest { font-size: 12px; color: #1A6FFF; margin-top: 2px; }
.qa-desc { font-size: 13px; color: #646A73; padding: 8px 16px; line-height: 1.6; }
.qa-improve { padding: 8px 16px; }
.qa-improve-title { font-size: 13px; font-weight: 600; color: #1A6FFF; margin-bottom: 4px; }
.qa-improve-text { font-size: 12px; color: #646A73; line-height: 1.6; }
.qa-risks { padding: 8px 16px; }
.qa-risk-item { font-size: 12px; padding: 4px 0; display: flex; align-items: flex-start; gap: 6px; flex-wrap: wrap; }
.qa-risk-quote { font-size: 11px; color: #FF4D4F; font-style: italic; width: 100%; margin-top: 2px; }

@media (min-width: 600px) { .bottom-bar { left: calc((100vw - 600px)/2); right: auto; width: 600px; } }
</style>
