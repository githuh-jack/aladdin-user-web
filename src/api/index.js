import axios from 'axios'
import { ElMessage } from 'element-plus'
import { useUserStore } from '@/stores/user'
import router from '@/router'

const request = axios.create({
  baseURL: '/',
  timeout: 15000
})

request.interceptors.request.use(config => {
  const userStore = useUserStore()
  if (userStore.token) {
    config.headers['Authorization'] = 'Bearer ' + userStore.token
  }
  return config
})

// 登录态失效：清掉本地登录态；游客可看的页面(首页/日记)原地转为游客继续浏览，其余才跳登录页
const handleUnauthorized = () => {
  const userStore = useUserStore()
  if (!userStore.token) return
  userStore.logout()
  const route = router.currentRoute.value
  const guestAllowed = !!(route.meta && (route.meta.public || route.meta.guest))
  if (!guestAllowed) {
    window.location.href = '/login?redirect=' + encodeURIComponent(location.pathname + location.search)
  } else {
    ElMessage.warning('登录已过期，已为你切换为游客浏览')
  }
}

request.interceptors.response.use(
  response => {
    const res = response.data
    if (res.code !== undefined && res.code !== 0 && res.code !== 200) {
      if (res.code === 401 || res.code === 20001 || res.code === 20002 || res.code === 20003 || res.code === 20005) {
        handleUnauthorized()
      } else {
        ElMessage.error(res.msg || res.message || '请求失败')
      }
      return Promise.reject(new Error(res.msg || 'Error'))
    }
    return res
  },
  error => {
    if (error.response && error.response.status === 401) {
      handleUnauthorized()
      return Promise.reject(error)
    }
    ElMessage.error(error.response?.data?.msg || error.message || '网络错误')
    return Promise.reject(error)
  }
)

// 鉴权（传信纸船用户走 biz_user，后台管理 sys_user 由 vben 独立承担）
export const authApi = {
  login: (data) => request.post('/biz/auth/login', data),
  register: (data) => request.post('/biz/auth/register', data),
  sendEmailCode: (email, scene = 'register') => request.post('/biz/auth/send-code', { email, scene }),
  resetPassword: (data) => request.post('/biz/auth/reset-password', data),
  logout: () => request.post('/biz/auth/logout'),
  userInfo: () => request.get('/biz/auth/me'),
  userDetail: () => request.get('/biz/auth/me')
}

// 用户资料(邀请码/性别/地区/年龄/信用分/头像/个性签名)
export const profileApi = {
  me: () => request.get('/biz/profile/me'),
  save: (data) => request.post('/biz/profile/save', data),
  uploadAvatar: (formData) => request.post('/biz/profile/avatar/upload', formData)
}

// 邀请码
export const inviteApi = {
  check: (code) => request.get('/biz/invite/check', { params: { code } }),
  my: () => request.get('/biz/invite/my')
}

// 信件
export const letterApi = {
  write: (data) => request.post('/biz/letter/write', data),
  list: (params) => request.get('/biz/letter/list', { params }),
  publicWriters: () => request.get('/biz/letter/public/writers'),
  publicLetters: () => request.get('/biz/letter/public/list'),
  sent: (params) => request.get('/biz/letter/sent', { params }),
  inbox: (params) => request.get('/biz/letter/inbox', { params }),
  detail: (id) => request.get(`/biz/letter/detail/${id}`),
  history: (friendId) => request.get(`/biz/letter/history/${friendId}`),
  refuse: (id) => request.post(`/biz/letter/refuse/${id}`),
  remove: (id) => request.post(`/biz/letter/remove/${id}`)
}

// 举报
export const reportApi = {
  reportLetter: (data) => request.post('/biz/report/letter', data),
  reportDiary: (data) => request.post('/biz/report/diary', data),
  mine: () => request.get('/biz/report/mine')
}

// 好友
export const friendApi = {
  list: () => request.get('/biz/friend/list'),
  applies: () => request.get('/biz/friend/applies'),
  apply: (data) => request.post('/biz/friend/apply', data),
  handle: (id, data) => request.post(`/biz/friend/handle/${id}`, data),
  remark: (id, remark) => request.post(`/biz/friend/remark/${id}`, { remark }),
  remove: (id) => request.post(`/biz/friend/remove/${id}`),
  blacklist: (targetId) => request.post(`/biz/friend/blacklist/${targetId}`),
  unblacklist: (targetId) => request.post(`/biz/friend/unblacklist/${targetId}`),
  blacklistList: () => request.get('/biz/friend/blacklist')
}

// 日记
export const diaryApi = {
  list: (params) => request.get('/biz/diary/list', { params }),
  publicList: (params) => request.get('/biz/diary/public', { params }),
  detail: (id) => request.get(`/biz/diary/detail/${id}`),
  save: (data) => request.post('/biz/diary', data),
  update: (data) => request.post('/biz/diary/edit', data),
  remove: (id) => request.post(`/biz/diary/remove/${id}`)
}

// 郵票
export const stampApi = {
  shopList: () => request.get('/biz/stamp/shop'),
  mine: () => request.get('/biz/stamp/mine'),
  detail: (id) => request.get(`/biz/stamp/detail/${id}`),
  collection: () => request.get('/biz/stamp/collection')
}

// 信封
export const envelopeApi = {
  shopList: () => request.get('/biz/envelope/shop'),
  mine: () => request.get('/biz/envelope/mine'),
  detail: (id) => request.get(`/biz/envelope/detail/${id}`)
}

// 铜钱
export const coinApi = {
  balance: () => request.get('/biz/coin/balance'),
  logs: (params) => request.get('/biz/coin/logs', { params }),
  orders: (params) => request.get('/biz/coin/orders', { params })
}

// 商店
export const shopApi = {
  buy: (data) => request.post('/biz/shop/buy', data)
}

// 兑换码
export const redeemApi = {
  exchange: (code) => request.post('/biz/redeem/exchange', { code })
}

// 公告
export const announcementApi = {
  published: () => request.get('/biz/announcement/published')
}

// 系统邮件
export const sysMailApi = {
  list: () => request.get('/biz/mail/list'),
  claim: (id) => request.post(`/biz/mail/claim/${id}`)
}

// 处罚邮件(登录后必读确认)
export const punishApi = {
  pending: () => request.get('/biz/mail/punish/pending'),
  confirm: (userMailId) => request.post(`/biz/mail/punish/confirm/${userMailId}`)
}

// 每日签到
export const checkinApi = {
  status: () => request.get('/biz/checkin/status'),
  submit: () => request.post('/biz/checkin/submit')
}

// 勋章
export const medalApi = {
  my: () => request.get('/biz/medal/my')
}

// 问题反馈
export const feedbackApi = {
  submit: (data) => request.post('/biz/feedback/submit', data),
  mine: () => request.get('/biz/feedback/mine')
}

// 业务管理(仅admin)
export const adminApi = {
  announcements: () => request.get('/biz/announcement/admin/list'),
  announcementAdd: (data) => request.post('/biz/announcement/admin/add', data),
  announcementEdit: (data) => request.post('/biz/announcement/admin/edit', data),
  announcementRemove: (id) => request.post(`/biz/announcement/admin/remove/${id}`),
  sysMails: () => request.get('/biz/mail/admin/list'),
  sysMailSend: (data) => request.post('/biz/mail/admin/send', data),
  letters: (params) => request.get('/biz/letter/admin/list', { params }),
  avatarReviews: (params) => request.get('/biz/profile/admin/reviews', { params }),
  avatarReview: (data) => request.post('/biz/profile/admin/review', data),
  friends: () => request.get('/biz/friend/admin/list'),
  diary: (params) => request.get('/biz/diary/admin/list', { params }),
  stamps: () => request.get('/biz/stamp/admin/list'),
  stampAdd: (data) => request.post('/biz/stamp/admin/add', data),
  stampEdit: (data) => request.post('/biz/stamp/admin/edit', data),
  stampRemove: (id) => request.post(`/biz/stamp/admin/remove/${id}`),
  envelopes: () => request.get('/biz/envelope/admin/list'),
  envelopeAdd: (data) => request.post('/biz/envelope/admin/add', data),
  envelopeEdit: (data) => request.post('/biz/envelope/admin/edit', data),
  envelopeRemove: (id) => request.post(`/biz/envelope/admin/remove/${id}`),
  coinLogs: (params) => request.get('/biz/coin/admin/logs', { params }),
  coinOrders: (params) => request.get('/biz/coin/admin/orders', { params }),
  coinAdjust: (data) => request.post('/biz/coin/admin/adjust', data),
  loginLogs: (params) => request.get('/biz/log/admin/login', { params }),
  feedbacks: (params) => request.get('/biz/feedback/admin/list', { params }),
  feedbackHandle: (id, data) => request.post(`/biz/feedback/admin/handle/${id}`, data),
  configList: () => request.get('/biz/config/admin/list'),
  configSave: (data) => request.post('/biz/config/admin/save', data)
}

// 黄金投资预测
export const goldApi = {
  overview: () => request.get('/biz/gold/overview'),
  setting: () => request.get('/biz/gold/setting'),
  saveSetting: (data) => request.post('/biz/gold/setting', data),
  prices: (params) => request.get('/biz/gold/prices', { params }),
  latest: () => request.get('/biz/gold/latest'),
  sync: () => request.post('/biz/gold/sync'),
  flows: (limit = 5000) => request.get('/biz/gold/flows', { params: { limit } }),
  addFlow: (data) => request.post('/biz/gold/flows', data),
  updateFlow: (id, data) => request.put(`/biz/gold/flows/${id}`, data),
  clearFlow: (id) => request.delete(`/biz/gold/flows/${id}`),
  trades: (limit = 200) => request.get('/biz/gold/trades', { params: { limit } }),
  replay: () => request.post('/biz/gold/replay'),
  buy: (buyMode) => request.post('/biz/gold/buy', { buyMode })
}

export default request
