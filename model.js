'use strict'
const rivals = [
  [
    '林焰',
    '两面爆冲',
    '连续拉冲，体力掉得快。用长胶借转，交替加转和不转，等他回球冒高。',
    '#236bea',
    '#533234',
    '爆冲',
  ],
  ['夏澄', '拉吊结合', '高吊后突然摆短。观察落点，看到短球立刻上台爆挑。', '#00a59b', '#9d5030', '高吊'],
  ['陆飞', '近台快攻', '频繁平击，长胶借不到转。倒板用反胶主动加转。', '#e08815', '#293b55', '平击'],
  ['雷震', '侧身强攻', '右侧反手位侧身爆冲后左侧空档大，先压右路再变线。', '#8351ca', '#323045', '侧身'],
  ['苏棠', '直板控制', '发球变化多，摆短后抢第三板。近台爆挑或用颗粒拱长。', '#ec497b', '#633353', '短球'],
  [
    '白川',
    '削球镜像',
    '靠加转、飘球消耗你的耐心。进入轮换后，接发方完成 13 次合法回击就得分。',
    '#3388a6',
    '#8697c0',
    '削球',
  ],
]
const stages = ['校园选拔赛', '城市公开赛', '全国锦标赛', '洲际巡回赛', '世界总决赛']
const ladder = [0, 2, 4, 1, 5]
const skills = [
  ['步伐', '加快移动和还原，降低跨步消耗', '瞬步上台', '滑步救险'],
  ['正手削球', '提升切削摩擦，降低弧线', '贴网低削', '兜拐侧削'],
  ['反手削球', '提升借转倍率与隐蔽性', '高速倒板', '鬼影不转'],
  ['正手反攻', '加快反拉，扩大机会窗口', '侧身抢攻', '绝杀暴扣'],
  ['反手爆挑', '增加弹速，减轻下旋干扰', '霸王硬挑', '大角变线'],
]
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
const feeds = ['爆冲', '高吊', '短球', '平击', '追身']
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
  ['爆冲', 'j', '强上旋来球', '按 J 加转削，借对方的力量制造下旋'],
  ['高吊', 'k', '让对手猜错旋转', '先按 F 倒板，再按 K 送一板不转球'],
  ['机会球', 'l', '对方回球冒高', '按 L 正手反攻，抓住这次机会'],
  ['短球', 'i', '台内短球', '自动上台后，按 I 反手爆挑'],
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
    clears: [],
    best: [0, 0, 0, 0, 0],
    sound: true,
    assist: true,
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
  const ranges = { stage: 4, energy: 3, title: 2, trail: 2, contract: 3, sticker: 2 }
  for (const [k, defaultValue] of Object.entries(profile)) {
    if (!Object.hasOwn(input, k)) continue
    const value = input[k]
    if (typeof defaultValue === 'boolean') valid(typeof value === 'boolean')
    if (typeof defaultValue === 'number' && k !== 'speed')
      valid(count(value, ranges[k], k === 'sticker' ? -1 : ['season', 'energy', 'week'].includes(k) ? 1 : 0))
    if (k === 'speed') valid([0.75, 1, 1.2].includes(value))
    if (Array.isArray(defaultValue)) {
      valid(Array.isArray(value) && value.length <= gear.length)
      if (k === 'kit')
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
const rank = () => Math.max(1, 501 - (data.season - 1) * 500 - data.stage * 100)
