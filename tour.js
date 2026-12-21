'use strict'
const WorldTour = (() => {
  let stop = 0
  const select = (id) => {
    if (tourStops[id]) stop = id
  }
  const entry = () => {
    const stats = worldStanding(data)
    return btn(
      icon('cup') +
        '<span>世界积分 <b>' +
        stats.total +
        '</b></span><small>计入 ' +
        stats.count +
        ' / 8 站</small>' +
        icon('arrow'),
      'world',
      'worldEntry',
    )
  }
  function overview(stats) {
    const slots = Array.from(
      { length: rankingLimit },
      (_, i) => '<i class="' + (i < stats.count ? 'earned' : '') + '"></i>',
    ).join('')
    return `<div class="worldBanner"><div><small>当前世界积分</small><strong>${stats.total.toLocaleString('en-US')}</strong></div>
      <div class="worldSlots"><b>计入 ${stats.count} / ${rankingLimit} 站</b><div>${slots}</div>
      <small>个人最高　${data.pointsBest} 分</small></div></div>`
  }
  function calendar(stats) {
    return `<p class="tourNote">每站三轮，每轮一局 11 分。赢球就晋级，输球保留已拿到的积分。随时可以回来继续下一轮。</p>
      <div class="tourStops">${tourStops
        .map((s, i) => {
          const id = stages.length + i
          const next = tourRound(data, i)
          const current = stats.entries[id]
          const rival = rivals[s.opponents[next]][0]
          const info = current.points ? '本站 ' + current.points + ' 分' : '争取首胜'
          return btn(
            `<span class="stopCap">${s.cap}<small>冠军分</small></span><span class="stopName"><b>${s.name}</b>
          <small>${roundNames[next]} · ${rival}</small></span><span class="stopBadge${next ? ' continuing' : ''}">${next ? '续赛' : info}</span>${icon('arrow')}`,
            'draw:' + i,
            'stopRow',
          )
        })
        .join('')}</div>
      <div class="careerStop">${listing('cup', '生涯正赛', stages[data.stage] + ' · 胜出可得 ' + careerPoints[data.stage] + ' 分', 'career')}</div>`
  }
  function breakdown(stats) {
    const today = rankingDay()
    const items = stats.sorted.map((e, i) => {
      const mark = e.counted ? i + 1 : e.points ? '候补' : '—'
      const state = e.points
        ? e.finish + ' · ' + (e.date + rankingDays - today) + ' 天后到期'
        : '冠军 ' + rankingEvents[e.id].awards.at(-1) + ' 分'
      return `<div class="worldLine${e.counted ? ' counted' : ''}"><em>${mark}</em><span>${e.name}<small>${state}</small></span><b>${e.points || '—'}</b></div>`
    })
    return `<p class="tourNote">近 52 个自然周内，每站取最高成绩，再把分数最高的 8 站相加。成绩到期后自动递补，赛季更替不清零。</p>
      <div class="worldLine worldSummary"><strong>当前合计　${stats.total} 分</strong><small>生涯模拟排名　#${careerPosition(stats.total)}</small></div>
      <div class="worldLines">${items.join('')}</div>
      <p class="tourNote">巡回赛打进四强、决赛和夺冠分别获得冠军分的 40%、70% 和 100%。更高成绩替换前一轮，重复达成同一成绩可刷新有效期。生涯正赛胜出按本站冠军分计入。</p>
      <small>训练、自由对战、经典决赛和残局练习不计积分。模拟排名仅用于生涯与赞助。</small>`
  }
  function panel(details = false) {
    const stats = worldStanding(data)
    return (
      overview(stats) +
      segment(['巡回赛程', '积分明细'], +details, 'worldTab') +
      (details ? breakdown(stats) : calendar(stats))
    )
  }
  function draw() {
    const site = tourStops[stop],
      cfg = tourMatch(data, stop),
      event = rankingEvents[stages.length + stop]
    const stats = worldStanding(data),
      best = stats.entries[stages.length + stop].points
    const gain = Math.max(0, event.awards[cfg.round] - Math.max(best, stats.cutoff))
    return `<div class="drawHeader"><h3>${site.name}</h3><span>${levels[cfg.diff]} · 单局 11 分</span></div>
      <div class="tourDraw">${site.opponents
        .map(
          (ai, i) => `<div class="${i === cfg.round ? 'nextRound' : i < cfg.round ? 'wonRound' : ''}">
      <small>${i < cfg.round ? '✓ ' : ''}${roundNames[i]}</small><strong>${rivals[ai][0]}</strong><span>胜出 ${event.awards[i]} 分</span></div>`,
        )
        .join('')}</div>
      ${scout(cfg.ai)}
      <p class="tip">本站最佳 ${best} 分　·　${gain ? '本轮胜出总分 +' + gain : '本轮胜出总分不变'}</p>
      ${kitLine()}${row(block('查看积分', 'points'), block('出战' + roundNames[cfg.round], 'enterTour', true))}
      <small>每轮赢球后自动保存。使用自己的技能和球拍，固定标准球速，不消耗生涯精力。</small>`
  }
  function result(award) {
    if (!award) return ''
    const { id, win, tier, delta, total, prior, tour, counted } = award
    const name = rankingEvents[id].name
    const label = !win
      ? tour && tier
        ? '止步' + roundNames[tier] + ' · 保留已得积分'
        : '本场未晋级'
      : (tour && tier < 2 ? '锁定' + finishNames[tier] : '冠军') + ' ' + award.award + ' 分'
    const reason = !win
      ? '下次可重新挑战'
      : delta
        ? prior
          ? '替换本站原成绩'
          : delta < award.award
            ? '替换第 8 站成绩'
            : '计入最佳 8 站'
        : prior >= award.award
          ? prior === award.award
            ? '有效期已刷新'
            : '保留本站更高成绩'
          : !counted
            ? '列为候补'
            : '总分不变'
    return btn(
      `<span><b>${name}</b><small>${label} · ${reason}</small></span><span><b>世界积分 ${total}</b><em>+${delta}</em></span>${icon('arrow')}`,
      'points',
      'worldResult',
    )
  }
  function nextLabel(g) {
    if (g.cfg.mode === 'career') return '返回生涯'
    if (g.cfg.mode !== 'tour') return '再来一次'
    return g.pointAward?.win
      ? g.cfg.round === 2
        ? '返回巡回赛'
        : '进入' + roundNames[g.cfg.round + 1]
      : '重战本站'
  }
  function again(g) {
    select(g.cfg.stop)
    const done = g.cfg.round === 2 && g.pointAward?.win
    leave()
    show('world')
    if (!done) show('tourInfo')
  }
  return {
    entry,
    overview,
    panel,
    draw,
    select,
    result,
    nextLabel,
    again,
    match: () => tourMatch(data, stop),
  }
})()
