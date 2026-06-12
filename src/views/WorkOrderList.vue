<template>
  <div class="list-page">
    <!-- 顶部导航 -->
    <van-nav-bar title="我的工单" fixed placeholder />

    <!-- 搜索 -->
    <van-search
      v-model="keyword"
      shape="round"
      placeholder="搜索客户姓名 / 手机号后四位"
      @search="onSearch"
      @clear="onSearch"
    />

    <!-- 新建工单按钮 -->
    <div class="create-btn-area">
      <van-button type="primary" block round icon="plus" @click="goCreate">
        新建工单
      </van-button>
    </div>

    <!-- 状态筛选 -->
    <van-tabs v-model:active="activeStatus" @change="onStatusChange" sticky offset-top="46">
      <van-tab v-for="tab in statusTabs" :key="tab.value" :title="tab.label" :name="tab.value" />
    </van-tabs>

    <!-- 工单列表 -->
    <van-pull-refresh v-model="refreshing" @refresh="onRefresh">
      <van-list
        v-model:loading="loading"
        :finished="finished"
        finished-text="没有更多了"
        @load="onLoad"
        offset="100"
      >
        <div
          v-for="item in list"
          :key="item.id"
          class="order-card"
          @click="goDetail(item.id)"
        >
          <div class="card-top">
            <span class="customer-name">{{ item.customerName || '未命名客户' }}</span>
            <van-tag :type="statusTagType(item.status)" size="medium">
              {{ item.statusDesc || item.status }}
            </van-tag>
          </div>
          <div class="card-body" v-if="item.recommendationSnapshotJson">
            <span class="label">意向车型</span>
            <span class="value">{{ formatModel(item.recommendationSnapshotJson) }}</span>
          </div>
          <div class="card-footer">
            <span class="time">{{ item.createdAt }}</span>
            <van-icon name="arrow" color="#C8C9CC" />
          </div>
          <div class="qa-badge" v-if="item.qaStatus && item.qaStatus !== 'NONE'">
            <span :class="['dot', qaDotClass(item.qaStatus)]"></span>
            {{ item.qaStatusDesc || item.qaStatus }}
          </div>
          <van-button v-if="item.status === 'IN_PROGRESS'" type="success" size="small" round
            class="continue-btn" @click.stop="goReception(item.id)">继续接待</van-button>
        </div>
      </van-list>
    </van-pull-refresh>

    <!-- 底部 Tab -->
    <van-tabbar v-model="activeTab" :fixed="true" :border="true" :safe-area-inset-bottom="true">
      <van-tabbar-item icon="orders-o" to="/workorders">工单</van-tabbar-item>
      <van-tabbar-item icon="user-o" to="/workorders">我的</van-tabbar-item>
    </van-tabbar>
  </div>
</template>

<script setup>
import { ref } from 'vue'
import { useRouter } from 'vue-router'
import { listWorkOrders } from '../api/workorder'

const router = useRouter()

// 筛选
const keyword = ref('')
const activeStatus = ref('')
const statusTabs = [
  { label: '全部', value: '' },
  { label: '接待中', value: 'IN_PROGRESS' },
  { label: '草稿', value: 'DRAFT' },
  { label: '质检中', value: 'QA_PENDING' },
  { label: '质检完成', value: 'QA_DONE' },
  { label: '已作废', value: 'CANCELED' }
]

// 列表
const list = ref([])
const loading = ref(false)
const finished = ref(false)
const refreshing = ref(false)
const pageNum = ref(1)
const activeTab = ref(0)

function onSearch() {
  pageNum.value = 1
  list.value = []
  finished.value = false
  loadData()
}

function onStatusChange() {
  pageNum.value = 1
  list.value = []
  finished.value = false
  loadData()
}

async function onLoad() {
  await loadData()
}

async function onRefresh() {
  pageNum.value = 1
  list.value = []
  finished.value = false
  refreshing.value = true
  await loadData()
  refreshing.value = false
}

async function loadData() {
  loading.value = true
  try {
    const params = {
      pageNum: pageNum.value,
      pageSize: 15,
      status: activeStatus.value || undefined
    }
    if (keyword.value.trim()) {
      params.keyword = keyword.value.trim()
    }
    const res = await listWorkOrders(params)
    if (res.code === 200) {
      const data = res.data
      if (pageNum.value === 1) {
        list.value = data.list || []
      } else {
        list.value.push(...(data.list || []))
      }
      if (!data.list || data.list.length < 15) {
        finished.value = true
      }
      pageNum.value++
    }
  } finally {
    loading.value = false
  }
}

function goCreate() {
  router.push('/reception/new')
}

function goDetail(id) {
  router.push(`/workorders/${id}`)
}

function goReception(id) {
  router.push(`/reception/${id}`)
}

function statusTagType(status) {
  const map = {
    'IN_PROGRESS': 'primary',
    'DRAFT': 'warning',
    'QA_PENDING': 'warning',
    'QA_DONE': 'success',
    'CANCELED': ''
  }
  return map[status] || ''
}

function qaDotClass(qaStatus) {
  const map = {
    'PENDING': 'dot-warning',
    'PROCESSING': 'dot-primary',
    'DONE': 'dot-success',
    'FAILED': 'dot-danger'
  }
  return map[qaStatus] || ''
}

function formatModel(snapshot) {
  try {
    const obj = typeof snapshot === 'string' ? JSON.parse(snapshot) : snapshot
    const models = obj.recommendedModels || obj
    if (Array.isArray(models) && models.length > 0) {
      return models[0].modelName || models[0].model_name || '--'
    }
  } catch {
    return '--'
  }
  return '--'
}
</script>

<style scoped>
.list-page {
  min-height: 100vh;
  background: var(--color-bg);
  padding-bottom: 50px;
}

.create-btn-area {
  padding: 0 16px 8px;
}

.create-btn-area .van-button {
  height: 42px;
  font-size: 15px;
}

.order-card {
  margin: 8px 12px;
  padding: 14px 16px;
  background: var(--color-card);
  border-radius: 10px;
  position: relative;
}

.card-top {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 8px;
}

.customer-name {
  font-size: 16px;
  font-weight: 600;
  color: var(--color-text);
}

.card-body {
  font-size: 13px;
  color: var(--color-text-secondary);
  margin-bottom: 6px;
}

.card-body .label {
  color: var(--color-text-secondary);
}

.card-body .value {
  color: var(--color-text);
  margin-left: 4px;
}

.card-footer {
  display: flex;
  justify-content: space-between;
  align-items: center;
  font-size: 12px;
  color: #C8C9CC;
}

.qa-badge {
  margin-top: 6px;
  font-size: 12px;
  color: var(--color-text-secondary);
  display: flex;
  align-items: center;
  gap: 4px;
}

.dot {
  width: 6px;
  height: 6px;
  border-radius: 50%;
  background: #C8C9CC;
}

.dot-primary { background: var(--color-primary); }
.dot-warning { background: var(--color-warning); }
.dot-success { background: var(--color-success); }
.dot-danger { background: var(--color-danger); }

.continue-btn { margin-top: 6px; }
</style>
