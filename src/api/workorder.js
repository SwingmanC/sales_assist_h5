import request from '../utils/request'

/**
 * 查询工单列表
 */
export function listWorkOrders(params) {
  return request.get('/h5/work-orders', { params })
}

/**
 * 查询工单详情
 */
export function getWorkOrderDetail(id) {
  return request.get(`/h5/work-orders/${id}`)
}

/**
 * 新建工单
 */
export function createWorkOrder(data) {
  return request.post('/h5/work-orders', data)
}

/**
 * 开始接待
 */
export function startReception(id) {
  return request.post(`/h5/work-orders/${id}/start`)
}

/**
 * 结束接待
 */
export function finishReception(id) {
  return request.post(`/h5/work-orders/${id}/finish`)
}

/**
 * 生成工单
 */
export function generateWorkOrder(id, data) {
  return request.post(`/h5/work-orders/${id}/generate`, data)
}

/**
 * 保存客户基本信息
 */
export function saveCustomerInfo(id, data) {
  return request.put(`/h5/work-orders/${id}`, data)
}

/**
 * 确认客户画像
 */
export function confirmProfile(id, data) {
  return request.post(`/h5/work-orders/${id}/confirm-profile`, data)
}

/**
 * 查询工单草稿详情
 */
export function getDraft(id) {
  return request.get(`/h5/work-orders/${id}/draft`)
}

/**
 * 保存草稿
 */
export function saveDraft(id, data) {
  return request.put(`/h5/work-orders/${id}/draft`, data)
}

/**
 * 自动保存草稿（退出时调用）
 */
export function autoSave(id, data) {
  return request.post(`/h5/work-orders/${id}/auto-save`, data)
}

/**
 * 作废工单
 */
export function cancelWorkOrder(id, data) {
  return request.post(`/h5/work-orders/${id}/cancel`, data)
}

/**
 * 返回继续接待
 */
export function reopenReception(id) {
  return request.post(`/h5/work-orders/${id}/reopen`)
}
