<template>
  <div class="gold-page">
    <div class="gold-head">
      <div class="head-title">
        <h2>黄金投资预测</h2>
        <p>Au99.99 · 行情直连上海黄金交易所 · 按历史价格逐日回放</p>
      </div>
      <div class="quote" v-if="latest">
        <span class="quote-label">最新价</span>
        <span class="quote-price">{{ fmt(latest.price) }}</span>
        <span class="quote-unit">元/克</span>
        <span class="quote-time">{{ latest.quoteTime || '—' }}</span>
        <span v-if="latest.stale" class="stale-tag">离线行情</span>
      </div>
      <div class="head-actions">
        <el-button @click="openSetting">投资设置</el-button>
        <el-button type="primary" :loading="syncing" @click="sync">同步上金所行情</el-button>
      </div>
    </div>

    <div v-if="loading" class="state-box">
      <el-skeleton :rows="6" animated />
    </div>

    <template v-else-if="data">
      <div class="stat-grid">
        <div class="stat-card actual">
          <div class="stat-label">实际收益</div>
          <div class="stat-value" :class="signClass(summary.actualProfit)">{{ money(summary.actualProfit) }}</div>
          <div class="stat-hint">
            收益率 <b :class="signClass(summary.actualReturn)">{{ pct(summary.actualReturn) }}</b>
            · 持仓市值 {{ money(summary.marketValue) }}
          </div>
        </div>
        <div class="stat-card expected">
          <div class="stat-label">
            预期收益
            <span class="mini-tag">{{ summary.horizonDays || 365 }}天后</span>
          </div>
          <div class="stat-value" :class="signClass(summary.expectedProfit)">{{ money(summary.expectedProfit) }}</div>
          <div class="stat-hint">
            目标价 {{ fmt(summary.projectedPrice) }} 元/克 · 年化 {{ pct(summary.expectedAnnualRate) }}
          </div>
        </div>
        <div class="stat-card">
          <div class="stat-label">累计投入</div>
          <div class="stat-value">{{ money(summary.totalInvested) }}</div>
          <div class="stat-hint">现金余额 {{ money(summary.cash) }}</div>
        </div>
        <div class="stat-card">
          <div class="stat-label">持仓</div>
          <div class="stat-value">{{ fmt(summary.grams, 4) }}<small>克</small></div>
          <div class="stat-hint">持仓均价 {{ fmt(summary.avgCost) }} 元/克</div>
        </div>
      </div>

      <div class="panel chart-panel">
        <div class="panel-head">
          <div>
            <h3>黄金走势与买入点</h3>
            <p>Au99.99 收盘价 · 红点为每日买入 · 悬停查看当天数据</p>
          </div>
          <div class="legend">
            <span><i class="dot line-dot"></i>收盘价</span>
            <span><i class="dot buy-dot"></i>买入</span>
          </div>
        </div>
        <div v-if="chart.points.length" class="chart-wrap" @mouseleave="hoverIndex = -1">
          <svg :viewBox="`0 0 ${chart.w} ${chart.h}`" preserveAspectRatio="none" @mousemove="onChartMove">
            <defs>
              <linearGradient id="goldArea" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stop-color="#b98a3e" stop-opacity="0.30" />
                <stop offset="100%" stop-color="#b98a3e" stop-opacity="0.02" />
              </linearGradient>
            </defs>
            <g v-for="g in chart.grid" :key="'g' + g.y">
              <line :x1="chart.padLeft" :x2="chart.w - chart.padRight" :y1="g.y" :y2="g.y" class="grid-line" />
              <text :x="chart.padLeft - 8" :y="g.y + 4" text-anchor="end" class="axis-text">{{ g.label }}</text>
            </g>
            <path :d="chart.areaPath" fill="url(#goldArea)" />
            <path :d="chart.linePath" class="price-line" />
            <circle v-for="b in chart.buyDots" :key="b.key" :cx="b.x" :cy="b.y" r="3.6" class="buy-point" />
            <circle v-if="chart.last" :cx="chart.last.x" :cy="chart.last.y" r="4.5" class="last-point" />
            <g v-for="l in chart.xLabels" :key="l.text">
              <text :x="l.x" :y="chart.h - 8" text-anchor="middle" class="axis-text">{{ l.text }}</text>
            </g>
            <g v-if="hoverPoint">
              <line :x1="hoverPoint.x" :x2="hoverPoint.x" :y1="chart.padTop" :y2="chart.h - chart.padBottom" class="cursor-line" />
              <circle :cx="hoverPoint.x" :cy="hoverPoint.y" r="4.5" class="cursor-point" />
            </g>
          </svg>
          <div v-if="hoverPoint" class="chart-tip" :style="{ left: hoverPoint.x / chart.w * 100 + '%', top: hoverPoint.y / chart.h * 100 + '%' }">
            <div class="tip-date">{{ hoverPoint.date }}</div>
            <div class="tip-price">{{ fmt(hoverPoint.price) }} 元/克</div>
            <div v-if="hoverPoint.buy" class="tip-buy">买入 {{ fmt(hoverPoint.buy.grams, 4) }} 克 · {{ money(hoverPoint.buy.amount) }}</div>
          </div>
        </div>
        <div v-else class="state-box">
          暂无行情数据，点击右上角「同步上金所行情」拉取 Au99.99 历史日线
        </div>
      </div>

      <div class="panel">
        <div class="panel-head">
          <div>
            <h3>当日买入均价 · 两种投资方式</h3>
            <p>{{ today.date }} · 当日价 {{ fmt(today.price) }} 元/克 · 选定一种方式后按日自动买入</p>
          </div>
        </div>
        <div class="mode-grid">
          <div v-for="m in modes" :key="m.buyMode" class="mode-card" :class="{ active: summary.buyMode === m.buyMode }">
            <div class="mode-head">
              <span class="mode-badge" :class="m.buyMode === 'GRAM' ? 'gram' : 'unit'">
                {{ m.buyMode === 'GRAM' ? '按克数' : '按份数' }}
              </span>
              <span class="mode-name">{{ m.label }}</span>
              <el-tag v-if="summary.buyMode === m.buyMode" size="small" type="success" effect="plain">当前方式</el-tag>
              <el-tag v-else-if="m.bought" size="small" effect="plain">当日已买</el-tag>
            </div>
            <div class="mode-metrics">
              <div class="metric">
                <span>克数均价</span>
                <strong>{{ fmt(m.gramAvgPrice) }} <small>元/克</small></strong>
              </div>
              <div class="metric">
                <span>份数均价</span>
                <strong>{{ fmt(m.unitAvgPrice) }} <small>元/份</small></strong>
              </div>
              <div class="metric">
                <span>买入克数</span>
                <strong>{{ fmt(m.grams, 4) }} <small>克</small></strong>
              </div>
              <div class="metric">
                <span>买入份数</span>
                <strong>{{ fmt(m.units, 2) }} <small>份</small></strong>
              </div>
            </div>
            <div class="mode-foot">
              <span>金额 <b>{{ money(m.amount) }}</b></span>
              <div>
                <el-button size="small" :disabled="summary.buyMode === m.buyMode" @click="chooseMode(m.buyMode)">选为投资方式</el-button>
                <el-button size="small" type="primary" :loading="buying" @click="buyToday(m.buyMode)">今日按此买入</el-button>
              </div>
            </div>
          </div>
        </div>
      </div>

      <div class="panel">
        <div class="panel-head">
          <div>
            <h3>历史投资金额</h3>
            <p>可直接修改任意日期的投入钱数，保存后自动重算全部收益</p>
          </div>
          <el-button size="small" @click="openAddFlow">新增投入</el-button>
        </div>
        <el-table :data="data.flows" size="small" max-height="360" stripe>
          <el-table-column prop="flowDate" label="日期" width="120" />
          <el-table-column label="投入金额" width="150">
            <template #default="{ row }">{{ money(row.amount) }}</template>
          </el-table-column>
          <el-table-column prop="memo" label="备注" min-width="180" show-overflow-tooltip />
          <el-table-column label="操作" width="150" align="right">
            <template #default="{ row }">
              <el-button link type="primary" @click="openEditFlow(row)">修改</el-button>
              <el-button link type="danger" @click="clearFlow(row)">置 0</el-button>
            </template>
          </el-table-column>
        </el-table>
      </div>

      <div class="panel">
        <div class="panel-head">
          <div>
            <h3>买入流水</h3>
            <p>按历史行情逐日回放生成，最近 200 条</p>
          </div>
        </div>
        <el-table :data="data.trades" size="small" max-height="320" stripe>
          <el-table-column prop="tradeDate" label="日期" width="120" />
          <el-table-column label="方式" width="100">
            <template #default="{ row }">{{ row.buyMode === 'GRAM' ? '按克数' : '按份数' }}</template>
          </el-table-column>
          <el-table-column label="成交价" width="120">
            <template #default="{ row }">{{ fmt(row.price) }}</template>
          </el-table-column>
          <el-table-column label="克数" width="120">
            <template #default="{ row }">{{ fmt(row.grams, 4) }}</template>
          </el-table-column>
          <el-table-column label="份数" width="100">
            <template #default="{ row }">{{ fmt(row.units, 2) }}</template>
          </el-table-column>
          <el-table-column label="金额" min-width="130">
            <template #default="{ row }">{{ money(row.amount) }}</template>
          </el-table-column>
          <el-table-column label="手续费" width="110" align="right">
            <template #default="{ row }">{{ money(row.fee) }}</template>
          </el-table-column>
        </el-table>
      </div>
    </template>

    <div v-else class="state-box">
      <p>加载失败，请确认已登录并同步行情</p>
      <el-button type="primary" @click="load">重新加载</el-button>
    </div>

    <el-dialog v-model="flowDialog" :title="flowForm.id ? '修改历史投资金额' : '新增投资'" width="420px">
      <el-form label-width="90px">
        <el-form-item label="日期">
          <el-date-picker v-model="flowForm.flowDate" type="date" value-format="YYYY-MM-DD" style="width: 100%" />
        </el-form-item>
        <el-form-item label="投入金额">
          <el-input-number v-model="flowForm.amount" :min="0" :precision="2" :step="50" style="width: 100%" />
        </el-form-item>
        <el-form-item label="备注">
          <el-input v-model="flowForm.memo" placeholder="可选，例如：追加投入" />
        </el-form-item>
      </el-form>
      <template #footer>
        <el-button @click="flowDialog = false">取消</el-button>
        <el-button type="primary" :loading="saving" @click="saveFlow">保存并重算</el-button>
      </template>
    </el-dialog>

    <el-dialog v-model="settingDialog" title="投资设置" width="540px">
      <el-form label-width="130px">
        <el-form-item label="投资方式">
          <el-radio-group v-model="settingForm.buyMode">
            <el-radio-button label="GRAM">按克数买入</el-radio-button>
            <el-radio-button label="UNIT">按份数买入</el-radio-button>
          </el-radio-group>
        </el-form-item>
        <el-form-item label="每次买入克数">
          <el-input-number v-model="settingForm.gramAmount" :min="0.0001" :precision="4" :step="0.01" />
        </el-form-item>
        <el-form-item label="每份金额(元)">
          <el-input-number v-model="settingForm.unitAmount" :min="1" :precision="2" :step="10" />
        </el-form-item>
        <el-form-item label="每交易日投入(元)">
          <el-input-number v-model="settingForm.dailyAmount" :min="0" :precision="2" :step="10" />
        </el-form-item>
        <el-form-item label="开始日期">
          <el-date-picker v-model="settingForm.startDate" type="date" value-format="YYYY-MM-DD" />
        </el-form-item>
        <el-form-item label="预期年化(%)">
          <el-input-number v-model="settingForm.expectedAnnualRatePct" :min="0" :precision="1" :step="0.5" />
        </el-form-item>
        <el-form-item label="预测天数">
          <el-input-number v-model="settingForm.horizonDays" :min="1" :precision="0" :step="30" />
        </el-form-item>
        <el-form-item label="初始本金(元)">
          <el-input-number v-model="settingForm.initialCapital" :min="0" :precision="2" :step="1000" />
        </el-form-item>
        <el-form-item label="手续费率(%)">
          <el-input-number v-model="settingForm.feeRatePct" :min="0" :precision="2" :step="0.1" />
        </el-form-item>
        <el-form-item label="每日自动投入">
          <el-switch v-model="settingForm.autoDeposit" />
        </el-form-item>
      </el-form>
      <template #footer>
        <el-button @click="settingDialog = false">取消</el-button>
        <el-button type="primary" :loading="savingSetting" @click="saveSetting">保存并重算</el-button>
      </template>
    </el-dialog>
  </div>
</template>

<script setup>
import { ref, computed, onMounted } from 'vue'
import { ElMessage, ElMessageBox } from 'element-plus'
import { goldApi } from '@/api'

const loading = ref(false)
const syncing = ref(false)
const saving = ref(false)
const savingSetting = ref(false)
const buying = ref(false)
const data = ref(null)
const hoverIndex = ref(-1)

const flowDialog = ref(false)
const settingDialog = ref(false)
const flowForm = ref({ id: null, flowDate: '', amount: 50, memo: '' })
const settingForm = ref({
  buyMode: 'GRAM',
  gramAmount: 0.05,
  unitAmount: 50,
  dailyAmount: 50,
  startDate: '',
  expectedAnnualRatePct: 8,
  horizonDays: 365,
  initialCapital: 0,
  feeRatePct: 0,
  autoDeposit: true
})

const latest = computed(() => data.value?.latest || null)
const summary = computed(() => data.value?.summary || {})
const today = computed(() => data.value?.today || {})
const modes = computed(() => today.value.modes || [])

const money = (v) => '¥' + Number(v || 0).toLocaleString('zh-CN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })
const fmt = (v, digits = 2) => Number(v || 0).toFixed(digits)
const pct = (v) => (Number(v || 0) * 100).toFixed(2) + '%'
const signClass = (v) => Number(v || 0) > 0 ? 'up' : (Number(v || 0) < 0 ? 'down' : 'flat')

const chart = computed(() => {
  const trend = data.value?.trend || { dates: [], closes: [], buys: [] }
  const dates = trend.dates || []
  const closes = (trend.closes || []).map(Number)
  const w = 1000
  const h = 330
  const padLeft = 70
  const padRight = 24
  const padTop = 20
  const padBottom = 34
  const points = []
  if (closes.length === 0) {
    return { w, h, padLeft, padRight, padTop, padBottom, points: [], grid: [], xLabels: [], linePath: '', areaPath: '' }
  }
  let min = Math.min(...closes)
  let max = Math.max(...closes)
  if (max === min) {
    max = min + 1
    min = min - 1
  }
  const padding = (max - min) * 0.08
  min -= padding
  max += padding
  const span = max - min
  const innerW = w - padLeft - padRight
  const innerH = h - padTop - padBottom
  const xOf = (i) => padLeft + (closes.length === 1 ? innerW / 2 : (innerW * i) / (closes.length - 1))
  const yOf = (v) => padTop + ((max - v) / span) * innerH
  for (let i = 0; i < closes.length; i++) {
    points.push({ x: xOf(i), y: yOf(closes[i]), price: closes[i], date: dates[i] })
  }
  const buyMap = {}
  for (const b of trend.buys || []) {
    buyMap[b.date] = b
  }
  points.forEach(p => { if (buyMap[p.date]) p.buy = buyMap[p.date] })

  const linePath = points.map((p, i) => `${i === 0 ? 'M' : 'L'}${p.x.toFixed(2)},${p.y.toFixed(2)}`).join(' ')
  const areaPath = linePath + ` L${points[points.length - 1].x.toFixed(2)},${h - padBottom} L${points[0].x.toFixed(2)},${h - padBottom} Z`

  const grid = []
  for (let i = 0; i <= 4; i++) {
    const v = min + (span * i) / 4
    grid.push({ y: yOf(v), label: v.toFixed(0) })
  }
  const labelCount = Math.min(6, dates.length)
  const xLabels = []
  for (let i = 0; i < labelCount; i++) {
    const idx = labelCount === 1 ? 0 : Math.round(((dates.length - 1) * i) / (labelCount - 1))
    xLabels.push({ x: points[idx].x, text: (dates[idx] || '').slice(5) })
  }
  const buyDots = points.filter(p => p.buy).map((p, i) => ({ ...p, key: 'b' + i + p.date }))
  const last = points.length ? points[points.length - 1] : null
  return { w, h, padLeft, padRight, padTop, padBottom, points, grid, xLabels, linePath, areaPath, buyDots, last }
})

const hoverPoint = computed(() => {
  if (hoverIndex.value < 0 || !chart.value.points.length) return null
  return chart.value.points[hoverIndex.value] || null
})

function onChartMove(e) {
  const rect = e.currentTarget.getBoundingClientRect()
  const ratio = (e.clientX - rect.left) / rect.width
  const x = ratio * chart.value.w
  const points = chart.value.points
  if (!points.length) return
  let best = 0
  let bestDist = Infinity
  for (let i = 0; i < points.length; i++) {
    const d = Math.abs(points[i].x - x)
    if (d < bestDist) {
      bestDist = d
      best = i
    }
  }
  hoverIndex.value = best
}

async function load() {
  loading.value = true
  try {
    const res = await goldApi.overview()
    data.value = res.data
    if (res.data?.setting) {
      applySetting(res.data.setting)
    }
  } catch (e) {
    data.value = null
  } finally {
    loading.value = false
  }
}

function applySetting(s) {
  settingForm.value = {
    buyMode: s.buyMode || 'GRAM',
    gramAmount: Number(s.gramAmount ?? 0.05),
    unitAmount: Number(s.unitAmount ?? 50),
    dailyAmount: Number(s.dailyAmount ?? 50),
    startDate: s.startDate || '',
    expectedAnnualRatePct: Number(s.expectedAnnualRate ?? 0.08) * 100,
    horizonDays: Number(s.horizonDays ?? 365),
    initialCapital: Number(s.initialCapital ?? 0),
    feeRatePct: Number(s.feeRate ?? 0) * 100,
    autoDeposit: s.autoDeposit !== false
  }
}

async function sync() {
  syncing.value = true
  try {
    const res = await goldApi.sync()
    const r = res.data || {}
    ElMessage.success(`行情同步完成：新增 ${r.inserted || 0} 条，更新 ${r.updated || 0} 条`)
    await load()
  } finally {
    syncing.value = false
  }
}

async function chooseMode(mode) {
  try {
    await goldApi.saveSetting({ ...baseSettingPayload(), buyMode: mode })
    ElMessage.success(mode === 'GRAM' ? '已切换为按克数买入' : '已切换为按份数买入')
    await load()
  } catch (e) {
    // 错误信息已由拦截器提示
  }
}

async function buyToday(mode) {
  try {
    await ElMessageBox.confirm(
      mode === 'GRAM'
        ? `按当前设置买入 ${settingForm.value.gramAmount} 克，并追加今日投入，是否继续？`
        : `按当前设置买入 1 份（${settingForm.value.unitAmount} 元），并追加今日投入，是否继续？`,
      '今日买入',
      { confirmButtonText: '确认买入', cancelButtonText: '取消', type: 'warning' }
    )
  } catch (e) {
    return
  }
  buying.value = true
  try {
    await goldApi.buy(mode)
    ElMessage.success('已记录今日买入并重算收益')
    await load()
  } finally {
    buying.value = false
  }
}

function openAddFlow() {
  flowForm.value = { id: null, flowDate: today.value.date || '', amount: 50, memo: '' }
  flowDialog.value = true
}

function openEditFlow(row) {
  flowForm.value = { id: row.id, flowDate: row.flowDate, amount: Number(row.amount), memo: row.memo || '' }
  flowDialog.value = true
}

async function saveFlow() {
  if (!flowForm.value.flowDate) {
    ElMessage.warning('请选择日期')
    return
  }
  saving.value = true
  try {
    const payload = { flowDate: flowForm.value.flowDate, amount: flowForm.value.amount, memo: flowForm.value.memo }
    if (flowForm.value.id) {
      await goldApi.updateFlow(flowForm.value.id, payload)
    } else {
      await goldApi.addFlow(payload)
    }
    flowDialog.value = false
    ElMessage.success('已保存，收益已重算')
    await load()
  } finally {
    saving.value = false
  }
}

async function clearFlow(row) {
  try {
    await ElMessageBox.confirm(`将 ${row.flowDate} 的投入置为 0（当日不投入），收益会自动重算，是否继续？`, '置 0', {
      confirmButtonText: '确认', cancelButtonText: '取消', type: 'warning'
    })
  } catch (e) {
    return
  }
  await goldApi.clearFlow(row.id)
  ElMessage.success('已置 0 并重算')
  await load()
}

function baseSettingPayload() {
  return {
    buyMode: settingForm.value.buyMode,
    gramAmount: settingForm.value.gramAmount,
    unitAmount: settingForm.value.unitAmount,
    dailyAmount: settingForm.value.dailyAmount,
    startDate: settingForm.value.startDate,
    expectedAnnualRate: Number(settingForm.value.expectedAnnualRatePct) / 100,
    horizonDays: settingForm.value.horizonDays,
    initialCapital: settingForm.value.initialCapital,
    feeRate: Number(settingForm.value.feeRatePct) / 100,
    autoDeposit: settingForm.value.autoDeposit
  }
}

function openSetting() {
  const s = data.value?.setting
  if (s) {
    applySetting(s)
  }
  settingDialog.value = true
}

async function saveSetting() {
  savingSetting.value = true
  try {
    await goldApi.saveSetting(baseSettingPayload())
    settingDialog.value = false
    ElMessage.success('设置已保存，收益已重算')
    await load()
  } finally {
    savingSetting.value = false
  }
}

onMounted(load)
</script>

<style scoped>
.gold-page {
  max-width: 1180px;
  margin: 0 auto;
  padding: 24px 20px 48px;
  color: var(--ink);
}
.gold-head {
  display: flex;
  align-items: flex-end;
  gap: 24px;
  flex-wrap: wrap;
  margin-bottom: 18px;
}
.head-title h2 {
  margin: 0 0 6px;
  font-family: var(--serif);
  font-size: 26px;
  letter-spacing: 1px;
}
.head-title p {
  margin: 0;
  color: var(--ink-soft);
  font-size: 13px;
}
.quote {
  display: flex;
  align-items: baseline;
  gap: 8px;
  margin-left: auto;
}
.quote-label { color: var(--ink-soft); font-size: 13px; }
.quote-price {
  font-family: var(--serif);
  font-size: 32px;
  font-weight: 700;
  color: var(--gold);
  line-height: 1;
}
.quote-unit { color: var(--ink-soft); font-size: 13px; }
.quote-time { color: var(--ink-faint); font-size: 12px; margin-left: 6px; }
.stale-tag {
  font-size: 11px;
  color: var(--accent);
  background: var(--accent-soft);
  border-radius: 4px;
  padding: 2px 6px;
}
.head-actions { display: flex; gap: 10px; }

.stat-grid {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 14px;
  margin-bottom: 16px;
}
.stat-card {
  background: var(--paper-card);
  border: 1px solid var(--line);
  border-radius: 14px;
  padding: 16px 18px;
  box-shadow: 0 6px 18px rgba(120, 96, 60, 0.05);
}
.stat-card.actual { border-left: 3px solid var(--accent); }
.stat-card.expected { border-left: 3px solid var(--gold); }
.stat-label {
  font-size: 13px;
  color: var(--ink-soft);
  display: flex;
  align-items: center;
  gap: 6px;
}
.mini-tag {
  font-size: 11px;
  color: var(--gold);
  background: rgba(185, 138, 62, 0.12);
  padding: 1px 6px;
  border-radius: 4px;
}
.stat-value {
  font-family: var(--serif);
  font-size: 26px;
  font-weight: 700;
  margin: 8px 0 6px;
  letter-spacing: 0.5px;
}
.stat-value small { font-size: 13px; font-weight: 400; color: var(--ink-soft); margin-left: 3px; }
.stat-hint { font-size: 12px; color: var(--ink-soft); }
.stat-hint b { font-weight: 600; }
.up { color: #b3574d; }
.down { color: #4e8d7c; }
.flat { color: var(--ink-soft); }

.panel {
  background: var(--paper-card);
  border: 1px solid var(--line);
  border-radius: 16px;
  padding: 18px 20px 20px;
  margin-bottom: 16px;
  box-shadow: 0 8px 24px rgba(120, 96, 60, 0.05);
}
.panel-head {
  display: flex;
  justify-content: space-between;
  align-items: flex-start;
  gap: 16px;
  margin-bottom: 14px;
}
.panel-head h3 {
  margin: 0 0 4px;
  font-family: var(--serif);
  font-size: 18px;
}
.panel-head p { margin: 0; font-size: 12px; color: var(--ink-soft); }
.legend { display: flex; gap: 14px; font-size: 12px; color: var(--ink-soft); align-items: center; }
.legend .dot {
  display: inline-block;
  width: 8px;
  height: 8px;
  border-radius: 50%;
  margin-right: 5px;
  vertical-align: middle;
}
.line-dot { background: var(--gold); }
.buy-dot { background: var(--accent); }

.chart-panel { position: relative; }
.chart-wrap { position: relative; width: 100%; height: 340px; }
.chart-wrap svg { width: 100%; height: 100%; display: block; overflow: visible; }
.grid-line { stroke: var(--line); stroke-width: 1; stroke-dasharray: 3 5; }
.axis-text { fill: var(--ink-faint); font-size: 11px; }
.price-line { fill: none; stroke: var(--gold); stroke-width: 2; stroke-linejoin: round; }
.buy-point { fill: var(--accent); stroke: var(--paper-card); stroke-width: 1.5; }
.last-point { fill: var(--gold); stroke: var(--paper-card); stroke-width: 2; }
.cursor-line { stroke: var(--ink-faint); stroke-width: 1; stroke-dasharray: 3 3; }
.cursor-point { fill: var(--paper-card); stroke: var(--gold); stroke-width: 2; }
.chart-tip {
  position: absolute;
  transform: translate(-50%, -115%);
  background: rgba(67, 57, 46, 0.94);
  color: #fff;
  border-radius: 8px;
  padding: 8px 10px;
  font-size: 12px;
  pointer-events: none;
  white-space: nowrap;
  box-shadow: 0 6px 16px rgba(0, 0, 0, 0.18);
}
.tip-date { color: rgba(255, 255, 255, 0.72); margin-bottom: 2px; }
.tip-price { font-size: 14px; font-weight: 600; }
.tip-buy { color: #f0c987; margin-top: 2px; }

.mode-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 14px;
}
.mode-card {
  border: 1px solid var(--line);
  border-radius: 14px;
  padding: 16px;
  background: var(--paper-warm);
  transition: border-color 0.2s, box-shadow 0.2s;
}
.mode-card.active {
  border-color: var(--gold);
  box-shadow: 0 0 0 1px rgba(185, 138, 62, 0.25);
  background: #fbf5e9;
}
.mode-head { display: flex; align-items: center; gap: 8px; }
.mode-name { font-weight: 600; }
.mode-badge {
  font-size: 11px;
  padding: 2px 8px;
  border-radius: 999px;
  color: #fff;
}
.mode-badge.gram { background: var(--accent); }
.mode-badge.unit { background: var(--gold); }
.mode-metrics {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 10px 12px;
  margin: 14px 0 12px;
}
.metric {
  display: flex;
  flex-direction: column;
  gap: 3px;
  padding: 8px 10px;
  background: var(--paper-card);
  border-radius: 9px;
  border: 1px solid var(--line);
}
.metric span { font-size: 12px; color: var(--ink-soft); }
.metric strong { font-size: 16px; font-family: var(--serif); }
.metric strong small { font-size: 11px; font-weight: 400; color: var(--ink-soft); }
.mode-foot {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 10px;
  flex-wrap: wrap;
  border-top: 1px dashed var(--line);
  padding-top: 10px;
  font-size: 13px;
}
.mode-foot b { font-family: var(--serif); }

.state-box {
  background: var(--paper-card);
  border: 1px dashed var(--line);
  border-radius: 14px;
  padding: 48px 20px;
  text-align: center;
  color: var(--ink-soft);
}

@media (max-width: 900px) {
  .stat-grid { grid-template-columns: repeat(2, minmax(0, 1fr)); }
  .mode-grid { grid-template-columns: 1fr; }
  .quote { margin-left: 0; }
}
@media (max-width: 560px) {
  .stat-grid { grid-template-columns: 1fr; }
  .gold-page { padding: 16px 12px 36px; }
}
</style>
