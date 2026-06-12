import { createRouter, createWebHashHistory } from 'vue-router'

const routes = [
  {
    path: '/',
    redirect: '/login'
  },
  {
    path: '/login',
    name: 'Login',
    component: () => import('../views/Login.vue'),
    meta: { title: '登录' }
  },
  {
    path: '/workorders',
    name: 'WorkOrderList',
    component: () => import('../views/WorkOrderList.vue'),
    meta: { title: '我的工单' }
  },
  {
    path: '/workorders/:id',
    name: 'WorkOrderDetail',
    component: () => import('../views/WorkOrderDetail.vue'),
    meta: { title: '工单详情' }
  },
  {
    path: '/reception/new',
    name: 'WorkOrderCreate',
    component: () => import('../views/WorkOrderCreate.vue'),
    meta: { title: '新建工单' }
  },
  {
    path: '/reception/:id/summary',
    name: 'WorkOrderSummary',
    component: () => import('../views/WorkOrderSummary.vue'),
    meta: { title: '工单草稿' }
  },
  {
    path: '/reception/:id',
    name: 'ReceptionLive',
    component: () => import('../views/ReceptionLive.vue'),
    meta: { title: '实时接待' }
  }
]

const router = createRouter({
  history: createWebHashHistory(),
  routes
})

export default router
