/* ===================================================================
 * template.js — 由 index.wxml 转写的渲染函数 renderApp(d)
 * wx:for → map / wx:if → 条件 / {{}} → 模板插值
 * bindtap → data-tap，catchtap → data-catchtap，picker → <select data-change>
 * =================================================================== */
(function () {
  'use strict'

  function esc(s) {
    return String(s == null ? '' : s)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
  }
  var H = esc

  // 通用一行身份组（狼/神/民结构一致，差异用参数）
  function renderGroup(rows, sideLabel, sideClass, groupClass, bodyClass, roleTextFn, dataRoleFn) {
    if (!rows || !rows.length) return ''
    var body = rows.map(function (row, ri) {
      var dataRole = dataRoleFn(row)
      var roleText = roleTextFn(row)
      var statCell = row.empty
        ? '<div class="t-cell stat-cell stat-unset">—</div>'
        : '<div class="t-cell stat-cell stat-' + H(row.statusClass) + '" data-id="' + H(row.id) + '" data-tap="toggleAlive">' + H(row.statusLabel) + '</div>'
      var roundCells = (row.roundCells || []).map(function (cell) {
        return '<div class="t-cell round-cell cell-' + H(cell.phase) + (cell.active ? ' active' : '') + '"' +
          ' data-role="' + H(dataRole) + '" data-phase="' + H(cell.phase) + '" data-idx="' + H(cell.roundIdx) + '" data-player="' + H(row.id) + '"' +
          ' data-tap="tapRoundCell">' + H(cell.text) + '</div>'
      }).join('')
      return '<div class="t-row ' + (row.alive ? '' : 'row-dead') + ' ' + (row.empty ? 'row-empty' : '') + '">' +
        '<div class="t-cell role-cell">' + H(roleText) + '</div>' +
        '<div class="t-cell num-cell num-chip ' + (row.empty ? 'empty' : '') + '" data-role="' + H(dataRole) + '" data-idx="' + ri + '" data-tap="openSlotPicker">' + H(row.idLabel) + '</div>' +
        statCell +
        roundCells +
        '</div>'
    }).join('')
    return '<div class="t-group ' + groupClass + '">' +
      '<div class="cat-side ' + sideClass + '">' + H(sideLabel) + '</div>' +
      '<div class="group-body ' + bodyClass + '">' + body + '</div>' +
      '</div>'
  }

  function renderApp(d) {
    d = d || {}
    var cr = d.currentRound || {}
    var cfg = (d.game && d.game.config) || { wolfCount: 0, hasWhiteWolf: false, gods: [], villagerCount: 0 }
    var html = ''

    html += '<div class="page">'

    /* ===== Top bar ===== */
    html += '<div class="topbar">' +
      '<div class="brand">狼人杀法官 · 第' + H(cr.n) + '轮</div>' +
      '<div class="topbar-stats">' +
      '<div class="pill status" data-tap="openWelcomeGuide">活 ' + H(d.aliveCount) + '/' + H(d.activeCount) + '</div>' +
      '<div class="pill win ' + H(d.winClass) + '">' + H(d.winText) + '</div>' +
      '<div class="pill camps">' + H(d.campCountText) + '</div>' +
      '</div>' +
      '<div class="topbar-actions">' +
      '<div class="icon-btn big" data-tap="openConfigModal">⚙ 配置</div>' +
      '<div class="icon-btn big" data-tap="openSpeakerModal">🎲 抽首发</div>' +
      '<div class="icon-btn big" data-tap="toggleHistory">📜 历史</div>' +
      '<div class="icon-btn big" data-tap="openSpeechModal">⏱ 计时</div>' +
      '<div class="icon-btn big ' + (d.nightMusicPlaying ? 'on' : '') + '" data-tap="toggleNightMusic">' + (d.nightMusicPlaying ? '■ 停' : '♪ 音乐') + '</div>' +
      '<div class="icon-btn big danger" data-tap="resetGame">↻ 重置</div>' +
      '</div>' +
      '</div>'

    /* ===== Main table ===== */
    var headRounds = (d.roundColumns || []).map(function (r) {
      return '<div class="t-cell round-cell head-round ' + H(r.phase) + ' ' + (r.active ? 'active' : '') + '"' +
        ' data-idx="' + H(r.idx) + '" data-phase="' + H(r.phase) + '" data-tap="selectRound">' + H(r.label) + '</div>'
    }).join('')

    html += '<div class="main-table"><div class="table-scroll"><div class="t-table">' +
      '<div class="t-row t-head">' +
      '<div class="t-cell cat-cell">类别</div>' +
      '<div class="t-cell role-cell">角色</div>' +
      '<div class="t-cell num-cell">号</div>' +
      '<div class="t-cell stat-cell">状态</div>' +
      headRounds +
      '</div>'

    html += renderGroup(d.wolfGroup, '狼', 'wolf', 'group-wolf', 'body-wolf',
      function (row) { return row.slotRole }, function (row) { return row.slotRole })
    html += renderGroup(d.godGroup, '神', 'god', '', '',
      function (row) { return row.slotRole }, function (row) { return row.slotRole })
    html += renderGroup(d.villagerGroup, '民', 'villager', 'group-villager', 'body-villager',
      function () { return '平民' }, function () { return '平民' })

    html += '</div></div></div>' // t-table / table-scroll / main-table

    /* ===== Round deaths ===== */
    html += '<div class="round-deaths">' +
      '<div class="rd-line rd-line-death">' +
      '<div class="rd-title">第' + H(cr.n) + '轮死亡</div>' +
      '<div class="rd-item"><span class="rd-phase night">夜</span><span class="rd-deaths">' + H(d.currentNightDeathText) + '</span></div>' +
      '<div class="rd-item"><span class="rd-phase day">天</span><span class="rd-deaths">' + H(d.currentDayDeathText) + '</span></div>' +
      '</div>' +
      '<div class="rd-line rd-line-actions">' +
      '<div class="ph-btn primary" data-tap="addRound">加一轮</div>' +
      '<div class="ph-btn" data-tap="saveCurrent">存档</div>' +
      '<div class="rd-camp">' + H(d.campCountText) + '</div>' +
      '</div>' +
      '</div>'

    /* ===== Warnings ===== */
    if (d.hasWarnings) {
      html += '<div class="warn-strip">' +
        (d.warnings || []).map(function (item) {
          return '<div class="warn ' + H(item.type) + '">' + H(item.text) + '</div>'
        }).join('') +
        '</div>'
    }

    /* ===== History panel ===== */
    if (d.historyExpanded) {
      var scoresInner
      if (d.scoresEmpty) {
        scoresInner = '<div class="scores-empty">还没有积分。保存当局时若分胜负，胜方全员+1。</div>'
      } else {
        scoresInner = '<div class="scores-list">' +
          (d.scoresList || []).map(function (item, rank) {
            return '<div class="score-row"><div class="score-rank">' + (rank + 1) + '</div>' +
              '<div class="score-name">' + H(item.name) + '</div>' +
              '<div class="score-value">' + H(item.score) + '</div></div>'
          }).join('') +
          '</div>' +
          '<div class="scores-actions"><div class="pa-btn cancel" data-tap="clearScores">清零积分</div></div>'
      }
      var rulesInner = d.rulesExpanded
        ? '<div class="rules-content">' + (d.roleTips || []).map(function (tip) {
            return '<div class="rule-item ' + H(tip.camp) + '"><div class="rule-name">' + H(tip.name) + '</div>' +
              '<div class="rule-text">' + H(tip.text) + '</div></div>'
          }).join('') + '</div>'
        : ''
      var historyInner = !d.hasHistory
        ? '<div class="history-empty">暂无历史</div>'
        : (d.history || []).map(function (item, index) {
            return '<div class="history-item"><div>' +
              '<div class="history-name">' + H(item.displayName) + '</div>' +
              '<div class="history-meta">保存：' + H(item.savedAt) + '｜' + H(item.roundCount) + '轮</div></div>' +
              '<div class="history-actions">' +
              '<div class="pa-btn" data-index="' + index + '" data-tap="loadHistory">载入</div>' +
              '<div class="pa-btn cancel" data-index="' + index + '" data-tap="deleteHistory">删</div>' +
              '</div></div>'
          }).join('')

      html += '<div class="history-panel">' +
        '<div class="history-topbar"><div class="back-btn" data-tap="toggleHistory">← 返回</div>' +
        '<div class="history-title">历史 · 积分 · 规则</div></div>' +
        '<div class="panel-title scores-head" data-tap="toggleScores"><span>积分榜</span><span>' + (d.scoresExpanded ? '▴' : '▾') + '</span></div>' +
        (d.scoresExpanded ? '<div class="scores-content">' + scoresInner + '</div>' : '') +
        '<div class="panel-title" data-tap="toggleRules">规则速查 ' + (d.rulesExpanded ? '▴' : '▾') + '</div>' +
        rulesInner +
        '<div class="panel-title">历史场次</div>' +
        historyInner +
        '</div>'
    }

    /* ===== Player picker ===== */
    if (d.pickerOpen) {
      var pickerNoop = d.pickerMode !== 'slotMulti'
        ? '<div class="picker-noop" data-tap="clearPlayerPick">— 无操作 / 清除当前选择 —</div>'
        : '<div class="picker-noop multi-hint">多选模式：点号切换选中，受上限约束，点底部"完成"应用</div>'
      var grid = (d.pickerGroups || []).map(function (grp) {
        return '<div class="picker-row">' +
          (grp.cells || []).map(function (cell) {
            return '<div class="pg-btn ' + H(cell.camp) + ' ' + (cell.selected ? 'selected' : '') + ' ' +
              (cell.alive ? '' : 'dead') + ' ' + (cell.active ? '' : 'inactive') + ' ' + (cell.knifed ? 'knifed' : '') + '"' +
              ' data-id="' + H(cell.id) + '" data-tap="confirmPlayerPick">' +
              (!cell.alive ? '<div class="pg-dead-mark">✕</div>' : '') +
              (cell.dangerLabel ? '<div class="pg-danger-mark">' + H(cell.dangerLabel) + '</div>' : '') +
              '<div class="pg-id">' + H(cell.id) + '</div>' +
              '<div class="pg-role">' + H(cell.role) + '</div>' +
              (cell.nameLabel ? '<div class="pg-name">' + H(cell.nameLabel) + '</div>' : '') +
              '</div>'
          }).join('') +
          '</div>'
      }).join('')
      var pickerActions = d.pickerMode === 'slotMulti'
        ? '<div class="picker-actions">' +
            '<div class="pa-btn cancel" data-tap="clearSlotMulti">全部清除</div>' +
            '<div class="pa-btn cancel" data-tap="closePlayerPicker">取消</div>' +
            '<div class="pa-btn primary" data-tap="confirmSlotMulti">完成 · 应用</div></div>'
        : '<div class="picker-actions"><div class="pa-btn cancel" data-tap="closePlayerPicker">取消</div></div>'
      html += '<div class="picker-mask" data-catchtap="closePlayerPicker">' +
        '<div class="picker-sheet" data-catchtap="noop">' +
        '<div class="picker-header"><div class="picker-title">' + H(d.pickerTitle) + '</div>' +
        '<div class="picker-close" data-tap="closePlayerPicker">×</div></div>' +
        pickerNoop +
        '<div class="picker-grid">' + grid + '</div>' +
        pickerActions +
        '</div></div>'
    }

    /* ===== Welcome guide ===== */
    if (d.showWelcomeGuide) {
      html += '<div class="welcome-mask" data-catchtap="closeWelcomeGuide">' +
        '<div class="welcome-card" data-catchtap="noop">' +
        '<div class="welcome-title">配置人数 + 分发身份</div>' +
        '<div class="welcome-sub">默认 5狼5神5民 共 15 人</div>' +
        '<div class="welcome-body">' +
        '<div>· 点⚙改人数 / 取消白狼王 / 选神职</div>' +
        '<div>· 点表格"号"格分发身份</div>' +
        '<div>· 主表行=角色，列=每轮（夜/天），单元格自动汇总</div>' +
        '</div>' +
        '<div class="welcome-actions">' +
        '<div class="pa-btn" data-tap="openConfigFromGuide">去配置</div>' +
        '<div class="pa-btn cancel" data-tap="closeWelcomeGuide">默认开打</div>' +
        '</div></div></div>'
    }

    /* ===== Config modal ===== */
    if (d.configOpen) {
      var godChips = (d.godSelections || []).map(function (g) {
        return '<div class="god-bigchip ' + (g.on ? 'on' : '') + '" data-role="' + H(g.name) + '" data-tap="toggleGod">' + H(g.name) + '</div>'
      }).join('')
      var quickSet = ''
      if (!d.quickSetCollapsed) {
        var qsGrid = (d.playerCells || []).map(function (p) {
          return '<div class="qs-cell ' + H(p.camp) + ' ' + ((d.quickSetMarks || {})[p.id] ? 'selected' : '') + '" data-id="' + H(p.id) + '" data-tap="toggleQuickSetPlayer">' +
            '<div class="qs-id">' + H(p.id) + '</div>' +
            (p.role !== '未分配' ? '<div class="qs-role">' + H(p.role) + '</div>' : '') +
            '</div>'
        }).join('')
        var godRoleBtns = (d.godRoleButtons || []).map(function (grb) {
          return '<div class="qs-role-btn god" data-role="' + H(grb.role) + '" data-tap="applyQuickRole">' + H(grb.label) + '</div>'
        }).join('')
        quickSet = '<div class="quick-set-modal">' +
          '<div class="qs-grid">' + qsGrid + '</div>' +
          '<div class="qs-selected">' + H(d.quickSetSelectedText) + '</div>' +
          (d.unsetCount > 0 ? '<div class="qs-fill" data-tap="fillRemainingVillagers">⚡ 剩余 ' + H(d.unsetCount) + ' 号一键设为平民</div>' : '') +
          '<div class="qs-roles">' +
          '<div class="qs-role-btn wolf" data-role="普通狼" data-tap="applyQuickRole">普狼</div>' +
          (cfg.hasWhiteWolf ? '<div class="qs-role-btn wolf" data-role="白狼王" data-tap="applyQuickRole">白狼王</div>' : '') +
          godRoleBtns +
          '<div class="qs-role-btn villager" data-role="平民" data-tap="applyQuickRole">平民</div>' +
          '<div class="qs-role-btn unset" data-role="未分配" data-tap="applyQuickRole">未分配（撤销）</div>' +
          '</div></div>'
      }
      html += '<div class="config-mask" data-catchtap="closeConfigModal">' +
        '<div class="config-card" data-catchtap="noop">' +
        '<div class="cfg-modal-head"><div class="cfg-modal-title">配置牌局 · 共 ' + H(d.totalCount) + ' 人</div>' +
        '<div class="cfg-modal-close" data-tap="closeConfigModal">×</div></div>' +
        // 狼
        '<div class="cfg-section">' +
        '<div class="cfg-row"><div class="cfg-row-label">狼 ' + H(cfg.wolfCount) + '</div>' +
        '<div class="big-step" data-which="wolf" data-delta="-1" data-tap="adjustCount">−</div>' +
        '<div class="cfg-row-val">' + H(cfg.wolfCount) + '</div>' +
        '<div class="big-step" data-which="wolf" data-delta="1" data-tap="adjustCount">＋</div></div>' +
        '<div class="cfg-row"><div class="cfg-row-label">含白狼王</div>' +
        '<div class="big-toggle ' + (cfg.hasWhiteWolf ? 'on' : '') + '" data-tap="toggleWhiteWolf">' + (cfg.hasWhiteWolf ? '✓ 启用' : '○ 关闭') + '</div></div>' +
        '</div>' +
        // 神职
        '<div class="cfg-section">' +
        '<div class="cfg-section-label">神职（共 ' + H(cfg.gods.length) + ' 个）</div>' +
        '<div class="god-bigchips">' + godChips + '</div>' +
        '</div>' +
        // 民
        '<div class="cfg-section">' +
        '<div class="cfg-row"><div class="cfg-row-label">民 ' + H(cfg.villagerCount) + '</div>' +
        '<div class="big-step" data-which="villager" data-delta="-1" data-tap="adjustCount">−</div>' +
        '<div class="cfg-row-val">' + H(cfg.villagerCount) + '</div>' +
        '<div class="big-step" data-which="villager" data-delta="1" data-tap="adjustCount">＋</div></div>' +
        '</div>' +
        // 批量分发
        '<div class="cfg-section">' +
        '<div class="cfg-section-label cfg-section-flex" data-tap="toggleQuickSetPanel">' +
        '<span>批量分发身份 · 待分 ' + H(d.unsetCount) + '</span>' +
        '<span>' + (d.quickSetCollapsed ? '▾ 展开' : '▴ 收起') + '</span></div>' +
        quickSet +
        '</div>' +
        '<div class="cfg-actions"><div class="pa-btn" data-tap="closeConfigModal">完成</div></div>' +
        '</div></div>'
    }

    /* ===== Speech timer modal ===== */
    if (d.speechModalShow) {
      var opts = (d.speechOptions || []).map(function (label, i) {
        return '<option value="' + i + '"' + (i === d.speechDurationIndex ? ' selected' : '') + '>' + H(label) + '</option>'
      }).join('')
      html += '<div class="speech-mask" data-catchtap="closeSpeechModal">' +
        '<div class="speech-card" data-catchtap="noop">' +
        '<div class="speech-close" data-tap="closeSpeechModal">×</div>' +
        '<div class="speech-label">发言计时 · ' + H(d.speechDurationLabel) + '</div>' +
        '<select class="speech-picker-select" data-change="onSpeechDurationChange">' + opts + '</select>' +
        '<div class="speech-time ' + (d.speechLeft <= 10 ? 'warn' : '') + '">' + H(d.speechLeftText) + '</div>' +
        '<div class="speech-actions">' +
        '<div class="speech-btn" data-tap="startSpeechTimer">' + (d.speechRunning ? '⏸计时中' : '▶开始') + '</div>' +
        '<div class="speech-btn primary" data-tap="nextSpeaker">下一位</div>' +
        '<div class="speech-btn" data-tap="resetSpeechTimer">重置</div>' +
        '<div class="speech-btn ' + (d.speechLoop ? 'on' : '') + '" data-tap="toggleSpeechLoop">' + H(d.speechLoopText) + '</div>' +
        '</div></div></div>'
    }

    /* ===== Speaker roll modal ===== */
    if (d.speakerModalShow) {
      var sr = d.speakerRoll || {}
      html += '<div class="speaker-mask" data-catchtap="closeSpeakerModal">' +
        '<div class="speaker-card" data-catchtap="noop">' +
        '<div class="speaker-close" data-tap="closeSpeakerModal">×</div>' +
        '<div class="speaker-label">' + (sr.running ? '抽签中...' : (sr.winner ? '首发言玩家' : '点下方按钮开始抽签')) + '</div>' +
        '<div class="speaker-num ' + (sr.running ? 'rolling' : '') + ' ' + (sr.winner ? 'winner' : '') + '">' + H(sr.winner || sr.current || '?') + '</div>' +
        (sr.winner ? '<div class="speaker-sub">' + H(sr.winner) + '号 开始发言</div>' : '') +
        (sr.winner ? '<div class="speaker-direction ' + (sr.direction === 'CW' ? 'cw' : 'ccw') + '">' +
          '<span class="dir-arrow">' + (sr.direction === 'CW' ? '↻' : '↺') + '</span>' +
          '<span class="dir-label">' + H(sr.directionLabel) + '发言</span></div>' : '') +
        '<div class="speaker-actions">' +
        '<div class="speech-btn primary" data-tap="startSpeakerRoll">' + (sr.running ? '抽签中...' : (sr.winner ? '🎲 重新抽' : '🎲 开始抽')) + '</div>' +
        ((sr.winner || sr.running) ? '<div class="speech-btn" data-tap="resetSpeakerRoll">清除</div>' : '') +
        '</div></div></div>'
    }

    /* ===== Phase toast modal ===== */
    if (d.phaseToastShow) {
      html += '<div class="phase-mask" data-catchtap="closePhaseToast">' +
        '<div class="phase-card" data-catchtap="noop">' +
        '<div class="phase-close" data-tap="closePhaseToast">×</div>' +
        '<div class="phase-title">' + H(d.phaseToastTitle) + '</div>' +
        '<div class="phase-deaths">' + H(d.phaseToastDeaths) + '</div>' +
        '<div class="phase-sub">' + H(d.phaseToastSub) + '</div>' +
        '</div></div>'
    }

    /* ===== Game over modal ===== */
    if (d.gameOverShow) {
      html += '<div class="game-over-mask" data-catchtap="closeGameOver">' +
        '<div class="game-over-card ' + H(d.gameOverClass) + '" data-catchtap="noop">' +
        '<div class="go-title">GAME OVER</div>' +
        '<div class="go-result">' + H(d.gameOverText) + '</div>' +
        '<div class="go-sub">' + H(d.campCountText) + '</div>' +
        '<div class="go-close" data-tap="closeGameOver">关闭</div>' +
        '</div></div>'
    }

    html += '</div>' // .page
    return html
  }

  window.renderApp = renderApp
})()
