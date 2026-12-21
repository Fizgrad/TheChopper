'use strict'
// The final field gives the preferred depth, lateral pace, willingness to
// counter-loop and serve repertoire. The opponent faces the player.
const rivals = [
  [
    '林焰',
    '两面爆冲',
    '先拉起重下旋，再追身或冲大角。连续发力耗体力，用长胶借转，伺机变线。',
    '#236bea',
    '#533234',
    { depth: 0.88, pace: 2.18, counter: 0.83, serves: ['侧上短球', '急长奔球', '追身奔球'] },
  ],
  [
    '夏澄',
    '拉吊结合',
    '你一退远就卸力摆短，上台后又劈到底线。别退得太早，留一步上台爆挑。',
    '#00a59b',
    '#9d5030',
    { depth: 0.94, pace: 2.29, counter: 0.45, serves: ['侧下短球', '下旋长球', '不转短球'] },
  ],
  [
    '陆飞',
    '近台快攻',
    '近台借力快带，平击和弹击都不太转。倒板用反胶给足下旋，别给他借力。',
    '#e08815',
    '#293b55',
    { depth: 0.35, pace: 2.22, counter: 0.71, serves: ['追身奔球', '不转短球', '急长奔球'] },
  ],
  [
    '雷震',
    '侧身强攻',
    '爱在右侧反手位侧身抢冲。先压右路，等他绕到右边，再拉左侧空当。',
    '#8351ca',
    '#323045',
    { depth: 0.8, pace: 2.08, counter: 0.72, serves: ['侧下短球', '侧上长球', '急长奔球'] },
  ],
  [
    '苏棠',
    '直板控制',
    '短发球后抢第三板，还会摆短、劈长和侧撇。接发先压深，提防突然变线。',
    '#ec497b',
    '#633353',
    { depth: 0.42, pace: 2.14, counter: 0.49, serves: ['侧下短球', '不转短球', '侧上短球', '下旋长球'] },
  ],
  [
    '白川',
    '削球镜像',
    '加转削和飘球交替，等你回球变浅就反拉。他退远时可以放短。轮换后留心第 13 次回击。',
    '#3388a6',
    '#8697c0',
    { depth: 1.55, pace: 2.32, counter: 0.28, serves: ['下旋长球', '不转短球', '侧下短球'] },
  ],
  [
    '莱昂',
    '施拉格式变速抢攻',
    '相似短发球换旋转，关键分敢侧身反带。抓住误判拉空当，拉到他手边容易被对拉。',
    '#6046cc',
    '#242342',
    { depth: 0.72, pace: 2.39, counter: 0.81 },
  ],
]
const parisRival = 6
const parisFinal = { ai: parisRival, venue: 3, games: 7 }
// Historical game scores in the defender's order. Only finished games
// before a selected starting point are seeded. The rest is playable.
const parisScores = [
  [9, 11],
  [6, 11],
  [11, 6],
  [10, 12],
  [11, 8],
  [10, 12],
]
const parisStarts = [
  { title: '完整决赛', games: 0, points: [0, 0], hint: '七局四胜，从第一分开打' },
  { title: '守住局点', games: 3, points: [10, 7], hint: '第四局领先，拿下这局就能追平局数' },
  { title: '挽救赛点', games: 5, points: [9, 10], hint: '第六局落后，扳回这一分才能继续' },
]
const stages = ['校园选拔赛', '城市公开赛', '全国锦标赛', '洲际巡回赛', '巴黎世乒赛决赛']
const ladder = [0, 2, 4, 1, parisRival]
function careerMatch(stage) {
  const cfg = { mode: 'career', diff: [0, 1, 1, 2, 3][stage] }
  return stage === ladder.length - 1
    ? { ...cfg, ...parisFinal }
    : { ...cfg, ai: ladder[stage], venue: [0, 1, 1, 2][stage], games: stage === 3 ? 3 : 1 }
}
// Each tour stop is a separate knockout draw. Advance one round per win.
const tourStops = [
  { name: '海风新秀杯', cap: 150, venue: 0, opponents: [0, 2, 3], difficulty: [0, 0, 0] },
  { name: '滨江挑战赛', cap: 300, venue: 1, opponents: [3, 1, 4], difficulty: [0, 0, 1] },
  { name: '青岚公开赛', cap: 400, venue: 1, opponents: [5, 0, 2], difficulty: [0, 1, 1] },
  { name: '星港冠军赛', cap: 600, venue: 2, opponents: [2, 3, 0], difficulty: [1, 1, 2] },
  { name: '松林大师赛', cap: 1000, venue: 2, opponents: [0, 4, 5], difficulty: [1, 2, 2] },
  { name: '巅峰总决赛', cap: 1500, venue: 2, opponents: [3, 5, 1], difficulty: [2, 2, 3] },
]
const roundNames = ['八强赛', '半决赛', '决赛']
const finishNames = ['四强', '亚军', '冠军']
const careerPoints = [100, 250, 500, 1000, 2000]
const rankingLimit = 8
const rankingDays = 52 * 7
const rankingEvents = [
  ...stages.map((name, i) => ({ name, awards: [careerPoints[i]], offset: i })),
  ...tourStops.map(({ name, cap }, i) => ({
    name,
    awards: [Math.round(cap * 0.4), Math.round(cap * 0.7), cap],
    offset: stages.length + i * 3,
  })),
]
const maxPoints = rankingEvents
  .map((e) => e.awards.at(-1))
  .sort((a, b) => b - a)
  .slice(0, rankingLimit)
  .reduce((a, b) => a + b, 0)
// Real calendar days (UTC+8), independent of stamina, career weeks and seasons.
const rankingDay = (now = Date.now()) => Math.floor((now + 8 * 3600000) / 86400000)
const inRanking = (date, today) => date > 0 && date <= today && today - date < rankingDays
function tourRound(profile, stop, today = rankingDay()) {
  const step = profile.tourRuns[stop]
  const event = rankingEvents[stages.length + stop]
  return step && inRanking(profile.pointDays[event.offset + step - 1], today) ? step : 0
}
function tourMatch(profile, stop, today = rankingDay()) {
  const r = tourRound(profile, stop, today),
    site = tourStops[stop]
  return {
    mode: 'tour',
    stop,
    round: r,
    games: 1,
    venue: site.venue,
    ai: site.opponents[r],
    diff: site.difficulty[r],
  }
}
// Keep the date of each finish, not just the top eight. A more recent
// semi-final can still count when a title expires, and reserves move up.
function worldStanding(profile, today = rankingDay()) {
  const entries = rankingEvents.map(({ awards, offset, name }, id) => {
    for (let i = awards.length - 1; i >= 0; i--) {
      const date = profile.pointDays[offset + i]
      if (inRanking(date, today))
        return { id, name, date, points: awards[i], finish: awards.length === 1 ? '冠军' : finishNames[i] }
    }
    return { id, name, date: 0, points: 0, finish: '' }
  })
  const sorted = [...entries].sort((a, b) => b.points - a.points || b.date - a.date || a.id - b.id)
  const counted = sorted.filter((e) => e.points > 0).slice(0, rankingLimit)
  for (const e of counted) e.counted = true
  const total = counted.reduce((sum, e) => sum + e.points, 0)
  return {
    total,
    entries,
    sorted,
    count: counted.length,
    cutoff: counted.length < rankingLimit ? 0 : counted.at(-1).points,
  }
}
function scoreWorldMatch(profile, g, win, today = rankingDay()) {
  const { mode, stop, round } = g.cfg
  if (!['tour', 'career'].includes(mode) || g.phase !== 'over' || g.pointAward) return null
  const tour = mode === 'tour'
  if (tour && !tourStops[stop]) return null
  const expected = tour ? tourMatch(profile, stop, today) : careerMatch(profile.stage)
  if (
    Object.entries(expected).some(([k, v]) => g.cfg[k] !== v) ||
    g.sets[win ? 0 : 1] !== g.need ||
    g.history.length !== g.sets[0] + g.sets[1] ||
    (tour && g.d.speed !== 1)
  )
    return null
  const id = tour ? stages.length + stop : profile.stage
  const event = rankingEvents[id],
    tier = tour ? round : 0
  const before = worldStanding(profile, today)
  if (win) profile.pointDays[event.offset + tier] = today
  if (tour) profile.tourRuns[stop] = win ? (round + 1) % 3 : 0
  const after = worldStanding(profile, today)
  profile.pointsBest = Math.max(profile.pointsBest, after.total)
  const result = {
    id,
    win,
    tour,
    tier,
    award: win ? event.awards[tier] : 0,
    prior: before.entries[id].points,
    delta: after.total - before.total,
    total: after.total,
    counted: !!after.entries[id].counted,
  }
  g.pointAward = result
  return result
}
// In-game sponsor thresholds track the points won on the original career ladder.
function careerPosition(points) {
  const steps = [
    [0, 501],
    [100, 401],
    [350, 301],
    [850, 201],
    [1850, 101],
    [3850, 20],
    [5500, 5],
    [maxPoints, 1],
  ]
  for (let i = 1; i < steps.length; i++) {
    const [lo, start] = steps[i - 1],
      [hi, end] = steps[i]
    if (points <= hi) return start - Math.floor(((points - lo) * (start - end)) / (hi - lo))
  }
  return 1
}
const skills = [
  ['步伐', '加快移动和还原，降低跨步与跳步消耗', '冲台加速', '跨步更稳'],
  ['正手削球', '提升切削摩擦，降低弧线', '弧线更低', '侧旋增强'],
  ['反手削球', '提升借转倍率与隐蔽性', '倒板提速', '不转更隐蔽'],
  ['正手反攻', '加快拉球，扩大机会窗口', '侧身更稳', '扣杀必得分'],
  ['反手爆挑', '增加弹速，减轻下旋干扰', '抗强下旋', '角度扩大'],
]
const coach = ['周教练', '技术指导', '', '#11776f', '#63788e']
const starterKeys = ['j', 'l']
const courseGoal = 3
const serveKeys = ['1', '2', '3', '4']
// Keep keys stable in saves. A course lends its stroke only while it is active.
const courseGroups = [
  ['削球防守', ['j', 'c', 'k', 'h', 'o']],
  ['进攻', ['l', 'x', 'p', 'b', 'v']],
  ['台内控制', ['i', 'u', 'y', 'n', 'm']],
  ['发球与倒板', ['f', ...serveKeys]],
]
const courseKeys = courseGroups.flatMap(([, keys]) => keys)
// Technique IDs in matches, courses and saves never change. Only translate a
// physical key at the input boundary, so swapping two keys is unambiguous.
const defaultLayout = () => ({ order: [], hidden: [], keys: {}, left: false })
const bindable = (key) => typeof key === 'string' && /^[a-z0-9]$/.test(key) && !'wasdqer'.includes(key)
const boundKey = (layout, id) => layout.keys[id] || id
const keyLabel = (profile, id) => boundKey(profile.inputLayout, id).toUpperCase()
const actionForKey = (layout, key) => courseKeys.find((id) => boundKey(layout, id) === key)
function instruction(text, profile = data) {
  return text.replace(/\b(?:[A-Z]|1 2 3 4)\b/g, (letter) => {
    if (letter === '1 2 3 4') return serveKeys.map((id) => keyLabel(profile, id)).join(' ')
    const id = letter.toLowerCase()
    return courseKeys.includes(id) ? keyLabel(profile, id) : letter
  })
}
function bindKey(layout, id, key) {
  if (!courseKeys.includes(id) || !bindable(key)) return false
  const occupied = actionForKey(layout, key)
  const old = boundKey(layout, id)
  if (occupied && occupied !== id) layout.keys[occupied] = old
  layout.keys[id] = key
  for (const k of Object.keys(layout.keys)) if (layout.keys[k] === k) delete layout.keys[k]
  return true
}
function orderedMoves(profile, layout = profile.inputLayout) {
  const ordered = layout.order.filter((id) => profile.learned.includes(id))
  return [...ordered, ...profile.learned.filter((id) => !ordered.includes(id))]
}
function moveGrid(n) {
  const count = Math.max(1, n)
  const wide = count <= 6 ? count : Math.ceil(count / 2)
  const narrow = Math.min(count, count > 12 ? 4 : 3)
  return `--columns:${wide};--narrow:${narrow}`
}
function readLayout(value) {
  const list = (a) =>
    Array.isArray(a) && new Set(a).size === a.length && a.every((id) => courseKeys.includes(id))
  if (
    !value ||
    !list(value.order) ||
    !list(value.hidden) ||
    typeof value.left !== 'boolean' ||
    !value.keys ||
    typeof value.keys !== 'object' ||
    Array.isArray(value.keys) ||
    !Object.entries(value.keys).every(([id, key]) => courseKeys.includes(id) && bindable(key)) ||
    new Set(courseKeys.map((id) => boundKey(value, id))).size !== courseKeys.length
  )
    throw new Error('招式配置无效')
  return { order: [...value.order], hidden: [...value.hidden], keys: { ...value.keys }, left: value.left }
}
const techniques = {
  j: {
    name: '反手削球',
    short: '反手削',
    feed: '爆冲',
    x: -0.39,
    tip: '让球来到身体左侧，等它开始下降，再向前下方切。借对手的上旋，削出强下旋。',
  },
  l: {
    name: '正手拉球',
    short: '正手拉',
    feed: '高吊',
    x: 0.38,
    tip: '留出右侧挥拍空间，蹬地转腰。对手冒高时先看他的站位，用 Q、E 拉向空当。',
  },
  c: {
    name: '正手削球',
    short: '正手削',
    feed: '爆冲',
    x: 0.37,
    tip: '让来球落在身体右侧，右肩带动前臂向前下方切。用反胶主动加转，压住弧线。',
  },
  k: {
    name: '不转削球',
    short: '不转削',
    feed: '高吊',
    x: -0.38,
    tip: '引拍和反手削球一样，触球时少摩擦、多托送。与加转削交替，让对手拉飞。',
  },
  h: {
    name: '兜拐侧削',
    short: '侧削',
    feed: '爆冲',
    x: 0.39,
    tip: '沿球的侧下方兜一圈。Q 瞄左、E 瞄右、R 随机，观察球弹起后向侧面拐。',
  },
  o: {
    name: '放高球',
    short: '放高球',
    feed: '爆冲',
    x: -0.84,
    tip: '被调到大角时把球托高、送深。这一板能多够一点，趁球在空中自己跑回中路。',
  },
  x: {
    name: '正手扣杀',
    short: '扣杀',
    feed: '机会球',
    x: 0.4,
    tip: '专打冒高的机会球和对手救起的高球。举拍过肩，在高点击球，向前下方压。',
  },
  p: {
    name: '正手高吊',
    short: '高吊',
    feed: '削球',
    x: 0.34,
    tip: '遇到深下旋，先沉肩，再向上摩擦。把弧线拉高，给自己多留一点还原时间。',
  },
  b: {
    name: '反手快撕',
    short: '快撕',
    feed: '平击',
    x: -0.35,
    tip: '肘部稍向前顶，在胸前迎球。反胶向前上方快撕，颗粒胶弹击更直接。',
  },
  v: {
    name: '侧身抢攻',
    short: '侧身',
    feed: '劈长',
    x: -0.42,
    tip: '先往左让出正手位，再转腰迎球。打完记得自己回防，右边会留下空档。',
  },
  i: {
    name: '反手爆挑',
    short: '爆挑',
    feed: '短球',
    x: -0.31,
    tip: '短球先上近台，手肘迎前，抓高点发力。倒板换到反胶后，可在台内拧拉。',
  },
  u: {
    name: '放短',
    short: '放短',
    feed: '短球',
    x: 0.25,
    tip: '上近台后手腕放松，轻轻卸力。反胶摆短、颗粒轻磕，退台时也能突然削短。',
  },
  y: {
    name: '拱长与劈长',
    short: '拱/劈',
    feed: '短球',
    x: -0.26,
    tip: '上近台迎住下旋，朝对方底线推送。颗粒胶拱长会发飘，反胶劈长更转。',
  },
  n: {
    name: '侧撇',
    short: '侧撇',
    feed: '短球',
    x: -0.32,
    tip: '上近台，在球的侧面快速一带。配合左右落点，把对手调出中路。',
  },
  m: {
    name: '刮打',
    short: '刮打',
    feed: '短球',
    x: -0.26,
    tip: '上近台，手腕向前上方发力刮打下旋。颗粒胶回球下沉，反胶能挑起短球。',
  },
  f: {
    name: '倒板',
    short: '倒板',
    feed: '高吊',
    x: -0.36,
    tip: '来球时按 F 翻转球拍，再按 J 反手削回。看看胶皮颜色和旋转的变化。',
  },
  1: {
    name: '勾手侧下',
    short: '侧下发',
    tip: '手腕向侧下方勾，控制第一跳，发出带侧旋的短下旋，引对手搓回。',
  },
  2: { name: '不转发球', short: '不转发', tip: '手腕做出加转的样子，触球时向前轻撞。颗粒胶还可以拱发飘球。' },
  3: {
    name: '高抛急长',
    short: '急长发',
    tip: '把球抛高，利用下落速度突然发力，第一跳贴近己方底线，第二跳顶住对手。',
  },
  4: {
    name: '勾手侧上',
    short: '侧上发',
    tip: '勾手方向与侧下相同，触球时向侧上方摩擦。球往同一侧拐，落台后弹得更高。',
  },
}
function nextCourse(d, current) {
  const i = courseKeys.indexOf(current) + 1
  return [...courseKeys.slice(i), ...courseKeys.slice(0, i)].find((key) => !d.learned.includes(key))
}
const drillNeeds = [[], ['i'], ['f', ...serveKeys], ['o'], ['k']]
const missingCourse = (d, drill) => drillNeeds[drill].find((key) => !d.learned.includes(key))
// name, description, cost (-1 means trophy), control, power, type
const gear = [
  ['海风 · 纯木', '大板面五层纯木，甜区宽，持球深。老球馆里最熟悉的清脆木声。', 0, 1.18, 0.91, '纯木'],
  ['逐浪 · 纤维', '桐木芯夹两层柔韧纤维，轻削柔和，进攻时底劲十足。', 600, 1.04, 1.13, '纤维'],
  ['雷鸣 · 硬弹', '硬木配外置碳层，小甜区换取极快出球，适合抢攻。', 850, 0.86, 1.28, '硬弹'],
  ['双月 · 异质', '白川的双面秘器。一面软木，一面碳素，倒板更能迷惑对手。', -1, 1, 1.15, '异质'],
  ['烈日', '黏性反胶抓得住球，主动制造强旋转。遇到重板需要更精准的时机。', 0, 1, 1.12, '反胶'],
  ['潮汐', '细长颗粒受力弯倒，借对手的上旋还以强下旋。平击来球是软肋。', 0, 1.13, 0.76, '长胶'],
  ['流星', '弹性生胶，快削和爆挑后突然下沉，最擅长抢节奏。', 350, 0.99, 1.11, '生胶'],
  ['疾电', '短宽正胶颗粒减少吃转，平击脱板快，远台旋转有限。', 400, 0.95, 1.16, '正胶'],
  ['焰心 · 签名', '林焰用来练习连续爆冲的高弹反胶，迎前反拉威力更强。', -1, 0.95, 1.2, '反胶'],
  ['飞羽 · 签名', '陆飞的薄海绵生胶，极速弹击后急坠。', -1, 0.98, 1.19, '生胶'],
  ['糖霜 · 签名', '苏棠的长胶。颗粒更软，借力反转更强。', -1, 1.16, 0.8, '长胶'],
  ['澄空 · 签名', '夏澄特制的七层纯木板，兼顾轻放和中台支撑。', -1, 1.2, 1, '纯木'],
]
const drops = [8, 9, 10, 11, 3]
const sets = [
  ['海风初阵', 0, 4, 5, '经典削球手'],
  ['近台闪电', 2, 8, 9, '闪电突击手'],
  ['双月幻影', 3, 4, 10, '旋转魔术师'],
]
const feeds = ['爆冲', '高吊', '短球', '平击', '追身', '削球', '侧旋', '对拉']
const drills = [
  ['多球步法', '交替冲台接短球、退台接长球'],
  ['爆挑靶心', '近台爆挑，瞄准金色靶区'],
  ['倒板发球', '倒板后发出指定旋转'],
  ['高球救险', '用放高球救回两侧大角球'],
  ['旋转识别', '看球的旋转方向，选对接球手法'],
]
const challenges = [
  ['关键两分', '9 : 9 对阵夏澄，领先两分拿下比赛', 1],
  ['绝地翻盘', '大比分 0 : 2 落后，逆转五局赛', 3],
  ['十三次回击', '10 : 10 对阵白川，立即启用轮换发球', 5],
]
const lessons = [
  ['爆冲', 'j', -0.36, '看左侧回球点，变绿时按 J 反手削球'],
  ['高吊', 'l', 0.33, '右侧来球，变绿时按 L 正手拉球'],
  ['爆冲', 'j', -0.85, '按 A 或拖动向左跑，按 J 反手削球'],
  ['短球', 'l', 0.24, '用 W 和 D 向右上台，按 L 正手拉球'],
]
const achievements = [
  ['网前魔术师', '单局放短直接得分 3 次', '泡泡蓝'],
  ['借力大师', '单局用长胶迫使对手下网 5 次', '落日橙'],
  ['远台之壁', '相持至少 15 板后从远台反攻得分', '星光紫'],
]
const levels = ['休闲', '进阶', '高手', '传奇']
const thickness = [0, 0.5, 1, 1.5, 1.8, 2, 2.2]
const clamp = (x, a, b) => Math.max(a, Math.min(b, x))
function fresh() {
  return {
    name: '小削手',
    xp: 0,
    sp: 3,
    coins: 1200,
    skills: [0, 0, 0, 0, 0],
    learned: [...starterKeys],
    kit: [0, 4, 5, 1.5, 1],
    owned: [0, 4, 5],
    records: {},
    week: 1,
    season: 1,
    stage: 0,
    energy: 3,
    medals: [],
    sticker: -1,
    taught: false,
    wins: 0,
    matches: 0,
    pointDays: Array(stages.length + 3 * tourStops.length).fill(0),
    tourRuns: Array(tourStops.length).fill(0),
    pointsBest: 0,
    clears: [],
    best: [0, 0, 0, 0, 0],
    sound: true,
    crowd: true,
    phonePad: false,
    inputLayout: defaultLayout(),
    speed: 1,
    motion: true,
    trail: 0,
    edge: false,
    title: 0,
    contract: 0,
  }
}
const saveKey = 'TheChopper.v1'
const validName = (s) => typeof s === 'string' && /^[\p{L}\p{N}_]{1,6}$/u.test(s)
function readSave(input) {
  const profile = fresh()
  function valid(ok) {
    if (!ok) throw new Error('存档格式错误')
  }
  const count = (v, max = 1e9, min = 0) => Number.isInteger(v) && v >= min && v <= max
  valid(input && validName(input.name) && count(input.xp) && Array.isArray(input.kit))
  const ranges = { stage: 4, energy: 3, title: 2, trail: 2, contract: 3, sticker: 2, pointsBest: maxPoints }
  for (const [k, defaultValue] of Object.entries(profile)) {
    if (!Object.hasOwn(input, k)) continue
    const value = input[k]
    if (k === 'inputLayout') {
      profile.inputLayout = readLayout(value)
      continue
    }
    if (typeof defaultValue === 'boolean') valid(typeof value === 'boolean')
    if (typeof defaultValue === 'number' && k !== 'speed')
      valid(count(value, ranges[k], k === 'sticker' ? -1 : ['season', 'energy', 'week'].includes(k) ? 1 : 0))
    if (k === 'speed') valid([0.75, 1, 1.2].includes(value))
    if (Array.isArray(defaultValue)) {
      valid(Array.isArray(value))
      if (k === 'pointDays' || k === 'tourRuns')
        valid(
          value.length === defaultValue.length && value.every((v) => count(v, k === 'tourRuns' ? 2 : 99999)),
        )
      else if (k === 'learned')
        valid(
          value.length <= courseKeys.length &&
            starterKeys.every((key) => value.includes(key)) &&
            value.every((key) => courseKeys.includes(key)) &&
            new Set(value).size === value.length,
        )
      else if (k === 'kit')
        valid(
          value.length === 5 &&
            value.slice(3).every((t) => thickness.includes(t)) &&
            count(value[0], 3) &&
            value.slice(1, 3).every((i) => count(i, gear.length - 1, 4)),
        )
      else if (k === 'skills' || k === 'best')
        valid(value.length === 5 && value.every((i) => count(i, k === 'skills' ? 4 : 8)))
      else
        valid(
          value.length <= gear.length &&
            value.every((i) => count(i, k === 'owned' ? gear.length - 1 : 2)) &&
            new Set(value).size === value.length,
        )
    }
    if (k === 'records') {
      for (const [id, r] of Object.entries(value)) {
        valid(count(+id, gear.length - 1) && r && count(r.games) && count(r.wins, r.games) && count(r.rpm))
        profile.records[+id] = { games: r.games, wins: r.wins, rpm: r.rpm }
      }
    } else profile[k] = value
  }
  valid([...profile.kit.slice(0, 3), 0, 4, 5].every((i) => profile.owned.includes(i)))
  if (!Object.hasOwn(input, 'pointDays')) {
    // One credit per proven career stop in a legacy save, never one per season.
    const cleared = Math.min(profile.wins, profile.season > 1 ? stages.length : profile.stage)
    profile.pointDays.fill(rankingDay(), 0, cleared)
  }
  profile.pointsBest = Math.max(profile.pointsBest, worldStanding(profile).total)
  return profile
}
let data = fresh()
try {
  const file = localStorage.getItem(saveKey)
  if (file) data = readSave(JSON.parse(file))
} catch {}
function save() {
  try {
    localStorage.setItem(saveKey, JSON.stringify(data))
  } catch {
    toast('浏览器未开放本地存储，本次进度仅在当前页面有效')
  }
}
function reward(xp, coins) {
  const sp = Math.floor((data.xp + xp) / 100) - Math.floor(data.xp / 100)
  data.xp += xp
  data.coins += coins
  data.sp += sp
  save()
  return `经验 +${xp}　金币 +${coins}${sp ? '　技能点 +' + sp : ''}`
}
function advance(n) {
  data.energy -= n
  if (data.energy <= 0) {
    data.week++
    data.energy = 3
  }
}
const level = () => 1 + Math.floor(data.xp / 100)
const owns = (id) => data.owned.includes(id)
const collected = (s) => s.slice(1, 4).every(owns)
const mm = (v) => (v ? v.toFixed(1) + ' mm' : 'OX')
const rank = () => careerPosition(worldStanding(data).total)
const bestRank = () => careerPosition(data.pointsBest)
