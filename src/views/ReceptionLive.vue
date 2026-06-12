<template>
  <div class="reception-page">
    <!-- 顶部状态栏 -->
    <div class="reception-header">
      <span class="recording-dot" :class="{ active: isListening }"></span>
      <span class="header-title">{{ isListening ? '录音中' : '已暂停' }}</span>
      <span class="header-timer">{{ formatTime(elapsed) }}</span>
    </div>

    <!-- 上半部分：实时转写（统一文本区） -->
    <div class="transcript-area">
      <div class="transcript-text" ref="transcriptRef">
        <span v-if="!fullText" class="empty-hint">开始说话后，对话内容将实时显示在这里</span>
        <span v-else class="seg-text">{{ fullText }}</span>
      </div>
    </div>

    <!-- 分隔线 -->
    <div class="divider">
      <span>▼ 智能辅助区域</span>
    </div>

    <!-- 下半部分：4 个 Tab 辅助区（60%） -->
    <div class="assist-area">
      <van-tabs v-model:active="activeTab" color="#1A6FFF">
        <!-- Tab 1: 客户信息 -->
        <van-tab title="客户信息">
          <div class="profile-tab" v-if="profileData?.personalInfo">
            <div class="profile-item" v-for="item in personalFields" :key="item.key">
              <span class="p-label">{{ item.label }}</span>
              <span class="p-value" :class="{ empty: !item.value }">{{ item.value || '未识别' }}</span>
              <van-tag v-if="item.confidence >= 0.8" type="success" size="mini">AI ✓</van-tag>
              <van-tag v-else-if="item.value" type="warning" size="mini">待确认</van-tag>
            </div>
          </div>
          <div class="tab-content placeholder" v-else>对话中识别到客户信息后将在此展示</div>
        </van-tab>
        <!-- Tab 2: 客户特征 -->
        <van-tab title="客户特征">
          <div class="profile-tab" v-if="profileData?.purchaseIntent">
            <div class="profile-item" v-for="item in intentFields" :key="item.key">
              <span class="p-label">{{ item.label }}</span>
              <span class="p-value" :class="{ empty: !item.value }">{{ item.value || '未识别' }}</span>
              <van-tag v-if="item.confidence >= 0.8" type="success" size="mini">AI ✓</van-tag>
              <van-tag v-else-if="item.value" type="warning" size="mini">待确认</van-tag>
            </div>
          </div>
          <div class="tab-content placeholder" v-else>对话中识别到客户特征后将在此展示</div>
        </van-tab>
        <!-- Tab 3: 车型推荐 -->
        <van-tab title="车型推荐">
          <div class="rec-tab" v-if="recData?.recommendedModels">
            <div class="rec-card" v-for="(m, i) in recData.recommendedModels" :key="i">
              <div class="rec-rank">{{ i === 0 ? '🥇' : i === 1 ? '🥈' : '🥉' }}</div>
              <div class="rec-name">{{ m.modelName }}</div>
              <van-tag type="primary" size="small">{{ Math.round(m.matchScore * 100) }}%</van-tag>
              <div class="rec-reasons" v-if="m.matchReasons">
                <span class="rec-reason" v-for="(r, j) in m.matchReasons" :key="j">✓ {{ r.reason }}</span>
              </div>
            </div>
          </div>
          <div class="tab-content placeholder" v-else>对话分析后将在此展示匹配车型</div>
        </van-tab>
        <!-- Tab 4: 话术建议 -->
        <van-tab title="话术建议">
          <div class="rec-tab" v-if="recData?.talkScript">
            <div class="talk-item" v-if="recData.talkScript.nextToSay">
              <div class="talk-label">💬 建议下一句</div>
              <div class="talk-text">{{ recData.talkScript.nextToSay }}</div>
            </div>
            <div class="talk-item" v-if="recData.talkScript.objectionReply">
              <div class="talk-label">🛡 异议处理</div>
              <div class="talk-text">{{ recData.talkScript.objectionReply }}</div>
            </div>
            <div class="talk-item" v-if="recData.talkScript.testDriveInvite">
              <div class="talk-label">🚗 试驾邀约</div>
              <div class="talk-text">{{ recData.talkScript.testDriveInvite }}</div>
            </div>
            <div class="talk-item" v-if="riskTipsText">
              <div class="talk-label">⚠ 风险提示</div>
              <div class="talk-text risk">{{ riskTipsText }}</div>
            </div>
          </div>
          <div class="tab-content placeholder" v-else>对话分析后将在此展示话术建议</div>
        </van-tab>
      </van-tabs>
    </div>

    <!-- 底端按钮 -->
    <div class="bottom-bar">
      <van-button v-if="isListening" type="warning" round block @click="togglePause">暂 停</van-button>
      <van-button v-else type="primary" round block @click="togglePause">重 启</van-button>
      <van-button type="danger" round block @click="handleEnd">结束对话</van-button>
    </div>

    <van-dialog
      v-model:show="showEndDialog"
      title="确认结束本次接待？"
      message="结束后将为您生成工单，AI 将自动完成质检分析。"
      show-cancel-button
      confirm-button-text="确认结束"
      @confirm="confirmEnd"
    />
  </div>
</template>

<script setup>
import { ref, onMounted, onBeforeUnmount, nextTick, computed } from 'vue'
import { useRoute, useRouter, onBeforeRouteLeave } from 'vue-router'
import { showToast } from 'vant'
import { finishReception } from '../api/workorder'

const route = useRoute()
const router = useRouter()
const workOrderId = ref(Number(route.params.id))
const isListening = ref(true)
const fullText = ref('')
const profileData = ref(null)
const recData = ref(null)
const activeTab = ref(0)
const showEndDialog = ref(false)
const transcriptRef = ref(null)

let ws = null
let closingIntentionally = false
let audioContext = null
let scriptProcessor = null
let mediaStream = null
const elapsed = ref(0)
let timerInterval = null

// ---- 计时器 ----
function startTimer() { timerInterval = setInterval(() => { elapsed.value++ }, 1000) }
function formatTime(s) {
  const m = Math.floor(s / 60); const sec = s % 60
  return `${String(m).padStart(2, '0')}:${String(sec).padStart(2, '0')}`
}

// ---- 转写文本拼接（直接追加，不依赖 sentenceId）----
function handleTranscript(msg) {
  const { text, isEnd, sentenceId } = msg
  if (isEnd) fullText.value += text + '\n';
}

// ---- WebSocket ----
function connectWebSocket() {
  const token = localStorage.getItem('token')
  const wsHost = import.meta.env.DEV ? 'localhost:8081' : location.host
  const protocol = location.protocol === 'https:' ? 'wss' : 'ws'
  ws = new WebSocket(`${protocol}://${wsHost}/ws/reception/${workOrderId.value}?token=${token}`)
  ws.binaryType = 'arraybuffer'
  ws.onopen = () => console.log('WS connected')
  ws.onmessage = (event) => {
    try {
      const msg = JSON.parse(event.data)
      if (msg.type === 'transcript') {
        handleTranscript(msg.data)
        scrollToBottom()
      } else if (msg.type === 'profile.updated') {
        profileData.value = msg.data
      } else if (msg.type === 'recommendation.created') {
        recData.value = msg.data
      } else if (msg.type === 'finished' || msg.type === 'paused') {
        isListening.value = false
      } else if (msg.type === 'error') {
        showToast(msg.data.message || 'ASR连接异常')
      }
    } catch { /* binary */ }
  }
  ws.onerror = () => showToast('WebSocket连接异常')
  ws.onclose = () => { if (!closingIntentionally) isListening.value = false }
}

// ---- 音频采集 ----
const TARGET_SR = 16000
async function startRecording() {
  try {
    mediaStream = await navigator.mediaDevices.getUserMedia({
      audio: { channelCount: 1, echoCancellation: true, noiseSuppression: true }
    })
    audioContext = new (window.AudioContext || window.webkitAudioContext)()
    const actualSr = audioContext.sampleRate
    const source = audioContext.createMediaStreamSource(mediaStream)
    scriptProcessor = audioContext.createScriptProcessor(2048, 1, 1)
    scriptProcessor.onaudioprocess = (event) => {
      if (!ws || ws.readyState !== WebSocket.OPEN) return
      const input = event.inputBuffer.getChannelData(0)
      const ratio = actualSr / TARGET_SR
      const outLen = Math.floor(input.length / ratio)
      const pcm = new Int16Array(outLen)
      for (let i = 0; i < outLen; i++) {
        const s = Math.max(-1, Math.min(1, input[Math.round(i * ratio)] || 0))
        pcm[i] = s < 0 ? s * 0x8000 : s * 0x7FFF
      }
      ws.send(pcm.buffer)
    }
    source.connect(scriptProcessor)
    scriptProcessor.connect(audioContext.destination)
    isListening.value = true
  } catch (e) {
    console.error('麦克风启动失败:', e)
    showToast('请授权麦克风权限')
    throw e
  }
}
function stopRecording() {
  if (scriptProcessor) { scriptProcessor.disconnect(); scriptProcessor = null }
  if (audioContext) { audioContext.close(); audioContext = null }
  if (mediaStream) { mediaStream.getTracks().forEach(t => t.stop()); mediaStream = null }
}
async function togglePause() {
  if (isListening.value) {
    // 暂停
    closingIntentionally = true
    if (ws && ws.readyState === WebSocket.OPEN) {
      ws.send(JSON.stringify({ type: 'pause' }))
    }
    stopRecording()
    clearInterval(timerInterval)
    if (ws) { ws.close(); ws = null }
    isListening.value = false
    closingIntentionally = false
  } else {
    // 重启
    connectWebSocket()
    await new Promise(r => setTimeout(r, 300))
    try {
      await startRecording()
      startTimer()
      isListening.value = true
    } catch (e) {
      console.error('重启录音失败:', e)
      isListening.value = false
    }
  }
}
function handleEnd() {
  closingIntentionally = true
  showEndDialog.value = true
}

async function confirmEnd() {
  closingIntentionally = true
  stopRecording()
  clearInterval(timerInterval)
  if (ws && ws.readyState === WebSocket.OPEN) ws.send(JSON.stringify({ type: 'finish' }))
  try {
    await finishReception(workOrderId.value)
    router.replace(`/reception/${workOrderId.value}/summary`)
  } catch { /* handled */ }
}

function scrollToBottom() {
  nextTick(() => {
    const el = transcriptRef.value
    if (el) el.scrollTop = el.scrollHeight
  })
}

// ---- 退出保护 ----
function doAutoSave() {
  const payload = JSON.stringify({ status: 'WAIT_GENERATE' })
  if (navigator.sendBeacon) {
    navigator.sendBeacon(`/api/h5/work-orders/${workOrderId.value}/auto-save`,
      new Blob([payload], { type: 'application/json' }))
  }
}
window.addEventListener('beforeunload', doAutoSave)
onBeforeRouteLeave((to, from) => {
  if (from.name === 'ReceptionLive' && to.name !== 'WorkOrderSummary') doAutoSave()
})

// ---- 客户画像展示字段 ----
const personalFields = computed(() => {
  const labels = { name:'姓名', phone:'电话', occupation:'职业', familyStructure:'家庭结构' }
  return fieldList(profileData.value?.personalInfo, labels)
})
const riskTipsText = computed(() => {
  const tips = recData.value?.riskTips
  if (!tips) return ''
  return Array.isArray(tips) ? tips.join('；') : String(tips)
})

const intentFields = computed(() => {
  const labels = {
    budgetMin:'预算下限', budgetMax:'预算上限', usageScene:'使用场景',
    keyConcerns:'关注点', objections:'顾虑点', purchaseTimeline:'购车周期',
    paymentPreference:'支付方式', preferredEnergyType:'能源偏好', intendedModels:'意向车型'
  }
  return fieldList(profileData.value?.purchaseIntent, labels)
})
function fieldList(obj, labels) {
  if (!obj) return []
  return Object.keys(labels).map(k => {
    const f = obj[k]
    const v = f?.value
    return {
      key: k, label: labels[k],
      value: Array.isArray(v) ? v.join('、') : (v != null ? String(v) : ''),
      confidence: f?.confidence || 0
    }
  })
}

onMounted(async () => { connectWebSocket(); try { await startRecording(); startTimer() } catch {} })
onBeforeUnmount(() => {
  stopRecording(); clearInterval(timerInterval); if (ws) ws.close()
  window.removeEventListener('beforeunload', doAutoSave)
})
</script>

<style scoped>
.reception-page {
  height: 100vh; display: flex; flex-direction: column; background: #F5F7FA;
}

.reception-header {
  position: sticky; top: 0; z-index: 10;
  display: flex; align-items: center; padding: 8px 16px; background: #fff;
  gap: 10px; flex-shrink: 0; border-bottom: 1px solid #EBEDF0;
}

.recording-dot {
  width: 10px; height: 10px; border-radius: 50%; background: #C8C9CC;
}
.recording-dot.active {
  background: #00C48C; animation: pulse 1.2s infinite;
}
@keyframes pulse {
  0%, 100% { opacity: 1; } 50% { opacity: 0.3; }
}

.header-title { font-size: 14px; color: #1A1A1A; font-weight: 500; }
.header-timer { flex: 1; font-size: 15px; color: #1A6FFF; font-weight: 600; }

.transcript-area {
  flex: 4; overflow-y: auto; padding: 14px 16px; background: #fff;
  margin: 8px 12px; border-radius: 10px;
}

.transcript-text {
  font-size: 15px; line-height: 1.8; color: #1A1A1A;
  white-space: pre-wrap; word-break: break-word;
}

.empty-hint {
  color: #C8C9CC; font-size: 14px;
}

.seg-text { }

.divider {
  text-align: center; padding: 6px 0; font-size: 12px; color: #C8C9CC; flex-shrink: 0;
}

.assist-area {
  flex: 6; background: #fff; margin: 0 12px;
  border-radius: 10px 10px 0 0; overflow: hidden;
}
.tab-content { padding: 30px; text-align: center; }
.tab-content.placeholder { color: #C8C9CC; font-size: 13px; }

.profile-tab { padding: 10px 14px; text-align: left; }
.profile-section { margin-bottom: 10px; }
.section-title { font-size: 13px; font-weight: 600; color: #1A6FFF; margin-bottom: 6px; }
.profile-item { display: flex; align-items: center; gap: 6px; padding: 4px 0; font-size: 13px; border-bottom: 1px solid #f0f0f0; }
.p-label { color: #646A73; min-width: 56px; }
.p-value { flex: 1; color: #1A1A1A; }
.p-value.empty { color: #C8C9CC; }

.bottom-bar {
  position: sticky; bottom: 0; z-index: 10;
  display: flex; gap: 10px; padding: 10px 16px;
  padding-bottom: calc(10px + env(safe-area-inset-bottom));
  background: #fff; flex-shrink: 0; border-top: 1px solid #EBEDF0;
}
.bottom-bar .van-button { flex: 1; height: 42px; font-size: 15px; }

.rec-tab { padding: 10px 12px; text-align: left; }
.rec-card { background: #F8FAFF; border-radius: 8px; padding: 10px 12px; margin-bottom: 8px; }
.rec-rank { font-size: 16px; }
.rec-name { font-size: 14px; font-weight: 600; margin: 4px 0; }
.rec-reasons { margin-top: 4px; }
.rec-reason { display: block; font-size: 12px; color: #00C48C; line-height: 1.6; }

.talk-item { background: #F8FAFF; border-radius: 8px; padding: 10px 12px; margin-bottom: 8px; }
.talk-label { font-size: 12px; font-weight: 600; color: #1A6FFF; margin-bottom: 4px; }
.talk-text { font-size: 13px; color: #1A1A1A; line-height: 1.6; }
.talk-text.risk { color: #F5A623; }
</style>
