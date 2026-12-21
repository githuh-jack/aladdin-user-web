<template>
  <div class="app-frame" :class="{ wide: isAdminRoute }">
    <!-- ===== 管理模式(宽屏) ===== -->
    <template v-if="isAdminRoute">
      <header class="admin-topbar">
        <div class="admin-brand" @click="$router.push('/home')">传信纸船 · 业务管理</div>
        <div class="admin-links">
          <router-link v-for="m in adminMenus" :key="m.path" :to="m.path" class="admin-link"
                       :class="{ on: $route.path === m.path }">{{ m.title }}</router-link>
        </div>
      </header>
      <main class="admin-main">
        <router-view />
      </main>
    </template>

    <!-- ===== 用户模式(Web页面布局) ===== -->
    <template v-else>
      <header class="web-nav">
        <div class="nav-inner">
          <div class="nav-brand" @click="go('/home')">
            <svg class="boat" viewBox="0 0 24 24" width="22" height="22">
              <path d="M3 15c3 2 15 2 18 0l-2.5 4.5c-.4.8-1.2 1.2-2 1.2h-9c-.8 0-1.6-.4-2-1.2L3 15z" class="boat-hull"/>
              <path d="M12 3l4 10H8L12 3z" fill="#b98a3e"/>
            </svg>
            <span class="brand-name">传信纸船</span>
            <span class="brand-sub">把心事折成纸船，寄给在乎的人</span>
          </div>

          <nav v-if="!isGuest" class="nav-links">
            <span v-for="n in navMenus" :key="n.path" class="nav-link"
                  :class="{ on: isActive(n.path) }" @click="go(n.path)">{{ n.title }}</span>
          </nav>
          <nav v-else class="nav-links">
            <span class="nav-link" :class="{ on: isActive('/home') }" @click="go('/home')">首页</span>
            <span class="nav-link" :class="{ on: isActive('/diary') }" @click="go('/diary')">日记广场</span>
          </nav>

          <div class="nav-right">
            <el-popover placement="bottom" :width="176" trigger="click">
              <template #reference>
                <div class="theme-btn" title="主题颜色">
                  <span class="theme-dot" :style="{ background: currentThemeColor }"></span>
                </div>
              </template>
              <div class="theme-panel">
                <div class="theme-panel-title">选个主题</div>
                <div class="theme-opts">
                  <div v-for="t in THEMES" :key="t.key" class="theme-opt" :class="{ on: currentTheme === t.key }"
                       @click="pickTheme(t)">
                    <span class="theme-dot" :style="{ background: t.color }"></span>
                    <span class="theme-opt-name">{{ t.name }}</span>
                    <span v-if="currentTheme === t.key" class="theme-opt-check">✓</span>
                  </div>
                </div>
              </div>
            </el-popover>
            <template v-if="!isGuest">
              <el-dropdown trigger="click" @command="onCommand">
                <img v-if="userStore.avatar" class="avatar avatar-img" :src="userStore.avatar" alt="头像" />
                <div v-else class="avatar">{{ avatarChar }}</div>
                <template #dropdown>
                  <el-dropdown-menu>
                    <el-dropdown-item command="profile">个人中心</el-dropdown-item>
                    <el-dropdown-item command="logout" divided>退出登录</el-dropdown-item>
                  </el-dropdown-menu>
                </template>
              </el-dropdown>
            </template>
            <template v-else>
              <el-button round size="small" @click="go('/register')">注册</el-button>
              <el-button round type="primary" size="small" @click="go('/login')">登录</el-button>
            </template>
          </div>
        </div>
      </header>

      <main class="web-main">
        <router-view />
      </main>

      <footer class="web-footer">传信纸船 · 纸短情长，见字如面</footer>
    </template>

    <!-- 处罚邮件必读弹窗(登录用户逐封确认，不可通过遮罩/ESC/关闭按钮关闭) -->
    <el-dialog v-model="punishVisible" width="92%" style="max-width: 480px"
               :show-close="false" :close-on-click-modal="false" :close-on-press-escape="false">
      <template #header>
        <div class="punish-head">
          <span class="punish-title">📮 处罚通知</span>
          <span v-if="punishQueue.length > 1" class="punish-progress">{{ punishIndex + 1 }} / {{ punishQueue.length }}</span>
        </div>
      </template>
      <div v-if="currentPunish" class="punish-body">
        <div class="punish-mail-title">{{ currentPunish.title || '处罚通知' }}</div>
        <div class="punish-mail-content">{{ currentPunish.content }}</div>
      </div>
      <template #footer>
        <el-button round type="primary" :loading="punishConfirming" @click="confirmPunish">我已知晓并接受</el-button>
      </template>
    </el-dialog>
  </div>
</template>

<script setup>
import { computed, ref, watch, onMounted } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { ElMessage, ElMessageBox } from 'element-plus'
import { useUserStore } from '@/stores/user'
import { punishApi } from '@/api'
import { THEMES, applyTheme, initTheme } from '@/utils/theme'

const route = useRoute()
const router = useRouter()
const userStore = useUserStore()

const isAdminRoute = computed(() => route.path.startsWith('/admin'))
const avatarChar = computed(() => (userStore.realName || userStore.username || '客').slice(0, 1))
const isGuest = computed(() => !userStore.token)

const navMenus = [
  { path: '/home', title: '首页' },
  { path: '/letters', title: '信件' },
  { path: '/diary', title: '日记' },
  { path: '/gold', title: '黄金投资' },
  { path: '/shop', title: '商店' }
]

const adminMenus = [
  { path: '/admin/letters', title: '信件' },
  { path: '/admin/announcements', title: '公告' },
  { path: '/admin/mails', title: '系统邮件' },
  { path: '/admin/friends', title: '好友' },
  { path: '/admin/diary', title: '日记' },
  { path: '/admin/avatars', title: '头像审核' },
  { path: '/admin/login-logs', title: '登录日志' },
  { path: '/admin/config', title: '系统配置' },
  { path: '/admin/stamps', title: '邮票' },
  { path: '/admin/envelopes', title: '信封' },
  { path: '/admin/coin', title: '铜钱' },
  { path: '/admin/feedback', title: '反馈' },
  { path: '/admin/orders', title: '订单' }
]

const isActive = (p) => route.path === p || route.path.startsWith(p + '/')
const go = (p) => router.push(p)

// 主题颜色
const currentTheme = ref(initTheme())
const currentThemeColor = computed(() =>
  (THEMES.find(t => t.key === currentTheme.value) || THEMES[0]).color)
const pickTheme = (t) => {
  currentTheme.value = t.key
  applyTheme(t.key)
}

const onCommand = (cmd) => {
  if (cmd === 'profile') router.push('/profile')
  else if (cmd === 'logout') {
    userStore.logout()
    // 退出后游客可看的页面(首页/日记)原地停留为游客，其余回首页
    const guestAllowed = !!(route.meta && (route.meta.public || route.meta.guest))
    if (!guestAllowed) router.push('/home')
  }
}

onMounted(async () => {
  if (userStore.token && !userStore.userId) {
    userStore.restoreFromStorage()
    await userStore.fetchUserInfo()
  }
  // 登录用户：检查待确认的处罚邮件
  loadPunishPending()
})

// ===== 处罚邮件：登录必读弹窗 =====
const punishQueue = ref([])       // 待确认处罚邮件队列
const punishIndex = ref(0)        // 当前展示的队列下标
const punishVisible = ref(false)
const punishConfirming = ref(false)
const currentPunish = computed(() => punishQueue.value[punishIndex.value] || null)

// 拉取待确认处罚邮件(仅登录态；失败静默，401 等由拦截器统一处理，不打扰游客)
const loadPunishPending = async () => {
  if (!userStore.token) return
  try {
    const r = await punishApi.pending()
    const list = r.data || []
    if (list.length) {
      punishQueue.value = list
      punishIndex.value = 0
      punishVisible.value = true
    }
  } catch (e) { /* 静默 */ }
}

// 确认当前处罚邮件(幂等)后弹下一封，全部确认完给出提示
const confirmPunish = async () => {
  const mail = currentPunish.value
  if (!mail || punishConfirming.value) return
  punishConfirming.value = true
  try {
    await punishApi.confirm(mail.userMailId)
    if (punishIndex.value < punishQueue.value.length - 1) {
      punishIndex.value += 1
    } else {
      punishVisible.value = false
      punishQueue.value = []
      punishIndex.value = 0
      ElMessage.success('处罚通知已确认，禁闭期开始')
    }
  } catch (e) {
    // 确认失败停留本封；若 401 已退登则关闭弹窗，避免游客被卡住
    if (!userStore.token) {
      punishVisible.value = false
      punishQueue.value = []
      punishIndex.value = 0
    }
  } finally { punishConfirming.value = false }
}

// 登录态变化：登录后重新检查处罚邮件，退出时清空弹窗
watch(() => userStore.token, (t) => {
  if (t) loadPunishPending()
  else {
    punishVisible.value = false
    punishQueue.value = []
    punishIndex.value = 0
  }
})
</script>

<style scoped>
/* ---------- 页面骨架 ---------- */
.app-frame {
  min-height: 100vh;
  background: var(--paper-bg);
  display: flex;
  flex-direction: column;
}

/* ---------- 顶部导航 ---------- */
.web-nav {
  position: sticky;
  top: 0;
  z-index: 30;
  background: rgba(255, 253, 246, 0.92);
  backdrop-filter: blur(8px);
  border-bottom: 1px solid var(--line);
}
.nav-inner {
  max-width: 1200px;
  margin: 0 auto;
  padding: 0 24px;
  height: 62px;
  display: flex;
  align-items: center;
  gap: 32px;
}
.nav-brand {
  display: flex;
  align-items: center;
  gap: 8px;
  cursor: pointer;
  flex-shrink: 0;
}
.brand-name {
  font-family: var(--serif);
  font-size: 20px;
  font-weight: 700;
  color: var(--ink);
  letter-spacing: 2px;
}
.brand-sub {
  font-family: var(--serif);
  font-size: 11px;
  color: var(--ink-faint);
  letter-spacing: 1px;
  margin-left: 4px;
  padding-left: 12px;
  border-left: 1px solid var(--line);
}
.nav-links {
  display: flex;
  align-items: center;
  gap: 4px;
  flex: 1;
}
.nav-link {
  font-size: 14px;
  color: var(--ink-soft);
  padding: 7px 16px;
  border-radius: 999px;
  cursor: pointer;
  transition: all .15s;
  user-select: none;
}
.nav-link:hover { color: var(--accent); background: var(--accent-soft); }
.nav-link.on {
  color: var(--accent);
  background: var(--accent-soft);
  font-weight: 600;
}
.nav-right { display: flex; align-items: center; gap: 14px; flex-shrink: 0; margin-left: auto; }
.avatar {
  width: 36px;
  height: 36px;
  border-radius: 50%;
  background: var(--accent-soft);
  color: var(--accent);
  border: 1px solid var(--soft-border);
  display: flex;
  align-items: center;
  justify-content: center;
  font-family: var(--serif);
  font-size: 15px;
  cursor: pointer;
}
.avatar-img { object-fit: cover; }

/* ---------- 主题颜色选择 ---------- */
.boat-hull { fill: var(--accent); }
.theme-btn {
  width: 36px;
  height: 36px;
  border-radius: 50%;
  background: var(--paper-card);
  border: 1px solid var(--line);
  display: flex;
  align-items: center;
  justify-content: center;
  cursor: pointer;
}
.theme-dot {
  width: 14px;
  height: 14px;
  border-radius: 50%;
  display: inline-block;
  box-shadow: inset 0 0 0 1px rgba(0, 0, 0, 0.08);
}
.theme-panel-title {
  font-family: var(--serif);
  font-size: 13px;
  color: var(--ink-faint);
  margin-bottom: 8px;
  letter-spacing: 1px;
}
.theme-opts { display: flex; flex-direction: column; gap: 2px; }
.theme-opt {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 7px 8px;
  border-radius: 8px;
  cursor: pointer;
}
.theme-opt:hover { background: var(--paper-deep); }
.theme-opt.on { background: var(--accent-soft); }
.theme-opt-name { font-size: 13px; color: var(--ink); }
.theme-opt.on .theme-opt-name { color: var(--accent); font-weight: 600; }
.theme-opt-check { margin-left: auto; font-size: 12px; color: var(--accent); }

/* ---------- 内容区 ---------- */
.web-main {
  flex: 1;
  width: 100%;
  max-width: 1200px;
  margin: 0 auto;
  padding: 24px 24px 48px;
}

/* ---------- 页脚 ---------- */
.web-footer {
  text-align: center;
  font-family: var(--serif);
  font-size: 12px;
  color: var(--ink-faint);
  letter-spacing: 2px;
  padding: 20px 0 26px;
  border-top: 1px solid var(--line);
}

/* ---------- 管理模式 ---------- */
.admin-topbar {
  background: var(--paper-card);
  border-bottom: 1px solid var(--line);
  padding: 14px 24px;
  display: flex;
  align-items: center;
  gap: 24px;
  position: sticky;
  top: 0;
  z-index: 20;
}
.admin-brand {
  font-family: var(--serif);
  font-weight: 700;
  font-size: 16px;
  color: var(--accent);
  cursor: pointer;
  white-space: nowrap;
}
.admin-links { display: flex; gap: 6px; flex-wrap: wrap; }
.admin-link {
  font-size: 13px;
  color: var(--ink-soft);
  text-decoration: none;
  padding: 5px 14px;
  border-radius: 999px;
  border: 1px solid var(--line);
  background: var(--paper-bg);
}
.admin-link.on { background: var(--accent); color: #fff; border-color: var(--accent); }
.admin-main { flex: 1; padding: 20px 24px; }

/* ---------- 处罚邮件必读弹窗 ---------- */
.punish-head { display: flex; align-items: center; gap: 10px; }
.punish-title {
  font-family: var(--serif);
  font-weight: 700;
  font-size: 16px;
  color: var(--ink);
}
.punish-progress { font-size: 11px; color: var(--ink-faint); }
.punish-body { padding: 4px 2px; }
.punish-mail-title {
  font-family: var(--serif);
  font-weight: 700;
  font-size: 15px;
  color: var(--ink);
  margin-bottom: 10px;
}
.punish-mail-content {
  font-size: 13px;
  color: var(--ink-soft);
  line-height: 1.8;
  white-space: pre-wrap;
  word-break: break-word;
  max-height: 50vh;
  overflow-y: auto;
}
</style>
