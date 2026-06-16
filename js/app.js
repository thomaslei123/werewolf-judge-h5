const roleOptions = ['未分配', '普通狼', '白狼王', '预言家', '守护', '猎人', '女巫', '骑士', '平民']
const seerResults = ['未记录', '好人', '狼人']
const knightResults = ['未触发', '对方是狼：目标倒下，进黑夜', '对方是好人：骑士倒下，游戏继续']
const speechOptions = [
  { label: '30秒', value: 30 },
  { label: '45秒', value: 45 },
  { label: '1分钟', value: 60 },
  { label: '1分半', value: 90 }
]
const defaultRoundCount = 8
const musicOptions = [
  { label: '狼人杀音乐包·非恐怖版', file: 'night_pack_calm.mp3', volume: 1.0 }
]
const roleTips = [
  { name: '普通狼', camp: 'wolf', text: '夜晚和狼队商量刀一名玩家；白天隐藏身份带节奏。' },
  { name: '白狼王', camp: 'wolf', text: '白天可自爆带走任意一人，立即进黑夜（被带走者不能开枪）。' },
  { name: '预言家', camp: 'god', text: '每晚查验一人，结果只显示"好人/狼人"。' },
  { name: '守护', camp: 'god', text: '每晚守一人免被狼刀；不能连续两晚守同一人。本局：守与女巫同救一人 → 该玩家死亡。' },
  { name: '女巫', camp: 'god', text: '全局共 1 瓶解药、1 瓶毒药；同一晚不能同时用；用完即止。' },
  { name: '猎人', camp: 'god', text: '正常死亡时可开枪带走一人；被毒/被白狼王带走时不能开枪。' },
  { name: '骑士', camp: 'god', text: '白天可挑战一人：对方是狼 → 对方倒、进黑夜；对方是好人 → 骑士倒、游戏继续。' },
  { name: '平民', camp: 'villager', text: '无技能，靠发言投票找狼。' }
]
const DEFAULT_GODS = ['预言家', '女巫', '守护', '猎人', '骑士']
const ALL_GODS = ['预言家', '女巫', '守护', '猎人', '骑士']
const DEFAULT_WOLF_COUNT = 5
const DEFAULT_VILLAGER_COUNT = 5
const MIN_TOTAL = 6
const MAX_TOTAL = 20

const playerPickerFields = {
  wolfKill: '狼刀',
  guard: '守护',
  save: '女巫救',
  poison: '女巫毒',
  seer: '预言家查验',
  vote: '白天放逐',
  whiteWolf: '白狼王',
  whiteTarget: '自爆带走',
  knight: '骑士',
  knightTarget: '挑战目标',
  hunterTarget: '猎人开枪带走'
}

function blankRound(n) {
  return {
    n,
    wolfKill: '',
    guard: '',
    save: '',
    poison: '',
    seer: '',
    seerResult: '',
    vote: '',
    whiteWolf: '',
    whiteTarget: '',
    knight: '',
    knightTarget: '',
    knightResult: '',
    hunter: '',
    hunterTarget: '',
    next: '',
    notes: ''
  }
}

function defaultGameName() {
  const d = new Date()
  const pad = n => String(n).padStart(2, '0')
  return `团建 ${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}`
}

function defaultConfig() {
  return {
    wolfCount: DEFAULT_WOLF_COUNT,
    hasWhiteWolf: true,
    gods: DEFAULT_GODS.slice(),
    villagerCount: DEFAULT_VILLAGER_COUNT
  }
}

function configTotal(cfg) {
  return cfg.wolfCount + cfg.gods.length + cfg.villagerCount
}

function makePlayer(id) {
  return { id, name: `${id}号`, role: '未分配', alive: true, active: true }
}

function freshGame() {
  const config = defaultConfig()
  const total = configTotal(config)
  return {
    name: defaultGameName(),
    createdAt: formatTime(),
    savedAt: '',
    historyId: '',
    scored: false,
    guideShown: false,
    activeRound: 0,
    config,
    players: Array.from({ length: total }, (_, i) => makePlayer(i + 1)),
    rounds: Array.from({ length: defaultRoundCount }, (_, i) => blankRound(i + 1))
  }
}

function formatTime() {
  const d = new Date()
  const pad = n => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}`
}

function camp(role) {
  if (!role || role === '未分配') return 'unset'
  if (role.includes('狼')) return 'wolf'
  if (ALL_GODS.indexOf(role) >= 0) return 'god'
  return 'villager'
}

// 选号弹窗排序：狼→神→民→未分配，组内按号升序（已分配的上移，未选的下移）
const CAMP_ORDER = { wolf: 0, god: 1, villager: 2, unset: 3, placeholder: 4 }
function sortPickerGrid(grid) {
  return grid.slice().sort((a, b) => {
    const ca = CAMP_ORDER[a.camp] === undefined ? 9 : CAMP_ORDER[a.camp]
    const cb = CAMP_ORDER[b.camp] === undefined ? 9 : CAMP_ORDER[b.camp]
    if (ca !== cb) return ca - cb
    return Number(a.id) - Number(b.id)
  })
}

// 按阵营分行：狼→神→民→未分配。
// 已分配阵营（狼/神/民）每排最多 5 个 → 通常各占一排；
// 未分配的待选号每排 3 个 → 格子更大，手指好按。每行格子等分撑满整行。
function pickerRowSize(camp) {
  return (camp === 'unset' || camp === 'placeholder' || camp === 'other') ? 3 : 5
}
function groupPickerGrid(grid) {
  const order = ['wolf', 'god', 'villager', 'unset', 'placeholder']
  const known = { wolf: 1, god: 1, villager: 1, unset: 1, placeholder: 1 }
  const rows = []
  const pushCamp = (camp, cells) => {
    const size = pickerRowSize(camp)
    for (let i = 0; i < cells.length; i += size) {
      rows.push({ key: `${camp}_${i}`, camp, cells: cells.slice(i, i + size) })
    }
  }
  order.forEach(c => {
    const cells = grid.filter(cell => cell.camp === c)
    if (cells.length) pushCamp(c, cells)
  })
  const rest = grid.filter(cell => !known[cell.camp])
  if (rest.length) pushCamp('other', rest)
  return rows
}

// 重置开新局时保留当前人数配置（狼/神/民），只清身份与轮次
function freshGameWithConfig(config) {
  const cfg = {
    wolfCount: config.wolfCount,
    hasWhiteWolf: config.hasWhiteWolf,
    gods: config.gods.slice(),
    villagerCount: config.villagerCount
  }
  const total = configTotal(cfg)
  return {
    name: defaultGameName(),
    createdAt: formatTime(),
    savedAt: '',
    historyId: '',
    scored: false,
    guideShown: true,
    activeRound: 0,
    config: cfg,
    players: Array.from({ length: total }, (_, i) => makePlayer(i + 1)),
    rounds: Array.from({ length: defaultRoundCount }, (_, i) => blankRound(i + 1))
  }
}

Page({
  data: {
    game: freshGame(),
    roleOptions,
    roleTips,
    allGods: ALL_GODS,
    roundNames: [],
    activeRoundIndex: 0,
    activeRoundName: '第1轮',
    currentRound: {},
    seerResults,
    knightResults,
    warnings: [],
    hasWarnings: false,
    deathText: '暂无',
    aliveCount: 15,
    activeCount: 15,
    totalCount: 15,
    roundColumns: [],
    godSelections: [],
    godRoleButtons: [],
    wolfActionCells: [],
    blankActionCells: [],
    currentNightDeathText: '—',
    currentDayDeathText: '—',
    configOpen: false,
    speakerRoll: { running: false, current: '', winner: '', direction: '', directionLabel: '' },
    wolfGroup: [],
    godGroup: [],
    villagerGroup: [],
    unassignedGroup: [],
    history: [],
    hasHistory: false,
    speechOptions: speechOptions.map(item => item.label),
    speechDurationIndex: 0,
    speechDurationLabel: '30秒',
    speechLeft: 30,
    speechLeftText: '00:30',
    speechRunning: false,
    speechLoop: false,
    speechLoopText: '循环：关',
    musicOptions: musicOptions.map(item => item.label),
    musicIndex: 0,
    musicLabel: musicOptions[0].label,
    nightMusicPlaying: false,
    winText: '未分胜负',
    winClass: 'neutral',
    campCountText: '狼5｜神5｜民5',
    witchSaveUsedRound: -1,
    witchPoisonUsedRound: -1,
    witchSaveLabel: '剩 1/1',
    witchPoisonLabel: '剩 1/1',
    pickerOpen: false,
    pickerMode: 'round',
    pickerField: '',
    pickerTitle: '',
    pickerGrid: [],
    pickerGroups: [],
    pickerSlotRole: '',
    pickerSelectedIds: [],
    pickerLimit: 0,
    rulesExpanded: false,
    historyExpanded: false,
    speakerModalShow: false,
    scoresExpanded: false,
    gameOverShow: false,
    gameOverText: '',
    gameOverClass: 'neutral',
    quickSetSelected: [],
    quickSetMarks: {},
    quickSetSelectedText: '未选号',
    quickSetCollapsed: true,
    unsetCount: 15,
    scoresList: [],
    scoresEmpty: true,
    showWelcomeGuide: false,
    phaseToastShow: false,
    phaseToastTitle: '',
    phaseToastDeaths: '',
    phaseToastSub: '',
    speechModalShow: false,
    currentPhase: 'night',
    manualRows: []
  },

  onLoad() {
    this.lastWinClass = null
    // 冷启动（小程序被杀后重开）→ 一律回到默认 15 人新局；
    // 局中只是切后台/锁屏不会触发 onLoad，对局仍保留。
    const game = freshGame()
    wx.setStorageSync('ww_current_game', game)
    this.setData({ game, showWelcomeGuide: !game.guideShown }, () => this.refreshAll())
  },

  onShow() {
    if (this.data.game && !this.data.game.guideShown && !this.data.showWelcomeGuide) {
      this.setData({ showWelcomeGuide: true })
    }
  },

  // 转发给好友（点右上角「···」→ 转发，或页面内 open-type="share" 按钮）
  onShareAppMessage() {
    return {
      title: '狼人杀法官记录 · 团建开局',
      path: 'pages/index/index'
    }
  },

  // 分享到朋友圈
  onShareTimeline() {
    return {
      title: '狼人杀法官记录'
    }
  },

  onUnload() {
    this.stopSpeechTimer()
    if (this.speakerTimer) { clearTimeout(this.speakerTimer); this.speakerTimer = null }
    if (this.nightAudio) this.nightAudio.destroy()
    if (this.alertAudio) this.alertAudio.destroy()
  },

  openWelcomeGuide() {
    this.setData({ showWelcomeGuide: true })
  },

  noop() {},

  normalizeGame(game) {
    if (!game.config) game.config = defaultConfig()
    if (typeof game.config.wolfCount !== 'number') game.config.wolfCount = DEFAULT_WOLF_COUNT
    if (typeof game.config.villagerCount !== 'number') game.config.villagerCount = DEFAULT_VILLAGER_COUNT
    if (typeof game.config.hasWhiteWolf !== 'boolean') game.config.hasWhiteWolf = true
    if (!Array.isArray(game.config.gods)) game.config.gods = DEFAULT_GODS.slice()
    if (!Array.isArray(game.rounds)) game.rounds = []
    while (game.rounds.length < defaultRoundCount) {
      game.rounds.push(blankRound(game.rounds.length + 1))
    }
    if (!Array.isArray(game.players)) game.players = []
    const total = configTotal(game.config)
    while (game.players.length < total) {
      game.players.push(makePlayer(game.players.length + 1))
    }
    while (game.players.length > total) {
      game.players.pop()
    }
    game.players = game.players.map((p, i) => ({
      id: i + 1,
      name: p.name || `${i + 1}号`,
      role: p.role || '未分配',
      alive: p.alive !== false,
      active: p.active !== false
    }))
    if (typeof game.activeRound !== 'number') game.activeRound = 0
    return game
  },

  displayPlayer(id) {
    if (!id) return '未选'
    const player = this.data.game.players.find(item => String(item.id) === String(id))
    return player ? this.playerLabel(player) : '未选'
  },

  playerLabel(player) {
    const defaultName = `${player.id}号`
    const name = player.name && player.name !== defaultName ? ` ${player.name}` : ''
    return `${player.id}号${name}${player.active === false ? '（停用）' : ''}${player.alive ? '' : '（死）'}`
  },

  onGameNameInput(event) {
    const game = this.data.game
    game.name = event.detail.value
    this.setData({ game })
  },

  switchPhase(event) {
    const phase = event.currentTarget.dataset.phase
    this.setData({ currentPhase: phase })
  },

  onRoundChange(event) {
    const game = this.data.game
    game.activeRound = Number(event.detail.value)
    this.setData({ game }, () => this.refreshAll(false))
  },

  selectRound(event) {
    const game = this.data.game
    const idx = Number(event.currentTarget.dataset.idx)
    const phase = event.currentTarget.dataset.phase || 'night'
    if (idx >= 0 && idx < game.rounds.length) {
      game.activeRound = idx
      this.setData({ game, currentPhase: phase }, () => this.refreshAll(false))
    }
  },

  onPlayerNameInput(event) {
    const id = Number(event.currentTarget.dataset.id)
    const game = this.data.game
    const player = game.players.find(item => item.id === id)
    if (!player) return
    player.name = event.detail.value
    this.setData({ game }, () => this.refreshAll(false))
  },

  onAliveChange(event) {
    const id = Number(event.currentTarget.dataset.id)
    const game = this.data.game
    const player = game.players.find(item => item.id === id)
    if (!player) return
    player.alive = event.detail.value
    this.setData({ game }, () => this.refreshAll(false))
  },

  toggleAlive(event) {
    const id = Number(event.currentTarget.dataset.id)
    const game = this.data.game
    const player = game.players.find(item => item.id === id)
    if (!player || !player.active) return
    if (player.alive) {
      wx.showToast({ title: `${id}号 存活中`, icon: 'none', duration: 1000 })
      return
    }
    const idStr = String(id)
    const causes = []
    game.rounds.forEach((r, i) => {
      if (r.wolfKill === idStr && r.wolfKill !== r.save && r.wolfKill !== r.guard) {
        causes.push({ round: i, field: 'wolfKill', phase: 'night', label: `第${i + 1}轮·狼刀` })
      }
      if (r.poison === idStr) {
        causes.push({ round: i, field: 'poison', phase: 'night', label: `第${i + 1}轮·女巫毒` })
      }
      if (r.guard === idStr && r.save === idStr) {
        causes.push({ round: i, field: 'guard', phase: 'night', label: `第${i + 1}轮·守+救同人` })
      }
      if (r.vote === idStr) {
        causes.push({ round: i, field: 'vote', phase: 'day', label: `第${i + 1}轮·放逐` })
      }
      if (r.whiteWolf && r.whiteTarget === idStr) {
        causes.push({ round: i, field: 'whiteTarget', phase: 'day', label: `第${i + 1}轮·白狼带走` })
      }
      if (r.whiteWolf && r.whiteTarget && r.whiteWolf === idStr && !this.whiteWolfDownedByKnight(r)) {
        causes.push({ round: i, field: 'whiteTarget', phase: 'day', label: `第${i + 1}轮·白狼王自爆` })
      }
      if (r.knight && r.knightTarget === idStr && r.knightResult === 'wolf') {
        causes.push({ round: i, field: 'knightTarget', phase: 'day', label: `第${i + 1}轮·骑士挑落（狼）` })
      }
      if (r.knight === idStr && r.knightResult === 'good') {
        causes.push({ round: i, field: 'knightTarget', phase: 'day', label: `第${i + 1}轮·骑士挑错（好人）` })
      }
      if (r.hunter && r.hunterTarget === idStr) {
        causes.push({ round: i, field: 'hunterTarget', phase: 'day', label: `第${i + 1}轮·猎人开枪` })
      }
    })
    if (causes.length === 0) {
      wx.showToast({ title: '无死亡操作可改', icon: 'none', duration: 1200 })
      return
    }
    const openCause = c => {
      game.activeRound = c.round
      this.setData({ game, currentPhase: c.phase }, () => {
        this.openPlayerPicker({ currentTarget: { dataset: { field: c.field } } })
      })
    }
    if (causes.length === 1) {
      openCause(causes[0])
      return
    }
    wx.showActionSheet({
      itemList: causes.map(c => c.label + ' → 重选'),
      success: res => openCause(causes[res.tapIndex])
    })
  },

  onRoundTextPick(event) {
    const key = event.currentTarget.dataset.key
    const index = Number(event.detail.value)
    const game = this.data.game
    const round = game.rounds[game.activeRound]
    if (key === 'seerResult') {
      round[key] = index === 0 ? '' : seerResults[index]
    } else if (key === 'knightResult') {
      round[key] = index === 0 ? '' : (index === 1 ? 'wolf' : 'good')
    }
    this.setData({ game }, () => this.refreshAll(false))
  },

  onRoundInput(event) {
    const key = event.currentTarget.dataset.key
    const game = this.data.game
    const round = game.rounds[game.activeRound]
    round[key] = event.detail.value
    this.setData({ game }, () => this.refreshAll(false))
  },

  findWitchUsedRound(key) {
    const rounds = this.data.game.rounds
    for (let i = 0; i < rounds.length; i++) {
      if (rounds[i][key]) return i
    }
    return -1
  },

  openPlayerPicker(event) {
    const field = event.currentTarget.dataset.field
    const title = playerPickerFields[field] || ''
    const game = this.data.game
    const round = game.rounds[game.activeRound]
    if (field === 'save') {
      const used = this.findWitchUsedRound('save')
      if (used >= 0 && used !== game.activeRound) {
        wx.showToast({ title: `解药已在第${used + 1}轮使用`, icon: 'none', duration: 1800 })
        return
      }
      if (round.poison) {
        wx.showToast({ title: '本轮已用毒药，同晚只能用一瓶', icon: 'none', duration: 1800 })
        return
      }
    } else if (field === 'poison') {
      const used = this.findWitchUsedRound('poison')
      if (used >= 0 && used !== game.activeRound) {
        wx.showToast({ title: `毒药已在第${used + 1}轮使用`, icon: 'none', duration: 1800 })
        return
      }
      if (round.save) {
        wx.showToast({ title: '本轮已用解药，同晚只能用一瓶', icon: 'none', duration: 1800 })
        return
      }
    } else if (field === 'hunterTarget') {
      if (this.isHunterPoisoned(round)) {
        wx.vibrateShort()
        wx.showToast({ title: '猎人被毒，不能开枪', icon: 'none', duration: 1500 })
        return
      }
      if (this.hunterTakenByWhiteWolf(round)) {
        wx.vibrateShort()
        wx.showToast({ title: '猎人被白狼王带走，不能开枪', icon: 'none', duration: 1800 })
        return
      }
    } else if (field === 'whiteTarget') {
      if (this.whiteWolfDownedByKnight(round)) {
        wx.vibrateShort()
        wx.showToast({ title: '白狼王已被骑士挑落，无法自爆', icon: 'none', duration: 1800 })
        return
      }
    } else if (field === 'knightTarget') {
      if (this.knightTakenByWhiteWolf(round)) {
        wx.vibrateShort()
        wx.showToast({ title: '骑士已被白狼王带走，无法挑战', icon: 'none', duration: 1800 })
        return
      }
    }
    const currentId = round[field]
    // 夜间技能与狼刀同时结算：选夜间目标（狼刀/守护/女巫救毒/预言家）时，本轮被刀/将死的号不算"已死"，
    // 守卫/女巫正是要守/救被刀的人。夜间字段只把【此前各轮】已出局的号置灰（不看 p.alive，因为 p.alive
    // 已含本轮死亡）；白天字段才把本轮夜间结算 + p.alive 一起计入。
    const nightFields = ['wolfKill', 'guard', 'save', 'poison', 'seer']
    const isNightField = nightFields.indexOf(field) >= 0
    const deadBefore = this.deadBeforeRound(game.activeRound)
    const pendingDeaths = isNightField ? [] : this.computeDeaths(round).map(String)
    const currentIdStr = String(currentId || '')
    // 守护/女巫救等夜间面板里，把今晚被狼刀的号动态标出「中刀」，判官一眼知道守/救谁有意义。
    // 若该号本轮已被守或被救（不会真死），标记换成「已护」提示。
    const knifedId = isNightField ? String(round.wolfKill || '') : ''
    const knifeSaved = !!knifedId && (knifedId === String(round.guard || '') || knifedId === String(round.save || ''))
    const pickerGrid = game.players.map(p => {
      const defaultName = `${p.id}号`
      const nameLabel = p.name && p.name !== defaultName ? p.name : ''
      const isDead = isNightField
        ? deadBefore.has(String(p.id))
        : (!p.alive || (pendingDeaths.indexOf(String(p.id)) >= 0 && String(p.id) !== currentIdStr))
      const knifed = !!knifedId && String(p.id) === knifedId && !isDead
      return {
        id: p.id,
        role: p.role,
        nameLabel,
        camp: camp(p.role),
        alive: !isDead,
        knifed,
        dangerLabel: knifed ? (knifeSaved ? '已护' : '中刀') : '',
        active: p.active !== false,
        selected: String(p.id) === currentIdStr
      }
    })
    const sortedGrid = sortPickerGrid(pickerGrid)
    this.setData({
      pickerOpen: true,
      pickerMode: 'round',
      pickerField: field,
      pickerTitle: title,
      pickerGrid: sortedGrid,
      pickerGroups: groupPickerGrid(sortedGrid)
    })
  },

  openSlotPicker(event) {
    const slotRole = event.currentTarget.dataset.role
    const slotIndex = Number(event.currentTarget.dataset.idx)
    const game = this.data.game
    const players = game.players
    const limit = this.roleLimit(slotRole)
    const isMulti = (slotRole === '普通狼' || slotRole === '平民') && limit > 1
    if (isMulti) {
      const holderIds = players.filter(p => p.role === slotRole).map(p => String(p.id))
      const pickerGrid = players.map(p => ({
        id: p.id,
        role: p.role,
        nameLabel: p.name && p.name !== `${p.id}号` ? p.name : '',
        camp: camp(p.role),
        alive: p.active !== false,
        active: p.active !== false,
        selected: holderIds.indexOf(String(p.id)) >= 0
      }))
      const sortedMulti = sortPickerGrid(pickerGrid)
      this.setData({
        pickerOpen: true,
        pickerMode: 'slotMulti',
        pickerField: '',
        pickerTitle: `${slotRole} · 已选 ${holderIds.length}/${limit}`,
        pickerSlotRole: slotRole,
        pickerSelectedIds: holderIds,
        pickerLimit: limit,
        pickerGrid: sortedMulti,
        pickerGroups: groupPickerGrid(sortedMulti)
      })
      return
    }
    const currentHolders = players.filter(p => p.role === slotRole)
    const currentHolder = currentHolders[slotIndex] || null
    const currentId = currentHolder ? String(currentHolder.id) : ''
    const pickerGrid = players.map(p => ({
      id: p.id,
      role: p.role,
      nameLabel: p.name && p.name !== `${p.id}号` ? p.name : '',
      camp: camp(p.role),
      alive: p.active !== false,
      active: p.active !== false,
      selected: String(p.id) === currentId
    }))
    const sortedSlot = sortPickerGrid(pickerGrid)
    this.setData({
      pickerOpen: true,
      pickerMode: 'slot',
      pickerField: '',
      pickerTitle: `${slotRole} = 几号？`,
      pickerSlotRole: slotRole,
      pickerGrid: sortedSlot,
      pickerGroups: groupPickerGrid(sortedSlot)
    })
  },

  confirmSlotMulti() {
    const game = this.data.game
    const slotRole = this.data.pickerSlotRole
    const selectedIds = (this.data.pickerSelectedIds || []).map(s => Number(s))
    game.players.forEach(p => {
      if (p.role === slotRole && selectedIds.indexOf(p.id) < 0) p.role = '未分配'
    })
    selectedIds.forEach(id => {
      const p = game.players.find(item => item.id === id)
      if (!p) return
      if (p.role !== slotRole) {
        if (slotRole === '普通狼' || slotRole === '平民') p.role = slotRole
        else p.role = slotRole
      }
    })
    this.setData({ game, pickerOpen: false }, () => this.refreshAll())
  },

  clearSlotMulti() {
    const game = this.data.game
    const slotRole = this.data.pickerSlotRole
    game.players.forEach(p => { if (p.role === slotRole) p.role = '未分配' })
    this.setData({ game, pickerOpen: false }, () => this.refreshAll())
  },

  confirmPlayerPick(event) {
    const id = String(event.currentTarget.dataset.id)
    const mode = this.data.pickerMode
    const game = this.data.game
    if (mode === 'slotMulti') {
      const selected = [...(this.data.pickerSelectedIds || [])]
      const idx = selected.indexOf(id)
      if (idx >= 0) {
        selected.splice(idx, 1)
      } else {
        if (selected.length >= this.data.pickerLimit) {
          wx.vibrateShort()
          wx.showToast({ title: `已达 ${this.data.pickerLimit} 人上限`, icon: 'none', duration: 1200 })
          return
        }
        selected.push(id)
      }
      const pickerGrid = this.data.pickerGrid.map(cell => ({
        ...cell,
        selected: selected.indexOf(String(cell.id)) >= 0
      }))
      this.setData({
        pickerSelectedIds: selected,
        pickerGrid,
        pickerGroups: groupPickerGrid(pickerGrid),
        pickerTitle: `${this.data.pickerSlotRole} · 已选 ${selected.length}/${this.data.pickerLimit}`
      })
      return
    }
    if (mode === 'slot') {
      const slotRole = this.data.pickerSlotRole
      const limit = this.roleLimit(slotRole)
      const targetPlayer = game.players.find(p => String(p.id) === id)
      if (!targetPlayer) return
      const sameRoleHolders = game.players.filter(p => p.role === slotRole && p.id !== targetPlayer.id)
      if (limit === 1 && sameRoleHolders.length) {
        sameRoleHolders[0].role = '未分配'
      } else if (limit > 1 && sameRoleHolders.length >= limit) {
        wx.vibrateShort()
        wx.showToast({ title: `${slotRole}最多${limit}人`, icon: 'none' })
        return
      }
      targetPlayer.role = slotRole
      this.setData({ game, pickerOpen: false }, () => this.refreshAll())
      return
    }
    const round = game.rounds[game.activeRound]
    // 已出局的号不能再被当作技能目标（刀/验/守/毒/带走/挑战/开枪），除非点的就是当前已选的号（用于切换）
    const cell = (this.data.pickerGrid || []).find(c => String(c.id) === id)
    if (cell && !cell.alive && !cell.selected) {
      wx.vibrateShort()
      wx.showToast({ title: `${id}号已出局，不能选`, icon: 'none', duration: 1500 })
      return
    }
    if (this.data.pickerField === 'guard') {
      const prev = game.rounds[game.activeRound - 1]
      if (prev && prev.guard && String(prev.guard) === id) {
        wx.vibrateShort()
        wx.showToast({ title: `守护上一晚已守 ${id} 号，不能连守`, icon: 'none', duration: 1800 })
        return
      }
    }
    round[this.data.pickerField] = id
    this.markSkipped(round, this.data.pickerField, false)
    this.setData({ game, pickerOpen: false }, () => this.refreshAll())
  },

  clearPlayerPick() {
    const mode = this.data.pickerMode
    const game = this.data.game
    if (mode === 'slot') {
      const slotRole = this.data.pickerSlotRole
      const holder = game.players.find(p => p.role === slotRole)
      if (holder) holder.role = '未分配'
      this.setData({ game, pickerOpen: false }, () => this.refreshAll())
      return
    }
    const round = game.rounds[game.activeRound]
    round[this.data.pickerField] = ''
    this.markSkipped(round, this.data.pickerField, true)
    this.setData({ game, pickerOpen: false }, () => this.refreshAll())
  },

  closePlayerPicker() {
    this.setData({ pickerOpen: false })
  },

  roleLimit(role) {
    const cfg = this.data.game.config
    if (role === '白狼王') return cfg.hasWhiteWolf ? 1 : 0
    if (role === '普通狼') return Math.max(0, cfg.wolfCount - (cfg.hasWhiteWolf ? 1 : 0))
    if (cfg.gods.indexOf(role) >= 0) return 1
    if (role === '平民') return cfg.villagerCount
    return 0
  },

  toggleWhiteWolf() {
    const game = this.data.game
    const cfg = game.config
    cfg.hasWhiteWolf = !cfg.hasWhiteWolf
    if (!cfg.hasWhiteWolf) {
      game.players.forEach(p => { if (p.role === '白狼王') p.role = '未分配' })
    }
    this.setData({ game }, () => this.refreshAll())
  },

  toggleRules() {
    this.setData({ rulesExpanded: !this.data.rulesExpanded })
  },

  openConfigModal() {
    this.setData({ configOpen: true })
  },

  closeConfigModal() {
    this.setData({ configOpen: false })
  },

  startSpeakerRoll() {
    try {
      if (this.speakerTimer) {
        clearTimeout(this.speakerTimer)
        this.speakerTimer = null
      }
      const game = this.data.game
      const alive = (game && game.players ? game.players : []).filter(p => p && p.active !== false && p.alive)
      const pool = alive.length ? alive : (game && game.players ? game.players : [])
      if (!pool.length) {
        wx.showToast({ title: '请先配置玩家', icon: 'none' })
        return
      }
      const total = 2400
      let elapsed = 0
      let interval = 60
      const self = this
      const tick = function () {
        try {
          const pick = pool[Math.floor(Math.random() * pool.length)]
          elapsed += interval
          if (elapsed >= total) {
            self.speakerTimer = null
            const dir = Math.random() < 0.5 ? 'CW' : 'CCW'
            const dirLabel = dir === 'CW' ? '顺时针' : '逆时针'
            self.setData({ speakerRoll: { running: false, current: '', winner: String(pick.id), direction: dir, directionLabel: dirLabel } })
            wx.vibrateLong()
            return
          }
          self.setData({ speakerRoll: { running: true, current: String(pick.id), winner: '', direction: '', directionLabel: '' } })
          if (elapsed > total * 0.55) interval = Math.min(interval + 30, 300)
          self.speakerTimer = setTimeout(tick, interval)
        } catch (e) {
          self.speakerTimer = null
          self.setData({ speakerRoll: { running: false, current: '', winner: '', direction: '', directionLabel: '' } })
        }
      }
      this.setData({ speakerRoll: { running: true, current: '', winner: '', direction: '', directionLabel: '' }, speakerModalShow: true })
      this.speakerTimer = setTimeout(tick, interval)
    } catch (e) {
      this.speakerTimer = null
      this.setData({ speakerRoll: { running: false, current: '', winner: '', direction: '', directionLabel: '' } })
    }
  },

  resetSpeakerRoll() {
    if (this.speakerTimer) {
      clearTimeout(this.speakerTimer)
      this.speakerTimer = null
    }
    this.setData({ speakerRoll: { running: false, current: '', winner: '', direction: '', directionLabel: '' } })
  },

  closeSpeakerModal() {
    this.resetSpeakerRoll()
    this.setData({ speakerModalShow: false })
  },

  openSpeakerModal() {
    this.setData({ speakerModalShow: true, speakerRoll: { running: false, current: '', winner: '', direction: '', directionLabel: '' } })
  },

  openVotePicker() {
    this.openPlayerPicker({ currentTarget: { dataset: { field: 'vote' } } })
  },

  toggleHistory() {
    this.setData({ historyExpanded: !this.data.historyExpanded })
  },

  adjustCount(event) {
    const which = event.currentTarget.dataset.which
    const delta = Number(event.currentTarget.dataset.delta)
    const game = this.data.game
    const cfg = game.config
    const oldTotal = configTotal(cfg)
    if (which === 'wolf') {
      const next = Math.max(1, cfg.wolfCount + delta)
      const newTotal = next + cfg.gods.length + cfg.villagerCount
      if (newTotal < MIN_TOTAL || newTotal > MAX_TOTAL) return
      cfg.wolfCount = next
    } else if (which === 'villager') {
      const next = Math.max(0, cfg.villagerCount + delta)
      const newTotal = cfg.wolfCount + cfg.gods.length + next
      if (newTotal < MIN_TOTAL || newTotal > MAX_TOTAL) return
      cfg.villagerCount = next
    }
    this.applyCountChange(oldTotal)
  },

  toggleGod(event) {
    const role = event.currentTarget.dataset.role
    const game = this.data.game
    const cfg = game.config
    const oldTotal = configTotal(cfg)
    const idx = cfg.gods.indexOf(role)
    if (idx >= 0) {
      cfg.gods.splice(idx, 1)
      game.players.forEach(p => { if (p.role === role) p.role = '未分配' })
    } else {
      cfg.gods.push(role)
    }
    const newTotal = cfg.wolfCount + cfg.gods.length + cfg.villagerCount
    if (newTotal < MIN_TOTAL || newTotal > MAX_TOTAL) {
      if (idx >= 0) cfg.gods.push(role)
      else cfg.gods.pop()
      return
    }
    this.applyCountChange(oldTotal)
  },

  applyCountChange(oldTotal) {
    const game = this.data.game
    const cfg = game.config
    const newTotal = configTotal(cfg)
    if (newTotal > oldTotal) {
      for (let i = oldTotal; i < newTotal; i++) {
        game.players.push(makePlayer(i + 1))
      }
    } else if (newTotal < oldTotal) {
      game.players = game.players.slice(0, newTotal)
    }
    if (game.players.length > 0) {
      const wolfLimit = Math.max(0, cfg.wolfCount - (cfg.hasWhiteWolf ? 1 : 0))
      let wolfNormal = 0, wolfKing = 0, villager = 0
      const godUsed = {}
      game.players.forEach(p => {
        if (p.role === '普通狼') {
          if (++wolfNormal > wolfLimit) p.role = '未分配'
        } else if (p.role === '白狼王') {
          if (!cfg.hasWhiteWolf || ++wolfKing > 1) p.role = '未分配'
        } else if (p.role === '平民') {
          if (++villager > cfg.villagerCount) p.role = '未分配'
        } else if (ALL_GODS.indexOf(p.role) >= 0) {
          if (cfg.gods.indexOf(p.role) < 0 || godUsed[p.role]) p.role = '未分配'
          godUsed[p.role] = true
        }
      })
    }
    this.setData({ game }, () => this.refreshAll())
  },

  toggleQuickSetPlayer(event) {
    const id = Number(event.currentTarget.dataset.id)
    const selected = [...this.data.quickSetSelected]
    const idx = selected.indexOf(id)
    if (idx >= 0) selected.splice(idx, 1)
    else selected.push(id)
    selected.sort((a, b) => a - b)
    const marks = selected.reduce((acc, n) => { acc[n] = true; return acc }, {})
    this.setData({
      quickSetSelected: selected,
      quickSetMarks: marks,
      quickSetSelectedText: selected.length ? `已选 ${selected.join('、')}号` : '未选号'
    })
  },

  applyQuickRole(event) {
    const role = event.currentTarget.dataset.role
    const selected = this.data.quickSetSelected
    if (!selected.length) {
      wx.vibrateShort()
      return
    }
    const game = this.data.game
    if (role !== '未分配') {
      const limit = this.roleLimit(role)
      const existing = game.players.filter(p => p.role === role && selected.indexOf(p.id) < 0).length
      if (existing + selected.length > limit) {
        wx.vibrateShort()
        wx.showToast({ title: `${role}最多${limit}人`, icon: 'none' })
        return
      }
    }
    selected.forEach(id => {
      const p = game.players.find(item => item.id === id)
      if (p) p.role = role
    })
    const remainingUnset = game.players.filter(p => camp(p.role) === 'unset' && p.active !== false).length
    this.setData({
      game,
      quickSetSelected: [],
      quickSetMarks: {},
      quickSetSelectedText: '未选号',
      quickSetCollapsed: remainingUnset === 0 ? true : this.data.quickSetCollapsed
    }, () => this.refreshAll())
  },

  toggleQuickSetPanel() {
    this.setData({ quickSetCollapsed: !this.data.quickSetCollapsed })
  },

  // 一键把剩余未分配的号补成平民（受平民名额上限约束）
  fillRemainingVillagers() {
    const game = this.data.game
    const cfg = game.config
    const currentVillagers = game.players.filter(p => p.role === '平民').length
    let slotsLeft = cfg.villagerCount - currentVillagers
    const unset = game.players.filter(p => p.role === '未分配' && p.active !== false)
    if (!unset.length) {
      wx.showToast({ title: '没有未分配的号', icon: 'none' })
      return
    }
    if (slotsLeft <= 0) {
      wx.showToast({ title: '平民名额已满', icon: 'none' })
      return
    }
    let filled = 0
    unset.forEach(p => {
      if (slotsLeft > 0) { p.role = '平民'; slotsLeft--; filled++ }
    })
    const leftover = unset.length - filled
    this.setData({
      game,
      quickSetSelected: [],
      quickSetMarks: {},
      quickSetSelectedText: '未选号'
    }, () => this.refreshAll())
    const tip = leftover > 0 ? `已补 ${filled} 民，还剩 ${leftover} 号超出民额` : `剩余 ${filled} 号已全设为平民`
    wx.showToast({ title: tip, icon: 'none', duration: 1600 })
  },

  closeGameOver() {
    this.setData({ gameOverShow: false })
  },

  closePhaseToast() {
    this.setData({ phaseToastShow: false })
  },

  closeWelcomeGuide() {
    const game = this.data.game
    game.guideShown = true
    wx.setStorageSync('ww_current_game', game)
    this.setData({ showWelcomeGuide: false, game })
  },

  openConfigFromGuide() {
    const game = this.data.game
    game.guideShown = true
    wx.setStorageSync('ww_current_game', game)
    this.setData({
      showWelcomeGuide: false,
      configOpen: true,
      game
    })
  },

  addRound() {
    if (this.data.unsetCount > 0) {
      wx.showModal({
        title: '还有人未分配身份',
        content: `当前还有 ${this.data.unsetCount} 人未分配身份，建议先配置完再开打。`,
        confirmText: '去配置',
        cancelText: '仍加一轮',
        success: res => {
          if (res.confirm) this.openConfigModal()
          else this.doAddRound()
        }
      })
      return
    }
    this.doAddRound()
  },

  doAddRound() {
    const game = this.data.game
    const nextIdx = game.activeRound + 1
    if (nextIdx >= game.rounds.length) {
      game.rounds.push(blankRound(game.rounds.length + 1))
    }
    game.activeRound = nextIdx
    this.setData({ game, currentPhase: 'night' }, () => this.refreshAll())
  },

  applyDeaths() {
    const game = this.data.game
    const round = game.rounds[game.activeRound]
    const dayDeaths = this.computeDayDeaths(round)
    const allDeaths = this.computeDeaths(round)
    allDeaths.forEach(id => {
      const player = game.players.find(item => String(item.id) === String(id))
      if (player) player.alive = false
    })
    const dayDeathText = dayDeaths.length ? dayDeaths.map(id => this.displayPlayer(id)).join('、') : '白天无人出局'
    const dayLastWords = []
    if (round.vote) dayLastWords.push(this.displayPlayer(round.vote))
    const finishedRoundN = round.n
    const nextRoundIndex = game.activeRound + 1
    if (nextRoundIndex >= game.rounds.length) {
      game.rounds.push(blankRound(game.rounds.length + 1))
    }
    game.activeRound = nextRoundIndex
    wx.setStorageSync('ww_current_game', game)
    const sub = dayLastWords.length
      ? `第${finishedRoundN}轮结束 · ${dayLastWords.join('、')}遗言 · 进第${nextRoundIndex + 1}轮黑夜`
      : `第${finishedRoundN}轮结束 · 进第${nextRoundIndex + 1}轮黑夜`
    this.setData({
      game,
      currentPhase: 'night',
      phaseToastShow: true,
      phaseToastTitle: '白天倒牌',
      phaseToastDeaths: dayDeathText,
      phaseToastSub: sub
    }, () => this.refreshAll())
    wx.vibrateShort()
  },

  endNight() {
    const game = this.data.game
    game.savedAt = formatTime()
    const round = game.rounds[game.activeRound]
    const nightDeaths = this.computeNightDeaths(round)
    const deathText = nightDeaths.length ? nightDeaths.map(id => this.displayPlayer(id)).join('、') : '昨夜平安夜'
    const lastWords = []
    if (round.n === 1 && round.wolfKill && round.wolfKill !== round.save && round.wolfKill !== round.guard) {
      lastWords.push(this.displayPlayer(round.wolfKill))
    }
    const sub = lastWords.length
      ? `第${round.n}轮 · ${lastWords.join('、')}发表遗言 · 进入白天`
      : `第${round.n}轮 · 进入白天发言`
    wx.setStorageSync('ww_current_game', game)
    this.setData({
      game,
      currentPhase: 'day',
      phaseToastShow: true,
      phaseToastTitle: '昨夜倒牌',
      phaseToastDeaths: deathText,
      phaseToastSub: sub
    }, () => this.refreshAll(false))
    wx.vibrateShort()
  },

  saveCurrent() {
    const game = this.data.game
    game.savedAt = formatTime()
    let scoreText = ''
    const activePlayers = game.players.filter(p => p.active !== false)
    const win = this.computeWinState(activePlayers)
    if (!game.scored && (win.className === 'good' || win.className === 'wolf')) {
      const winCamps = win.className === 'good' ? ['god', 'villager'] : ['wolf']
      const scores = wx.getStorageSync('ww_scores') || {}
      const winners = []
      game.players.forEach(p => {
        if (p.active === false) return
        if (winCamps.indexOf(camp(p.role)) >= 0) {
          scores[p.name] = (scores[p.name] || 0) + 1
          winners.push(p.name)
        }
      })
      wx.setStorageSync('ww_scores', scores)
      game.scored = true
      scoreText = `，${winners.length}人 +1`
    }
    if (!game.historyId) game.historyId = String(Date.now())
    game.name = game.name || `狼人杀 ${game.savedAt}`
    const history = wx.getStorageSync('ww_history') || []
    const index = history.findIndex(item => item.historyId === game.historyId)
    const snapshot = JSON.parse(JSON.stringify(game))
    if (index >= 0) history[index] = snapshot
    else history.unshift(snapshot)
    wx.setStorageSync('ww_history', history.slice(0, 30))
    wx.setStorageSync('ww_current_game', game)
    this.setData({ game }, () => this.refreshAll(false))
    wx.showToast({ title: `已保存并存档${scoreText}`, icon: 'success' })
  },

  refreshScores() {
    const scores = wx.getStorageSync('ww_scores') || {}
    const scoresList = Object.keys(scores)
      .map(name => ({ name, score: scores[name] }))
      .sort((a, b) => b.score - a.score)
    this.setData({
      scoresList,
      scoresEmpty: scoresList.length === 0
    })
  },

  toggleScores() {
    this.setData({ scoresExpanded: !this.data.scoresExpanded })
  },

  clearScores() {
    wx.showModal({
      title: '清零积分榜',
      content: '清空所有玩家累计积分，确认？',
      success: res => {
        if (!res.confirm) return
        wx.removeStorageSync('ww_scores')
        this.refreshScores()
        wx.showToast({ title: '已清零', icon: 'success' })
      }
    })
  },

  resetGame() {
    const cfg = this.data.game.config
    const total = configTotal(cfg)
    wx.showModal({
      title: '重置开新局',
      content: `清空身份与轮次记录，保留当前人数（狼${cfg.wolfCount}·神${cfg.gods.length}·民${cfg.villagerCount}，共 ${total} 人）。当前未保存的记录会丢失。`,
      success: res => {
        if (!res.confirm) return
        const fresh = freshGameWithConfig(cfg)
        wx.setStorageSync('ww_current_game', fresh)
        this.lastWinClass = null
        this.setData({
          game: fresh,
          gameOverShow: false,
          pickerOpen: false,
          configOpen: false,
          historyExpanded: false,
          quickSetSelected: [],
          quickSetMarks: {},
          quickSetSelectedText: '未选号',
          quickSetCollapsed: true,
          currentPhase: 'night',
          showWelcomeGuide: false
        }, () => this.refreshAll())
        wx.showToast({ title: `已重置为 ${total} 人新局`, icon: 'success' })
      }
    })
  },

  loadHistory(event) {
    const index = Number(event.currentTarget.dataset.index)
    const history = wx.getStorageSync('ww_history') || []
    const game = this.normalizeGame(history[index])
    if (!game) return
    wx.setStorageSync('ww_current_game', game)
    this.lastWinClass = null
    this.setData({
      game,
      gameOverShow: false,
      pickerOpen: false,
      quickSetSelected: [],
      quickSetMarks: {},
      quickSetSelectedText: '未选号'
    }, () => this.refreshAll())
    wx.showToast({ title: '已载入', icon: 'success' })
  },

  deleteHistory(event) {
    const index = Number(event.currentTarget.dataset.index)
    wx.showModal({
      title: '删除历史场次',
      content: '确认删除这条历史记录吗？',
      success: res => {
        if (!res.confirm) return
        const history = wx.getStorageSync('ww_history') || []
        history.splice(index, 1)
        wx.setStorageSync('ww_history', history)
        this.refreshHistory()
      }
    })
  },

  onSpeechDurationChange(event) {
    const speechDurationIndex = Number(event.detail.value)
    const speechLeft = speechOptions[speechDurationIndex].value
    this.stopSpeechTimer()
    this.setData({
      speechDurationIndex,
      speechDurationLabel: speechOptions[speechDurationIndex].label,
      speechLeft,
      speechLeftText: this.formatSeconds(speechLeft),
      speechRunning: false
    })
  },

  startSpeechTimer() {
    if (this.speechTimer) return
    if (this.data.speechLeft <= 0) {
      const speechLeft = speechOptions[this.data.speechDurationIndex].value
      this.setData({
        speechLeft,
        speechLeftText: this.formatSeconds(speechLeft)
      })
    }
    this.setData({ speechRunning: true, speechModalShow: true })
    this.speechTimer = setInterval(() => {
      const next = Math.max(0, this.data.speechLeft - 1)
      this.setData({
        speechLeft: next,
        speechLeftText: this.formatSeconds(next)
      })
      if (next === 0) {
        wx.vibrateLong()
        this.playTimeUpAlert()
        if (this.data.speechLoop) {
          const speechLeft = speechOptions[this.data.speechDurationIndex].value
          this.setData({
            speechLeft,
            speechLeftText: this.formatSeconds(speechLeft)
          })
        } else {
          this.stopSpeechTimer()
        }
      }
    }, 1000)
  },

  nextSpeaker() {
    const speechLeft = speechOptions[this.data.speechDurationIndex].value
    this.stopSpeechTimer()
    this.setData({
      speechLeft,
      speechLeftText: this.formatSeconds(speechLeft),
      speechModalShow: true
    }, () => {
      this.startSpeechTimer()
    })
    wx.vibrateShort()
    this.playTimeUpAlert()
  },

  closeSpeechModal() {
    this.stopSpeechTimer()
    this.setData({ speechModalShow: false })
  },

  playTimeUpAlert() {
    if (!this.alertAudio) {
      wx.setInnerAudioOption({
        mixWithOther: true,
        obeyMuteSwitch: false
      })
      this.alertAudio = wx.createInnerAudioContext()
      this.alertAudio.src = '/assets/time_up.mp3'
      this.alertAudio.volume = 1.0
      this.alertAudio.obeyMuteSwitch = false
    }
    this.alertAudio.stop()
    this.alertAudio.seek(0)
    this.alertAudio.play()
  },

  resetSpeechTimer() {
    const speechLeft = speechOptions[this.data.speechDurationIndex].value
    this.stopSpeechTimer()
    this.setData({
      speechLeft,
      speechLeftText: this.formatSeconds(speechLeft),
      speechRunning: false
    })
  },

  toggleSpeechLoop() {
    const speechLoop = !this.data.speechLoop
    this.setData({
      speechLoop,
      speechLoopText: speechLoop ? '循环：开' : '循环：关'
    })
  },

  openSpeechModal() {
    this.setData({ speechModalShow: true })
  },

  stopSpeechTimer() {
    if (this.speechTimer) {
      clearInterval(this.speechTimer)
      this.speechTimer = null
    }
    if (this.data.speechRunning) this.setData({ speechRunning: false })
  },

  formatSeconds(seconds) {
    const min = Math.floor(seconds / 60)
    const sec = seconds % 60
    return `${String(min).padStart(2, '0')}:${String(sec).padStart(2, '0')}`
  },

  toggleNightMusic() {
    const option = musicOptions[this.data.musicIndex] || musicOptions[0]
    if (!this.nightAudio) {
      wx.setInnerAudioOption({
        mixWithOther: true,
        obeyMuteSwitch: false
      })
      this.nightAudio = wx.createInnerAudioContext()
      this.nightAudio.loop = true
      this.nightAudio.volume = option.volume
      this.nightAudio.obeyMuteSwitch = false
      this.nightAudio.src = `/assets/${option.file}`
      this.nightAudio.onEnded(() => {
        if (this.data.nightMusicPlaying) {
          this.nightAudio.seek(0)
          this.nightAudio.play()
        } else {
          this.setData({ nightMusicPlaying: false })
        }
      })
      this.nightAudio.onError(err => {
        wx.vibrateLong()
        wx.showModal({
          title: '音频没播出来',
          content: `开发者工具可能拦截了模拟器声音。错误：${err.errMsg || '未知'}。真机预览通常可以播放。`,
          showCancel: false
        })
        this.setData({ nightMusicPlaying: false })
      })
    }
    if (this.data.nightMusicPlaying) {
      this.nightAudio.stop()
      this.setData({ nightMusicPlaying: false })
    } else {
      this.nightAudio.stop()
      this.nightAudio.src = `/assets/${option.file}`
      this.nightAudio.volume = option.volume
      this.nightAudio.seek(0)
      this.nightAudio.play()
      wx.vibrateShort()
      this.setData({ nightMusicPlaying: true })
    }
  },

  computeNightDeaths(round) {
    const deaths = []
    if (round.guard && round.save && round.guard === round.save) deaths.push(round.guard)
    if (round.poison) deaths.push(round.poison)
    if (round.wolfKill && round.wolfKill !== round.save && round.wolfKill !== round.guard) deaths.push(round.wolfKill)
    return [...new Set(deaths.filter(Boolean))]
  },

  computeDayDeaths(round) {
    const deaths = []
    const wt = String(round.whiteTarget || '')
    const kn = String(round.knight || '')
    const kt = String(round.knightTarget || '')
    // 技能互斥：先发动的一方让对方失去技能
    const knightDownedWhiteWolf = this.whiteWolfDownedByKnight(round)
    const whiteWolfTookKnight = this.knightTakenByWhiteWolf(round)
    const whiteWolfTookHunter = this.hunterTakenByWhiteWolf(round)
    // 骑士挑战（被白狼王带走则作废）
    if (round.knight && round.knightTarget && round.knightResult && !whiteWolfTookKnight) {
      deaths.push(round.knightResult === 'wolf' ? kt : kn)
    }
    // 白狼王自爆带走（被骑士挑落则作废）；自爆者本人也一同出局
    if (round.whiteWolf && wt && !knightDownedWhiteWolf) {
      deaths.push(wt)
      deaths.push(round.whiteWolf)
    }
    // 猎人开枪（被毒 / 被白狼王带走则作废）
    const hunterPoisoned = this.isHunterPoisoned(round)
    if (round.hunter && round.hunterTarget && !hunterPoisoned && !whiteWolfTookHunter) {
      deaths.push(round.hunterTarget)
    }
    if (round.vote) deaths.push(round.vote)
    return [...new Set(deaths.filter(Boolean))]
  },

  isHunterPoisoned(round) {
    return !!(round.hunter && round.poison && String(round.hunter) === String(round.poison))
  },

  // ===== 白天技能互斥（先发动的一方压制对方）=====
  // 白狼王被骑士挑落 → 白狼王不能再自爆
  whiteWolfDownedByKnight(round) {
    return !!(round.knight && round.knightTarget && round.knightResult === 'wolf'
      && round.whiteWolf && String(round.knightTarget) === String(round.whiteWolf))
  },
  // 骑士被白狼王自爆带走 → 骑士不能再挑战
  knightTakenByWhiteWolf(round) {
    return !!(round.whiteWolf && round.whiteTarget && round.knight
      && String(round.whiteTarget) === String(round.knight))
  },
  // 猎人被白狼王自爆带走 → 猎人不能再开枪
  hunterTakenByWhiteWolf(round) {
    return !!(round.whiteWolf && round.whiteTarget && round.hunter
      && String(round.whiteTarget) === String(round.hunter))
  },

  computeDeaths(round) {
    return [...new Set([
      ...this.computeNightDeaths(round),
      ...this.computeDayDeaths(round)
    ])]
  },

  // 在「第 roundIdx 轮开始前」就已经死亡的号集合（之前各轮夜+天的全部死亡）
  deadBeforeRound(roundIdx) {
    const game = this.data.game
    const dead = new Set()
    for (let i = 0; i < roundIdx; i++) {
      if (game.rounds[i]) this.computeDeaths(game.rounds[i]).forEach(id => dead.add(String(id)))
    }
    return dead
  },

  // 今晚行动前是否还活着：只看之前轮次的死亡。
  // 当晚被刀的预言家/女巫等仍算「行动前活着」（夜间技能与刀同时结算），只有之后的夜晚才被拦。
  isAliveBeforeNight(playerId, roundIdx) {
    const game = this.data.game
    const p = game.players.find(pl => String(pl.id) === String(playerId))
    if (p && p.active === false) return false
    return !this.deadBeforeRound(roundIdx).has(String(playerId))
  },

  // 白天某号在「进入白天前」是否还活着：之前各轮全部死亡 + 本轮夜间死亡，
  // 但不含本轮白天死亡（否则刚被放逐的号无法取消）。已停用玩家视为不可操作。
  isAliveBeforeDay(playerId, roundIdx) {
    const game = this.data.game
    const p = game.players.find(pl => String(pl.id) === String(playerId))
    if (p && p.active === false) return false
    const dead = this.deadBeforeRound(roundIdx)
    if (game.rounds[roundIdx]) this.computeNightDeaths(game.rounds[roundIdx]).forEach(id => dead.add(String(id)))
    return !dead.has(String(playerId))
  },

  // 某号是否还能被「放逐」：除了之前的死亡 + 本轮夜死，
  // 还要排除本轮白天其它方式已经致死的（骑士挑落/白狼带走/猎人开枪）——已经要死的人不该再放逐。
  // 不计入「放逐」本身，方便取消当前放逐。
  isVotable(playerId, roundIdx) {
    const game = this.data.game
    const p = game.players.find(pl => String(pl.id) === String(playerId))
    if (p && p.active === false) return false
    const round = game.rounds[roundIdx]
    const dead = this.deadBeforeRound(roundIdx)
    if (round) {
      this.computeNightDeaths(round).forEach(id => dead.add(String(id)))
      const noVote = Object.assign({}, round, { vote: '' })
      this.computeDayDeaths(noVote).forEach(id => dead.add(String(id)))
    }
    return !dead.has(String(playerId))
  },

  computeWarnings(round) {
    const game = this.data.game
    const warnings = []
    const previous = game.rounds[game.activeRound - 1]
    if (previous && round.guard && previous.guard === round.guard) {
      warnings.push({ type: 'death', text: `守护连续两晚守了 ${this.displayPlayer(round.guard)}，违反"两晚不能相同"。` })
    }
    if (round.guard && round.save && round.guard === round.save) {
      warnings.push({ type: 'death', text: `守护和女巫同救 ${this.displayPlayer(round.guard)}，按规则该玩家死亡。` })
    }
    if (round.whiteWolf && round.whiteTarget) {
      warnings.push({ type: 'death', text: `白狼王 ${this.displayPlayer(round.whiteWolf)} 自爆带走 ${this.displayPlayer(round.whiteTarget)}，立即进入黑夜。` })
    }
    if (round.knight && round.knightTarget && round.knightResult) {
      if (round.knightResult === 'wolf') {
        warnings.push({ type: 'death', text: `骑士挑战成功：${this.displayPlayer(round.knightTarget)} 倒下，马上进入黑夜。` })
      } else {
        warnings.push({ type: 'death', text: `骑士挑战失败：${this.displayPlayer(round.knight)} 倒下，游戏继续。` })
      }
    }
    return warnings
  },

  recomputeAlive() {
    const game = this.data.game
    game.players.forEach(p => {
      if (p.active !== false) p.alive = true
    })
    for (let i = 0; i <= game.activeRound; i++) {
      const r = game.rounds[i]
      if (!r) continue
      const deaths = this.computeDeaths(r)
      deaths.forEach(id => {
        const p = game.players.find(item => String(item.id) === String(id))
        if (p) p.alive = false
      })
    }
  },

  refreshAll(autosave = true) {
    const game = this.data.game
    const activeRoundIndex = game.activeRound || 0
    const round = game.rounds[activeRoundIndex]

    game.rounds.forEach(r => {
      const whiteWolfPlayer = game.players.find(p => p.role === '白狼王' && p.active !== false)
      if (whiteWolfPlayer) r.whiteWolf = String(whiteWolfPlayer.id)
      else if (r.whiteWolf) r.whiteWolf = ''
      const knightPlayer = game.players.find(p => p.role === '骑士' && p.active !== false)
      if (knightPlayer) r.knight = String(knightPlayer.id)
      else if (r.knight) r.knight = ''
      const hunterPlayer = game.players.find(p => p.role === '猎人' && p.active !== false)
      if (hunterPlayer) r.hunter = String(hunterPlayer.id)
      else if (r.hunter) r.hunter = ''
      if (this.isHunterPoisoned(r) && r.hunterTarget) r.hunterTarget = ''
      if (r.knightTarget) {
        const target = game.players.find(p => String(p.id) === String(r.knightTarget))
        if (target) {
          const c = camp(target.role)
          if (c === 'wolf') r.knightResult = 'wolf'
          else if (c === 'god' || c === 'villager') r.knightResult = 'good'
          else r.knightResult = ''
        }
      } else {
        r.knightResult = ''
      }
      if (r.seer) {
        const seerTarget = game.players.find(p => String(p.id) === String(r.seer))
        if (seerTarget) {
          const c = camp(seerTarget.role)
          if (c === 'wolf') r.seerResult = '狼人'
          else if (c === 'god' || c === 'villager') r.seerResult = '好人'
          else r.seerResult = ''
        }
      } else {
        r.seerResult = ''
      }
      // 白天技能互斥：被压制方已记录的技能目标一律作废清空（与录入先后无关）。
      // 三个判定先一起算好再清，避免清掉一个后影响另一个的判定。
      const downedWW = this.whiteWolfDownedByKnight(r)
      const tookKnight = this.knightTakenByWhiteWolf(r)
      const tookHunter = this.hunterTakenByWhiteWolf(r)
      if (downedWW && r.whiteTarget) r.whiteTarget = ''         // 白狼王被挑落 → 自爆作废
      if (tookKnight && r.knightTarget) { r.knightTarget = ''; r.knightResult = '' } // 骑士被带走 → 挑战作废
      if (tookHunter && r.hunterTarget) r.hunterTarget = ''     // 猎人被带走 → 开枪作废
    })

    this.recomputeAlive()

    const roundNames = game.rounds.map(r => `第${r.n}轮`)
    const currentRound = this.decorateRound(round)
    const deaths = this.computeDeaths(round)
    const deathText = deaths.length ? deaths.map(id => this.displayPlayer(id)).join('、') : '暂无'
    const groups = this.buildGroups()
    const playerCells = game.players.map(p => ({
      id: p.id,
      role: p.role,
      camp: camp(p.role),
      alive: p.alive,
      active: p.active !== false
    }))
    const godSelections = ALL_GODS.map(g => ({
      name: g,
      on: game.config.gods.indexOf(g) >= 0
    }))
    const godRoleButtons = game.config.gods.map(g => ({ role: g, label: g }))

    const wolfActionCells = []
    game.rounds.forEach((r, i) => {
      let nightText = ''
      if (r.wolfKill) nightText = `刀${r.wolfKill}`
      else if (this.isSkipped(r, 'wolfKill')) nightText = 'NA'
      wolfActionCells.push({
        key: `wac${i}n`,
        phase: 'night',
        roundIdx: i,
        text: nightText,
        active: i === activeRoundIndex && this.data.currentPhase === 'night'
      })
      let dayText = ''
      if (game.config.hasWhiteWolf) {
        if (r.whiteTarget) dayText = `爆${r.whiteTarget}`
        else if (this.isSkipped(r, 'whiteTarget')) dayText = 'NA'
      }
      wolfActionCells.push({
        key: `wac${i}d`,
        phase: 'day',
        roundIdx: i,
        text: dayText,
        active: i === activeRoundIndex && this.data.currentPhase === 'day'
      })
    })

    const blankActionCells = []
    game.rounds.forEach((r, i) => {
      blankActionCells.push({ key: `bac${i}n`, phase: 'night', text: '', active: i === activeRoundIndex && this.data.currentPhase === 'night' })
      blankActionCells.push({ key: `bac${i}d`, phase: 'day', text: '', active: i === activeRoundIndex && this.data.currentPhase === 'day' })
    })

    const curNightDeaths = this.computeNightDeaths(round)
    const curDayDeaths = this.computeDayDeaths(round)
    const currentNightDeathText = curNightDeaths.length ? curNightDeaths.join(' / ') + ' 号' : '—'
    const currentDayDeathText = curDayDeaths.length ? curDayDeaths.join(' / ') + ' 号' : '—'
    const activePlayers = game.players.filter(p => p.active !== false)
    const aliveCount = activePlayers.filter(p => p.alive).length
    const activeCount = activePlayers.length
    const totalCount = game.players.length
    const wolfAlive = activePlayers.filter(p => camp(p.role) === 'wolf' && p.alive).length
    const wolfDead = activePlayers.filter(p => camp(p.role) === 'wolf' && !p.alive).length
    const godAlive = activePlayers.filter(p => camp(p.role) === 'god' && p.alive).length
    const godDead = activePlayers.filter(p => camp(p.role) === 'god' && !p.alive).length
    const villagerAlive = activePlayers.filter(p => camp(p.role) === 'villager' && p.alive).length
    const villagerDead = activePlayers.filter(p => camp(p.role) === 'villager' && !p.alive).length
    const deathIds = deaths.map(String)
    const simulatedPlayers = activePlayers.map(p => ({
      ...p,
      alive: p.alive && deathIds.indexOf(String(p.id)) < 0
    }))
    const win = this.computeWinState(simulatedPlayers)
    const warnings = this.computeWarnings(round)
    const witchSaveUsedRound = this.findWitchUsedRound('save')
    const witchPoisonUsedRound = this.findWitchUsedRound('poison')
    const witchSaveLabel = witchSaveUsedRound >= 0 ? `已用·第${witchSaveUsedRound + 1}轮` : '剩 1/1'
    const witchPoisonLabel = witchPoisonUsedRound >= 0 ? `已用·第${witchPoisonUsedRound + 1}轮` : '剩 1/1'
    const unsetCount = game.players.filter(p => camp(p.role) === 'unset' && p.active !== false).length

    const roundColumns = []
    game.rounds.forEach((r, i) => {
      roundColumns.push({
        key: `r${i}n`,
        idx: i,
        phase: 'night',
        label: `夜${r.n}`,
        active: i === activeRoundIndex && this.data.currentPhase === 'night'
      })
      roundColumns.push({
        key: `r${i}d`,
        idx: i,
        phase: 'day',
        label: `天${r.n}`,
        active: i === activeRoundIndex && this.data.currentPhase === 'day'
      })
    })

    const update = {
      roundNames,
      activeRoundIndex,
      activeRoundName: roundNames[activeRoundIndex],
      currentRound,
      warnings,
      hasWarnings: warnings.length > 0,
      deathText,
      wolfGroup: groups.wolves,
      godGroup: groups.gods,
      villagerGroup: groups.villagers,
      unassignedGroup: groups.unassigned,
      manualRows: groups.allRows,
      playerCells,
      godSelections,
      godRoleButtons,
      wolfActionCells,
      blankActionCells,
      currentNightDeathText,
      currentDayDeathText,
      unassignedExtraCount: groups.unassigned.extraCount || 0,
      unassignedTotalCount: groups.unassigned.totalCount || 0,
      aliveCount,
      activeCount,
      totalCount,
      wolfAlive, wolfDead,
      godAlive, godDead,
      villagerAlive, villagerDead,
      winText: win.text,
      winClass: win.className,
      campCountText: win.campCountText,
      witchSaveUsedRound,
      witchPoisonUsedRound,
      witchSaveLabel,
      witchPoisonLabel,
      unsetCount,
      roundColumns
    }

    const triggerGameOver = (
      this.lastWinClass !== null
      && (win.className === 'good' || win.className === 'wolf')
      && this.lastWinClass !== win.className
    )
    if (triggerGameOver) {
      update.gameOverShow = true
      update.gameOverText = win.text
      update.gameOverClass = win.className
      wx.vibrateLong()
    }
    this.lastWinClass = win.className

    this.setData(update)
    this.refreshHistory()
    this.refreshScores()
    if (autosave) wx.setStorageSync('ww_current_game', game)
    if (triggerGameOver) this.saveCurrent()
  },

  buildGroups() {
    const game = this.data.game
    const cfg = game.config
    const players = game.players
    const rounds = game.rounds
    const activeIdx = game.activeRound || 0
    const makeSlot = (slotRole, slotIndex, player, opts = {}) => {
      const slotKey = `${slotRole}_${slotIndex}`
      if (!player) {
        const emptyCells = []
        rounds.forEach((r, i) => {
          emptyCells.push({ phase: 'night', roundIdx: i, text: '', active: i === activeIdx, key: `${slotKey}_n${i}` })
          emptyCells.push({ phase: 'day', roundIdx: i, text: '', active: i === activeIdx, key: `${slotKey}_d${i}` })
        })
        return {
          empty: true,
          slotKey,
          slotRole,
          slotIndex,
          id: '',
          idLabel: '?',
          name: '',
          role: slotRole,
          camp: 'placeholder',
          alive: true,
          active: true,
          statusLabel: '—',
          statusClass: 'unset',
          roundCells: emptyCells
        }
      }
      const isAlive = player.alive
      const cells = []
      rounds.forEach((r, i) => {
        cells.push({
          phase: 'night',
          roundIdx: i,
          text: this.summaryNightForSlot(r, slotRole, player.id, opts),
          active: i === activeIdx,
          key: `${slotKey}_n${i}`
        })
        cells.push({
          phase: 'day',
          roundIdx: i,
          text: this.summaryDayForSlot(r, slotRole, player.id, opts),
          active: i === activeIdx,
          key: `${slotKey}_d${i}`
        })
      })
      return {
        empty: false,
        slotKey,
        slotRole,
        slotIndex,
        id: player.id,
        idLabel: String(player.id),
        name: player.name,
        role: player.role,
        camp: camp(player.role),
        alive: isAlive,
        active: player.active !== false,
        statusLabel: !player.active ? '停' : (isAlive ? '活' : '亡'),
        statusClass: !player.active ? 'inactive' : (isAlive ? 'alive' : 'dead'),
        roundCells: cells
      }
    }

    const wolves = []
    if (cfg.hasWhiteWolf) {
      const whiteWolf = players.find(p => p.role === '白狼王')
      wolves.push(makeSlot('白狼王', 0, whiteWolf, { firstWolf: true }))
    }
    const normalWolves = players.filter(p => p.role === '普通狼')
    const normalCount = Math.max(0, cfg.wolfCount - (cfg.hasWhiteWolf ? 1 : 0))
    for (let i = 0; i < normalCount; i++) {
      const isFirst = !cfg.hasWhiteWolf && i === 0
      wolves.push(makeSlot('普通狼', i, normalWolves[i], { firstWolf: isFirst }))
    }

    const gods = cfg.gods.map((g, i) => makeSlot(g, 0, players.find(p => p.role === g)))

    const villagerPlayers = players.filter(p => p.role === '平民')
    const villagers = []
    for (let i = 0; i < cfg.villagerCount; i++) {
      villagers.push(makeSlot('平民', i, villagerPlayers[i]))
    }

    const unassignedAll = players.filter(p => p.role === '未分配' && p.active !== false)
    const unassignedShown = unassignedAll.slice(0, 2).map((p, i) => makeSlot('未分配', p.id, p))
    const unassignedExtra = Math.max(0, unassignedAll.length - 2)
    const unassigned = unassignedShown
    unassigned.extraCount = unassignedExtra
    unassigned.totalCount = unassignedAll.length

    const allRows = [...wolves, ...gods, ...villagers, ...unassigned]
    return { wolves, gods, villagers, unassigned, allRows }
  },

  computeWinState(players) {
    const alive = players.filter(player => player.alive)
    const wolf = alive.filter(player => camp(player.role) === 'wolf').length
    const god = alive.filter(player => camp(player.role) === 'god').length
    const villager = alive.filter(player => camp(player.role) === 'villager').length
    const unset = alive.filter(player => camp(player.role) === 'unset').length
    const campCountText = `狼${wolf}｜神${god}｜民${villager}${unset ? `｜未分配${unset}` : ''}`
    if (players.length === 0) return { text: '未启用玩家', className: 'neutral', campCountText }
    if (unset > 0) return { text: '身份未分配完', className: 'neutral', campCountText }
    // 屠边规则：狼全灭→好人胜；屠掉「神边」或「民边」任一边→狼胜。
    // 民边基准人数 = 神职总数（平衡局神民对等，如 9/12/15 局）。多出的民为「冗余民」，
    // 狼只要杀掉基准数量的民（即存活民 ≤ 冗余民数）即视为屠民边成功，不必等冗余民全死。
    //   例：10人(神3民4) 冗余1 → 存活民≤1(死3)即狼胜；11人(神3民5) 冗余2 → 存活民≤2(死3)即狼胜。
    const totalGod = players.filter(p => camp(p.role) === 'god').length
    const totalVillager = players.filter(p => camp(p.role) === 'villager').length
    const extraVillager = Math.max(0, totalVillager - totalGod)
    if (wolf === 0) return { text: '好人阵营胜利', className: 'good', campCountText }
    if (god === 0) return { text: '狼人阵营胜利（屠神边）', className: 'wolf', campCountText }
    if (totalVillager > 0 && villager <= extraVillager) return { text: '狼人阵营胜利（屠民边）', className: 'wolf', campCountText }
    return { text: '未分胜负', className: 'neutral', campCountText }
  },

  refreshHistory() {
    const history = (wx.getStorageSync('ww_history') || []).map(item => ({
      historyId: item.historyId,
      name: item.name,
      displayName: item.name || '未命名场次',
      savedAt: item.savedAt,
      roundCount: item.rounds ? item.rounds.length : 0
    }))
    this.setData({ history, hasHistory: history.length > 0 })
  },

  decorateRound(round) {
    return {
      ...round,
      wolfKillLabel: this.shortLabel(round.wolfKill),
      guardLabel: this.shortLabel(round.guard),
      saveLabel: this.shortLabel(round.save),
      poisonLabel: this.shortLabel(round.poison),
      seerLabel: this.shortLabel(round.seer),
      voteLabel: this.shortLabel(round.vote),
      whiteWolfLabel: this.shortLabel(round.whiteWolf),
      whiteTargetLabel: this.shortLabel(round.whiteTarget),
      knightLabel: this.shortLabel(round.knight),
      knightTargetLabel: this.shortLabel(round.knightTarget),
      hunterLabel: this.shortLabel(round.hunter),
      hunterTargetLabel: this.isHunterPoisoned(round) ? '被毒' : this.shortLabel(round.hunterTarget),
      hunterDisabled: this.isHunterPoisoned(round),
      seerResultLabel: round.seerResult || '—'
    }
  },

  shortLabel(id) {
    if (!id) return '—'
    return `${id}号`
  },

  isSkipped(round, field) {
    return Array.isArray(round.skipped) && round.skipped.indexOf(field) >= 0
  },

  markSkipped(round, field, skipped) {
    if (!Array.isArray(round.skipped)) round.skipped = []
    const idx = round.skipped.indexOf(field)
    if (skipped && idx < 0) round.skipped.push(field)
    if (!skipped && idx >= 0) round.skipped.splice(idx, 1)
  },

  summaryNightForSlot(round, slotRole, playerId, opts) {
    opts = opts || {}
    const id = playerId ? String(playerId) : ''
    const parts = []
    if ((slotRole === '普通狼' || slotRole === '白狼王') && opts.firstWolf && playerId) {
      if (round.wolfKill) parts.push(`刀${round.wolfKill}`)
      else if (this.isSkipped(round, 'wolfKill')) parts.push('NA')
    } else if (slotRole === '预言家' && playerId) {
      if (round.seer) parts.push(`验${round.seer}${round.seerResult ? '=' + round.seerResult[0] : ''}`)
      else if (this.isSkipped(round, 'seer')) parts.push('NA')
    } else if (slotRole === '守护' && playerId) {
      if (round.guard) parts.push(`守${round.guard}`)
      else if (this.isSkipped(round, 'guard')) parts.push('NA')
    } else if (slotRole === '女巫' && playerId) {
      if (round.save) parts.push(`救${round.save}`)
      if (round.poison) parts.push(`毒${round.poison}`)
      if (!parts.length && (this.isSkipped(round, 'save') || this.isSkipped(round, 'poison'))) parts.push('NA')
    }
    if (playerId) {
      if (round.wolfKill === id) parts.push('中刀')
      if (round.poison === id && slotRole !== '女巫') parts.push('中毒')
      if (round.save === id && slotRole !== '女巫') parts.push('被救')
      if (round.guard === id && slotRole !== '守护') parts.push('被守')
    }
    return parts.join(' ')
  },

  summaryDayForSlot(round, slotRole, playerId, opts) {
    opts = opts || {}
    const parts = []
    if (slotRole === '白狼王' && playerId) {
      if (round.whiteTarget) parts.push(`爆${round.whiteTarget}`)
      else if (this.isSkipped(round, 'whiteTarget')) parts.push('NA')
    } else if (slotRole === '骑士' && playerId) {
      if (round.knightTarget) {
        const r = round.knightResult === 'wolf' ? '✓' : (round.knightResult ? '✕' : '')
        parts.push(`挑${round.knightTarget}${r}`)
      } else if (this.isSkipped(round, 'knightTarget')) parts.push('NA')
    } else if (slotRole === '猎人' && playerId) {
      if (round.hunterTarget) parts.push(`枪${round.hunterTarget}`)
      else if (this.isSkipped(round, 'hunterTarget')) parts.push('NA')
    }
    if (playerId) {
      const id = String(playerId)
      if (round.vote === id) parts.push('V·放逐')
      if (round.whiteTarget === id && slotRole !== '白狼王') parts.push('被爆')
      if (round.hunterTarget === id && slotRole !== '猎人') parts.push('中枪')
      if (round.knightTarget === id && round.knightResult === 'wolf' && slotRole !== '骑士') parts.push('被挑')
    }
    return parts.join(' ')
  },

  tapRoundCell(event) {
    const ds = event.currentTarget.dataset
    const slotRole = ds.role
    const phase = ds.phase
    const roundIdx = Number(ds.idx)
    const playerId = ds.player ? Number(ds.player) : 0
    const game = this.data.game
    if (game.activeRound !== roundIdx || this.data.currentPhase !== phase) {
      game.activeRound = roundIdx
      this.setData({ game, currentPhase: phase }, () => this.openCellPicker(slotRole, phase, roundIdx, playerId))
      return
    }
    this.openCellPicker(slotRole, phase, roundIdx, playerId)
  },

  openCellPicker(slotRole, phase, roundIdx, playerId) {
    const game = this.data.game
    if (phase === 'night') {
      if (slotRole === '普通狼' || slotRole === '白狼王') {
        // 狼刀是团队行动：只要还有任一狼活着就能刀
        const anyWolfAlive = game.players.some(p =>
          p.active !== false && camp(p.role) === 'wolf' && this.isAliveBeforeNight(p.id, roundIdx))
        if (!anyWolfAlive) {
          wx.vibrateShort()
          wx.showToast({ title: '狼队已全部出局，无法刀人', icon: 'none', duration: 1500 })
          return
        }
        this.openPlayerPicker({ currentTarget: { dataset: { field: 'wolfKill' } } })
        return
      }
      // 预言家/守护/女巫：本人在之前的轮次已出局（被刀或被放逐），今晚不能再发动技能
      if (playerId && !this.isAliveBeforeNight(playerId, roundIdx)) {
        wx.vibrateShort()
        wx.showToast({ title: `${playerId}号已出局，无法再行动`, icon: 'none', duration: 1500 })
        return
      }
      if (slotRole === '预言家') {
        this.openPlayerPicker({ currentTarget: { dataset: { field: 'seer' } } })
        return
      }
      if (slotRole === '守护') {
        this.openPlayerPicker({ currentTarget: { dataset: { field: 'guard' } } })
        return
      }
      if (slotRole === '女巫') {
        this.openWitchActionSheet(roundIdx)
        return
      }
      wx.showToast({ title: '此玩家无夜间技能', icon: 'none', duration: 1200 })
      return
    }
    if (!playerId) {
      wx.showToast({ title: '未分配此号', icon: 'none', duration: 1200 })
      return
    }
    const round = game.rounds[roundIdx]
    const currentVote = round.vote
    const aliveBeforeDay = this.isAliveBeforeDay(playerId, roundIdx)
    const votable = this.isVotable(playerId, roundIdx)
    const hasDayAction = slotRole === '白狼王' || slotRole === '骑士' || slotRole === '猎人'
    if (hasDayAction) {
      // 白狼王自爆 / 骑士挑战 需要本人还活着；
      // 猎人开枪是「死亡触发」——被刀（夜死）或被放逐都能开枪，所以猎人即便已出局仍可发动（被毒/被白狼带走的拦截在选目标时处理）。
      const skillNeedsAlive = slotRole === '白狼王' || slotRole === '骑士'
      if (skillNeedsAlive && !aliveBeforeDay) {
        wx.vibrateShort()
        wx.showToast({ title: `${playerId}号已出局，无法发动技能`, icon: 'none', duration: 1500 })
        return
      }
      const skillLabel = slotRole === '白狼王' ? '白狼王自爆带走' : (slotRole === '骑士' ? '骑士挑战' : '猎人开枪')
      // 技能被对方先发动压制时，连选项都不显示，并提示原因
      let skillBlockedMsg = ''
      if (slotRole === '白狼王' && this.whiteWolfDownedByKnight(round)) skillBlockedMsg = '白狼王已被骑士挑落，无法自爆'
      else if (slotRole === '骑士' && this.knightTakenByWhiteWolf(round)) skillBlockedMsg = '骑士已被白狼王带走，无法挑战'
      else if (slotRole === '猎人') {
        if (this.isHunterPoisoned(round)) skillBlockedMsg = '猎人被毒，不能开枪'
        else if (this.hunterTakenByWhiteWolf(round)) skillBlockedMsg = '猎人被白狼王带走，不能开枪'
      }
      if (skillBlockedMsg && !votable) {
        wx.vibrateShort()
        wx.showToast({ title: skillBlockedMsg, icon: 'none', duration: 1800 })
        return
      }
      const items = []
      const actions = []
      if (!skillBlockedMsg) {
        items.push(skillLabel)
        actions.push('skill')
      }
      if (votable) {
        items.push(`放逐 ${playerId} 号` + (currentVote === String(playerId) ? '（取消）' : ''))
        actions.push('vote')
      }
      items.push('无操作')
      actions.push('noop')
      wx.showActionSheet({
        itemList: items,
        success: res => {
          const act = actions[res.tapIndex]
          if (act === 'skill') {
            const field = slotRole === '白狼王' ? 'whiteTarget' : (slotRole === '骑士' ? 'knightTarget' : 'hunterTarget')
            this.openPlayerPicker({ currentTarget: { dataset: { field } } })
          } else if (act === 'vote') {
            this.toggleVote(playerId, roundIdx)
          } else {
            const r = game.rounds[roundIdx]
            r.vote = ''
            this.markSkipped(r, 'vote', true)
            this.setData({ game }, () => this.refreshAll())
          }
        }
      })
      return
    }
    // 普通玩家白天只能被放逐：已经出局或本轮已被其它方式致死的人，不能再放逐
    if (!votable) {
      wx.vibrateShort()
      wx.showToast({ title: `${playerId}号已出局，无法放逐`, icon: 'none', duration: 1500 })
      return
    }
    this.promptBanish(playerId, roundIdx)
  },

  toggleVote(playerId, roundIdx) {
    const game = this.data.game
    const round = game.rounds[roundIdx]
    const idStr = String(playerId)
    if (round.vote === idStr) {
      round.vote = ''
      this.markSkipped(round, 'vote', false)
    } else {
      round.vote = idStr
      this.markSkipped(round, 'vote', false)
    }
    this.setData({ game }, () => this.refreshAll())
  },

  promptBanish(playerId, roundIdx) {
    const game = this.data.game
    const round = game.rounds[roundIdx]
    const isAlreadyVoted = round.vote === String(playerId)
    wx.showModal({
      title: `${playerId} 号`,
      content: isAlreadyVoted ? `取消放逐 ${playerId} 号？` : (round.vote ? `当前 ${round.vote} 号被放逐。改为放逐 ${playerId} 号？` : `放逐 ${playerId} 号？`),
      confirmText: isAlreadyVoted ? '取消放逐' : '放逐',
      cancelText: '关闭',
      success: res => {
        if (res.confirm) this.toggleVote(playerId, roundIdx)
      }
    })
  },

  applyWitchSave(roundIdx) {
    const game = this.data.game
    const round = game.rounds[roundIdx]
    const used = this.findWitchUsedRound('save')
    if (used >= 0 && used !== roundIdx) {
      wx.showToast({ title: `解药已在第${used + 1}轮使用`, icon: 'none', duration: 1800 })
      return
    }
    if (round.poison) {
      wx.showToast({ title: '本轮已用毒药，同晚只能用一瓶', icon: 'none', duration: 1800 })
      return
    }
    if (!round.wolfKill) {
      wx.showToast({ title: '本轮还没记录狼刀，无法自动救人', icon: 'none', duration: 1800 })
      return
    }
    round.save = String(round.wolfKill)
    this.markSkipped(round, 'save', false)
    this.setData({ game }, () => this.refreshAll())
    wx.showToast({ title: `已救 ${round.save} 号（被刀）`, icon: 'none', duration: 1200 })
  },

  openWitchActionSheet(roundIdx) {
    wx.showActionSheet({
      itemList: ['用解药救人（被刀号）', '用毒药毒人', '无操作（清除）'],
      success: res => {
        if (res.tapIndex === 0) {
          this.applyWitchSave(roundIdx)
        } else if (res.tapIndex === 1) {
          this.openPlayerPicker({ currentTarget: { dataset: { field: 'poison' } } })
        } else if (res.tapIndex === 2) {
          const game = this.data.game
          const round = game.rounds[roundIdx]
          round.save = ''
          round.poison = ''
          this.markSkipped(round, 'save', true)
          this.markSkipped(round, 'poison', true)
          this.setData({ game }, () => this.refreshAll())
        }
      }
    })
  }
})
