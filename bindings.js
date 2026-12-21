'use strict'
// The editor keeps a draft until Save. Gameplay still uses stable technique
// IDs; moving a tile or binding a key never changes the learned repertoire.
const layoutEditor = (() => {
  let draft, selected, listening
  function begin() {
    draft = readLayout(data.inputLayout)
    selected = active()[0]
    listening = false
  }
  const active = () => orderedMoves(data, draft).filter((k) => !draft.hidden.includes(k))
  const label = (id) => boundKey(draft, id).toUpperCase()
  const edit = (title, op, cls = '', attr = '') => btn(title, 'edit:' + op, cls, attr)
  function keyboard() {
    const keyButton = (key) => {
      const owner = actionForKey(draft, key)
      const taken = !bindable(key)
      const title = taken
        ? 'wasd'.includes(key)
          ? '跑位'
          : '落点'
        : owner
          ? techniques[owner].short
          : '空闲'
      return edit(
        `<b>${key.toUpperCase()}</b><small>${title}</small>`,
        'bind-' + key,
        'keyChoice' + (owner === selected ? ' currentKey' : '') + (owner ? ' taken' : ''),
        taken ? 'disabled' : '',
      )
    }
    return `<div class="bindingTitle">为「${techniques[selected].name}」改键　<kbd>${label(selected)}</kbd></div>
    <p class="bindingNote">直接按键或点选下方按键。选到已占用的键，两招会互换。灰色键留给跑位和落点。</p>
    <div class="keyboardGrid">${[...'1234567890qwertyuiopasdfghjklzxcvbnm'].map(keyButton).join('')}</div>
    ${row(block('取消改键', 'edit:cancelKey'))}`
  }
  function panel() {
    if (listening) return keyboard()
    const order = orderedMoves(data, draft)
    const enabled = active(),
      hidden = order.filter((k) => draft.hidden.includes(k))
    const index = enabled.indexOf(selected)
    const tiles = enabled
      .map((k) =>
        edit(
          `<kbd>${label(k)}</kbd><span>${techniques[k].short}</span>`,
          k,
          'action slot act-' + k + (serveKeys.includes(k) ? ' service' : ''),
          `data-slot="${k}" aria-label="${techniques[k].name} · ${label(k)}" aria-pressed="${k === selected}"`,
        ),
      )
      .join('')
    const step = (name, op, disabled) => edit(name, op, 'slotTool', disabled ? 'disabled' : '')
    const tools = selected
      ? `<div class="slotTools">
      <strong>${techniques[selected].name}</strong>
      ${step('前移', 'earlier', index <= 0)}${step('后移', 'later', index === enabled.length - 1)}
      ${edit('改键 <kbd>' + label(selected) + '</kbd>', 'key', 'slotTool rebind')}
      ${edit('关闭', 'off', 'slotTool turnOff', 'aria-label="关闭' + techniques[selected].name + '"')}
    </div>`
      : '<p class="bindingNote">当前没有启用的招式。点下方招式即可恢复。</p>'
    const disabled = hidden.length
      ? `<div class="offSlots"><small>已关闭 · 点一下恢复</small>${hidden
          .map((k) => edit('<kbd>' + label(k) + '</kbd> ' + techniques[k].name, 'enable-' + k, 'offSlot'))
          .join('')}</div>`
      : ''
    return `<div class="bindingHead"><b>操作栏　${enabled.length} / ${order.length}</b>
      <div class="sidePicker" role="group" aria-label="击球按钮位置">
      ${edit('靠左', 'left', '', 'aria-pressed="' + draft.left + '"')}${edit('靠右', 'right', '', 'aria-pressed="' + !draft.left + '"')}</div></div>
      <p class="bindingNote">拖动两招交换位置，或点选后前移、后移。关闭会同时停用按钮和快捷键。</p>
      <div class="slotPreview"><div class="slotGrid${draft.left ? ' alignLeft' : ''}" style="${moveGrid(enabled.length)}">${tiles}</div></div>
      ${tools}${disabled}
      <small class="bindingFoot">新学的招式自动加入。教学和专项训练会临时启用必用招式。</small>
      ${row(block('恢复默认', 'edit:reset'), block('保存配置', 'edit:save', true))}`
  }
  function update() {
    const body = modal.querySelector('.body')
    const scroll = body.scrollTop
    body.innerHTML = panel()
    body.scrollTop = listening ? 0 : scroll
    wire()
  }
  function swap(a, b) {
    if (!a || !b || a === b) return
    const order = orderedMoves(data, draft)
    const i = order.indexOf(a),
      j = order.indexOf(b)
    if (i < 0 || j < 0) return
    order[i] = b
    order[j] = a
    draft.order = order
    selected = a
  }
  function setKey(key) {
    const owner = actionForKey(draft, key)
    if (!bindKey(draft, selected, key)) return toast('请选择字母或数字，WASD 和 QER 已保留')
    listening = false
    update()
    if (owner && owner !== selected)
      toast(
        techniques[selected].short +
          ' ' +
          label(selected) +
          '　' +
          techniques[owner].short +
          ' ' +
          label(owner),
      )
  }
  function handle(op) {
    if (op.startsWith('bind-')) return setKey(op.slice(5))
    const list = active(),
      i = list.indexOf(selected)
    if (op.startsWith('enable-')) {
      selected = op.slice(7)
      draft.hidden = draft.hidden.filter((k) => k !== selected)
    } else if (list.includes(op)) selected = op
    else if (op === 'key') listening = true
    else if (op === 'cancelKey') listening = false
    else if (op === 'left' || op === 'right') draft.left = op === 'left'
    else if (op === 'earlier' || op === 'later') swap(selected, list[i + (op === 'earlier' ? -1 : 1)])
    else if (op === 'off') {
      draft.hidden.push(selected)
      selected = list[i + 1] || list[i - 1]
    } else if (op === 'reset') {
      draft = defaultLayout()
      selected = active()[0]
    } else if (op === 'save') {
      data.inputLayout = readLayout(draft)
      if (game) {
        game.d.inputLayout = data.inputLayout
        if (game.queue && !game.canUse(game.queue.key)) game.queue = null
        clearMovement()
        lastHUD = lastControls = ''
      }
      save()
      back()
      toast('招式配置已保存')
      return
    }
    update()
  }
  function wire() {
    const grid = modal.querySelector('.slotGrid')
    if (!grid) return
    let drag = null
    const at = (e) => document.elementFromPoint(e.clientX, e.clientY)?.closest('[data-slot]')
    grid.onpointerdown = (e) => {
      const source = e.target.closest('[data-slot]')
      if (!source || drag || e.button !== 0) return
      drag = { source, id: e.pointerId, x: e.clientX, y: e.clientY }
      source.setPointerCapture(e.pointerId)
    }
    grid.onpointermove = (e) => {
      if (!drag || e.pointerId !== drag.id) return
      if (!drag.ghost) {
        if (Math.hypot(e.clientX - drag.x, e.clientY - drag.y) < 7) return
        const r = drag.source.getBoundingClientRect()
        const ghost = drag.source.cloneNode(true)
        ghost.classList.add('slotGhost')
        ghost.removeAttribute('data-do')
        ghost.removeAttribute('data-slot')
        ghost.setAttribute('aria-hidden', 'true')
        ghost.tabIndex = -1
        ghost.style.width = r.width + 'px'
        ghost.style.height = r.height + 'px'
        grid.append(ghost)
        drag.ghost = ghost
        drag.source.classList.add('dragging')
      }
      drag.ghost.style.left = e.clientX + 'px'
      drag.ghost.style.top = e.clientY + 'px'
      drag.over?.classList.remove('swapHere')
      drag.over = at(e)
      if (drag.over !== drag.source) drag.over?.classList.add('swapHere')
    }
    function release(e) {
      if (!drag || e.pointerId !== drag.id) return
      const d = drag
      drag = null
      if (!d.ghost) return
      const dest = at(e)
      d.over?.classList.remove('swapHere')
      d.source.classList.remove('dragging')
      d.ghost.remove()
      if (e.type === 'pointerup' && dest && d.source !== dest) {
        swap(d.source.dataset.slot, dest.dataset.slot)
        update()
      }
    }
    for (const name of ['pointerup', 'pointercancel', 'lostpointercapture'])
      grid.addEventListener(name, release)
  }
  return {
    begin,
    panel,
    wire,
    handle,
    setKey,
    get listening() {
      return listening
    },
  }
})()
