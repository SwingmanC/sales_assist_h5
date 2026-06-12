<template>
  <div class="login-page">
    <div class="login-logo">
      <div class="logo-icon">🚗</div>
      <h1>4S 店销售助手</h1>
    </div>

    <div class="login-form">
      <van-field
        v-model="username"
        label="账号"
        placeholder="请输入账号 / 手机号"
        :border="false"
        clearable
      />
      <van-field
        v-model="password"
        :type="showPwd ? 'text' : 'password'"
        label="密码"
        placeholder="请输入密码"
        :border="false"
        :right-icon="showPwd ? 'eye-o' : 'closed-eye'"
        @click-right-icon="showPwd = !showPwd"
      />

      <div class="login-error" v-if="errorMsg">{{ errorMsg }}</div>

      <van-button
        type="primary"
        round
        block
        :loading="loading"
        class="login-btn"
        @click="handleLogin"
      >
        登 录
      </van-button>
    </div>

    <div class="login-footer">所属门店：XX 4S 店</div>
  </div>
</template>

<script setup>
import { ref } from 'vue'
import { useRouter } from 'vue-router'
import request from '../utils/request'

const router = useRouter()
const username = ref('')
const password = ref('')
const showPwd = ref(false)
const loading = ref(false)
const errorMsg = ref('')

async function handleLogin() {
  errorMsg.value = ''
  if (!username.value.trim()) {
    errorMsg.value = '请输入账号'
    return
  }
  if (!password.value) {
    errorMsg.value = '请输入密码'
    return
  }

  loading.value = true
  try {
    const res = await request.post('/auth/login', {
      username: username.value,
      password: password.value
    })
    if (res.code === 200) {
      const { token, user } = res.data
      localStorage.setItem('token', token)
      localStorage.setItem('user', JSON.stringify(user))
      router.replace('/workorders')
    }
  } catch {
    // error handled by interceptor
  } finally {
    loading.value = false
  }
}
</script>

<style scoped>
.login-page {
  min-height: 100vh;
  background: var(--color-bg);
  display: flex;
  flex-direction: column;
  align-items: center;
  padding: 0 24px;
}

.login-logo {
  margin-top: 30vh;
  text-align: center;
}

.logo-icon {
  font-size: 64px;
  margin-bottom: 12px;
}

.login-logo h1 {
  font-size: 20px;
  color: var(--color-text);
  font-weight: 600;
}

.login-form {
  width: 100%;
  margin-top: 48px;
  background: var(--color-card);
  border-radius: 12px;
  overflow: hidden;
}

.login-form :deep(.van-field) {
  padding: 14px 16px;
}

.login-error {
  color: var(--color-danger);
  font-size: 12px;
  padding: 0 16px 8px;
}

.login-btn {
  margin: 24px 16px 16px;
  width: calc(100% - 32px);
  height: 44px;
}

.login-footer {
  margin-top: auto;
  padding: 24px 0;
  color: var(--color-text-secondary);
  font-size: 12px;
}
</style>
