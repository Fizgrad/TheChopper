'use strict'
const Lan = (() => {
  let link = null,
    roundNo = 0,
    myPause = false,
    theirPause = false,
    myAgain = false,
    theirAgain = false
  let disconnected = ''
  const errors = {
    full: '这组配对码已有两人对打，换一个试试。',
    timeout: '暂时没等到球友，请核对双方的配对码。',
    version: '两台设备的游戏版本不同，请都刷新后重试。',
    unsupported: '这个浏览器无法直连。请用新版浏览器打开 HTTPS 试玩页，或使用本地球馆。',
    unreachable: '两台设备未能直连。请连接同一 Wi-Fi，避开访客网络，或使用本地球馆。',
    network: localCourt
      ? '未连上本地球馆，请确认电脑仍在运行局域网服务。'
      : '配对服务暂时连不上，请检查网络或使用本地球馆。',
    left: '球友已离开房间。',
    lost: '与球友的连接中断，请重新配对。',
  }
  const statuses = {
    idle: '两台设备输入相同的 6 位数字，自动开局',
    joining: '正在连接球馆…',
    waiting: '等待球友输入上方配对码…',
    linking: '找到球友，正在连接…',
  }
  function panel() {
    return `<div class="duelHero" aria-hidden="true">
        <canvas width="340" height="228"></canvas><span>VS</span><canvas width="340" height="228"></canvas>
      </div>
      <div class="duelBody">
        <div class="duelTitle"><b>配对码</b><small>${icon('wifi')} ${localCourt ? '本地球馆' : '同一 Wi-Fi'}</small></div>
        <label class="duelDigits">
        <input id="lanCode" type="text" inputmode="numeric" pattern="[0-9]{6}" autocomplete="off" autocapitalize="off" enterkeyhint="go" spellcheck="false" aria-label="6 位配对码" aria-describedby="pairStatus" />
        ${'<span aria-hidden="true"></span>'.repeat(6)}
        </label>
        <div id="pairStatus" role="status"></div>
        <div class="row duelActions">
          ${block('随机生成配对码', 'lanRandom', true)}
          ${block('重试', 'lanRetry', true)}
          ${block('取消配对', 'lanCancel')}
        </div>
        <small class="duelRules">单局 11 分　·　自带球拍和招式　·　不计世界积分</small>
        <details class="duelInfo"><summary>${localCourt ? '怎样邀请球友？' : '联网配对 · 局域网直连　如何离线玩？'}</summary>
        ${
          localCourt
            ? '<p>两台设备连上同一网络，用浏览器打开电脑终端显示的同一局域网地址。游戏由这台电脑转发对战数据，无需外网。</p>'
            : '<p>用同一 Wi-Fi 打开游戏。配对时需要联网，PeerJS 协助建立连接，开局后两台设备直接交换击球和跑位。请只把配对码告诉球友。</p><p>不上网也能玩。提前下载 GitHub 项目并在电脑上运行 <code>npm ci</code> 安装依赖。之后运行 <code>npm run lan</code>，两台设备打开终端显示的同一个局域网地址。</p>'
        }
        <p>先进入的球友执红先发球，每两分换发。10 平后每分换发，领先两分获胜。再来一局交换先发。</p></details>
      </div>`
  }
  function paintTeams() {
    const old = c
    try {
      modal.querySelectorAll('.duelHero canvas').forEach((canvas, i) => {
        c = canvas.getContext('2d')
        c.translate(i ? 184 : 153, i ? 269 : 259)
        c.scale(i ? 1.32 : -1.32, 1.32)
        c.lineJoin = c.lineCap = 'round'
        const contact = {
          kind: i ? 'drive' : 'chop',
          action: i ? 'l' : 'c',
          dx: 72,
          dy: -78,
          time: i ? 0.06 : -0.065,
        }
        player(2, true, 0, athletePose(2, true, null, contact), false, false, 1, false, duelTints[i])
      })
    } finally {
      c = old
    }
  }
  function paintCode() {
    const input = $('#lanCode')
    if (!input) return
    const index = input.selectionStart
    modal.querySelectorAll('.duelDigits span').forEach((cell, i) => {
      cell.textContent = input.value[i] || ''
      cell.classList.toggle('next', i === Math.min(5, index))
    })
  }
  function status(name) {
    if (screen !== 'lan') return
    const waiting = !!link
    const error = errors[name]
    const text = $('#pairStatus')
    const input = $('#lanCode')
    input.readOnly = waiting
    text.className = error ? 'error' : waiting ? 'busy' : ''
    text.textContent = error || statuses[name]
    modal.querySelector('.duelDigits').classList.toggle('waiting', waiting)
    modal.querySelector('[data-do="lanRandom"]').hidden = waiting
    modal.querySelector('[data-do="lanCancel"]').hidden = !waiting
    modal.querySelector('[data-do="lanRetry"]').hidden = !error || input.value.length !== 6
    paintCode()
  }
  function mount() {
    paintTeams()
    const input = $('#lanCode')
    input.addEventListener('input', () => {
      if (link) return
      const value = input.value.normalize('NFKC').replace(/\D/g, '').slice(0, 6)
      if (input.value !== value) input.value = value
      status('idle')
      if (value.length === 6) join()
    })
    for (const ev of ['click', 'keyup', 'select', 'focus']) input.addEventListener(ev, paintCode)
    status('idle')
  }
  function close() {
    const old = link
    link = null
    old?.close()
  }
  function cancel() {
    close()
    const input = $('#lanCode')
    input.value = ''
    status('idle')
    input.focus()
  }
  function random() {
    if (link) return
    $('#lanCode').value = String(crypto.getRandomValues(new Uint32Array(1))[0] % 1000000).padStart(6, '0')
    join()
  }
  function join() {
    if (link || screen !== 'lan') return
    const input = $('#lanCode')
    if (!/^\d{6}$/.test(input.value)) return
    input.blur()
    const current = (link = new LanLink({
      status,
      start() {
        if (link !== current || screen !== 'lan') return
        roundNo = 0
        begin()
      },
      message: (m) => {
        if (link === current) message(m)
      },
      end: (reason) => {
        if (link !== current) return
        link = null
        if (screen === 'lan') return status(reason)
        if (!game?.duel) return
        disconnected = errors[reason] || errors.lost
        if (game.phase === 'over') return show('result', true)
        leave()
        show('lanLost')
      },
    }))
    current.join(input.value).catch(() => current.fail('network'))
  }
  function begin() {
    disconnected = ''
    myAgain = theirAgain = myPause = theirPause = false
    start({ mode: 'lan', seat: link.seat, first: roundNo % 2, ai: 0, diff: 1, games: 1, venue: 0 })
    game.announce()
    if (document.hidden) pause()
  }
  function send(type, value) {
    link?.send({ type, round: roundNo, value })
  }
  function message(m) {
    if (!game?.duel || m.round !== roundNo) return
    if (m.type === 'again' && game.phase === 'over') {
      theirAgain = true
      return checkAgain()
    }
    if (game.phase === 'over') return
    if (m.type === 'play') {
      game.accept(m.value)
    } else if (m.type === 'pause' && typeof m.value === 'boolean') {
      theirPause = m.value
      if (theirPause && !paused) pause(true)
      else if (!theirPause && !myPause && paused) resume()
      else if (screen === 'pause') show('pause', true)
    }
  }
  function hold(value) {
    if (value !== myPause) {
      myPause = value
      send('pause', value)
    }
    return theirPause
  }
  function pausePage() {
    const who = theirPause ? (myPause ? '双方已暂停' : '球友暂停了对局') : '已为双方暂停'
    const ms = link?.ping
    return (
      `<p class="tip">${who}${ms ? '　·　往返 ' + ms + ' ms' : ''}</p>` +
      (myPause
        ? row(block('继续对局', 'resume', true), block('招式配置器', 'bindings'), block('设置', 'settings'))
        : '<p>球友继续后将自动恢复。</p>') +
      row(myPause ? block('操作指南', 'help') : '', block('退出对局', 'confirm'))
    )
  }
  function lostPage() {
    return (
      `<div class="intro">${icon('duel')}<div><h3>${disconnected}</h3><p>本场没有计入战绩或积分。</p></div></div>` +
      row(block('主菜单', 'home'), block('重新配对', 'lanNew', true))
    )
  }
  function ready(g) {
    if (g.server || !g.readyToServe)
      return `<div class="ready duelWait"><small>${g.server ? '等待对方发球 · 可提前跑位' : '等待对方就位'}</small></div>`
    return `<div class="ready">${btn('发球 <kbd>空格</kbd>', 'key: ', 'block primary serve')}<small>${g.notice || '轮到你发球'}</small></div>`
  }
  function result() {
    const g = game
    const state =
      disconnected ||
      (myAgain ? '等待球友接受再战…' : theirAgain ? '球友想再来一局！' : '好友对战 · 不计入生涯和世界积分')
    return (
      `${!g.winner ? confetti() : ''}<div class="result">${icon(g.winner ? 'bat' : 'cup')}<h3>${g.winner ? '惜败' : '比赛胜利'}</h3>
       <strong><span class="setScore">${g.history[0]}</span></strong>
       <p>${g.color[0]} · 我方　对阵　${g.rivalColor[0]} · 球友</p></div>
       <div class="metrics"><span>最长回合<b>${g.stats.max}</b></span><span>成功回球<b>${g.stats.returns}</b></span><span>进攻得分<b>${g.stats.attacks}</b></span><span>最高 RPM<b>${g.stats.rpm}</b></span></div>
       <p class="tip" role="status">${state}</p>` +
      row(
        block('主菜单', 'home'),
        disconnected
          ? block('重新配对', 'lanNew', true)
          : block(myAgain ? '已邀请' : theirAgain ? '接受再战' : '再来一局', 'lanAgain', true, myAgain),
      )
    )
  }
  function again() {
    if (!link || !game?.duel || game.phase !== 'over' || myAgain) return
    myAgain = true
    send('again')
    checkAgain()
  }
  function checkAgain() {
    if (myAgain && theirAgain && link) {
      roundNo++
      begin()
    } else show('result', true)
  }
  window.addEventListener('pagehide', close)
  window.addEventListener('pageshow', (e) => {
    if (!e.persisted || link) return
    if (screen === 'lan') return status('idle')
    if (!game?.duel) return
    disconnected = errors.lost
    if (game.phase === 'over') return show('result', true)
    leave()
    show('lanLost')
  })
  return { panel, mount, join, random, cancel, close, hold, pausePage, ready, lostPage, result, again, send }
})()
