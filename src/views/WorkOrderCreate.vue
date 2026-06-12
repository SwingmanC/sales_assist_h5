<template>
  <div class="create-page">
    <van-nav-bar
      title="新建工单"
      left-text="返回"
      left-arrow
      @click-left="$router.back()"
      fixed
      placeholder
    />

    <div class="center-area">
      <div class="icon-wrap">🎙</div>
      <p class="desc">点击下方按钮开始接待</p>
      <p class="sub-desc">系统将请求麦克风权限并实时记录对话内容</p>

      <van-button
        type="primary"
        round
        block
        size="large"
        :loading="submitting"
        @click="handleCreate"
        class="start-btn"
      >
        开始接待
      </van-button>
    </div>
  </div>
</template>

<script setup>
import { ref } from 'vue'
import { useRouter } from 'vue-router'
import { showToast } from 'vant'
import { createWorkOrder, startReception } from '../api/workorder'

const router = useRouter()
const submitting = ref(false)

const user = JSON.parse(localStorage.getItem('user') || '{}')
const storeId = ref(user.storeId || 1)

async function handleCreate() {
  submitting.value = true
  try {
    const res = await createWorkOrder({
      storeId: storeId.value,
      customerName: '',
      customerPhone: ''
    })
    if (res.code === 200) {
      await startReception(res.data.id)
      router.replace(`/reception/${res.data.id}`)
    }
  } catch {
    // error handled by interceptor
  } finally {
    submitting.value = false
  }
}
</script>

<style scoped>
.create-page {
  min-height: 100vh;
  background: var(--color-bg);
}

.center-area {
  display: flex;
  flex-direction: column;
  align-items: center;
  padding: 40px 24px;
}

.icon-wrap {
  font-size: 64px;
  margin-bottom: 16px;
}

.desc {
  font-size: 16px;
  color: var(--color-text);
  font-weight: 500;
  margin-bottom: 8px;
}

.sub-desc {
  font-size: 13px;
  color: var(--color-text-secondary);
  margin-bottom: 32px;
  text-align: center;
}

.start-btn {
  width: 100%;
  height: 50px;
  font-size: 17px;
}
</style>
