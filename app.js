'use strict'
const $ = (s) => document.querySelector(s)
const home = $('#home'),
  play = $('#play'),
  modal = $('#modal')
// Match phone layouts in both orientations, including an embedded web view.
const phoneLayout = matchMedia('(max-width: 600px), (max-height: 600px) and (max-width: 1024px)')
let game = null,
  toastTimer
function toast(s) {
  const el = $('#toast')
  el.textContent = s
  el.classList.add('on')
  clearTimeout(toastTimer)
  toastTimer = setTimeout(() => el.classList.remove('on'), 2300)
}
function btn(label, action, cls = '', attr = '') {
  return `<button class="${cls}" data-do="${action}" ${attr}>${label}</button>`
}
function round(id, a, label) {
  return btn(icon(id), a, 'round', `aria-label="${label}" title="${label}"`)
}
function money() {
  return `<span class="money">${icon('coin')}${data.coins.toLocaleString('en-US')}</span>`
}
function renderHome() {
  home.innerHTML = `<div class="sky"></div><div class="glints">${Array.from({ length: 12 }, (_, i) => `<i style="left:${(i * 37 + 45) % 100}%;top:${(i * 53 + 57) % 96}%;animation-delay:-${i * 0.42}s"></i>`).join('')}</div>
 <header>${btn(`<span class="avatar"></span><span class="info"><strong>${data.name}</strong><em>Lv.${level()}</em><span class="track"><b style="width:${data.xp % 100}%"></b></span></span>`, 'profile', 'profile')}
 <aside>${money()}${round(data.sound ? 'sound' : 'muted', 'sound', '音效')}${round('gear', 'settings', '设置')}${round('help', 'help', '玩法说明')}</aside></header>
 ${logo()}
 <nav>${[
   ['cup', '生涯模式', 'career'],
   ['bat', '快速对战', 'quick'],
   ['duel', '局域网对战', 'lan'],
   ['whistle', '训练场', 'coach'],
   ['target', '残局挑战', 'challenges'],
 ]
   .map(([id, n, a]) => btn(`${icon(id)}<strong>${n}</strong>${icon('arrow')}`, a, 'mode'))
   .join('')}</nav>
 <footer>${[
   ['cup', '积分赛', 'world'],
   ['lab', '试拍室', 'lab'],
   ['skill', '技能树', 'skills'],
   ['bag', '器材坊', 'shop'],
   ['book', '图鉴', 'book'],
 ]
   .map(([id, n, a]) =>
     btn(
       `${icon(id)}<strong>${n}</strong>${a === 'skills' && data.sp ? '<i class="dot"></i>' : ''}`,
       a,
       'shortcut',
     ),
   )
   .join('')}</footer>`
}
renderHome()
let screen = '',
  previous = [],
  quick = { ai: 0, diff: 0, games: 1, venue: 0 },
  feed = 0,
  course = nextCourse(data) || 'j',
  part = 0,
  tab = 0,
  selected = 0,
  angle = -13,
  zoom = 1,
  page = 0
let paused = false,
  lastTime = 0,
  raf = 0,
  lastHUD = '',
  lastControls = '',
  outcome = null
const block = (n, a, p = false, disabled = false) =>
  btn(n, a, 'block' + (p ? ' primary' : ''), disabled ? 'disabled' : '')
const row = (...items) => '<div class="row">' + items.join('') + '</div>'
const segment = (items, active, key) =>
  '<div class="seg">' +
  items.map((s, i) => btn(s, key + ':' + i, active === i ? 'active' : '')).join('') +
  '</div>'
let pendingSave = null
const titles = {
  restore: '导入存档',
  career: '生涯模式',
  world: '世界积分',
  points: '世界积分',
  tourInfo: '巡回赛',
  quick: '快速对战',
  lan: '局域网对战',
  lanLost: '对局已结束',
  paris: '巴黎 2003 · 经典决赛',
  challenges: '残局挑战',
  lab: '试拍实验室',
  skills: '技能树',
  shop: '器材坊',
  book: '器材图鉴',
  profile: '球员档案',
  settings: '游戏设置',
  bindings: '招式配置器',
  help: '玩法说明',
  train: '专项训练',
  coach: '训练场',
  pause: '暂停',
  result: '赛后总结',
  confirm: '结束对局',
  sponsor: '赞助合约',
}
let coachState
function show(id, replace = false) {
  if (id === 'bindings' && screen !== id) layoutEditor.begin()
  const preview = id === 'coach' && screen === 'coach' ? coachState?.snapshot() : null
  if (!replace && screen && id !== screen) previous.push(screen)
  screen = id
  modal.hidden = false
  modal.innerHTML = `<section role="dialog" aria-modal="true" aria-label="${titles[id]}"><div class="bar"><h2>${titles[id]}</h2>${['shop', 'career', 'profile'].includes(id) ? money() : ''}${round('close', id === 'result' ? 'home' : 'back', previous.length ? '返回' : '关闭')}</div><div class="body" data-page="${id}">${pages[id]()}</div></section>`
  const portrait = modal.querySelector('[data-rival]')
  if (portrait) {
    const saveCtx = c
    c = portrait.getContext('2d')
    c.translate(130, 400)
    c.scale(2.14, 2.14)
    c.lineJoin = 'round'
    c.lineCap = 'round'
    player(2, true, +portrait.dataset.rival, athletePose(2, true), false, false, 1, false)
    c = saveCtx
  }
  coachState = id === 'coach' ? coachDemo($('#coachDemo'), course, preview) : null
  if (id === 'bindings') layoutEditor.wire()
  if (id === 'lan') Lan.mount()
}
function back() {
  if (screen === 'lan') Lan.close()
  if (screen === 'bindings' && layoutEditor.listening) return layoutEditor.handle('cancelKey')
  const zoom = modal.querySelector('.academy.expanded [data-view="zoom"]')
  if (zoom) return zoom.click()
  if (previous.length) {
    show(previous.pop(), true)
    return
  }
  if (game && screen !== 'result') {
    resume()
    return
  }
  leave()
}
function hide() {
  coachState = null
  modal.hidden = true
  screen = ''
  previous = []
  modal.innerHTML = ''
}
function leave() {
  Lan.close()
  stopCrowd()
  cancelAnimationFrame(raf)
  game = null
  paused = false
  hide()
  play.hidden = true
  home.hidden = false
  renderHome()
}
function refresh() {
  const scroll = $('.body')?.scrollTop
  save()
  show(screen, true)
  if (scroll) $('.body').scrollTop = scroll
}
function scout(i) {
  const [name, type, desc, color] = rivals[i]
  return `<article class="scout" style="--rival:${color}"><div class="portrait"><canvas width="260" height="260" data-rival="${i}"></canvas></div>
 <div><h3>${name} <small>${type}</small></h3><p>${desc}</p></div></article>`
}
function parisLink() {
  return btn(
    `${icon('cup')}<span>巴黎 2003 · 经典决赛<small>施拉格 vs 朱世赫</small></span><b>完整比赛与关键分</b>${icon('arrow')}`,
    'paris',
    'parisLink',
  )
}
function parisBanner() {
  return `<div class="parisBanner"><img src="${venues[3].src}" alt="">
    <span>PARIS 2003</span><strong>世乒赛男单决赛 · 七局四胜</strong>
    <small>历史赛果　施拉格 4 比 2 朱世赫</small>
  </div>`
}
function kitLine() {
  const [a, b, c] = data.kit
  return btn(
    icon('bat') + `<span>${gear[a][0]}　正手 ${gear[b][5]} · 反手 ${gear[c][5]}</span>` + icon('arrow'),
    'shop',
    'kit',
  )
}
function listing(id, t, d, a, info = '') {
  return btn(icon(id) + `<span><b>${t}</b><small>${d}</small></span>${info}` + icon('arrow'), a, 'list')
}
function coachPage() {
  const group = courseGroups.findIndex(([, keys]) => keys.includes(course))
  const selected = techniques[course]
  const learned = data.learned.includes(course)
  const sound = btn(
    icon(data.sound ? 'sound' : 'muted') + (data.sound ? '试听' : '静音'),
    'listen',
    'listen',
    'aria-label="试听' + selected.name + '音效"',
  )
  const cards = courseGroups[group][1]
    .map((key) => {
      const has = data.learned.includes(key)
      return btn(
        `<kbd>${keyLabel(data, key)}</kbd><b>${techniques[key].name}</b><small>${has ? '✓ 已学会' : '待学习'}</small>`,
        'course:' + key,
        'course' + (key === course ? ' chosen' : '') + (has ? ' known' : ''),
        'aria-pressed="' + (key === course) + '"',
      )
    })
    .join('')
  return `<div class="academy">
    <div class="coachHead"><b>${icon('whistle')} 周教练的技术课</b><span>已掌握 <strong>${data.learned.length}</strong> / ${courseKeys.length}</span></div>
    ${segment(
      courseGroups.map(([name]) => name),
      group,
      'group',
    )}
    <div class="courses">${cards}</div>
    <article class="demo">
      <div class="gym">
        <canvas id="coachDemo" width="1100" height="832" aria-label="周教练示范${selected.name}"></canvas>
        <span class="demoTag">动作示范 <b data-view="phase"></b></span>
        <div class="demoViews" role="group" aria-label="示范视角">
          <button data-view="front">正面</button><button data-view="rear">背面</button>
        </div>
      </div>
      <div class="notes"><h3><kbd>${keyLabel(data, course)}</kbd>${selected.name}${sound}</h3><p>${instruction(selected.tip)}</p>
        <div class="beats" role="group" aria-label="分解动作">
          ${lessonBeats[course].map((note, i) => `<button data-beat="${['load', 'hit', 'finish'][i]}"><b>${[course === 'f' ? '倒板' : selected.feed ? '引拍' : '抛球', '触球', '随挥'][i]}</b>${note}</button>`).join('')}
        </div>
        <div class="demoMeta">${demoVariants[course] ? `<div class="variations" role="group" aria-label="示范手法">${demoOptions(course)}</div>` : `<small>${selected.feed ? '来球 · ' + selected.feed : '我方发球'}</small>`}
          <small>成功 ${courseGoal} 次${learned ? '完成复习' : '即可学会'}</small>
          <div class="frameStep" role="group" aria-label="逐帧查看">
            <button data-view="prev" aria-label="上一帧">−1 帧</button>
            <span data-view="time"></span>
            <button data-view="next" aria-label="下一帧">+1 帧</button>
          </div>
        </div>
      </div>
      <div class="demoBar">
        <button data-view="play"></button>
        <input type="range" data-view="slider" min="${demoStart}" max="${demoEnd}" step="1" aria-label="示范进度">
        <select data-view="rate" aria-label="示范速度"><option value="0.25">0.25×</option><option value="0.5">0.5×</option><option value="1">1×</option></select>
        <button data-view="zoom" aria-expanded="false">放大</button>
      </div>
    </article>
    ${row(block('入门教学', 'tutorial'), block((learned ? '复习' : '学习') + ' · ' + selected.name, 'study:' + course, true))}
    <small>全程手动跑位，课程不消耗精力。新招式自动加入操作栏，可在设置里调整。</small>
  </div>`
}
const pages = {
  lan: Lan.panel,
  lanLost: Lan.lostPage,
  coach: coachPage,
  world: () => WorldTour.panel(),
  points: () => WorldTour.panel(true),
  tourInfo: WorldTour.draw,
  bindings: layoutEditor.panel,
  restore:
    () => `<h3>${pendingSave.name} · Lv.${1 + Math.floor(pendingSave.xp / 100)}</h3><p>第 ${pendingSave.season} 赛季 · ${stages[pendingSave.stage]} · ${pendingSave.owned.length} 件器材</p>
 <p class="tip">确认导入会替换当前进度。保留原进度请先导出备份。</p>${row(block('取消', 'back'), block('确认替换', 'applySave', true))}`,
  quick: () => `<div class="caption">选择对手</div>${segment(
    rivals.map((i) => i[0]),
    quick.ai,
    'ai',
  )}${scout(quick.ai)}
 <div class="split"><div><div class="caption">难度</div>${segment(levels, quick.diff, 'diff')}</div><div><div class="caption">赛制 · 每局 11 分</div>${segment(['单局', '三局', '五局', '七局'], (quick.games - 1) / 2, 'games')}</div></div>
 <div class="venue"><span>场地</span>${segment(
   venueStyles.map((v) => v.name),
   quick.venue,
   'venue',
 )}</div>
 ${kitLine()}${row(block('入门教学', 'tutorial'), block('训练场', 'coach'), block('开始对战', 'start:quick', true))}
 ${parisLink()}`,
  paris: () => `${parisBanner()}
    ${scout(parisRival)}
    ${kitLine()}
    <div class="venue"><span>难度</span>${segment(levels, quick.diff, 'diff')}</div>
    ${parisStarts.map((chapter, i) => listing(['cup', 'bat', 'target'][i], chapter.title, chapter.hint, 'classic:' + i, chapter.points.join(' : '))).join('')}
    <small>你是削球手，比分在前。经典决赛不推进生涯，关键分练习不计战绩。</small>`,
  career: () => {
    const s = data.stage
    return `<div class="season">第 ${data.season} 赛季　 第 ${data.week} 周 <span>精力　${'◆'.repeat(data.energy)}${'◇'.repeat(3 - data.energy)}</span></div>
 <div class="steps">${stages.map((n, i) => `<span class="${i === s ? 'current' : ''}">${i < s ? '✓ ' : ''}${n}</span>`).join('')}</div>
 ${s === ladder.length - 1 ? parisBanner() : ''}
 ${scout(ladder[s])}
 <p class="tip">首胜奖励　${gear[drops[s]][0]}　·　冠军 ${careerPoints[s]} 分</p>
 ${WorldTour.entry()}
 ${kitLine()}
 ${row(block('赞助合约', 'sponsor'), block('训练场', 'coach'), block('专项训练', 'train'), block(s === ladder.length - 1 ? '出战决赛' : '参加比赛', 'start:career', true))}
 <small>训练消耗 1 点精力，比赛消耗 2 点。精力不足时自动进入下一周。</small>`
  },
  sponsor: () =>
    `<p>按生涯最佳模拟排名解锁。签约后，每次生涯正赛获胜都有额外奖金。</p><p class="tip">当前 #${rank()}　·　最佳 #${bestRank()}</p>${[
      ['海湾球馆', 501, 60],
      ['逐浪体育', 301, 130],
      ['极旋工坊', 101, 250],
    ]
      .map(([n, r, b], i) =>
        listing(
          'coin',
          n,
          `排名前 ${r} · 胜场奖金 +${b}`,
          'sign:' + (i + 1),
          data.contract === i + 1 ? '已签约' : bestRank() <= r ? '签约' : '未解锁',
        ),
      )
      .join('')}`,
  challenges: () =>
    parisLink() +
    challenges
      .map(([n, d], i) =>
        listing(
          ['target', 'cup', 'skill'][i],
          n,
          d,
          'challenge:' + i,
          data.clears.includes(i) ? '已通关' : '',
        ),
      )
      .join(''),
  train: () =>
    '<p class="tip">每组 8 球，命中 5 球达标。缺少技术时，点击项目向周教练学习。</p>' +
    drills
      .map(([n, d], i) => {
        const missing = missingCourse(data, i)
        return listing(
          ['skill', 'target', 'bat', 'cup', 'book'][i],
          n,
          d,
          'drill:' + i,
          missing ? '先学' + techniques[missing].name : data.best[i] + '/8',
        )
      })
      .join(''),
  lab: () => `<div class="intro">${icon('lab')}<div><h3>发球机试拍</h3><p>无限来球，实时测量旋转、球速和落台轨迹。暂停后可重新配拍。</p></div></div>
 <div class="caption">来球类型</div>${segment(['爆冲', '高吊', '下旋短球', '不转快球', '追身球', '重下旋', '左右侧旋', '连续对拉'], feed, 'feed')}
 ${feeds[feed] === '对拉' ? '<p class="tip">连续拉球会逐板加速。试试削一板，把球速降下来。</p>' : feeds[feed] === '侧旋' ? '<p class="tip">左右侧旋交替落在中线。固定瞄左或瞄右，用同一手法回球，观察落点偏移。</p>' : ''}
 ${kitLine()}${row(block('训练场', 'coach'), block('开始试拍', 'start:lab', true))}`,
  profile:
    () => `<div class="intro"><span class="avatar"></span><div><h3>${data.name}　Lv.${level()}</h3><p>${sets[data.title][4]}　·　经验 ${data.xp % 100} / 100</p></div></div>
 <div class="metrics">${[
   ['模拟排名', '#' + rank()],
   ['比赛场次', data.matches],
   ['获胜场次', data.wins],
   ['总冠军', data.season - 1],
 ]
   .map(([k, v]) => `<span>${k}<b>${v}</b></span>`)
   .join('')}</div>
 ${WorldTour.entry()}
 <label>球员昵称　<input id="name" maxlength="6" placeholder="输入 1 至 6 个字"></label>
 ${row(block('技能树', 'skills'), block('保存昵称', 'rename', true))}
 ${row(block('导出存档', 'download'), block('导入存档', 'upload'))}
 <input type="file" id="backup" accept=".json,application/json" hidden>
 <small>本地自动保存。移动游戏文件或更换浏览器前，建议导出一份存档。</small>
 <div class="caption">比赛成就 · 解锁球拍贴纸</div>
 ${achievements.map(([name, desc, color], i) => listing('cup', name, desc, 'sticker:' + i, data.medals.includes(i) ? (data.sticker === i ? '使用中' : color) : '未解锁')).join('')}`,
  skills: () => `<p class="tip">可用技能点　${data.sp}　·　每 100 经验获得 1 点，升级强化属性</p>
 ${listing('whistle', '去训练场学技术', '跟周教练练球，学会后加入操作栏', 'coach', data.learned.length + '/' + courseKeys.length)}
 ${skills
   .map(
     (
       [n, d, a, b],
       i,
     ) => `<div class="skillrow"><div><b>${n}　<span class="lv">${'◆'.repeat(data.skills[i])}${'◇'.repeat(4 - data.skills[i])}</span></b><small>${d}</small>
 <small><span class="${data.skills[i] >= 2 ? 'learned' : ''}">Lv.2 ${a}</span>　<span class="${data.skills[i] >= 4 ? 'learned' : ''}">Lv.4 ${b}</span></small></div>${block(data.skills[i] === 4 ? '满级' : '＋', 'upgrade:' + i, true, !data.sp || data.skills[i] === 4)}</div>`,
   )
   .join('')}`,
  settings: () => `${listing('bat', '招式配置器', '开关招式、调整按钮位置和快捷键', 'bindings')}${[
    ['phonePad', '手机方向键', '显示屏幕方向键，仍可点地跑位'],
    ['sound', '全部音效', '球拍、落台、观众与菜单音效'],
    ['crowd', '观众欢呼', '精彩回合、救球和关键分结束后响起'],
    ['motion', '动态镜头', '远近跟随、扣杀震动与粒子特效'],
  ]
    .map(
      ([id, n, d]) =>
        `<div class="skillrow"><div><b>${n}</b><small>${d}</small></div>${btn(data[id] ? '开启' : '关闭', 'toggle:' + id, 'switch ' + (data[id] ? 'active' : ''), `role="switch" aria-label="${n}" aria-checked="${data[id]}"`)}</div>`,
    )
    .join('')}
 <p class="tip">手机轻点地面跑到指定位置，再点改向。拖动时跟手，松开停步。键盘用 WASD 跑位。</p>
 <div class="caption">对局速度</div>${game?.duel || game?.cfg.mode === 'tour' ? '<p>巡回赛和局域网对战统一使用标准 1× 速度</p>' : segment(['慢速 0.75×', '标准 1×', '快速 1.2×'], [0.75, 1, 1.2].indexOf(data.speed), 'speed')}
 ${row(block('玩法说明', 'help'), block('全屏切换', 'fullscreen'))}`,
  help: () =>
    segment(['新手入门', '进阶手法', '规则与养成'], page, 'page') +
    instruction(
      [
        `<h3>看回球点，变绿就挥拍</h3><p>按空格或点发球。台面蓝圈是来球落点，空中准星是回球点。白点进入绿区就能按键，细白线是最佳时机。黄色提示需要跑位或用指定手法。回球落上对方球台会亮绿勾。</p>
 <div class="guide"><kbd>WASD</kbd>手动跑位。手机轻点地面跑到目标，再点改向。按住拖动，松开停步。在设置中可开启「手机方向键」。
 <kbd>Shift</kbd>配合 WASD 跳一步，可以斜跳。手机点「跳步」后马上点地面，也可在跑动时点「跳步」。跳步消耗更多体力和重心，落地还原时移动较慢，仍能挥拍。
 <kbd>Q E R</kbd>Q 瞄左，E 瞄右，R 每板随机。键盘 ←、→、↓ 也能选落点。
 <kbd>J</kbd>反手削球，借来球上旋削出下旋。<kbd>L</kbd>正手拉球，抓机会球抢攻。<kbd>Esc</kbd>暂停或返回。</div>
 <h3>对拉提速与读转</h3><p>连续拉冲、快撕和挑打从第二板开始提速，第八板达到上限。比分下方会显示对拉板数和这一板的球速。想喘口气，削一板、摆短或放高球就能打断提速。</p>
 <p>尾迹越长，球速越快。球边的光弧越亮，旋转越强。橙红色代表上旋，落台后前冲，可以借力反拉或用长胶削回。青蓝色代表下旋，落台后减速，拉球时要向上摩擦。紫色斜环代表侧旋，会把回球带偏。站稳后看准绿区白线挥拍，能减轻偏移。</p>
 ${!game || game.duel ? '<p>双人对战时，两台设备需在同一局域网。双方输入相同的 6 位配对码就能开局。有黄点的一方发球，接发方可提前移动。按暂停会让双方一起暂停。</p>' : ''}
 ${game?.duel ? '' : '<p>对手误判时，先看他的站位，拉向另一侧空当。对手名字旁会显示这板的回击率。他勉强救起高球时可以再拉或扣杀，站稳时要防他对拉变线。</p>'}
 <p>开局掌握 J 和 L。到训练场向周教练学新技术，学会后默认加入操作栏。在设置或暂停菜单打开「招式配置器」，可以开关招式、拖动换位和改键。</p><p>示范里点「触球」可以定格，点「放大」能逐帧查看，按对应技术键可换课对比。</p>`,
        `<h3>周教练的技术课 · 已掌握 ${data.learned.length}/${courseKeys.length}</h3><div class="guide"><kbd>C K H</kbd>正手削、不转削、侧削。交替加转与不转扰乱节奏。<kbd>O</kbd>放高球扩大扑救范围，争取时间回位。<kbd>X</kbd>抓住冒高的机会球，正手扣杀。<kbd>P B V</kbd>高吊过渡、反手快撕或弹击、侧身抢攻。<kbd>I</kbd>近台反手爆挑，倒板换反胶可拧拉。<kbd>U</kbd>中远台放短，近台反胶摆短、颗粒磕球。<kbd>Y N M</kbd>近台拱长或劈长、侧撇、刮打。<kbd>F</kbd>倒板交换正反手胶皮，再次倒板可复原。<kbd>1 2 3 4</kbd>发球时选择勾手侧下、不转、高抛急长或勾手侧上。</div>`,
        `<h3>11 分制 · 净胜两分</h3><p>每两分交换发球，10 平后每分交换。削球内战一局有效相持达 90 秒且双方总分不足 18 分时，从下一分开始轮换发球。接发方完成 13 次回击即得分。</p>
 <h3>从校园到世界</h3><p>训练每组 8 球，完成 5 球达标。训练和比赛都赚经验，升级可自由加点。闯过五站赛事赢得签名装备，解锁更多海绵厚度和赞助。</p>
 <h3>世界积分</h3><p>五站生涯正赛和六站巡回赛都能赢得积分。近 52 周每站只取最高成绩，最佳 8 站分数相加。积分明细里能看到每站的分数和有效期。</p><p>存档在本机当前浏览器中。试拍室数据为游戏模拟值，正转速表示上旋，负值表示下旋。</p>`,
      ][page],
    ) +
    row(
      !game ? block('入门教学', 'tutorial') + block('训练场', 'coach', true) : '',
      location.protocol !== 'file:'
        ? '<a class="block replay" href="docs/strokes.html" target="_blank" rel="noopener">动作慢放 ↗</a>'
        : '',
    ),
  pause: () =>
    game.duel
      ? Lan.pausePage()
      : `${row(block('继续对局', 'resume', true), block('招式配置器', 'bindings'), block('操作指南', 'help'))}${row(block('设置', 'settings'), game.practice ? block('调整球拍', 'shop') : '', block(game.coaching ? '退出课程' : '退出对局', 'confirm'))}`,
  confirm: () =>
    `<p>${game.duel ? '退出后双方将断开连接，本场不计战绩。' : game.coaching ? '退出会清除本次练习的进度，已学会的技术会保留。' : '退出将放弃这次对局的成绩。'}</p>${row(block('继续对局', 'resume', true), block('确认退出', game.coaching ? 'backCoach' : 'home'))}`,
  result: () => (game.duel ? Lan.result() : resultPage()),
  shop: () => shopPage(),
  book: () => bookPage(),
}
function itemAction(i, p) {
  const eq = data.kit[p] === i
  const lock = !owns(i) && gear[i][2] < 0
  return block(
    eq ? '使用中' : owns(i) ? '装备' : lock ? '赛事奖励' : gear[i][2] + ' 金币',
    'equip:' + i,
    !eq && !lock,
    eq || lock,
  )
}
function unlockText(id) {
  const d = drops.indexOf(id)
  return d >= 0 ? stages[d] + '首胜' : gear[id][2] ? '器材坊 · ' + gear[id][2] + ' 金币' : '初始装备'
}
function shopPage() {
  const id = data.kit[part],
    r = gear[id]
  return (
    segment(['底板', '正手胶皮', '反手胶皮'], part, 'part') +
    `<div class="equip"><div>${icon(part ? 'bat' : 'bag')}<b>${r[0]}</b></div><p>${r[1]}</p></div>` +
    (part
      ? `<div class="caption">海绵厚度 · 越薄越易卸力，越厚弹速越快</div>${segment(
          thickness.map((t, i) => (t ? t.toFixed(1) : 'OX') + (locked(i) ? '⁕' : '')),
          thickness.indexOf(data.kit[part + 2]),
          'sponge',
        )}
 <small>⁕ 生涯通过城市公开赛或达到 4 级后解锁</small>`
      : '') +
    gear
      .map(([n, desc, , , power, type], i) =>
        i < 4 === !part
          ? `<div class="skillrow"><div><b>${n} · ${type}</b><small>${gear[i][2] < 0 && !owns(i) ? unlockText(i) : desc}</small></div>${itemAction(i, part)}</div>`
          : '',
      )
      .join('') +
    row(block('器材图鉴', 'book'), block('完成配拍', 'back', true))
  )
}
function locked(i) {
  return level() < 4 && data.season === 1 && data.stage < 2 && [0, 1, 5, 6].includes(i)
}
function sample(i) {
  const wood = i < 4,
    kind = gear[i][5]
  let layers = ''
  const paint = ['#f8d491', '#b77b43', '#ffdca6', '#8d4d28']
  const fiber = [1, 2, 3].includes(i)
  const cnt = i === 0 ? 5 : 7
  if (wood)
    for (let a = 0; a < cnt; a++) {
      const dark = fiber && (a === 1 || (a === 5 && i !== 3))
      layers += `<rect x="22" y="${56 + 10 * a}" width="192" height="10" fill="${dark ? '#364a66' : paint[a % 4]}" stroke="#503320"/>`
      for (let j = 0; j < 19; j++)
        layers += `<path d="M${24 + j * 10} ${58 + a * 10}l${dark ? 6 : 9} ${dark ? 6 : 2}" stroke="${dark ? '#a3c8d4' : '#9a5d24'}"/>`
    }
  else {
    const [h, w, count] = kind === '长胶' ? [59, 10, 12] : kind === '生胶' ? [39, 17, 8] : [24, 23, 6]
    const red = i % 2 ? '#273951' : '#e43c41'
    layers = '<rect x="22" y="101" width="192" height="22" fill="#ffa751" stroke="#794327"/>'
    for (let a = 0; a < 32; a++)
      layers += `<circle cx="${25 + ((a * 43) % 186)}" cy="${105 + ((a * 13) % 14)}" r="1.8" fill="#cd592d"/>`
    layers += `<rect x="22" y="89" width="192" height="12" fill="${red}" stroke="#122442"/>`
    for (let a = 0; a < count; a++)
      layers += `<rect x="${26 + (a * 192) / count}" y="${89 - h}" width="${w}" height="${h}" fill="${red}" stroke="#102345"/><ellipse cx="${26 + w / 2 + (a * 192) / count}" cy="${89 - h}" rx="${w / 2}" ry="4" fill="${i % 2 ? '#506381' : '#ff7272'}" stroke="#152b48"/>`
    if (kind === '反胶')
      layers =
        '<g transform="translate(0 166) scale(1 -1)">' +
        layers +
        '</g><rect x="22" y="54" width="192" height="11" fill="#fa4744"/>'
  }
  return `<svg viewBox="0 0 240 170" class="sample"><g transform="translate(120 85) rotate(${angle}) scale(${zoom}) translate(-120 -85)">${layers}</g></svg>`
}
function bookPage() {
  const id = selected,
    r = gear[id],
    rec = data.records[id] || { games: 0, wins: 0, rpm: 0 }
  const categories = segment(['底板馆', '胶皮馆', '传奇配置'], tab, 'tab')
  if (tab === 2)
    return (
      categories +
      sets
        .map(
          (s, i) =>
            `<div class="skillrow"><div><b>${collected(s) ? '★' : '☆'} ${s[0]}</b><small>${s
              .slice(1, 4)
              .map((x) => gear[x][0])
              .join(
                ' + ',
              )}</small><small>称号 · ${s[4]}</small></div>${block(collected(s) ? '应用' : '未集齐', 'set:' + i, true, !collected(s))}</div>`,
        )
        .join('') +
      `<div class="caption">系列徽章</div>${listing('bat', '长胶制霸', '集齐潮汐与糖霜，切换流光拖尾', 'trail', owns(10) ? ['原色', '紫光', '碧绿'][data.trail] : '未解锁')}${listing('cup', '纯木收藏家', '集齐海风与澄空，切换金色护边', 'edge', owns(11) ? (data.edge ? '金色' : '原色') : '未解锁')}`
    )
  return (
    categories +
    `<div class="shelf">${gear.map(([n], i) => (i >= 4 === !!tab ? btn((owns(i) ? '★ ' : '☆ ') + n, 'select:' + i, i === id ? 'active' : '') : '')).join('')}</div>
 <div class="split"><div class="scope">${sample(id)}${row(btn('−', 'zoom:-1'), btn('＋', 'zoom:1'), btn('↶', 'rotate:-1'), btn('↷', 'rotate:1'))}</div>
 <div><h3>${r[0]} · ${r[5]}</h3><small>${unlockText(id)}</small><p>${r[1]}</p></div></div>
 <div class="metrics"><span>收集进度<b>${data.owned.length} / ${gear.length}</b></span><span>出场次数<b>${rec.games}</b></span><span>胜率<b>${rec.games ? Math.round((rec.wins * 100) / rec.games) + '%' : '—'}</b></span><span>最高 RPM<b>${rec.rpm}</b></span></div>`
  )
}
function settle(win) {
  const g = game,
    cfg = g.cfg,
    checkpoint = cfg.mode === 'classic' && cfg.chapter > 0
  if (g.duel) {
    outcome = { win }
    paused = true
    clearMovement()
    sceneEvent(g, 'point', g.winner)
    return show('result')
  }
  scoreWorldMatch(data, g, win)
  let bonus = '',
    xp = win ? 65 : 30,
    coins = win ? 160 : 65
  if (checkpoint) {
    xp = coins = 0
  } else if (g.coaching) {
    if (win && !data.learned.includes(g.course)) {
      data.learned.push(g.course)
      data.inputLayout.hidden = data.inputLayout.hidden.filter((id) => id !== g.course)
      bonus = '新技术已加入操作栏'
    }
    xp = coins = 0
  } else if (cfg.mode === 'tutorial') {
    bonus = data.taught ? '' : '首次完成教学'
    xp = data.taught ? 0 : 50
    coins = data.taught ? 0 : 100
    data.taught = true
  } else if (cfg.mode === 'train') {
    data.best[cfg.drill] = Math.max(data.best[cfg.drill], g.success)
    xp = 10 + g.success * 6
    coins = g.success * 9
    advance(1)
  } else {
    data.matches++
    data.wins += +win
    for (const i of new Set(data.kit.slice(0, 3))) {
      const rec = (data.records[i] ??= { games: 0, wins: 0, rpm: 0 })
      rec.games++
      rec.wins += +win
      rec.rpm = Math.max(rec.rpm, g.stats.rpmByItem[i] || 0)
    }
    if (cfg.mode === 'career') {
      if (data.energy < 2) {
        data.energy = 3
        data.week++
      }
      advance(2)
      if (win) {
        const n = data.stage,
          id = drops[n]
        coins += 120 + n * 80 + [0, 60, 130, 250][data.contract]
        xp += 55
        if (!owns(id)) {
          data.owned.push(id)
          bonus = '新器材 · ' + gear[id][0]
        }
        if (++data.stage === 5) {
          data.stage = 0
          data.season++
          data.week = 1
          data.energy = 3
          bonus += '　世界冠军！'
        }
      }
    }
    if (cfg.mode === 'challenge' && win && !data.clears.includes(cfg.challenge)) {
      data.clears.push(cfg.challenge)
      coins += 300
      xp += 50
      bonus = '首次通关奖励已计入'
    }
  }
  for (const id of checkpoint ? [] : g.badges) {
    if (!data.medals.includes(id)) {
      data.medals.push(id)
      data.sticker = id
      bonus += '　★ ' + achievements[id][0] + ' 贴纸'
      coins += 200
    }
  }
  outcome = { win, bonus, gain: checkpoint ? '关键分练习 · 不计入战绩' : reward(xp, coins) }
  paused = true
  if (g.paris && win) {
    recordFootwork(g)
    startEnding()
    return
  }
  if (!(g.applause && g.d.crowd))
    for (let i = 0; i < 5; i++)
      tone(
        (win ? [523, 659, 784, 1046, 1318] : [587, 523, 440, 392, 329])[i],
        0.35,
        0.07,
        undefined,
        'triangle',
        0.096 * i,
      )
  show('result')
}
function confetti() {
  return data.motion
    ? '<div class="confetti">' +
        Array.from(
          { length: 32 },
          (_, i) =>
            `<i style="left:${(i * 53) % 100}%;background:${['#ff5143', '#ffdb1f', '#42d6ff', '#1fd899'][i % 4]};animation-delay:${((i * 7) % 16) / 19}s"></i>`,
        ).join('') +
        '</div>'
    : ''
}
function resultPage() {
  const g = game,
    { win, bonus, gain } = outcome
  if (g.coaching) {
    const next = nextCourse(data, g.course)
    return `${confetti()}<div class="result">${icon('whistle')}
      <h3>${bonus ? '学会了' : '复习完成'} · ${techniques[g.course].name}</h3>
      <p>${g.trials} 球中成功 ${g.success} 次　已掌握 ${data.learned.length} / ${courseKeys.length}</p>
      <p class="tip">${bonus || (data.inputLayout.hidden.includes(g.course) ? '可在招式配置器中重新开启' : '操作栏已保留这项技术')}　<kbd>${keyLabel(g.d, g.course)}</kbd> ${techniques[g.course].name}</p>
      </div>${row(block('返回训练场', 'backCoach'), block('快速对战', 'playQuick', !next), next ? block('下一课', 'nextCourse:' + next, true) : '')}`
  }
  if (g.tutorial)
    return `<div class="result">${icon('cup')}<h3>削中反攻 · 教学完成</h3><p>${instruction('用 J 反手削球稳住节奏，抓住机会用 L 正手拉球。更多技术可以找周教练学习。', g.d)}</p>${bonus ? '<p class="tip">' + bonus + '　' + gain + '</p>' : ''}</div>${row(block('主菜单', 'home'), block('快速对战', 'playQuick'), block('训练场', 'backCoach', true))}`
  const train = g.cfg.mode === 'train'
  return `${win ? confetti() : ''}<div class="result">${icon(win ? 'cup' : 'bat')}<h3>${g.final ? '巴黎决赛　' + g.sets.join(' : ') + '　' + (win ? '夺冠' : '惜败') : train ? (win ? '训练达标' : '继续练习') : win ? '比赛胜利' : '惜败'}</h3>
 <strong>${train ? g.success + ' / 8' : g.history.map((score) => '<span class="setScore">' + score + '</span>').join('')}</strong><p>${train ? drills[g.drill][0] : g.reason}</p></div>
 <div class="metrics">${[
   ['最长回合', g.stats.max],
   ['扰乱判断', g.stats.tricks],
   ['反攻得分', g.stats.attacks],
   ['最高 RPM', g.stats.rpm],
 ]
   .map(([k, v]) => `<span>${k}<b>${v}</b></span>`)
   .join('')}</div>
 ${WorldTour.result(g.pointAward)}
 <p class="tip">${gain}</p>${bonus ? '<p>' + bonus + '</p>' : ''}
 ${row(block('主菜单', 'home'), g.paris && win ? block('重看片尾', 'watchEnding') : '', block(WorldTour.nextLabel(g), 'again', true))}`
}
let labData = null
const hud = $('#hud'),
  controls = $('#controls')
const moveKeys = { w: '↑', a: '←', s: '↓', d: '→' }
const aims = [
  ['q', '左'],
  ['r', '随机'],
  ['e', '右'],
]
const hopLabels = { ready: '跳步', armed: '选向', air: '起跳', recover: '还原', tired: '乏力' }
function start(cfg) {
  stopCrowd()
  cancelAnimationFrame(raf)
  hide()
  home.hidden = true
  play.hidden = false
  clearMovement()
  paused = false
  labData = null
  resize()
  lastHUD = lastControls = ''
  const profile = cfg.mode === 'tour' || cfg.mode === 'lan' ? { ...data, speed: 1 } : data
  const MatchType = cfg.mode === 'lan' ? DuelMatch : Match
  game = new MatchType(cfg, profile, (type, arg) => {
    if (type === 'wire') return Lan.send('play', arg)
    if (type === 'reset') {
      sceneEvent(null, 'reset')
      return
    }
    if (type === 'end') {
      settle(arg)
      return
    }
    if (type === 'locked') return toast(techniques[arg].name + '还没学会，去训练场找周教练')
    if (type === 'disabled') return toast(techniques[arg].name + '已关闭，可在招式配置器中开启')
    if (type === 'shot') {
      if (arg.dir === -1) labData = arg
      recordMatchBall(game, arg)
    }
    sceneEvent(game, type, arg)
  })
  if (game.paris) preloadEnding()
  lastTime = performance.now()
  loop(lastTime)
}
function loop(t) {
  if (!game || paused) return
  let dt = clamp((t - lastTime) / 1000, 0, 0.08) * game.d.speed
  lastTime = t
  const presenting = !!leadIn
  while (dt > 0 && !paused && !leadIn) {
    const step = Math.min(dt, 1 / 100)
    game.run(step)
    dt -= step
  }
  if (paused) return
  if (game.replay) recordFootwork(game)
  renderGame(game, leadFrame(game, presenting ? dt : 0))
  ui(game)
  if (!paused) raf = requestAnimationFrame(loop)
}
function pause(remote = false) {
  if (!game || paused) return
  if (game.duel && !remote) Lan.hold(true)
  stopCrowd()
  paused = true
  cancelAnimationFrame(raf)
  clearMovement()
  show('pause')
}
function resume() {
  if (game?.duel && Lan.hold(false)) {
    previous = []
    return show('pause', true)
  }
  hide()
  if (!game) return
  paused = false
  resize()
  lastTime = performance.now()
  loop(lastTime)
}
function bar(name, value, color) {
  return `<div class="meter">${name}<span><i style="width:${clamp(value, 0, 100)}%;background:${color}"></i></span></div>`
}
function labMetrics(f, compact) {
  if (!f) return '<small>回球后显示测量数据</small>'
  if (compact) return `<b>${f.ball.spin} RPM</b><div>${f.ball.speed} km/h</div>`
  let d = '',
    side = ''
  for (let i = 0; i <= 50; i++) {
    const p = position(f, i / 50)
    d += (i ? 'L' : 'M') + (i * 4 + 5) + ' ' + (70 - 31 * p.y)
    side += (i ? 'L' : 'M') + (i * 4 + 5) + ' ' + (102 + p.x * 22)
  }
  const b = f.ball
  // Compare the actual rebound with the same shot without the sink component.
  const reference = { ...f, ball: { ...b, wobble: 0 } }
  const sink = Math.round((position(reference, 1).y - position(f, 1).y) * 100)
  return `<b>${b.label}</b><div>${b.timing || '发球'}</div><div>${b.spin} RPM</div><div>${b.speed} km/h</div><div>下沉 ${sink} cm</div>
 <svg viewBox="0 0 210 136"><path d="M5 70H205M5 102H205" stroke="#aec0d6" stroke-dasharray="4 3"/><path d="${d}" fill="none" stroke="#ffdb4d" stroke-width="3"/><path d="${side}" fill="none" stroke="#69f2fa" stroke-width="3"/></svg><div>黄 · 弧高　蓝 · 侧拐</div>`
}
function actionBtn(k, profile) {
  const info = techniques[k]
  const label = keyLabel(profile, k)
  const title = label + ' ' + info.name
  return btn(
    `<kbd>${label}</kbd><span>${info.short}</span>`,
    'key:' + k,
    'action act-' + k + (serveKeys.includes(k) ? ' service' : ''),
    `title="${title}" aria-label="${title}"`,
  )
}
function padButton(key, label, action) {
  const k = key.toUpperCase()
  const name = k + ' ' + label + (action.startsWith('aim:') ? '落点' : '')
  return btn('<kbd>' + k + '</kbd>' + label, action, '', 'aria-label="' + name + '"')
}
function readyBox(g) {
  if (g.duel) return Lan.ready(g)
  let title = g.server ? '准备接发' : '基础开球'
  let hint = g.server
    ? '对手发球，点击准备'
    : serveKeys.some((k) => g.canUse(k))
      ? '也可选择下方的发球技术'
      : phoneLayout.matches
        ? '轻点地面跑位，再点改向'
        : '发球后自己调整站位'
  const serveCourse = g.coaching && !g.server
  if (g.final) hint = g.server ? '留意短球旋转，准备上台' : '巴黎决赛 · 七局四胜'
  if (g.cfg.mode === 'tour') hint = tourStops[g.cfg.stop].name + ' · ' + roundNames[g.cfg.round]
  const key = serveCourse ? g.course : ' '
  if (g.coaching) {
    title = serveCourse ? techniques[key].name : '开始跟练'
    hint = serveCourse
      ? '按 ' + keyLabel(g.d, key) + ' 发球，还需成功 ' + (courseGoal - g.success) + ' 次'
      : techniques[g.course].feed === '短球'
        ? phoneLayout.matches
          ? '点球台前的地面上台，第一球会等你'
          : '按 W 上近台，第一球会等你'
        : '第一球会等你，后两球看准时机'
  } else if (g.tutorial) {
    title = '开始教学'
    hint = phoneLayout.matches ? '轻点地面跑位，球会等你' : '手动跑位，球会在回球点等你'
  } else if (g.practice) {
    title = g.drill < 0 ? '开始供球' : g.drill === 2 ? '基础开球' : '开始训练'
    hint = g.rallyDrill ? '连续拉球提速，削球减速' : g.drill < 0 ? '点击开始连续供球' : task(g)
  }
  const serve = btn(
    `${title} <kbd>${serveCourse ? keyLabel(g.d, key) : '空格'}</kbd>`,
    'key:' + key,
    'block primary serve',
  )
  return `<div class="ready">${g.drill === 2 ? '' : serve}<small>${g.notice || hint}</small></div>`
}
function lessonHint(g, cue) {
  const phone = phoneLayout.matches
  if (g.tutorial) {
    if (phone && g.lesson === 2) return instruction('点左侧地面跑位，按 J 反手削球', g.d)
    if (phone && g.lesson === 3) return instruction('点右前方地面上台，按 L 正手拉球', g.d)
    return instruction(lessons[g.lesson][3], g.d)
  }
  const name = keyLabel(g.d, g.course) + ' ' + techniques[g.course].name
  if (g.f.ball.depth < 0.44 && g.zone !== 0)
    return (phone ? '点前方地面上台' : '按 W 上近台') + '，再用 ' + name
  if ([reachIssues.left, reachIssues.forehand].includes(cue.move))
    return (phone ? '点左侧地面' : '按 A 左移') + '，再用 ' + name
  if ([reachIssues.right, reachIssues.backhand].includes(cue.move))
    return (phone ? '点右侧地面' : '按 D 右移') + '，再用 ' + name
  if (g.course === 'f')
    return instruction(g.twiddled ? '倒板成功，按 J 反手削球' : '先按 F 倒板，再按 J 反手削回', g.d)
  return (g.success ? '回球点变绿时按 ' : '第一球会等你，按 ') + name
}
function task(g) {
  if (g.drill === -1) return ''
  if (g.drill === 2) {
    const serve = keyLabel(g.d, g.taskSpin)
    return g.twiddled
      ? '按 ' + serve + ' 发' + serves[g.taskSpin]
      : '先 ' + keyLabel(g.d, 'f') + ' 倒板，再按 ' + serve + ' 发球'
  }
  return instruction(
    [
      g.trials % 2 ? '退到远台回击' : '近台接短球',
      (g.target < 0 ? 'Q 瞄左' : 'E 瞄右') + ' · I 爆挑',
      '',
      'O 放高球救险',
      '红色上旋 J · 黄色不转 K',
    ][g.drill],
    g.d,
  )
}
function ui(g) {
  const inPlay = g.phase === 'in',
    ready = g.phase === 'ready',
    point = g.phase === 'point',
    practice = g.practice,
    guided = g.coaching || g.tutorial
  const me = g.points[0],
    opp = g.points[1],
    r = guided ? coach : rivals[g.ai]
  const critical = g.gamePoint
  const finalStatus =
    g.phase === 'over'
      ? '巴黎 · 完赛'
      : critical < 0
        ? '巴黎 · 第 ' + (g.sets[0] + g.sets[1] + 1) + ' 局'
        : (critical ? '对手' : '我方') + (g.sets[critical] === g.need - 1 ? '赛点' : '局点')
  const status = g.final
    ? finalStatus
    : g.exp
      ? '轮换 · ' + g.receives + '/13 次回击'
      : g.rally
        ? '回合　' + g.rally + ' 板'
        : levels[g.diff] + ' · ' + (g.sets[0] + g.sets[1] + 1) + ' 局'
  const title = g.duel
    ? g.rally
      ? '局域网 · ' + g.rally + ' 板'
      : '局域网 · 11 分制'
    : g.coaching
      ? '跟练 · ' + techniques[g.course].name
      : g.tutorial
        ? '新手教学 ' + Math.min(4, g.lesson + 1) + ' / 4'
        : g.drill >= 0
          ? task(g)
          : practice
            ? feeds[g.cfg.feed] + ' · 试拍'
            : g.cfg.mode === 'tour' && !g.rally && !g.exp
              ? '巡回赛 · ' + roundNames[g.cfg.round]
              : status
  const cue = inPlay && g.guide
  const key = [
    g.phase,
    g.readyToServe,
    phoneLayout.matches,
    g.lesson,
    g.rally,
    g.zone,
    g.flip,
    g.aim,
    g.notice,
    me,
    opp,
    g.trials,
    guided && cue.move?.[0],
  ].join(',')
  const playerBars = hud.querySelectorAll('.me .meter i')
  if (playerBars.length === 2) {
    playerBars[0].style.width = g.stamina + '%'
    playerBars[1].style.width = g.balance + '%'
  }
  if (g.duel) {
    const other = hud.querySelectorAll('.rival .meter i')
    if (other.length === 2) {
      other[0].style.width = g.aiStamina + '%'
      other[1].style.width = g.rivalBalance + '%'
    }
  }
  if (lastHUD !== key) {
    lastHUD = key
    const pointText = g.coaching
      ? g.winner
        ? '再试一次'
        : '好球！'
      : practice
        ? g.winner
          ? g.f?.dir === -1
            ? '未达标'
            : '漏接'
          : '命中！'
        : g.winner
          ? '对手得分'
          : '得分！'
    const defense = g.f?.defense || g.f?.saved
    const coverage = defense
      ? `<span class="coverage"><span>${defense.space} · </span>回击 ${Math.round(defense.rate * 100)}%</span>`
      : ''
    const ball = g.f?.ball
    const drives = !point && !g.exp && !(g.final && critical >= 0) && ball?.drives
    const pace =
      drives >= 2
        ? `<small class="drivePace${drives >= driveLimit ? ' peak' : ''}">对拉 ${drives} 板 <i></i> <b>${ball.speed}</b> km/h</small>`
        : `<small>${title}</small>`
    hud.innerHTML = `<div class="hudtop${g.duel && g.cfg.seat ? ' blueNear' : ''}">
   <div class="side me"><b>${g.duel ? '我 · ' + g.color[0] : data.name}${!g.server && !practice && !guided ? ' <i class="serveDot"></i>' : ''}</b>${bar('体力', g.stamina, '#4dea9d')}${bar('重心', g.balance, '#6fcfff')}</div>
   <div class="score">${g.coaching ? `<strong>${g.success} / ${courseGoal}</strong>` : practice ? `<strong>${g.success} / ${g.drill >= 0 ? 8 : g.trials}</strong>` : `<span>${g.sets[0]}</span><strong>${me}</strong><em>:</em><strong>${opp}</strong><span>${g.sets[1]}</span>`}${pace}</div>
   <div class="side rival"><b>${coverage}${g.duel ? '球友 · ' + g.rivalColor[0] : practice ? '发球机' : r[0]}${g.server && !practice && !guided ? ' <i class="serveDot"></i>' : ''}</b>${guided ? '<small>' + (g.tutorial ? '入门教学' : '技术指导') + '</small>' : practice ? '<small>' + (g.drill >= 0 ? '第 ' + (g.trials + 1) + ' 球' : '自由练习') + '</small>' : bar('体力', g.aiStamina, '#4dea9d') + (g.duel ? bar('重心', g.rivalBalance, '#6fcfff') : bar('节奏', g.rhythm, '#ffcf38'))}</div>
   </div>
   <div class="gameTools">${round('pause', 'pause', '暂停')}${round('help', 'gamehelp', '操作指南')}</div>
   ${g.cfg.mode === 'lab' ? '<div class="readout' + (inPlay ? ' compact' : '') + '">' + labMetrics(labData, inPlay) + '</div>' : ''}
   <div class="loadout"><span>${['近台', '中台', '远台'][g.zone]}</span><i class="${g.flip ? 'black' : ''}"></i>正 ${gear[data.kit[g.flip ? 2 : 1]][5]}　反 ${gear[data.kit[g.flip ? 1 : 2]][5]}</div>
   ${ready ? readyBox(g) : ''}
   ${guided && inPlay ? `<div class="lesson">${lessonHint(g, cue)}</div>` : ''}
   ${point ? `<div class="point ${g.winner ? 'lose' : ''}"><b>${pointText}</b><small>${g.reason}</small></div>` : ''}`
  }
  const hint =
    guided && (inPlay || (ready && !g.server))
      ? g.lessonKey
      : g.drill === 2 && ready
        ? g.twiddled
          ? g.taskSpin
          : 'f'
        : cue.ready && g.drill !== 4
          ? suggestedKey(g, cue)
          : ''
  const stance = inPlay && ['j', 'l', 'v'].map((k) => Number(!!g.stanceIssue(k, cue.point.x))).join('')
  const tapOnly = phoneLayout.matches && !data.phonePad
  const state = [g.phase, g.aim, g.zone, g.server, hint, g.f?.ball.chance, stance, g.hopState, tapOnly].join(
    ',',
  )
  if (state !== lastControls) {
    // Keep controls stable during play, even while a second finger is held.
    if (!lastControls || controls.classList.contains('tapOnly') !== tapOnly) {
      if (lastControls) clearMovement()
      const keys = g.actionKeys
      const count = Math.max(1, keys.length)
      controls.className = count > 10 ? 'full' : count > 6 ? 'many' : ''
      controls.classList.toggle('tapOnly', tapOnly)
      controls.classList.toggle('leftHand', g.d.inputLayout.left)
      const pad = Object.entries(moveKeys).map(([k, arrow]) => padButton(k, arrow, 'move:' + k))
      const jump = btn(
        '<kbd>Shift</kbd><span>跳步</span>',
        'hop',
        'hop',
        'aria-label="跳步" title="Shift + WASD 跳步，也可点跳步后选方向"',
      )
      const targets = aims.map(([k, label], i) => padButton(k, label, 'aim:' + i))
      controls.innerHTML = `<div class="movePad">${tapOnly ? '' : pad.join('')}${jump}</div>
      <div class="aim"><span>落点</span>${targets.join('')}</div>
      <div class="actions" style="${moveGrid(count)}">${keys.map((k) => actionBtn(k, g.d)).join('') || btn('开启招式', 'bindings', 'emptyBar')}</div>`
      fitCourt()
    }
    lastControls = state
    const hop = controls.querySelector('.hop')
    hop.dataset.state = g.hopState
    hop.querySelector('span').textContent = hopLabels[g.hopState]
    hop.setAttribute('aria-label', g.hopState === 'ready' ? '跳步' : '跳步 · ' + hopLabels[g.hopState])
    controls.querySelectorAll('.aim button').forEach((button, i) => {
      const active = i === g.aim + 1
      button.classList.toggle('active', active)
      button.setAttribute('aria-pressed', String(active))
    })
    for (const button of controls.querySelectorAll('.action')) {
      const k = button.dataset.do.slice(4)
      const allowed =
        k === 'f'
          ? !point
          : serves[k]
            ? ready && !g.server
            : inPlay &&
              (k !== 'x' || g.f.ball.chance) &&
              (!tableKeys.includes(k) || g.zone === 0) &&
              !g.stanceIssue(k, cue.point.x)
      button.classList.toggle('inactive', !allowed || (guided && k !== hint))
      button.classList.toggle('suggest', k === hint)
    }
  }
  if (g.hop) {
    const pct = (100 * g.hop.age) / (g.hop.flight + g.hop.recovery)
    controls.style.setProperty('--hop-progress', pct.toFixed(1) + '%')
  }
}
function doAction(a) {
  if (film) {
    if (a === 'filmSkip') finishEnding()
    if (a === 'filmNext') nextScene()
    if (a === 'filmPause') pauseEnding()
    return
  }
  const [op, arg] = a.split(':'),
    n = Number(arg)
  if (!['key', 'move', 'hop', 'listen', 'sound'].includes(op)) tone()
  if (op === 'edit' && screen === 'bindings') return layoutEditor.handle(arg)
  if (op === 'bindings' && game && !paused) pause()
  if (titles[op] && !['pause', 'result'].includes(op)) {
    if (op === 'help') page = 0
    show(op)
    return
  }
  switch (op) {
    case 'lanRandom':
      return Lan.random()
    case 'lanCancel':
      return Lan.cancel()
    case 'lanRetry':
      return Lan.join()
    case 'lanAgain':
      return Lan.again()
    case 'lanNew':
      leave()
      return show('lan')
    case 'worldTab':
      show(n ? 'points' : 'world', true)
      break
    case 'draw':
      WorldTour.select(n)
      show('tourInfo')
      break
    case 'enterTour':
      start(WorldTour.match())
      break
    case 'back':
      back()
      break
    case 'home':
      leave()
      break
    case 'sound':
      setSound(!data.sound)
      save()
      renderHome()
      tone()
      break
    case 'toggle':
      if (arg === 'sound') setSound(!data.sound)
      else if (arg === 'crowd') setCrowd(!data.crowd)
      else data[arg] = !data[arg]
      if (game?.duel || game?.cfg.mode === 'tour') game.d[arg] = data[arg]
      refresh()
      renderHome()
      break
    case 'fullscreen':
      if (document.fullscreenElement) document.exitFullscreen()
      else if (document.documentElement.requestFullscreen)
        document.documentElement.requestFullscreen().catch(() => toast('请使用浏览器全屏功能'))
      else toast('请使用浏览器全屏功能')
      break
    case 'page':
      page = n
      refresh()
      break
    case 'speed':
      if (game?.duel || game?.cfg.mode === 'tour') break
      data.speed = [0.75, 1, 1.2][n]
      refresh()
      break
    case 'download': {
      const file = new Blob([JSON.stringify({ game: saveKey, profile: data }, null, 2)], {
        type: 'application/json',
      })
      const link = document.createElement('a')
      link.href = URL.createObjectURL(file)
      link.download = 'TheChopper-Lv' + level() + '-' + Date.now() + '.json'
      link.click()
      setTimeout(() => URL.revokeObjectURL(link.href), 10000)
      break
    }
    case 'upload':
      $('#backup').click()
      break
    case 'applySave':
      if (pendingSave) {
        data = pendingSave
        setSound(data.sound)
        course = nextCourse(data) || 'j'
        pendingSave = null
        save()
        renderHome()
        back()
        toast('存档已导入')
      }
      break
    case 'rename': {
      const val = $('#name').value.trim()
      if (!validName(val)) return toast('请输入 1 至 6 个汉字、字母、数字或下划线')
      data.name = val
      refresh()
      renderHome()
      toast('昵称已保存')
      break
    }
    case 'ai':
    case 'diff':
    case 'venue':
    case 'games':
      quick[op] = op === 'games' ? n * 2 + 1 : n
      refresh()
      break
    case 'feed':
      feed = n
      refresh()
      break
    case 'part':
      part = n
      refresh()
      break
    case 'tab':
      tab = n
      selected = n ? 4 : 0
      refresh()
      break
    case 'select':
      selected = n
      refresh()
      break
    case 'zoom':
      zoom = clamp(zoom + 0.25 * n, 0.5, 3)
      refresh()
      break
    case 'rotate':
      angle += 15 * n
      refresh()
      break
    case 'upgrade':
      if (data.sp > 0 && data.skills[n] < 4) {
        data.skills[n]++
        data.sp--
        refresh()
        renderHome()
      }
      break
    case 'sign':
      if (bestRank() > [0, 501, 301, 101][n]) return toast('生涯模拟排名尚未达标')
      data.contract = n
      refresh()
      break
    case 'equip': {
      if (!owns(n)) {
        const cost = gear[n][2]
        if (cost < 0) return
        if (cost > data.coins) return toast('金币不足，参加比赛赚取奖金')
        data.coins -= cost
        data.owned.push(n)
        toast('已购买并装备 · ' + gear[n][0])
      }
      data.kit[part] = n
      refresh()
      renderHome()
      lastHUD = ''
      break
    }
    case 'sponge':
      if (locked(n)) return toast('通过城市公开赛或升至 4 级解锁')
      data.kit[part + 2] = thickness[n]
      refresh()
      break
    case 'set':
      if (collected(sets[n])) {
        data.kit.splice(0, 3, ...sets[n].slice(1, 4))
        data.title = n
        refresh()
        toast('已装备套装与称号')
        lastHUD = ''
      }
      break
    case 'trail':
      if (!owns(10)) return toast('通关全国锦标赛解锁')
      data.trail = (data.trail + 1) % 3
      refresh()
      break
    case 'edge':
      if (!owns(11)) return toast('通关洲际巡回赛解锁')
      data.edge = !data.edge
      refresh()
      break
    case 'course':
      course = arg
      show('coach', true)
      break
    case 'group': {
      const keys = courseGroups[n][1]
      course = keys.find((k) => !data.learned.includes(k)) || keys[0]
      show('coach', true)
      break
    }
    case 'listen':
      if (data.sound) previewTechnique(course)
      else toast('音效已关闭，可以在设置里开启')
      break
    case 'study':
      start({ mode: 'coach', course: arg, venue: 1 })
      break
    case 'backCoach':
    case 'nextCourse':
      leave()
      if (arg) course = arg
      show('coach')
      break
    case 'tutorial':
      start({ mode: 'tutorial' })
      break
    case 'playQuick':
      leave()
      show('quick')
      break
    case 'sticker':
      if (!data.medals.includes(n)) return toast('完成对应成就后解锁')
      data.sticker = data.sticker === n ? -1 : n
      refresh()
      break
    case 'start':
      if (arg === 'quick') start({ mode: arg, ...quick })
      if (arg === 'career') start(careerMatch(data.stage))
      if (arg === 'lab') start({ mode: arg, feed })
      break
    case 'classic':
      start({ mode: 'classic', ...parisFinal, chapter: n, diff: quick.diff })
      break
    case 'drill': {
      const missing = missingCourse(data, n)
      if (missing) {
        course = missing
        show('coach')
      } else start({ mode: 'train', drill: n, venue: 1 })
      break
    }
    case 'challenge':
      start({
        mode: 'challenge',
        challenge: n,
        venue: [1, 2, 2][n],
        diff: 1,
        ai: challenges[n][2],
        games: n === 1 ? 5 : 1,
      })
      break
    case 'watchEnding':
      startEnding()
      break
    case 'again':
      if (game.cfg.mode === 'tour') return WorldTour.again(game)
      if (game.cfg.mode === 'career') {
        leave()
        show('career')
      } else start(game.cfg)
      break
    case 'pause':
      pause()
      break
    case 'gamehelp':
      pause()
      page = 0
      show('help')
      break
    case 'resume':
      resume()
      break
    case 'key':
      game?.input(arg)
      break
    case 'aim':
      game.input(aims[n][0])
      break
    case 'hop':
      game.input('Shift')
      game.releaseHop(true)
      break
  }
}
// Apply shot and placement inputs on pointer-down, even while the other
// thumb is still held. Keep non-pointer click activation available too.
const onPress = (action) => action?.startsWith('key:') || action?.startsWith('aim:')
document.addEventListener('click', (e) => {
  const btn = e.target.closest('button[data-do]')
  if ((onPress(btn?.dataset.do) || btn?.dataset.do === 'hop') && e.detail > 0) return
  if (btn && !btn.disabled && !btn.closest('[hidden]') && (!screen || modal.contains(btn)))
    doAction(btn.dataset.do)
  else if (e.target === modal && screen !== 'result') back()
})
function gameKey(e) {
  if (e.code === 'ShiftLeft' || e.code === 'ShiftRight') return 'Shift'
  if (/^(Key[A-Z]|Digit[0-9]|Numpad[0-9])$/.test(e.code)) return e.code.at(-1).toLowerCase()
  return e.key.length === 1 ? e.key.toLowerCase() : e.key
}
document.addEventListener('keydown', (e) => {
  if (film) {
    if (e.repeat || e.ctrlKey || e.altKey || e.metaKey) return
    if (e.key === 'Escape') finishEnding()
    else if (e.key === 'ArrowRight') nextScene()
    else if (e.key === ' ' && e.target.tagName !== 'BUTTON') {
      e.preventDefault()
      pauseEnding()
    }
    return
  }
  if (e.key === 'Escape') {
    if (screen) back()
    else if (game) pause()
    return
  }
  if (screen === 'bindings' && layoutEditor.listening && !e.ctrlKey && !e.altKey && !e.metaKey) {
    if (e.key.length === 1 && e.key !== ' ') {
      e.preventDefault()
      if (!e.repeat) layoutEditor.setKey(gameKey(e))
    }
    return
  }
  if (screen === 'coach' && !e.ctrlKey && !e.altKey && !e.metaKey && !e.target.matches('input, select')) {
    const key = gameKey(e)
    const view = { ArrowLeft: 'prev', ArrowRight: 'next' }[key]
    const action = actionForKey(data.inputLayout, key)
    if (action) doAction('course:' + action)
    else if (view) modal.querySelector('[data-view="' + view + '"]').click()
    else if (key === ' ' && e.target.tagName !== 'BUTTON') modal.querySelector('[data-view="play"]').click()
    else return
    e.preventDefault()
    return
  }
  if (!game || paused || e.ctrlKey || e.metaKey || e.altKey) return
  const key = gameKey(e)
  if (Object.hasOwn(moveKeys, key)) {
    cancelCourtMove()
    game.keys.add(key)
    return
  }
  const action = actionForKey(game.d.inputLayout, key)
  if (Object.hasOwn(aimKeys, key) || key === 'Shift' || action || key === ' ' || key === 'Enter') {
    e.preventDefault()
    if (!e.repeat) game.input(action || key)
  }
})
document.addEventListener('keyup', (e) => {
  if (!game || paused) return
  const key = gameKey(e)
  if (key === 'Shift') game.releaseHop()
  if (Object.hasOwn(moveKeys, key)) {
    // Even a very quick chord can start and finish between two frames.
    game.tryHop()
    game.keys.delete(key)
  }
})
const fingers = new Map()
let courtPress = null
function cancelCourtMove() {
  courtPress = null
  if (game) game.pointer = null
}
function clearMovement() {
  fingers.clear()
  cancelCourtMove()
  if (game) {
    game.keys.clear()
    game.hopArmUntil = 0
  }
}
play.addEventListener('pointerdown', (e) => {
  if (paused || !game || e.button !== 0) return
  const action = e.target.closest('button')?.dataset.do
  if (onPress(action)) {
    doAction(action)
    e.preventDefault()
    return
  }
  if (action === 'hop') {
    fingers.set(e.pointerId, 'hop')
    game.input('Shift')
  } else if (action?.startsWith('move:')) {
    const k = action.at(-1)
    cancelCourtMove()
    fingers.set(e.pointerId, k)
    game.keys.add(k)
  } else if (e.target === canvas) {
    if (game.phase === 'point' || game.phase === 'over') return
    courtPress = {
      id: e.pointerId,
      x: e.clientX,
      y: e.clientY,
      tap: e.pointerType === 'touch' || e.pointerType === 'pen' || phoneLayout.matches,
    }
    game.pointer = courtPoint(e.clientX, e.clientY)
  } else return
  play.setPointerCapture(e.pointerId)
  e.preventDefault()
})
play.addEventListener('pointermove', (e) => {
  if (!game || courtPress?.id !== e.pointerId) return
  // Ignore small jitter so a quick tap survives lift-off at the original target.
  if (courtPress.tap && Math.hypot(e.clientX - courtPress.x, e.clientY - courtPress.y) < 9) return
  courtPress.tap = false
  game.pointer = courtPoint(e.clientX, e.clientY)
})
function release(e) {
  if (courtPress?.id === e.pointerId) {
    if (game && e.type === 'pointerup') game.tryHop()
    else if (game) game.hopArmUntil = 0
    if (!courtPress.tap || e.type !== 'pointerup') cancelCourtMove()
    courtPress = null
    return
  }
  const k = fingers.get(e.pointerId)
  if (k && game) {
    if (e.type !== 'pointerup') game.hopArmUntil = 0
    if (k === 'hop') game.releaseHop(true)
    else {
      game.tryHop()
      game.keys.delete(k)
    }
  }
  fingers.delete(e.pointerId)
}
for (const type of ['pointerup', 'pointercancel', 'lostpointercapture']) play.addEventListener(type, release)
window.addEventListener('resize', () => {
  coachState?.fit()
  if (game) {
    resize()
    if (film) drawEnding()
    else renderGame(game)
  }
})
document.addEventListener('visibilitychange', () => {
  if (!document.hidden) return
  if (film && !film.paused) pauseEnding()
  else pause()
})
window.addEventListener('blur', clearMovement)

modal.addEventListener('change', async (e) => {
  if (e.target.id !== 'backup') return
  const file = e.target.files[0]
  if (!file) return
  e.target.value = ''
  try {
    if (file.size > 128 * 1024) throw Error()
    const backup = JSON.parse(await file.text())
    if (backup.game !== saveKey) throw Error()
    if (screen !== 'profile') return
    pendingSave = readSave(backup.profile)
    show('restore')
  } catch {
    toast('请使用 TheChopper 导出的有效 JSON 存档')
  }
})

// Deep links open a preview, never a match, a lesson attempt or a save.
if (location.hash === '#paris') show('paris')
if (location.hash === '#lan') show('lan')
if (location.hash === '#coach' || location.hash.startsWith('#coach/')) {
  const key = location.hash.slice(7).toLowerCase()
  const variation = Object.hasOwn(parentMove, key)
  if (variation || courseKeys.includes(key)) course = variation ? parentMove[key] : key
  show('coach')
  if (variation) modal.querySelector('[data-move="' + key + '"]').click()
}
