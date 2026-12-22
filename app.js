const app = document.querySelector('#app')
const sheet = document.querySelector('#sheet')
const notice = document.querySelector('#notice')
const storageKey = 'atelier-v1:' + new URL('./', location.href).pathname
const BUILD_VERSION='crystal-9'
const pad = (n) => String(n).padStart(2, '0')
const dateKey = (d) => [d.getFullYear(), pad(d.getMonth() + 1), pad(d.getDate())].join('-')
const today = () => dateKey(new Date())
const asDate = (day) => new Date((day.length > 10 ? '+0' : '') + day + 'T12:00:00')
function shift(day, n) {
  const d = asDate(day)
  d.setDate(d.getDate() + n)
  return dateKey(d)
}
const monday = (day) => shift(day, -((asDate(day).getDay() + 6) % 7))
const pretty = (day, options = { day: 'numeric', month: 'short' }) =>
  asDate(day).toLocaleDateString('ru-RU', options)
const rubles = new Intl.NumberFormat('ru-RU', { maximumFractionDigits: 2, useGrouping: true })
const kopecks = new Intl.NumberFormat('ru-RU', { minimumFractionDigits: 2, maximumFractionDigits: 2, useGrouping: true })
const amountInput = cents => (cents % 100 ? kopecks : rubles).format(cents / 100)
const formattedMoney = amount => amountInput(amount) + '\u00a0₽'
const rub = amount => hiddenMoney ? '•••' : formattedMoney(amount)
const moneySize = (amount,base=40) => Math.min(base, Math.max(base===40?18:12, Math.floor((base===40?495:220)/formattedMoney(amount).length)))
const escapeHTML = (value) =>
  String(value ?? '')
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
const time = (minutes) => pad(Math.floor(minutes / 60)) + ':' + pad(minutes % 60)
const minutes = (t) => Number(t.slice(0, 2)) * 60 + Number(t.slice(3))
const available = { cash: 'Наличные', card: 'Карта' }
const wallets = { ...available, sbp: 'СБП' }
const methods = Object.keys(wallets)
const days = ['Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб', 'Вс']
const periods = { day: 'День', week: 'Неделя', month: 'Месяц', year: 'Год' }
const paths = {
  list: 'M4 5H20M4 12H20M4 19H20',
  clock: 'M22 12A10 10 0 1 1 2 12A10 10 0 1 1 22 12M12 6V12L16 14',
  calendar:
    'M3 6Q3 4 5 4H19Q21 4 21 6V19Q21 21 19 21H5Q3 21 3 19Z M7 2V6 M17 2V6 M3 9H21 M8 13H10 M14 13H16 M8 17H10',
  money: 'M20 7V5Q20 3 18 3L5 5Q3 5 3 8V18Q3 20 5 20H20Q21 20 21 19V8H4 M21 12H16A2 2 0 0 0 16 16H21',
  plus: 'M12 5V19M5 12H19',
  people: 'M15 7A4 4 0 1 1 7 7A4 4 0 1 1 15 7M3 21V19Q3 14 11 14T19 19V21M18 4Q23 7 18 10M20 14Q23 15 23 20',
  more: 'M4 12h.2M12 12h.2M20 12h.2',
  left: 'M15 5L8 12L15 19',
  right: 'M9 5L16 12L9 19',
  down: 'M6 9L12 15L18 9',
  close: 'M6 6L18 18M18 6L6 18',
  move: 'M12 3V21M6 9L12 3L18 9M6 15L12 21L18 15',
  expense: 'M4 12H20',
  check: 'M4 12L9 17L20 6',
  pencil: 'M4 20L5 15L16 4L20 8L9 19L4 20M14 6L18 10',
  trendUp: 'M4 18L18 4M10 4H18V12',
  trendDown: 'M4 6L18 20M10 20H18V12',
  trash: 'M4 6H20M9 6V3H15V6M6 6L7 21H17L18 6M10 10V17M14 10V17',
  search: 'M17 10A7 7 0 1 1 3 10A7 7 0 1 1 17 10M15 15L21 21',
}
const icon = (name) =>
  `<svg aria-hidden="true" width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="${paths[name]}"/></svg>`
const button = (action, label, cls = 'row') =>
  `<button type="button" ${cls === 'quick' ? `aria-label="${label === '₽' ? 'Оплата визита' : 'Оплачено, изменить платёж'}"` : cls === 'drag' ? 'aria-label="Перенести визит"' : ''} class="${cls}" data-do="${action}">${label}</button>`
const iconBtn = (name, label, action = name) =>
  `<button type="button" class="icon" aria-label="${label}" data-do="${action}">${icon(name)}</button>`
let day = today(),
  page = 'calendar',
  period = 'month',
  picker = day
let snapshot = localStorage.getItem(storageKey)
let db = JSON.parse(snapshot || '{"clients":[],"items":[]}')

paths.eye = 'M2 12Q12 -4 22 12Q12 28 2 12M15 12A3 3 0 1 1 9 12A3 3 0 1 1 15 12'
paths.hide = paths.eye + 'M3 3L21 21'
let hiddenMoney = localStorage.getItem(storageKey + 'hide') === '1'
const id = () => crypto.randomUUID(),
  esc = escapeHTML
const find = (key, uid) => db[key]?.find((x) => x.id === uid)
const now = () => minutes(new Date().toTimeString().slice(0, 5))
const statusNames = {
  planned: 'Запланирован',
  confirmed: 'Подтверждён',
  done: 'Завершён',
  cancel: 'Отменён',
  missed: 'Неявка',
}
const active = (x) => !['cancel', 'missed'].includes(x.status)
const paid = (x) => x.payments?.reduce((s, p) => s + p.amount, 0) ?? (x.pay ? x.amount : 0)
const payments = (x) => x.payments ?? (x.pay ? [{ day: x.day, pay: x.pay, amount: x.amount }] : [])
const cashFlow = () => db.items.flatMap((x) => payments(x).map((p, paymentIndex) => ({ ...x, ...p, paymentIndex })))
const sum = (list, fn) => list.reduce((s, x) => s + fn(x), 0)
function amountOf(v) {
  const raw = v.trim()
  if (!/^(?:\d{1,9}|\d{1,3}(?:[ \u00a0\u202f]\d{3}){1,2})(?:[.,]\d{1,2})?$/.test(raw)) return 0
  const [whole, fraction = ''] = raw.replace(/[ \u00a0\u202f]/g, '').split(/[.,]/)
  return Number(whole) * 100 + Number(fraction.padEnd(2, '0'))
}
const work = (d) => db.hours?.[(asDate(d).getDay() + 6) % 7] ?? [540, 1200]
const events = (d) =>
  db.items
    .filter((x) => x.day === d && ['visit', 'block'].includes(x.type) && active(x))
    .sort((a, b) => a.start - b.start)
const end = (x) => x.start + x.duration
function gaps(d, exclude) {
  const [a, b] = work(d)
  let cursor = a,
    result = []
  for (const x of events(d)) {
    if (x.id === exclude) continue
    if (x.start > cursor && cursor < b) result.push([cursor, Math.min(x.start, b)])
    cursor = Math.max(cursor, end(x))
  }
  if (cursor < b) result.push([cursor, b])
  return result.filter(([a, b]) => b - a >= 15)
}
function slots(d, len, exclude) {
  const result = []
  for (let [a, b] of gaps(d, exclude)) {
    if (d === today()) a = Math.max(a, Math.ceil(now() / 15) * 15)
    for (let t = a; t + len <= b; t += 15) result.push(t)
  }
  return result
}
function conflict(d, t, len, exclude) {
  if (t + len > 1440) return 'Выберите время до полуночи'
  if (events(d).some((x) => x.id !== exclude && x.start < t + len && end(x) > t)) return 'Время занято'
  return ''
}
const confirmation = document.querySelector('#confirmation')
let pendingDialog
function appDialog(message, options = {}) {
  if (pendingDialog) return Promise.resolve(false)
  const { question = false, accept = 'ОК', danger = false } = options
  const origin = document.activeElement
  return new Promise(resolve => {
    pendingDialog = resolve
    confirmation.innerHTML = `<section><h2 id="confirm-title">${esc(question ? 'Подтверждение' : 'Мой день')}</h2><p id="confirm-message">${esc(message)}</p><div class="confirm-actions ${question ? 'pair' : ''}">${question ? '<button type="button" class="secondary" data-answer="no">Отменить</button>' : ''}<button type="button" class="${danger ? 'danger' : 'primary'}" data-answer="yes">${esc(accept)}</button></div></section>`
    function finish(answer) {
      if (!pendingDialog) return
      const callback = pendingDialog
      confirmation.oncancel = confirmation.onclick = null
      confirmation.classList.add('finishing')
      const completed=()=>{pendingDialog=null;confirmation.close();confirmation.classList.remove('finishing');if(origin?.isConnected)origin.focus({preventScroll:true});callback(answer)}
      const distance=innerHeight-confirmation.getBoundingClientRect().top+12
      const a=motion.animate(confirmation,[{transform:'translateY(0)'},{transform:'translateY('+distance+'px)'}],145,0,undefined,'window')
      if(a) a.onfinish=completed; else completed()
    }
    confirmation.oncancel = event => { event.preventDefault(); finish(false) }
    confirmation.onclick = event => {
      const answer = event.target.closest('[data-answer]')?.dataset.answer
      if (answer) finish(answer === 'yes')
    }
    confirmation.showModal()
    confirmation.querySelector(question ? '[data-answer=no]' : '[data-answer=yes]').focus({ preventScroll:true })
  })
}
const appConfirm = (message, accept = 'Подтвердить', danger = false) => appDialog(message, {question:true, accept, danger})
const appAlert = message => appDialog(message)
let undoData, undoContext,
  toastTimer,
  dirty = false
function toast(message, reversible = false) {
  notice.textContent = message + ' '
  if (undoData && reversible) notice.insertAdjacentHTML('beforeend', button('undo', 'Отменить', 'undo'))
  clearTimeout(toastTimer)
  toastTimer = setTimeout(() => (notice.textContent = ''), 3200)
}
function commit(next, undo = false, message = 'Сохранено', context = null) {
  try {
    if (localStorage.getItem(storageKey) !== snapshot) {
      appAlert('Данные изменились в другом окне. Обновите страницу перед сохранением.')
      return false
    }
    if (!validBackup(next)) {
      appAlert('Некорректные данные. Проверьте поля и дату.')
      return false
    }
    const data = JSON.stringify(next)
    localStorage.setItem(storageKey, data)
    undoData = undo ? null : db
    undoContext = undo ? null : context
    dirty = false
    snapshot = data
    db = next
    try { reminders.refresh(db.items) } catch {}
    motion.closeSheet()
    toast(undo ? 'Действие отменено' : message, !undo)
    return true
  } catch {
    appAlert('Сохранение не удалось. Проверьте свободное место и доступ к хранилищу.')
    return false
  }
}
const clientName = (id) => db.clients.find((c) => c.id === id)?.name || ''
function totals(items) {
  const result = { income: 0, expense: 0, ...Object.fromEntries(methods.map(k => [k, 0])) }
  for (const item of items) {
    if (!item.pay) continue
    const expense = item.type === 'expense'
    result[expense ? 'expense' : 'income'] += item.amount
    result[item.pay] += expense ? -item.amount : item.amount
  }
  return result
}
function summary(items) {
  const t = totals(items)
  const net = t.income - t.expense
  const values = { Доходы: t.income, Расходы: t.expense, [hiddenMoney ? 'Итог' : net < 0 ? 'Убыток' : net > 0 ? 'Прибыль' : 'Итог']: net }
  const cells = Object.entries(values).map(
    ([label, amount]) =>
      `<div><small>${label}</small><strong data-amount="${hiddenMoney ? '' : amount}">${rub(amount)}</strong></div>`,
  )
  return `<div class="summary">${cells.join('')}</div>`
}
const arrows = (prefix = '') =>
  `<div class="arrows">${iconBtn('left', 'Назад', prefix + 'left')}${iconBtn('right', 'Вперёд', prefix + 'right')}</div>`
function show(title, body) {
  const previousHeight = sheet.offsetHeight
  sheet.setAttribute('aria-labelledby', 'sheet-title')
  sheet.classList.toggle('add-menu', title.startsWith('Добавить ·'))
  dirty = false
  sheet.innerHTML = `<div class="grip" aria-hidden="true"></div><div class="sheethead"><h2 id="sheet-title" tabindex="-1" autofocus>${escapeHTML(title)}</h2>${iconBtn('close', 'Закрыть')}</div>${body}`
  sheet.classList.toggle('searching', !!sheet.querySelector('#results'))
  const phone = sheet.querySelector('input[name=phone]')
  if (phone) bindPhone(phone)
  bindMoneyFields(sheet)
  motion.setupDetails(sheet)
  motion.openSheet(previousHeight)
}
function monthGrid() {
  const first = monday(picker.slice(0, 7) + '-01')
  const cells = Array.from({ length: 42 }, (_, i) => {
    const key = shift(first, i)
    const busy = events(key).length
    return button(
      'date:' + key,
      Number(key.slice(-2)),
      (key === day ? 'selected ' : '') +
        (busy ? 'busy ' : '') +
        (key.slice(0, 7) !== picker.slice(0, 7) ? 'dim' : ''),
    )
  })
  show(
    'Выберите дату',
    `<div class="monthbar"><b class="month">${pretty(picker, { month: 'long', year: 'numeric' })}</b>${arrows('pick')}</div><div class="grid">${days.map((d) => '<span>' + d + '</span>').join('')}${cells.join('')}</div>`,
  )
}
const field = (label, name, value = '', options = '') =>
  `<label>${label}<input name="${name}" value="${escapeHTML(value)}" ${options}></label>`
const select = (label, name, value, options) =>
  `<label>${label}<select name="${name}">${Object.entries(options)
    .map(([k, v]) => `<option value="${k}" ${k === value ? 'selected' : ''}>${escapeHTML(v)}</option>`)
    .join('')}</select></label>`
// Preserve the stored method unless a replacement is explicitly chosen.
function paymentSelect(label, pay) {
  if (pay !== 'sbp') return select(label, 'pay', pay, available)
  return select(label, 'pay', '', { '': 'Сохранить СБП', ...available })
}
const pair = (left, right) => `<div class="pair">${left}${right}</div>`
const submit = '<button class="primary">Сохранить</button>'

const positions = new Map()
const dayTitle = (d) => pretty(d, { weekday: 'long', day: 'numeric', month: 'long' })
const plural = (n, forms) => n + ' ' + forms[new Intl.PluralRules('ru').select(n)]
const windowCount = (n) => plural(n, { one: 'окно', few: 'окна', many: 'окон' })
const clientsCount = (n) => plural(n, { one: 'клиент', few: 'клиента', many: 'клиентов' })
const eye = () => `<button type="button" class="icon privacy-eye" aria-label="${hiddenMoney ? 'Показать суммы' : 'Скрыть суммы'}" aria-pressed="${hiddenMoney}" data-do="privacy"><svg aria-hidden="true" width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><g class="eye-body"><path d="${paths.eye}"/></g><path class="eye-slash" ${hiddenMoney ? '' : 'style="opacity:0"'} d="M3 3L21 21"/></svg></button>`

let timeline = localStorage.getItem(storageKey + 'grid') === '1'
let scale = Math.max(.65, Math.min(5.2, Number(localStorage.getItem(storageKey + 'scale')) || 3.2))
function hourly(list) {
  // Compute the same collision state before the timeline enters the DOM,
  // so a rerender cannot briefly display two overlapping time labels.
  const currentMinute=day===today()?now():null
  const hours = Array.from(
    { length: 24 },
    (_, i) => {
      const overlap=currentMinute!==null&&Math.abs(i*60-currentMinute)*scale<17
      return `<div class="rule${overlap?' overlapping':''}" data-hour="${i}" style="top:${i * 60 * scale}px"><small${overlap?' aria-hidden="true"':''}>${pad(i)}:00</small></div>`
    },
  )
  const blocks = list.map(
    (
      x,
    ) => `<div class="bar ${x.duration <= 35 ? 'compact' : ''} ${paid(x) && paid(x) === x.amount ? 'settled' : ''}" data-start="${x.start}" data-duration="${x.duration}" style="top:${x.start * scale}px;height:${Math.max(12,x.duration * scale - 2)}px">
 ${button('edit:' + x.id, `<b>${time(x.start)} · ${esc(clientName(x.client) || x.title)}</b>${x.duration >= 25 ? `<small>${esc(x.title)} · <span class="drag-end">${time(end(x))}</span> ${x.amount ? '<span class="price">'+rub(x.amount)+'</span>' : ''}</small>` : ''}`, 'event')}
 ${button('move:' + x.id, icon('move'), 'drag')}</div>`,
  )
  return `<div class="timeline" style="height:${1440 * scale}px" data-scale="${scale}">${hours.join('')}${blocks.join('')}
 ${currentMinute!==null ? `<div class="now" data-minute="${currentMinute}" style="top:${currentMinute * scale}px"><time>${time(currentMinute)}</time><i></i></div>` : ''}</div>`
}
let dragging = false
// Same-day Undo starts from the actual old viewport rect synchronously.
// The first painted frame establishes the clock, so a busy compositor
// cannot consume the beginning and turn a smooth ease into a jump.
const calendarUndoFrames=new WeakMap()
function animateCalendarUndo(card,delta){
  if(Math.abs(delta)<1||motion.isReduced('list'))return
  const duration=Math.max(180,Math.min(280,180+Math.abs(delta)*.35))*(Number(window.theme?.motion?.('list')?.durationScale)||1)
  card.style.translate='0 '+delta+'px'
  const state={frame:0,start:null}
  calendarUndoFrames.set(card,state)
  function tick(now){
    if(!card.isConnected||calendarUndoFrames.get(card)!==state)return
    if(state.start===null)state.start=now
    const t=Math.min(1,(now-state.start)/duration),p=t*t*(3-2*t)
    card.style.translate='0 '+(delta*(1-p))+'px'
    if(t<1)state.frame=requestAnimationFrame(tick)
    else {card.style.removeProperty('translate');calendarUndoFrames.delete(card)}
  }
  state.frame=requestAnimationFrame(tick)
}
let ignoreGridClick = 0
let pinching = null
function layoutTimeline(grid) {
  if (!grid) return
  grid.dataset.scale = scale
  grid.style.height = 1440 * scale + 'px'
  for (const rule of grid.querySelectorAll('.rule')) rule.style.top = Number(rule.dataset.hour) * 60 * scale + 'px'
  for (const bar of grid.querySelectorAll('.bar')) {
    bar.style.top = Number(bar.dataset.start) * scale + 'px'
    bar.style.height = Math.max(12, Number(bar.dataset.duration) * scale - 2) + 'px'
    bar.classList.toggle('zoom-compact', Number(bar.dataset.duration) * scale < 54)
  }
  const line = grid.querySelector('.now')
  if (line) line.style.top = now() * scale + 'px'
  const currentMinute = now()
  grid.querySelectorAll('.rule').forEach(rule => {
    const overlap = line && Math.abs(Number(rule.dataset.hour) * 60 - currentMinute) * scale < 17
    rule.classList.toggle('overlapping', !!overlap)
    if (overlap) rule.querySelector('small').setAttribute('aria-hidden', 'true')
    else rule.querySelector('small').removeAttribute('aria-hidden')
  })
}
function changeScale(next, center, grid, scroll) {
  if (!grid || !scroll) return
  next = Math.min(5.2, Math.max(.65, next))
  const anchor = (center - grid.getBoundingClientRect().top) / scale
  scale = next
  layoutTimeline(grid)
  scroll.scrollTop += grid.getBoundingClientRect().top + anchor * scale - center
}
app.addEventListener('touchstart', event => {
  if (dragging || event.touches.length !== 2 || !event.target.closest('.timeline')) return
  const grid = event.target.closest('.timeline'), scroll = grid.closest('.scroller')
  const [a,b] = event.touches
  pinching = { grid, scroll, distance: Math.hypot(a.clientX-b.clientX,a.clientY-b.clientY), scale }
  swipe = null
}, { passive:true })
app.addEventListener('touchmove', event => {
  if (!pinching || event.touches.length !== 2) return
  event.preventDefault()
  const [a,b] = event.touches
  const dist = Math.hypot(a.clientX-b.clientX,a.clientY-b.clientY)
  if (pinching.distance > 0) changeScale(pinching.scale * dist / pinching.distance, (a.clientY+b.clientY)/2, pinching.grid, pinching.scroll)
}, { passive:false })
function stopPinch() {
  if (!pinching) return
  pinching = null
  ignoreGridClick = performance.now() + 400
  localStorage.setItem(storageKey + 'scale', scale)
}
for (const name of ['touchend','touchcancel']) app.addEventListener(name, stopPinch)
app.addEventListener('pointerdown', e => {
  const handle = e.target.closest('.drag')
  if (!handle || !e.isPrimary || e.button !== 0 || pinching || pendingDialog) return
  const x = find('items', handle.dataset.do.split(':')[1]), bar = handle.parentElement
  if (!x || !bar) return
  const scroll = bar.closest('.scroller'), grid = bar.closest('.timeline')
  const ghost = bar.cloneNode(false)
  ghost.className = 'bar drag-ghost'
  ghost.setAttribute('aria-hidden','true')
  grid.append(ghost)
  const title = bar.querySelector('b'), originalTitle = title.textContent
  const endLabel=bar.querySelector('.drag-end'), originalEnd=endLabel?.textContent
  handle.setPointerCapture(e.pointerId)
  let t = x.start, y = e.clientY, delta = 0, displayDelta=0, frame, last = performance.now(), moved = false, previewed=false
  const offset = y - bar.getBoundingClientRect().top
  dragging = true
  function update(ts) {
    const edges = scroll.getBoundingClientRect()
    const lower = Math.max(edges.top + 44, edges.bottom - 84)
    const upper = edges.top + 58
    const dt = Math.min(.035,(ts-last)/1000); last=ts
    const velocity = y < upper ? -Math.min(800, (upper-y)*9) : y > lower ? Math.min(800,(y-lower)*9) : 0
    if (moved) scroll.scrollTop += velocity*dt
    const base = y - grid.getBoundingClientRect().top - offset
    delta = Math.min((1440-x.duration-x.start)*scale,Math.max(-x.start*scale,base-x.start*scale))
    t = Math.min(1440-x.duration,Math.max(0,Math.round((x.start+delta/scale)/15)*15))
    if (moved) {
      ghost.style.top = t*scale + 'px'
      ghost.style.height = bar.style.height
      ghost.classList.toggle('clash',!!conflict(day,t,x.duration,x.id))
      const naturalTop=grid.getBoundingClientRect().top+x.start*scale
      const navTop=app.querySelector('.tabs')?.getBoundingClientRect().top??edges.bottom-84
      const viewTop=edges.top+12,viewBottom=Math.min(edges.bottom-84,navTop-10)
      const visibleHeight=Math.min(bar.offsetHeight,100,Math.max(20,viewBottom-viewTop))
      const clampedTop=Math.max(viewTop,Math.min(viewBottom-visibleHeight,naturalTop+delta))
      displayDelta=clampedTop-naturalTop
      bar.style.translate = '0 ' + displayDelta + 'px'
      title.textContent = time(t) + originalTitle.slice(originalTitle.indexOf(' · '))
      previewed=true
      if(endLabel)endLabel.textContent=time(t+x.duration)
      bar.classList.toggle('clash',!!conflict(day,t,x.duration,x.id))
    }
    frame=requestAnimationFrame(update)
  }
  frame=requestAnimationFrame(update)
  handle.onpointermove = ev => {
    y=ev.clientY
    if (!moved && Math.abs(y-e.clientY)>5) {
      moved=true
      const undoMotion=calendarUndoFrames.get(bar)
      if(undoMotion){cancelAnimationFrame(undoMotion.frame);calendarUndoFrames.delete(bar)}
      bar.classList.add('lift'); ghost.classList.add('shown')
    }
  }
  handle.onlostpointercapture = handle.onpointercancel = handle.onpointerup = async ev => {
    handle.onlostpointercapture=handle.onpointercancel=handle.onpointerup=handle.onpointermove=null
    cancelAnimationFrame(frame)
    dragging=false; swipe=null
    if (!moved) { ghost.remove(); return }
    ignoreGridClick=performance.now()+450
    const pos=scroll.scrollTop
    const rollback=()=>{
      bar.style.translate='0 0'; bar.classList.remove('lift','clash'); ghost.classList.remove('shown'); title.textContent=originalTitle;if(endLabel)endLabel.textContent=originalEnd
      motion.animate(bar,[{translate:'0 '+displayDelta+'px',scale:1.025},{translate:'0 0',scale:1}],220,0,undefined,'list')
      setTimeout(()=>ghost.remove(),220)
    }
    // Commit the displayed snapped target, not an unsampled extra time step.
    // An ultra-fast gesture without a preview frame uses its final position.
    if(ev.type==='pointerup'&&!previewed){
      const finalMinute=(ev.clientY-grid.getBoundingClientRect().top-offset)/scale
      t=Math.min(1440-x.duration,Math.max(0,Math.round(finalMinute/15)*15))
    }
    if (ev.type!=='pointerup' || t===x.start) { rollback(); return }
    const error=conflict(day,t,x.duration,x.id), [a,b]=work(day)
    if(error){toast(error);rollback();return}
    const outside=t<a||t+x.duration>b
    const from = bar.getBoundingClientRect().top
    if (commit({...db,items:db.items.map(y=>y===x?{...x,start:t}:y)},false,outside?'Запись перенесена вне смены':'Запись перенесена',{kind:'move',id:x.id,fromDay:x.day,toDay:x.day})) {
      render(pos)
      const landed=app.querySelector('[data-do="edit:'+x.id+'"]')?.closest('.bar')
      if(landed) motion.animate(landed,[{translate:'0 '+(from-landed.getBoundingClientRect().top)+'px',scale:1.025,boxShadow:'0 10px 24px #47363435'},{translate:'0 0',scale:1}],220,0,undefined,'list')
    } else rollback()
  }
})

function durationText(n) {
  return [n >= 60 && Math.floor(n / 60) + ' ч', n % 60 && n % 60 + ' мин'].filter(Boolean).join(' ')
}
function calendar() {
  const list = events(day),
    visits = list.filter((x) => x.type === 'visit'),
    intervals = gaps(day)
  const week = days
    .map((label, i) => {
      const key = shift(monday(day), i)
      return button(
        'date:' + key,
        `<span>${label}</span><b>${+key.slice(-2)}</b>`,
        [
          key === day ? 'selected' : '',
          events(key).length ? 'busy' : '',
          key === today() ? 'current' : '',
        ].join(' '),
      )
    })
    .join('')
  const net = totals(cashFlow().filter((x) => x.day === day))
  const lines = list.map((x) => {
    const block = x.type === 'block',
      complete = !block && paid(x) === x.amount
    const state = block
      ? 'Перерыв'
      : complete
        ? ''
        : paid(x)
          ? 'Осталось ' + rub(x.amount - paid(x))
          : ''
    return {
      start: x.start,
      finish: end(x),
      html: `<div class="entry ${complete ? 'paid' : ''} ${block ? 'block' : ''}" data-start="${x.start}" data-end="${end(x)}">
 ${button(
   'edit:' + x.id,
   `<time>${time(x.start)}</time><span class="copy"><b>${esc(block ? x.title : clientName(x.client))}</b>
 <small>${block ? time(end(x)) : '<span class="service-name">' + esc(x.title) + '</span><span class="price">' + rub(x.amount) + '</span>'}</small>
 <span class="status">${[state, x.status && x.status !== 'planned' ? statusNames[x.status] : ''].filter(Boolean).join(' · ')}</span></span>`,
   'event ' + (complete ? 'paid' : ''),
 )}
 ${block ? '' : button('quick:' + x.id, complete ? icon('check') : '₽', 'quick')}
 </div>`,
    }
  })
  for (const [a, b] of intervals)
    lines.push({
      start: a,
      finish: b,
      html: button(
        'slot:' + a,
        `<time>${time(a)}</time><span class="copy">Свободно до ${time(b)}<small>${durationText(b - a)}</small></span><i>${icon('plus')}</i>`,
        'gap',
      ),
    })
  lines.sort((a, b) => a.start - b.start)
  if (day === today()) {
    const i = lines.findIndex((l) => l.start > now())
    lines.splice(i < 0 ? lines.length : i, 0, {
      html: button('now', `<time>${time(now())}</time><i></i>`, 'now'),
    })
  }
  return `<header><div class="head"><h1>${button('today', day === today() ? 'Сегодня' : 'К сегодня', 'title')}</h1>${iconBtn(timeline ? 'list' : 'clock', timeline ? 'Список' : 'Сетка часов', 'layout')}${eye()}${iconBtn('search', 'Поиск')}</div>
 <div class="datebar">${button('picker', dayTitle(day) + icon('down'), 'month')}${arrows()}</div>
 <div class="week">${week}</div>
 <div class="stats">${button('details', clientsCount(visits.length), '')}<button type="button" data-do="details" class="stats-money money-roll" style="--money-size:${moneySize(net.income,20)}px">${rub(net.income)}</button>${button('windows', windowCount(intervals.length), '')}</div>${timeline ? '<div class="zoom-tools">'+'<button type="button" data-do="zoomout" class="zoom-button" aria-label="Уменьшить масштаб">−</button>'+'<span>Масштаб</span>'+'<button type="button" data-do="zoomin" class="zoom-button" aria-label="Увеличить масштаб">＋</button>'+'</div>' : ''}</header>
 <section class="scroller"><div class="schedule">
 ${!visits.length ? `<div class="empty-day"><b>${work(day)[1] ? 'На этот день записей нет' : 'Выходной'}</b>${button('visit', icon('plus') + ' Записать клиента', 'secondary')}</div>` : ''}
 ${timeline ? hourly(list) : lines.map((l) => l.html).join('')}
 ${db.items.some((x) => x.day === day && !active(x)) ? button('details', 'Отмены и неявки', 'row') : ''}
 </div></section>`
}
function render(position, changed) {
  const tabs = { calendar: 'День', money: 'Финансы', plus: 'Добавить', people: 'Клиенты', more: 'Ещё' }
  const finishMove = page === 'people' && app.querySelector('#filter') ? motion.track(app, '.person')
    : changed?.payment && page === 'calendar' ? motion.track(app, '.schedule > *') : null
  if (page === 'money' && app.querySelector('.segment')) {
    updateFinance()
    return
  }
  if (!app.querySelector('main')) app.innerHTML = `<main></main>
 <nav class="tabs">${Object.entries(tabs)
   .map(
     ([k, v]) =>
       `<button data-do="${k}" aria-label="${v}" class="${k === page ? 'active' : k === 'plus' ? 'plus' : ''}">${icon(k)}${k === 'plus' ? '' : v}</button>`,
   )
   .join('')}</nav>`
  const nav = app.querySelector('.tabs')
  const main = app.querySelector('main')
  const html = { calendar, money: finance, people: clients, more }[page]()
  const empty = main.querySelector('.empty-day')
  const keepEmpty = page === 'calendar' && empty && html.includes('class="empty-day"') && timeline === !!main.dataset.grid
  if (keepEmpty) {
    const next = document.createElement('template')
    next.innerHTML = html
    const root = next.content
    for (const selector of ['.head', '.month', '.week', '.stats', '.empty-day b']) {
      const current = main.querySelector(selector)
      const replacement = root.querySelector(selector)
      if (current && replacement && !current.isEqualNode(replacement)) current.replaceWith(replacement)
    }
    const schedule = empty.parentElement
    const incoming = root.querySelector('.schedule')
    if (!schedule.isEqualNode(incoming)) {
      while (empty.nextElementSibling) empty.nextElementSibling.remove()
      incoming.firstElementChild.remove()
      schedule.append(...incoming.children)
    }
  } else main.innerHTML = html
  for (const tab of nav.children) {
    const active = tab.dataset.do === page
    tab.classList.toggle('active', active)
    if (active) tab.setAttribute('aria-current', 'page')
    else tab.removeAttribute('aria-current')
  }
  motion.selectTab(nav)
  const filter = main.querySelector('#filter')
  if (filter) {
    motion.fit()
    filter.onkeydown = e => { if (e.key === 'Enter' && !e.isComposing) filter.blur() }
  }
  const moreTab = nav.querySelector('[data-do=more]')
  moreTab.classList.toggle('due', !!reminder())
  moreTab.setAttribute('aria-label', reminder() ? 'Ещё, пора сохранить копию' : 'Ещё')
  const scroll = app.querySelector('.scroller,.panel'),
    key = page === 'calendar' ? day : page
  const target = changed?.id && app.querySelector('[data-do="edit:' + changed.id + '"]')
  const focus = target || app.querySelector('.now') || app.querySelector('.entry,.bar')
  const offset = (el) => el.getBoundingClientRect().top - scroll.getBoundingClientRect().top
  scroll.scrollTop =
    position ?? (keepEmpty && timeline === !!main.dataset.grid ? scroll.scrollTop : undefined) ??
    (target
      ? offset(target) - 70
      : (positions.get(key) ??
        (focus
          ? offset(focus) < scroll.clientHeight * 0.62
            ? 0
            : Math.max(0, offset(focus) - scroll.clientHeight * 0.35)
          : timeline && page === 'calendar'
            ? work(day)[0] * scale
            : 0)))
  main.dataset.grid = timeline ? "1" : ""
  let timer
  scroll.onscroll = () => {
    positions.set(key, scroll.scrollTop)
    scroll.parentNode?.classList.add('moving')
    clearTimeout(timer)
    timer = setTimeout(() => scroll.parentNode?.classList.remove('moving'), 300)
  }
  finishMove?.()
  motion.setupDetails(main)
  motion.bindSwipe(main)
  layoutTimeline(main.querySelector('.timeline'))
  motion.render(changed)
  if (page === 'more' && navigator.serviceWorker)
    navigator.serviceWorker.ready.then(() => {
      const info = document.querySelector('#offline')
      if (info) info.textContent = '✓ Доступно без интернета'
    })
}
function row(x, outstanding = false) {
  const visit = x.type === 'visit',
    spend = x.type === 'expense'
  const title = visit ? clientName(x.client) : x.title
  const operation = Number.isInteger(x.paymentIndex)
  const partial = visit && !operation && paid(x) > 0 && paid(x) < x.amount
  const action = outstanding ? 'quick:' + x.id : visit && operation
    ? 'adjust:' + x.id + ':' + x.paymentIndex : 'edit:' + x.id
  const note = x.type === 'block' ? 'Перерыв' : !active(x) && !operation ? statusNames[x.status]
    : !operation && paid(x) && paid(x) < x.amount ? 'Внесено ' + rub(paid(x))
    : wallets[x.pay] || 'Ожидает оплаты'
  const amount = (outstanding || partial) ? 'Осталось ' + rub(x.amount - paid(x)) : x.type === 'block' ? ''
    : (spend ? '−' : x.pay ? '+' : '') + rub(x.amount)
  const tone = (outstanding || partial) ? 'status' : spend ? 'out' : x.pay ? 'in' : ''
  const row = button(action,
    `<span class="row-title">${esc(title)}</span>${visit ? '<span class="row-service">' + esc(x.title) + '</span>' : ''}
     <small>${pretty(x.day)} ${visit && !operation ? time(x.start) : ''} · ${note}</small><b class="${tone}">${amount}</b>`,
    'row record' + (partial || outstanding || formattedMoney(x.amount).length > 10 ? ' stacked' : ''))
  if (!operation || outstanding) return row
  const del = visit ? 'deletepayment:' + x.id + ':' + x.paymentIndex : 'delete:items:' + x.id
  return `<div class="swipe-row"><div class="swipe-action edit-action" aria-hidden="true">${icon('pencil')}</div><div class="swipe-action delete-action" aria-hidden="true">${icon('trash')}</div>${row}<button type="button" class="swipe-access swipe-edit" data-do="${action}" aria-label="Редактировать операцию">${icon('pencil')}</button><button type="button" class="swipe-access swipe-delete" data-do="${del}" aria-label="Удалить операцию">${icon('trash')}</button></div>`
}
// A committed full left swipe is the sole confirmation-free deletion path.
// Manual form/keyboard delete still uses the existing confirmation dialog.
function deleteFinanceSwipe(action) {
  if(page!=='money'||sheet.open||pendingDialog)return false
  const [kind,uid,index]=action.split(':')
  if(kind==='deletepayment'){
    const item=find('items',uid),i=Number(index)
    if(!item||item.type!=='visit'||!Number.isInteger(i))return false
    const list=payments(item)
    if(!list[i])return false
    const next={...item,payments:list.filter((_,k)=>k!==i)}
    next.pay=next.payments.at(-1)?.pay||''
    return commit({...db,items:db.items.map(x=>x===item?next:x)},false,'Платёж удалён',{kind:'swipe',action})
  }
  if(kind==='delete'&&uid==='items'){
    const item=find('items',index)
    if(!item||!['income','expense'].includes(item.type))return false
    return commit({...db,items:db.items.filter(x=>x!==item)},false,'Операция удалена',{kind:'swipe',action})
  }
  return false
}
function finishFinanceSwipe(){if(page==='money')updateFinance(false,true)}
function rows(items, outstanding = false) {
  return (
    items
      .sort((a, b) => b.day.localeCompare(a.day) || (b.start || 0) - (a.start || 0))
      .map(x => row(x, outstanding))
      .join('') || '<p class="empty">Пока нет операций</p>'
  )
}

function bounds(d) {
  if (period === 'week') return [monday(d), shift(monday(d), 7)]
  if (period === 'day') return [d, shift(d, 1)]
  const a = period === 'year' ? d.slice(0, 4) + '-01-01' : d.slice(0, 7) + '-01'
  return [a, moveMonth(a, period === 'year' ? 12 : 1)]
}
// Keep the scroll container, selected control and glass surfaces mounted.
function updateFinance(privacy = false, swipeComplete = false, restoreAction = null) {
  const panel = app.querySelector('.panel')
  const savedScroll=panel.scrollTop
  let restoring=false
  const next = document.createElement('template'); next.innerHTML = finance()
  const segment = panel.querySelector('.segment')
  segment.style.cssText = next.content.querySelector('.segment').style.cssText
  for (const button of segment.children) {
    const selected = button.dataset.do === 'period:' + period
    button.classList.toggle('chosen', selected); button.setAttribute('aria-pressed', selected)
  }
  const eye = panel.querySelector('.privacy-eye')
  if (privacy) motion.blinkEye(eye,hiddenMoney)
  const balance=panel.querySelector('.balance')
  balance.dataset.net=next.content.querySelector('.balance').dataset.net
  const label=balance.querySelector('.net-label'), newLabel=next.content.querySelector('.net-label')
  if(label.textContent!==newLabel.textContent){label.textContent=newLabel.textContent;motion.refresh(label)}
  for(const [old,fresh] of [...panel.querySelectorAll('.money-roll')].map((el,i)=>[el,next.content.querySelectorAll('.money-roll')[i]])){
    const value=fresh.textContent
    old.style.setProperty("--money-size",fresh.style.getPropertyValue("--money-size"))
    if((old.dataset.value ?? old.textContent)!==value) motion.rollMoney(old,value,privacy)
  }
  const profit=panel.querySelector('.profit'), percent=profit.querySelector('small'), newPercent=next.content.querySelector('.profit small')
  if(percent?.textContent!==newPercent?.textContent){percent?.remove(); if(newPercent) profit.append(newPercent)}
  for (const selector of ['.datebar .month','.plot','details','.operations']) {
    const old = panel.querySelector(selector), fresh = next.content.querySelector(selector)
    if(!old||!fresh)continue
    if(selector==='details'){
      const open=old.open
      if(old.dataset.fresh===fresh.innerHTML)continue
      old.replaceChildren(...fresh.childNodes);old.open=open;old.dataset.fresh=old.innerHTML
      motion.setupDetails(panel)
      continue
    }
    if(old.isEqualNode(fresh))continue
    const prior=old.querySelector('polyline')?.getAttribute('points')
    if(selector==='.plot'&&privacy&&hiddenMoney&&old.children.length&&!motion.isReduced('list')){
      const ghost=old.firstElementChild.cloneNode(true);ghost.querySelectorAll('input,output').forEach(el=>el.remove());ghost.removeAttribute('id');ghost.setAttribute('aria-hidden','true');ghost.classList.add('plot-fading');old.replaceChildren(ghost)
      const a=motion.animate(ghost,[{opacity:1},{opacity:0}],160,0,undefined,'list');if(a)a.onfinish=()=>ghost.remove();else ghost.remove();continue
    }
    // Before the new list reaches the DOM, prepare the restored operation
    // at its current exit height (or zero). Neighbours then expand in flow.
    let restored=null,startHeight=0
    if(selector==='.operations'&&restoreAction&&!motion.isReduced('list')){
      const findRow=(root)=>[...root.querySelectorAll('.swipe-delete')].find(el=>el.dataset.do===restoreAction)?.closest('.swipe-row')
      restored=findRow(fresh)
      if(restored){
        const outgoing=findRow(old)
        if(outgoing?.classList.contains('swipe-removing'))startHeight=outgoing.getBoundingClientRect().height
        restored.classList.add('swipe-restoring');restored.inert=true
        restored.style.cssText='height:'+startHeight+'px;box-sizing:border-box;border-bottom-width:0'
        restored.querySelector('.record').style.opacity='0'
      }
    }
    old.replaceChildren(...fresh.childNodes)
    if(restored){restoring=true;restoreFinanceRow(restored,panel,startHeight,savedScroll)}
    if(selector==='.plot' && !privacy) motion.plot(old,prior)
    else if(selector==='.plot' && !hiddenMoney) motion.refresh(old,0,0)
    else if(!privacy && !(swipeComplete&&selector==='.operations')) motion.refresh(old)
  }
  if(swipeComplete&&!restoring)panel.scrollTop=savedScroll
  motion.bindSwipe(panel)
}
function restoreFinanceRow(row,panel,startHeight,savedScroll){
  const record=row.querySelector('.record')
  const target=record.getBoundingClientRect().height+1
  const from=Math.min(startHeight,target)
  row.style.height=from+'px';panel.scrollTop=savedScroll
  const above=row.getBoundingClientRect().top<panel.getBoundingClientRect().top+8
  const started=performance.now(),duration=190*(Number(window.theme?.motion?.('list')?.durationScale)||1)
  let lastScroll=panel.scrollTop,autoAnchor=above
  function tick(now){
    if(!row.isConnected)return
    if(Math.abs(panel.scrollTop-lastScroll)>3)autoAnchor=false
    const elapsed=now-started,t=Math.min(1,elapsed/duration)
    const height=from+(target-from)*(1-Math.pow(1-t,3))
    row.style.height=height+'px'
    if(autoAnchor)panel.scrollTop=savedScroll+height-from
    lastScroll=panel.scrollTop
    // Reveal only once geometry fits the entire row, never sliced glyphs.
    record.style.opacity=String(Math.max(0,Math.min(1,(elapsed-duration)/95)))
    if(elapsed<duration+95){requestAnimationFrame(tick);return}
    row.removeAttribute('style');record.style.opacity='';row.inert=false
    row.classList.remove('swipe-restoring')
  }
  requestAnimationFrame(tick)
}

function finance() {
  const [a, b] = bounds(day),
    [prev] = bounds(shift(a, -1)),
    flow = cashFlow()
  // A four-digit ISO date sorts before the exclusive boundary in year 10000 only by length.
  const inside = (x) => x.day >= a && (b.length > 10 || x.day < b)
  const items = flow.filter(inside),
    t = totals(items),
    profit = t.income - t.expense
  const old = totals(flow.filter((x) => x.day >= prev && x.day < a))
  const before = old.income - old.expense
  const visits = db.items.filter((x) => inside(x) && x.type === 'visit' && active(x))
  const title =
    period === 'week'
      ? pretty(a) + ' – ' + pretty(b.length > 10 ? '9999-12-31' : shift(b, -1))
      : pretty(a, {
          year: 'numeric',
          month: period === 'year' ? undefined : 'long',
          day: period === 'day' ? 'numeric' : undefined,
        })
  const outstanding = sum(visits, (x) => x.amount - paid(x))
  const groups = new Map()
  for (const x of items) if (x.type === 'visit') groups.set(x.title, (groups.get(x.title) || 0) + x.amount)
  return `<section class="panel"><div class="head"><h1>Финансы</h1>${eye()}${iconBtn('search', 'Поиск')}</div>
 <div class="segment" style="--index:${Object.keys(periods).indexOf(period)}">${Object.entries(periods)
   .map(([k, v]) => `<button data-do="period:${k}" class="${k === period ? 'chosen' : ''}" aria-pressed="${k === period}">${v}</button>`)
   .join('')}</div>
 <div class="datebar">${iconBtn('left', 'Назад')}${button('picker', title, 'month')}${iconBtn('right', 'Вперёд')}</div>
 <div class="glass balance" data-net="${hiddenMoney ? 'zero' : profit < 0 ? 'loss' : profit > 0 ? 'profit' : 'zero'}"><div class="net-label">${hiddenMoney ? 'Итог' : profit < 0 ? 'Убыток' : profit > 0 ? 'Прибыль' : 'Итог'}</div>
 <div class="profit"><strong class="money-roll" style="--money-size:${moneySize(profit)}px">${rub(profit)}</strong>${before && !hiddenMoney ? `<small class="${profit >= before ? 'in' : 'out'}">${icon(profit >= before ? 'trendUp' : 'trendDown')} ${Math.abs(((profit - before) * 100) / before).toFixed(1).replace('.', ',')}%</small>` : ''}</div>
 <div class="plot">${hiddenMoney ? '' : chart(a, b, items)}</div>
 <div class="pair"><span class="income-label">Доходы<b class="money-roll" style="--money-size:${moneySize(t.income,20)}px">${rub(t.income)}</b></span><span class="expense-label">Расходы<b class="money-roll" style="--money-size:${moneySize(t.expense,20)}px">${rub(t.expense)}</b></span></div></div>
 <div class="pair">${button('expense', '− Расход', 'secondary')}${button('income', '＋ Доход', 'secondary')}</div>
 <details class="analytics"><summary class="${outstanding && formattedMoney(outstanding).length>14 ? 'long-summary' : ''}"><span class="analytics-title">Аналитика</span>${outstanding ? `<span class="analytics-outstanding">· ожидается ${rub(outstanding)}</span>` : ""}</summary>
 <p><span class="metric-label">${before < 0 && !hiddenMoney ? 'Убыток' : 'Итог'} за прошлый период</span><b class="metric-value">${rub(before)}</b></p>
 <h3>По способам оплаты, за вычетом расходов</h3>${methods.filter(k => k !== 'sbp' || items.some(x => x.pay === k)).map(k => `<p><span class="metric-label">${wallets[k]}</span><b class="metric-value">${rub(t[k])}</b></p>`).join('')}
 <p><span class="metric-label">Визитов</span><b class="metric-value">${visits.length}</b></p><p><span class="metric-label">Средняя стоимость</span><b class="metric-value">${rub(visits.length ? Math.round(sum(visits, (x) => x.amount) / visits.length) : 0)}</b></p>
 <h3>Оплаты по услугам</h3>${
   [...groups]
     .sort((a, b) => b[1] - a[1])
     .map(([k, v]) => `<p><span class="metric-label">${esc(k)}</span><b class="metric-value">${rub(v)}</b></p>`)
     .join('') || 'Нет оплат'
 }
 <h3>Ожидаются</h3>${rows(visits.filter((x) => paid(x) < x.amount), true)}</details>
 <h2>Операции</h2><div class="operations">${rows(items)}</div></section>`
}
function chart(a, b, items) {
  let points = [],
    total = 0
  const year = period === 'year'
  for (let d = a; d.length === 10 && (b.length > 10 || d < b); d = year ? moveMonth(d, 1) : shift(d, 1)) {
    const chunk = items.filter((x) => x.day.startsWith(year ? d.slice(0, 7) : d))
    if (period === 'day') {
      for (const x of chunk) {
        total += x.type === 'expense' ? -x.amount : x.amount
        points.push([x.title, total])
      }
    } else {
      const t = totals(chunk)
      total += t.income - t.expense
      points.push([pretty(d, year ? { month: 'short' } : undefined), total])
    }
  }
  if (!items.length) return '<p>Пока нет операций</p>'
  const values = [0, ...points.map((x) => x[1])],
    hi = Math.max(...values),
    lo = Math.min(...values)
  const y = v => 76 - (68 * (v - lo)) / (hi - lo || 1)
  const line = values.map((v, i) => [(i * 320) / points.length, y(v)].join(',')).join(' ')
  const start = period === 'day' ? 'Начало дня' : 'Начало периода'
  const labels = [start + ' · ' + rub(0), ...points.map(([label,v],i) =>
    (period === 'day' ? '№' + (i + 1) + ' ' : '') + label + ' · ' + rub(v))]
  const last = labels.at(-1)
  const shortLabels = labels.map((label,i) => period === 'day' && i > 0 ? '№' + i + ' · ' + rub(values[i]) : label)
  return `<div class="chart">
    <svg viewBox="0 0 320 82" preserveAspectRatio="none" aria-hidden="true">
      <defs><linearGradient id="wash" x2="0" y2="1"><stop stop-color="#dc7134" stop-opacity=".18"/><stop offset="1" stop-color="#dc7134" stop-opacity=".02"/></linearGradient></defs>
      <path d="M0 ${y(0)} H320" stroke="#857d79" stroke-dasharray="3 4" stroke-width="1"/>
      <polygon fill="url(#wash)" points="0,${y(0)} ${line} 320,${y(0)}"/>
      <polyline fill="none" stroke="#b65324" stroke-linejoin="round" stroke-width="2.3" points="${line}"/>
      <circle cx="320" cy="${y(total)}" r="3.5" fill="#a74115"/>
    </svg>
    <div class="chart-label"><span>${period === 'day' ? 'По операциям' : esc(points[0][0])}</span>
      <output for="plot-range">${esc(shortLabels.at(-1))}</output></div>
    <input type="range" id="plot-range" min="0" max="${points.length}" value="${points.length}"
      aria-label="Прибыль нарастающим итогом, ${periods[period]}" aria-valuetext="${esc(last)}"
      data-display="${esc(JSON.stringify(shortLabels))}" data-levels="${JSON.stringify(values.map(y))}" data-points="${esc(JSON.stringify(labels))}">
  </div>`
}
function clients() {
  const list = db.wait || []
  return `<section class="panel"><div class="head"><h1>Клиенты</h1>${iconBtn('plus', 'Новый клиент', 'client')}</div>
 <p id="no-client" hidden>Клиент не найден</p>
 ${button('waitlist', 'Лист ожидания · ' + list.length + icon('right'))}
 ${
   [...db.clients]
     .sort((a, b) => a.name.localeCompare(b.name, 'ru'))
     .map((c) =>
       button(
         'profile:' + c.id,
         `<span>${esc(c.name)}<small>${esc(displayPhone(c.phone))}</small></span>${icon('right')}`,
         'row person',
       ),
     )
     .join('') || '<p>Добавьте первого клиента или создайте запись в календаре.</p>'
 }
 ${!db.clients.length ? button('client', '＋ Новый клиент', 'secondary') : ''}</section>
 <input id="filter" aria-label="Поиск клиентов" placeholder="Имя или телефон" enterkeyhint="done" type="search">`
}
function profile(uid) {
  const c = find('clients', uid),
    history = db.items.filter((x) => x.client === uid)
  const longName = c.name.length > 24
  const tel = nationalPhone(c.phone) ? '+' + phoneKey(c.phone) : ''
  show(
    longName ? 'Клиент' : c.name,
    `${longName ? '<h3 class="profile-name">' + esc(c.name) + '</h3>' : ''}<p>${tel ? '<a href="tel:' + tel + '">' + displayPhone(c.phone) + '</a>' : esc(c.phone)}<br>${esc(c.note)}</p>
 ${button('book:' + uid, '＋ Записать', 'primary')}
 ${history.some(active) ? button('repeat:' + uid, 'Повторить последний визит', 'secondary') : ''}
 ${button('wait:' + uid, 'В лист ожидания', 'secondary')}
 ${button('client:' + uid, 'Изменить данные', 'secondary')}
 <h2 class="history-total">Визиты <span>${rub(sum(history, paid))}</span></h2>${rows(history)}`,
  )
}
function clientForm(id) {
  const c = db.clients.find((x) => x.id === id)
  show(
    c ? 'Данные клиента' : 'Новый клиент',
    `<form>${field('Имя', 'name', c?.name, 'required maxlength="80"')}${field('Телефон', 'phone', c?.phone, 'type="tel"')}${field('Заметка', 'note', c?.note)}${submit}</form>${c && ![...db.items, ...(db.wait || [])].some((x) => x.client === id) ? button('removeClient:' + id, 'Удалить клиента', 'danger') : ''}`,
  )
  sheet.querySelector('form').onsubmit = async (e) => {
    e.preventDefault()
    const data = Object.fromEntries(new FormData(e.target))
    if (c && data.phone === displayPhone(c.phone)) data.phone = c.phone
    data.name = data.name.trim()
    if (!data.name) return appAlert('Введите имя')
    if (data.phone !== c?.phone && !validPhone(e.target.elements.phone)) return
    const digits = phoneKey(data.phone)
    if (digits && db.clients.some(x => x.id !== id && phoneKey(x.phone) === digits)
      && !await appConfirm('Этот номер уже указан у другого клиента. Сохранить ещё одного клиента?')) return
    const next = { ...data, id: id || crypto.randomUUID() }
    if (commit({ ...db, clients: [...db.clients.filter((c) => c.id !== id), next] })) render()
  }
}

// Keep the native date control and ISO form value. Display the Russian date
// when idle even if the host OS renders a US or ISO picker.
const russianDate = value => value ? value.split('-').reverse().join('.') : ''
const dateField = d => `<label class="date-field">Дата<span class="date-control">
  <input name="day" type="date" lang="ru-RU" value="${esc(d)}" required min="1900-01-01" max="9999-12-31">
  <span aria-hidden="true">${esc(russianDate(d))}</span></span></label>`
function syncDate(event) {
  const field = event.target
  if (field.matches('.date-control input')) field.nextElementSibling.textContent = russianDate(field.value)
}
sheet.addEventListener('change', e => { syncDate(e); if (e.target.matches('.clock-control input')) { const trigger=e.target.nextElementSibling;trigger.setAttribute('aria-label',trigger.dataset.clockLabel+', '+e.target.value);motion.rollTime(trigger.querySelector('.clock-visible'), e.target.value) } })
sheet.addEventListener('input', syncDate)
const durationField = (n) =>
  field('Минут', 'duration', n, 'type="number" inputmode="numeric" min="15" max="1440" required')
const priceField = (n) =>
  field(
    'Стоимость, ₽',
    'amount',
    n ? amountInput(n) : '',
    'required inputmode="decimal" placeholder="0"',
  )
// Storage stays untouched until a client is explicitly saved.
const digitsOf = value => (value || '').replace(/\D/g, '')
function nationalPhone(value) {
  const text = (value || '').trim()
  if (!/^(?:\+7|[\d(])[\d()\s-]*$/.test(text)) return ''
  const digits = digitsOf(text)
  if (digits.length === 10 && !text.startsWith('+')) return digits
  return /^[78]\d{10}$/.test(digits) ? digits.slice(1) : ''
}
function maskPhone(d) {
  if (!d) return ''
  return '+7 (' + d.slice(0,3) + (d.length > 3 ? ') ' + d.slice(3,6) : '') +
    (d.length > 6 ? '-' + d.slice(6,8) : '') + (d.length > 8 ? '-' + d.slice(8,10) : '')
}
const displayPhone = value => maskPhone(nationalPhone(value)) || value
const phoneKey = value => nationalPhone(value) ? '7' + nationalPhone(value) : digitsOf(value)
function phoneDraft(value) {
  const digits = digitsOf(value)
  if (!digits) return ''
  const part = nationalPhone(value) || digits.replace(/^[78]/, '')
  return maskPhone(part) || '+7'
}
function bindPhone(input) {
  input.inputMode = 'tel'
  const mask = '+7 (___) ___-__-__'
  input.placeholder = mask
  input.setAttribute('aria-description', '10 цифр после +7')
  const control = document.createElement('span')
  control.className = 'phone-control'
  const hint = document.createElement('span')
  hint.setAttribute('aria-hidden', 'true')
  input.before(control)
  control.append(input, hint)
  input.value = displayPhone(input.value)
  // The tel field owns the text, selection and caret. Only the unused
  // suffix is painted alongside it. Never append a mask to legacy values.
  function syncMask() {
    const value = input.value
    hint.textContent = !value ? mask : value.startsWith('+7 (') || value === '+7'
      ? ' '.repeat(value.length) + mask.slice(value.length) : ''
  }
  syncMask()
  input.addEventListener('change', syncMask)
  function write(text, count) {
    const slots = [4,5,6,9,10,11,13,14,16,17,18]
    // Include each separator as soon as the preceding group is filled.
    const end = slots[Math.max(0, digitsOf(text).length - 1)]
    input.value = text && end > text.length ? text + mask.slice(text.length,end) : text
    syncMask()
    const position = Math.min(input.value.length, slots[count] ?? input.value.length)
    input.setSelectionRange(position,position)
    input.setCustomValidity('')
    dirty = true
  }
  function edit(insert, direction = 0) {
    const text = input.value
    const a = input.selectionStart, b = input.selectionEnd
    if (insert && !digitsOf(insert)) return
    if (!direction && (!text || (a === 0 && b === text.length))) {
      const value = phoneDraft(insert)
      write(value, Math.max(0,digitsOf(value).length - 1))
      return
    }
    // Count subscriber digits, not parentheses, spaces or the country prefix.
    const prefix = text.startsWith('+7') ? 1 : 0
    const old = digitsOf(text).slice(prefix)
    const index = pos => Math.max(0,digitsOf(text.slice(0,pos)).length - prefix)
    let start = index(a), end = index(b)
    if (direction && a === b) {
      if (direction < 0) start = Math.max(0,start-1)
      else end++
    }
    const added = nationalPhone(insert) || digitsOf(insert)
    const room = 10 - old.length + end - start
    if (added.length > room) return
    const result = old.slice(0,start) + added + old.slice(end)
    write(maskPhone(result), start + added.length)
  }
  input.addEventListener('paste', e => {
    if (!e.clipboardData) return
    e.preventDefault()
    const text = e.clipboardData.getData('text/plain')
    if (digitsOf(text)) edit(text)
  })
  input.addEventListener('beforeinput', e => {
    if (!e.cancelable || e.isComposing) return
    if (e.inputType === 'deleteContentBackward' || e.inputType === 'deleteContentForward') {
      e.preventDefault()
      edit('', e.inputType.endsWith('Backward') ? -1 : 1)
    } else if (e.inputType === 'insertText' && e.data != null) {
      e.preventDefault()
      edit(e.data)
    }
  })
  // Native autofill, dictation and non-cancellable edits.
  input.addEventListener('input', e => {
    if (e.isComposing) return
    const value = phoneDraft(input.value)
    write(value,Math.max(0,digitsOf(value).length-1))
  })
}
function bindMoneyFields(root) {
  for (const input of root.querySelectorAll('input[name=amount],input[name=advance]')) {
    if (input.dataset.moneyBound) continue
    input.dataset.moneyBound = '1'
    const clean = value => value.replace(/[ \u00a0\u202f]/g, '').replace('.', ',')
    const group = value => {
      const [whole, fraction] = value.split(',')
      return whole.replace(/\B(?=(\d{3})+(?!\d))/g, '\u202f') + (fraction === undefined ? '' : ',' + fraction)
    }
    function apply(value, index) {
      input.value = group(value)
      const text = input.value
      let pos = 0, count = 0
      while (pos < text.length && count < index) { if (!/\s/.test(text[pos])) count++; pos++ }
      try { input.setSelectionRange(pos, pos) } catch {}
      input.setCustomValidity('')
      dirty = true
    }
    function edit(data, direction) {
      const value = clean(input.value)
      let a = clean(input.value.slice(0, input.selectionStart)).length
      let b = clean(input.value.slice(0, input.selectionEnd)).length
      if (a === b && direction < 0) a = Math.max(0, a - 1)
      if (a === b && direction > 0) b = Math.min(value.length, b + 1)
      let insert = clean(data || '')
      let next = value.slice(0, a) + insert + value.slice(b)
      let position = a + insert.length
      if (next.startsWith(',')) { next = '0'+next; position++ }
      if (!/^(?:\d{0,9})(?:,\d{0,2})?$/.test(next)) return false
      apply(next, position)
      return true
    }
    input.addEventListener('paste', e => {
      if (!e.clipboardData) return
      e.preventDefault()
      edit(e.clipboardData.getData('text/plain').trim().replace(/\s*₽$/, ''), 0)
    })
    input.addEventListener('beforeinput', e => {
      if (!e.cancelable || e.isComposing) return
      if (e.inputType === 'deleteContentBackward' || e.inputType === 'deleteContentForward') {
        e.preventDefault(); edit('', e.inputType.endsWith('Backward') ? -1 : 1)
      } else if (e.inputType === 'insertText' && e.data != null) {
        e.preventDefault(); edit(e.data, 0)
      }
    })
    input.addEventListener('input', e => {
      if (e.isComposing) return
      const raw = clean(input.value)
      if (/^(?:\d{0,9})(?:,\d{0,2})?$/.test(raw)) apply(raw, clean(input.value.slice(0, input.selectionStart)).length)
    })
    input.value = group(clean(input.value))
  }
}
function validPhone(input) {
  if (!input.value || nationalPhone(input.value)) return true
  input.setCustomValidity('Введите 10 цифр после +7 или очистите поле')
  input.reportValidity()
  return false
}
const phoneMatch = (phone, term) => {
  if (!/^[+()\d\s-]+$/.test(term)) return false
  const digits = digitsOf(term).replace(/^8(?=\d{10}$)/,'7')
  return !!digits && (phoneKey(phone).includes(digits) || digitsOf(phone).includes(digits))
}
const clientOptions = () =>
  Object.fromEntries(db.clients.map((c) => [c.id, c.name + (c.phone ? ' · ' + displayPhone(c.phone) : '')]))
const lastVisit = (uid) =>
  db.items
    .filter((x) => x.type === 'visit' && x.client === uid && active(x))
    .sort((a, b) => b.day.localeCompare(a.day) || b.start - a.start)[0]
const removeButton = (key, x) => (x ? button('delete:' + key + ':' + x.id, 'Удалить', 'danger') : '')
const noteField = (x) => field('Комментарий', 'note', x?.note)
function simpleForm(title, body, save, extra = '') {
  show(title, '<form>' + body + submit + '</form>' + extra)
  sheet.querySelector('form').onsubmit = (e) => {
    e.preventDefault()
    save(Object.fromEntries(new FormData(e.target)), e.target)
  }
}
function storeRecord(key, obj) {
  if (commit({ ...db, [key]: [...(db[key] || []).filter((x) => x.id !== obj.id), obj] })) render()
}
function services() {
  show(
    'Услуги',
    button('service', '＋ Добавить услугу', 'primary') +
      (db.services || [])
        .map((x) =>
          button(
            'service:' + x.id,
            `<span>${esc(x.title)}<small>${x.duration} мин</small></span>${rub(x.amount)}`,
          ),
        )
        .join(''),
  )
}
function service(x) {
  simpleForm(
    'Услуга',
    field('Название', 'title', x?.title, 'required maxlength="100"') +
      pair(durationField(x?.duration || 60), priceField(x?.amount)),
    (d) => {
      const amount = amountOf(d.amount)
      if (!amount || !d.title.trim()) return appAlert('Проверьте название и стоимость')
      storeRecord('services', { id: x?.id || id(), title: d.title.trim(), duration: +d.duration, amount })
    },
    removeButton('services', x),
  )
}
function clockField(label, name, value) {
  return `<span class="clock-control"><input aria-label="${esc(label)}" name="${name}" type="time" value="${time(value)}" required lang="ru-RU" tabindex="-1" aria-hidden="true"><button type="button" class="clock-value" data-clock-label="${esc(label)}" aria-label="${esc(label)}, ${time(value)}"><span class="clock-visible" aria-hidden="true">${time(value)}</span></button></span>`
}
const timeDialog = document.querySelector('#time-picker')
function openTimePicker(control) {
  if(timeDialog.open || confirmation.open) return
  const input = control.querySelector('input'), trigger=control.querySelector('button')
  const [hour,minute]=input.value.split(':').map(Number)
  const selected=[hour||0,minute||0]
  const wheels=[24,60].map((n,i)=>`<div class="time-wheel-wrap"><b>${i?'Минуты':'Часы'}</b><div class="time-wheel" role="group" aria-label="${i?'Минуты':'Часы'}" data-wheel="${i}">${Array.from({length:n},(_,v)=>`<button type="button" data-number="${v}" aria-pressed="${selected[i]===v}" tabindex="${selected[i]===v?0:-1}">${pad(v)}</button>`).join('')}</div></div>`).join('')
  timeDialog.innerHTML=`<h2 id="time-picker-title">Выберите время</h2><p class="time-picker-value">${pad(selected[0])}:${pad(selected[1])}</p><div class="pair time-wheel-pair">${wheels}</div><div class="pair"><button type="button" class="secondary" data-clock="cancel">Отменить</button><button type="button" class="primary" data-clock="save">Готово</button></div>`
  const wheelElements=[...timeDialog.querySelectorAll('.time-wheel')]
  const timers=[]
  function update(i,v,scroll=false){
    const wheel=wheelElements[i];v=Math.max(0,Math.min(wheel.children.length-1,v));selected[i]=v
    for(const child of wheel.children){const active=Number(child.dataset.number)===v;child.setAttribute('aria-pressed',String(active));child.tabIndex=active?0:-1}
    timeDialog.querySelector('.time-picker-value').textContent=pad(selected[0])+':'+pad(selected[1])
    if(scroll)wheel.scrollTo({top:v*44,behavior:'instant'})
  }
  function finalize(save){
    timers.forEach(clearTimeout);wheelElements.forEach(w=>{w.onscroll=w.onkeydown=null})
    if(save){
      wheelElements.forEach((wheel,i)=>update(i,Math.round(wheel.scrollTop/44)))
      input.value=pad(selected[0])+':'+pad(selected[1]);input.dispatchEvent(new Event('input',{bubbles:true}));input.dispatchEvent(new Event('change',{bubbles:true}));dirty=true
    }
    timeDialog.oncancel=timeDialog.onclick=null;timeDialog.classList.add('finishing')
    const done=()=>{timeDialog.close();timeDialog.classList.remove('finishing');trigger.focus({preventScroll:true})}
    const distance=innerHeight-timeDialog.getBoundingClientRect().top+12
    const fx=motion.animate(timeDialog,[{transform:'translateY(0)'},{transform:'translateY('+distance+'px)'}],145,0,undefined,'window')
    if(fx)fx.onfinish=done;else done()
  }
  timeDialog.showModal()
  wheelElements.forEach((wheel,i)=>{
    update(i,selected[i],true)
    wheel.onscroll=()=>{clearTimeout(timers[i]);timers[i]=setTimeout(()=>update(i,Math.round(wheel.scrollTop/44)),35)}
    wheel.onkeydown=e=>{if(e.key==='ArrowDown'||e.key==='ArrowUp'){e.preventDefault();update(i,selected[i]+(e.key==='ArrowDown'?1:-1),true);wheel.children[selected[i]].focus({preventScroll:true})}}
  })
  timeDialog.onclick=e=>{const b=e.target.closest('button');if(!b)return;if(b.dataset.clock){finalize(b.dataset.clock==='save');return}if(b.dataset.number!==undefined){const i=Number(b.parentElement.dataset.wheel);update(i,Number(b.dataset.number),true)}}
  timeDialog.oncancel=e=>{e.preventDefault();finalize(false)}
  wheelElements[0].children[selected[0]].focus({preventScroll:true})
}
sheet.addEventListener('click',e=>{const control=e.target.closest('.clock-value')?.closest('.clock-control');if(control){e.stopPropagation();openTimePicker(control)}})

function hours() {
  simpleForm(
    'Рабочая неделя',
    '<p>Снимите отметку для выходного дня. Для конца смены в полночь выберите 00:00.</p>' +
      days
        .map((label, i) => {
          const [a, b] = db.hours?.[i] || [540, 1200]
          return `<div class="hours"><label class="day-toggle">${label}<span class="check-control"><input name="open${i}" type="checkbox" ${b ? 'checked' : ''}><svg aria-hidden="true" viewBox="0 0 24 24"><path d="M5 12L10 17L19 7"/></svg></span></label>${clockField('Начало ' + label, 'a' + i, a)}${clockField('Конец ' + label, 'b' + i, b % 1440)}</div>`
        })
        .join(''),
    (d) => {
      const hours = days.map((_, i) =>
        d['open' + i] ? [minutes(d['a' + i]), minutes(d['b' + i]) || 1440] : [0, 0],
      )
      if (hours.some(([a, b]) => b && b <= a)) return appAlert('Конец смены должен быть позже начала')
      if (commit({ ...db, hours })) render()
    },
  )
}
function waitlist() {
  show(
    'Лист ожидания',
    button('wait', '＋ Добавить', 'primary') +
      (db.wait || [])
        .map((x) =>
          button(
            'waitedit:' + x.id,
            `<span>${esc(clientName(x.client))}<small>${pretty(x.day)} · ${esc(x.title)} · ${x.duration} мин · ${esc(x.note)}</small></span>${icon('right')}`,
          ),
        )
        .join(''),
  )
}
function waiting(uid, x) {
  if (!db.clients.length) return clientForm()
  simpleForm(
    'Ожидание',
    select('Клиент', 'client', uid, clientOptions()) +
      field('Услуга', 'title', x?.title, 'required') +
      pair(dateField(x?.day || day), durationField(x?.duration || 60)) +
      noteField(x),
    (d) => {
      if (!d.title.trim()) return appAlert('Укажите услугу')
      storeRecord('wait', { ...d, duration: +d.duration, id: x?.id || id() })
    },
    x ? button('convert:' + x.id, 'Подобрать время', 'secondary') + removeButton('wait', x) : '',
  )
}
function windows(len = 60) {
  const first = day < today() ? today() : day
  let html = ''
  for (let i = 0; i < 14; i++) {
    const d = shift(first, i),
      times = slots(d, len)
    if (times.length)
      html += `<h3>${dayTitle(d)}</h3><div class="chips">${times.map((t) => button('choose:' + d + ':' + t + ':' + len, time(t), '')).join('')}</div>`
  }
  show(
    'Свободное время',
    `<p>Ближайшие 14 дней · длительность в минутах</p><div class="chips">${[15, 30, 45, 60, 90, 120, 150, 180].map((v) => button('windows:' + v, v, v === len ? 'chosen' : '')).join('')}</div>${html || '<p>Подходящих окон нет</p>'}`,
  )
}
function payment(item) {
  const left = item.amount - paid(item)
  const list = payments(item)
  show(left ? 'К оплате · ' + rub(left) : '✓ Оплачено · ' + rub(item.amount),
    `<p>${esc(clientName(item.client))} · ${esc(item.title)}</p>` +
    (left ? `<div class="pair payment-methods">${Object.keys(available).map(k => button(k + ':' + item.id, wallets[k], 'primary')).join('')}</div>` +
      button('partial:' + item.id, 'Другая сумма или дата' + icon('right'), 'row') : '') +
    list.map((p, i) => button('adjust:' + item.id + ':' + i,
      `<span>${wallets[p.pay]} · ${rub(p.amount)}<small>${pretty(p.day)}</small></span>Изменить`)).join('') +
    button('edit:' + item.id, 'Редактировать запись', 'secondary') +
    (list.length ? button('unpay:' + item.id, 'Отменить последний платёж', 'danger') : ''))
}

function paymentForm(item, index) {
  const list = payments(item)
  const current = list[index]
  const limit = item.amount - paid(item) + (current?.amount || 0)
  simpleForm(current ? 'Изменить платёж' : 'Внести оплату',
    field('Сумма, ₽', 'amount', amountInput(current?.amount ?? limit), 'inputmode="decimal" required') +
    paymentSelect('Способ', current?.pay) + dateField(current?.day || today()),
    (d) => {
      const amount = amountOf(d.amount)
      if (!amount || amount > limit) return appAlert(hiddenMoney ? 'Проверьте сумму платежа' : 'Введите сумму больше нуля и не больше ' + rub(limit))
      const next = list.slice()
      next[current ? index : list.length] = { ...d, pay: d.pay || current?.pay, amount }
      applyPayments(item, next)
    })
}
function applyPayments(item, list) {
  const next = { ...item, payments: list, pay: list.at(-1)?.pay || '' }
  const label = list.length < payments(item).length ? 'Платёж отменён'
    : list.length === payments(item).length ? 'Платёж изменён'
    : paid(next) === item.amount ? 'Визит оплачен' : 'Оплата внесена'
  if (commit({ ...db, items: db.items.map((x) => (x === item ? next : x)) }, false, label))
    render(app.querySelector('.scroller,.panel').scrollTop, { id: item.id, payment: true })
}
function clientPicker(uid) {
  const current = find('clients', uid)
  const picker = db.clients.length ? `
    <div class="client-search"><input id="lookup" type="search" aria-controls="matches" enterkeyhint="search"
      aria-label="Поиск клиента" autocomplete="off" placeholder="Имя или телефон">
      ${button('newClient', '＋ Новый', 'text-action')}</div>
    <div id="matches" hidden></div>` : ''
  return `<div class="client-picker">
    <input type="hidden" name="client" value="${current?.id || ''}">
    ${picker}
    <div id="newClient">${field('Имя клиента', 'name', '', 'maxlength="80" autocomplete="off"')}${field('Телефон', 'phone', '', 'type="tel" autocomplete="off"')}</div>
    <div id="selected-client"></div>
    <div id="last"></div>
  </div>`
}

function bindClientPicker(form, preset) {
  const el = form.elements
  const lookup = form.querySelector('#lookup')
  const matches = form.querySelector('#matches')
  const newClient = form.querySelector('#newClient')
  const name = el.namedItem('name')
  const selected = form.querySelector('#selected-client')
  const last = form.querySelector('#last')
  const searchBox = form.querySelector('.client-search')
  let adding = !lookup
  function update() {
    const current = find('clients', el.client.value)
    if (searchBox) searchBox.hidden = !!current || adding
    if (matches) {
      matches.hidden = true
    }
    newClient.hidden = !adding
    el.phone.disabled = !adding
    name.required = adding
    selected.innerHTML = current ? button('changeClient',
      `<span>${esc(current.name)}${current.phone ? '<small>' + esc(displayPhone(current.phone)) + '</small>' : ''}</span><span>Изменить</span>`)
      : adding && lookup ? button('changeClient', 'Найти в клиентах', 'text-action') : ''
    const recent = current && !preset && lastVisit(current.id)
    last.innerHTML = recent ? button('fill', 'Повторить · ' + esc(recent.title), 'row') : ''
  }
  update()
  if (!lookup) return
  const suggestions = () => {
    const term = lookup.value.trim().toLocaleLowerCase()
    const found = db.clients.filter(c => c.name.toLocaleLowerCase().includes(term) || phoneMatch(c.phone, term))
    matches.innerHTML = found.map(c => button('existing:' + c.id,
      `<span>${esc(c.name)}${c.phone ? '<small>' + esc(displayPhone(c.phone)) + '</small>' : ''}</span>`)).join('') ||
      '<small>Совпадений нет</small>'
    matches.scrollTop = 0
    matches.hidden = false
  }
  lookup.onfocus = suggestions
  lookup.onclick = () => { if (matches.hidden) suggestions() }
  lookup.oninput = suggestions
  function dismissMatches(e) {
    if (!e.target.closest('.client-picker')) {
      matches.hidden = true
    }
  }
  form.addEventListener('focusin', dismissMatches)
  form.addEventListener('pointerdown', dismissMatches)
  lookup.onkeydown = e => {
    if (e.key === 'Enter' && !e.isComposing) {
      e.preventDefault()
      lookup.blur()
    }
  }
  form.querySelector('.client-picker').addEventListener('click', e => {
    const [key, id] = e.target.closest('button')?.dataset.do?.split(':') || []
    if (!['existing', 'newClient', 'changeClient'].includes(key)) return
    adding = key === 'newClient'
    if (adding && lookup.value && !name.value) {
      const value = lookup.value.trim()
      if (/^[+()\d\s-]+$/.test(value)) {
        el.phone.value = phoneDraft(value)
        el.phone.dispatchEvent(new Event('input'))
      }
      else name.value = value.slice(0,80)
    }
    el.client.value = id || ''
    lookup.value = ''
    dirty = true
    // The client-picker changes form height in normal flow. Never FLIP
    // independent fields over adjacent controls.
    update()
    if (adding) name.focus({preventScroll:true})
    else if (!id) lookup.focus({preventScroll:true})
    else motion.refresh(selected)
  })
}

function itemForm(type, item, options = {}) {
  const visit = type === 'visit',
    block = type === 'block',
    scheduled = visit || block
  const uid = item?.client || options.client
  const preset = item || options.preset
  const d = item?.day || options.day || day
  const len = preset?.duration || options.len || 60
  const start =
    item?.start ??
    options.slot ??
    slots(d, len)[0] ??
    gaps(d).find(([a, b]) => b - a >= len)?.[0] ??
    work(d)[0]
  const title = visit
    ? item
      ? 'Запись'
      : 'Новая запись'
    : block
      ? 'Перерыв'
      : type === 'expense'
        ? 'Расход'
        : 'Доход'
  const services = db.services || []
  const choices = new Set([
    ...db.items.filter((x) => x.type === type).map((x) => x.title),
    ...(visit
      ? ['Маникюр', 'Педикюр', 'Брови']
      : type === 'expense'
        ? ['Материалы', 'Аренда', 'Реклама', 'Транспорт']
        : ['Продажа', 'Чаевые']),
  ])
  const label =
    field(
      visit ? 'Услуга' : block ? 'Название' : 'Категория',
      'title',
      preset?.title || (block ? 'Перерыв' : ''),
      'required maxlength="100" list="categories"',
    ) +
    `<datalist id="categories">${[...choices].map((x) => `<option value="${esc(x)}"></option>`).join('')}</datalist>`
  const client = visit
    ? clientPicker(uid) +
      (services.length
        ? `<div class="chips">${services.map((x) => button('fill:' + x.id, esc(x.title), '')).join('')}</div>`
        : '')
    : ''

  const schedule = scheduled
    ? pair(dateField(d), `<label class="start-time">Начало${clockField('Начало', 'start', start)}</label>`) +
      '<div id="slots"></div>' +
      (visit ? pair(durationField(len), priceField(preset?.amount)) : durationField(len)) +
      '<div role="status" id="warning"></div>'
    : ''
  const pay = visit
    ? item
      ? button('quick:' + item.id, `Оплата · ${rub(paid(item))} из ${rub(item.amount)}`, 'secondary')
      : select('Оплата', 'pay', '', { '': 'Не оплачено', ...available }) +
        `<div id="advance">${field('Внести сейчас, ₽', 'advance', '', 'inputmode="decimal" placeholder="Вся сумма"')}</div>`
    : block
      ? ''
      : paymentSelect('Способ оплаты', item?.pay)
  const extra =
    scheduled && !item
      ? pair(
          select('Повтор', 'step', 0, {
            0: 'Без повтора',
            7: 'Каждую неделю',
            14: 'Раз в 2 недели',
            21: 'Раз в 3 недели',
            28: 'Раз в 4 недели',
          }),
          field('Всего записей', 'count', 2, 'type="number" min="2" max="52"'),
        )
      : ''
  const status = visit ? select('Статус', 'status', item?.status, statusNames) : ''
  const payment = visit && !item
    ? '<details class="checkout"><summary>Оплата и статус</summary>' + pay + status + '</details>'
    : pay + status
  show(
    title,
    `<form class="booking">${client}${scheduled ? label + schedule : priceField(item?.amount) + label + dateField(d)}${payment}
 <details ${item?.note ? 'open' : ''}><summary>Комментарий${extra ? ' и повтор' : ''}</summary>${noteField(item)}${extra}</details>
 <div class="save"><button class="primary">${visit && !item ? 'Создать запись' : 'Сохранить'}</button></div>
 ${!item && type === 'expense' ? '<button class="secondary" value="again">Сохранить и добавить ещё</button>' : ''}</form>
 ${visit && item ? button('duplicate:' + item.id, 'Повторить визит', 'secondary') + button('message:' + item.id, 'Напоминание клиенту', 'secondary') : ''}${removeButton('items', item)}`,
  )
  const f = sheet.querySelector('form'),
    el = f.elements
  function selectTime(chip, initial = false) {
    const clockButton=f.querySelector('.start-time .clock-value')
    if(clockButton)clockButton.setAttribute('aria-label',clockButton.dataset.clockLabel+', '+(el.start.value||'––:––'))
    motion.rollTime(f.querySelector('.start-time .clock-visible'), el.start.value || '––:––', initial)
    const old = f.querySelector('#slots .chosen')
    if (old !== chip) {
      old?.classList.remove('chosen')
      old?.setAttribute('aria-pressed', 'false')
      chip?.classList.add('chosen')
      chip?.setAttribute('aria-pressed', 'true')
    }
    if (!chip) return
    const row = chip.parentElement
    const bounds = row.getBoundingClientRect()
    const rect = chip.getBoundingClientRect()
    if (rect.left < bounds.left - 1 || rect.right > bounds.right + 1) {
      const index = [...row.children].indexOf(chip)
      const group = Math.floor(index / 3) * 3
      const selected = row.children[Math.min(group, Math.max(0, row.children.length - 3))]
      row.scrollTo({ left: selected.offsetLeft - row.children[0].offsetLeft, behavior: initial || motion.isReduced('list') ? 'instant' : 'smooth' })
    }
  }
  let slotKey
  function refresh(auto = false) {
    if (!scheduled) return
    if (!el.day.value || !el.start.value) return selectTime(null)
    const date = el.day.value,
      n = +el.duration.value
    const times = n >= 15 ? slots(date, n, item?.id) : []
    if (auto && times.length) el.start.value = time(times[0])
    const t = minutes(el.start.value)
    const [a, b] = work(date)
    const warn = conflict(date, t, n, item?.id) || (t < a || t + n > b ? 'Вне рабочего времени' : '')
    f.querySelector('#warning').textContent = warn
    const key = times.join(',')
    const initial = slotKey === undefined
    if (slotKey !== key) {
      const slots = f.querySelector('#slots')
      const left = slots.querySelector('.chips')?.scrollLeft || 0
      slots.innerHTML = '<small>Свободное время</small><div class="chips">' +
        (times.map(k => button('picktime:' + k, time(k), '')).join('') || 'Нет подходящих окон') + '</div>'
      const chipRow = slots.querySelector('.chips')
      chipRow.scrollLeft = left
      motion.bindChips(chipRow)
      slotKey = key
    }
    selectTime(f.querySelector('[data-do="picktime:' + t + '"]'), initial)
  }
  if (scheduled && !item) {
    el.count.required = true
    el.step.onchange = () => { el.count.disabled = !Number(el.step.value) }
    el.step.onchange()
    el.count.oninvalid = () => { el.count.closest('details').open = true }
  }
  if (scheduled) {
    el.day.onchange = () => refresh(true)
    el.duration.oninput = el.start.oninput = () => refresh()
    f.onclick = (e) => {
      const [key, v] = e.target.closest('button')?.dataset.do?.split(':') || []
      if (key === 'picktime') {
        el.start.value = time(+v)
        dirty = true
        selectTime(e.target.closest('button'))
        f.querySelector('#warning').textContent = ''
      }
      if (key === 'fill') {
        const x = v ? find('services', v) : lastVisit(el.client.value)
        el.title.value = x.title
        el.duration.value = x.duration
        el.amount.value = amountInput(x.amount)
        dirty = true
        refresh(!item && !!conflict(el.day.value, minutes(el.start.value), x.duration))
      }
    }
    refresh()
  }
  if (visit) {
    bindClientPicker(f, preset)
    if (!item) {
      // Only the inserted advance field changes height. Surrounding
      // controls remain in document flow; no translated siblings can overlap.
      const advance=f.querySelector('#advance')
      let advanceMotion,initialized=false,advanceVisible
      el.pay.onchange = () => {
        const visible=!!el.pay.value
        f.querySelector('.checkout summary').textContent = visible ? 'Оплата · ' + wallets[el.pay.value] : 'Оплата и статус'
        if(!initialized||motion.isReduced('list')){
          advanceMotion?.cancel();advanceMotion=null;advance.hidden=!visible
          initialized=true;advanceVisible=visible;return
        }
        if(visible===advanceVisible)return
        advanceVisible=visible
        const height=advance.hidden?0:advance.getBoundingClientRect().height
        const opacity=advance.hidden?0:Number(getComputedStyle(advance).opacity)
        advanceMotion?.cancel()
        advance.hidden=false
        const natural=advance.getBoundingClientRect().height
        advance.style.overflow='hidden'
        const frames=visible?[{height:height+'px',opacity:0},{height:natural+'px',opacity:0,offset:.7},{height:natural+'px',opacity:1}]:
          [{height:height+'px',opacity},{height:height+'px',opacity:0,offset:.35},{height:'0px',opacity:0}]
        const effect=advance.animate(frames,{duration:200,easing:'linear',fill:'both'})
        advanceMotion=effect
        effect.onfinish=()=>{
          if(advanceMotion!==effect)return
          advance.hidden=!visible;advance.style.overflow='';advanceMotion=null;effect.cancel()
        }
      }
      el.pay.onchange()
    }
  }

  f.onsubmit = async (e) => {
    e.preventDefault()
    const data = Object.fromEntries(new FormData(f))
    const amount = block ? 0 : amountOf(data.amount)
    if (!block && !amount) return appAlert('Укажите сумму больше нуля')
    if (!data.title.trim()) return appAlert('Заполните название')
    const entry = {
      id: item?.id || id(),
      type,
      day: data.day,
      title: data.title.trim(),
      amount,
      pay: data.pay || item?.pay || '',
      note: data.note,
    }
    const clients = [...db.clients],
      items = db.items.filter((x) => x.id !== entry.id)
    if (visit) {
      entry.status = data.status
      entry.client = data.client
      if (!entry.client) {
        if (f.querySelector('#newClient').hidden) {
          f.querySelector('#lookup').focus()
          return appAlert('Выберите клиента или нажмите «Новый»')
        }
        if (!data.name.trim()) return appAlert('Введите имя')
        if (!validPhone(el.phone)) return
        const digits = phoneKey(data.phone)
        if (
          digits &&
          clients.some((c) => phoneKey(c.phone) === digits) &&
          !await appConfirm('Этот номер уже указан у другого клиента. Создать ещё одного клиента?')
        )
          return
        entry.client = id()
        clients.push({ id: entry.client, name: data.name.trim(), phone: data.phone, note: '' })
      }
      if (item) {
        entry.payments = payments(item)
        entry.pay = item.pay
      } else if (entry.pay) {
        const advance = data.advance ? amountOf(data.advance) : amount
        if (!advance) return appAlert('Укажите сумму платежа')
        entry.payments = [{ day: today(), amount: advance, pay: entry.pay }]
      }
      if (paid(entry) > amount) return appAlert('Стоимость меньше уже внесённой суммы')
    }
    let saveMessage='Сохранено',moveContext=null
    if (scheduled) {
      entry.start = minutes(data.start)
      entry.duration = +data.duration
      const moving=!!item&&(entry.day!==item.day||entry.start!==item.start||entry.duration!==item.duration)
      const count = +data.step ? +data.count : 1
      if (!Number.isInteger(count) || count < (+data.step ? 2 : 1) || count > 52)
        return appAlert('Укажите число записей от 2 до 52')
      let outside = false
      for (let i = 0; i < count; i++) {
        const x = i
          ? { ...entry, id: id(), day: shift(data.day, i * Number(data.step)), pay: '', payments: [] }
          : entry
        const error = conflict(x.day, x.start, x.duration, item?.id)
        if (end(x) > 1440 || (active(x) && error)) {
          if(moving){f.querySelector('#warning').textContent=error||'Выберите время до полуночи';return}
          return appAlert(pretty(x.day) + ' · ' + error)
        }
        const [a, b] = work(x.day)
        if (x.start < a || end(x) > b) outside = true
        items.push(x)
      }
      if (outside && active(entry) && !moving && !await appConfirm('Есть запись вне рабочего времени. Сохранить?')) return
      if(moving){saveMessage=outside?'Запись перенесена вне смены':'Запись перенесена';moveContext={kind:'move',id:item.id,fromDay:item.day,toDay:entry.day}}
    } else items.push(entry)
    const wait = (db.wait || []).filter((x) => x.id !== options.wait)
    if (!commit({ ...db, clients, items, wait },false,saveMessage,moveContext)) return
    day = entry.day
    if (scheduled) page = 'calendar'
    render(undefined, { id: entry.id, payment: !!entry.pay })
    if (e.submitter?.value === 'again') itemForm(type)
  }
}
function moveMonth(key, n) {
  const d = asDate(key)
  d.setDate(1)
  d.setMonth(d.getMonth() + n)
  return dateKey(d)
}
function search() {
  show(
    'Поиск записей',
    '<input type="search" aria-label="Поиск записей" enterkeyhint="search" placeholder="Имя, телефон, услуга или расход"><div id="results"></div>',
  )
  const input = sheet.querySelector('input')
  const clients = new Map(db.clients.map(c => [c.id, c]))
  let lastResults
  input.oninput = () => {
    const term = input.value.toLowerCase().trim()
    const results = sheet.querySelector('#results')
    const matches = db.items.filter(x => {
      const client = clients.get(x.client)
      return [client?.name, x.title, x.note].join(' ').toLowerCase().includes(term) ||
        phoneMatch(client?.phone, term)
    })
    // A matching name wins over an incidental service match.
    const names = term ? matches.filter(x => clients.get(x.client)?.name.toLowerCase().startsWith(term)) : []
    const preferred = new Set(names)
    const html = names.length ? rows(names) + (names.length < matches.length ? rows(matches.filter(x => !preferred.has(x))) : '')
      : matches.length ? rows(matches) : '<p class="empty">' +
      (term ? 'Ничего не найдено' : 'Пока нет записей') + '</p>'
    if (lastResults !== html) {
      results.scrollTop = 0
      lastResults = html
      results.innerHTML = html
      motion.refresh(results.firstElementChild)
    }
  }
  input.oninput()
  input.onkeydown = e => { if (e.key === 'Enter' && !e.isComposing) input.blur() }
  input.focus({ preventScroll: true })
}

const exportKey = storageKey + 'export'
function reminder() {
  const last = localStorage.getItem(exportKey)
  return (db.items.length || db.clients.length) && (!last || last <= shift(today(), -7))
}
function more() {
  return `<section class="panel"><h1>Мой день</h1>

 ${button('theme', 'Тема' + icon('right'))}
 ${button('reminders', 'Напоминания' + icon('right'))}
 ${button('services', 'Услуги и цены' + icon('right'))}
 ${button('hours', 'Рабочая неделя' + icon('right'))}
 ${button('block', 'Добавить перерыв' + icon('right'))}
 ${button('waitlist', 'Лист ожидания' + icon('right'))}
 ${button('privacy', (hiddenMoney ? 'Показать' : 'Скрыть') + ' суммы' + icon(hiddenMoney ? 'hide' : 'eye'))}
 ${undoData ? button('undo', 'Отменить последнее действие', 'secondary') : ''}
 <h2>Данные</h2>
 <p>${reminder() ? 'Сохраните копию. ' : ''}${localStorage.getItem(exportKey) ? 'Последний экспорт · ' + esc(russianDate(localStorage.getItem(exportKey))) : ''}</p><p>Записи только на этом устройстве. Перед сменой телефона сохраните копию в «Файлы».</p>
  ${button('export', 'Сохранить резервную копию', 'primary')}${button('import', 'Восстановить из файла', 'secondary')}<input hidden type="file" id="file" accept=".json,application/json">
  <details><summary>Подсказки и установка</summary><p>В сетке часов тяните за стрелки вверх и вниз в углу записи, чтобы перенести её.</p><p>В Safari нажмите «Поделиться» → «На экран Домой» → «Открыть как веб-приложение». Начните вести записи после запуска с иконки.</p></details>
  <p id="offline">Проверяем доступ без интернета…</p><p class="build-label">Версия Crystal 9</p>${updateAvailable ? button('refreshApp','Установить обновление','secondary') : ''}</section>`
}

async function discard() {
  return !dirty || await appConfirm('Закрыть без сохранения?')
}
async function closeForm() {
  if (await discard()) {
    dirty = false
    motion.closeSheet()
  }
}
sheet.addEventListener('input', (e) => {
  if (e.target.form && e.target.id !== 'lookup') dirty = true
})
document.addEventListener('click', async (e) => {
  const target = e.target.closest('[data-do]')
  if (e.target.closest('.swipe-row') && (motion.consumedSwipe(e)||motion.swipeBusy())) return
  if (target?.closest('[inert]') || (performance.now() < ignoreGridClick && e.target.closest('.timeline'))) return
  if (!target) {
    const grid = e.target.closest('.timeline')
    if (grid && !pinching && !dragging && performance.now() >= ignoreGridClick) {
      const slot = Math.max(
        0,
        Math.min(1425, Math.floor((e.clientY - grid.getBoundingClientRect().top) / scale / 15) * 15),
      )
      return itemForm('visit', null, { slot, len: Math.min(60, 1440 - slot) })
    }
    if (e.target === sheet && e.clientY < sheet.getBoundingClientRect().top) closeForm()
    return
  }
  const [action, uid, value, len] = target.dataset.do.split(':')
  const item = find('items', uid)
  if (
    sheet.open &&
    ['quick', 'duplicate', 'delete', 'deletepayment', 'convert', 'unpay', 'message'].includes(action) &&
    !await discard()
  )
    return
  switch (action) {
    case 'zoomout':
    case 'zoomin': {
      const grid=app.querySelector('.timeline'), scroll=grid?.closest('.scroller')
      if(scroll){changeScale(scale*(action==='zoomin'?1.25:.8),scroll.getBoundingClientRect().top+scroll.clientHeight*.5,grid,scroll);localStorage.setItem(storageKey+'scale',scale)}
      return
    }
    case 'layout':
      timeline = !timeline
      positions.clear()
      localStorage.setItem(storageKey + 'grid', timeline ? '1' : '0')
      break
    case 'move':
      return itemForm(item.type, item)
    case 'privacy': {
      hiddenMoney = !hiddenMoney
      localStorage.setItem(storageKey + 'hide', hiddenMoney ? '1' : '0')
      if (page === 'money' && !sheet.open) { updateFinance(true); return }
      if(page==='calendar'&&!sheet.open){
        motion.blinkEye(app.querySelector('.privacy-eye'),hiddenMoney)
        const fresh=document.createElement('template');fresh.innerHTML=calendar()
        const oldMoney=app.querySelector('.stats-money'), nextMoney=fresh.content.querySelector('.stats-money')
        if(oldMoney&&nextMoney)motion.rollMoney(oldMoney,nextMoney.textContent,true)
        const source=fresh.content.querySelectorAll('.schedule [data-do^="edit:"]'),targetEvents=app.querySelectorAll('.schedule [data-do^="edit:"]')
        source.forEach((v,i)=>{const target=targetEvents[i];if(!target)return;for(const selector of ['.price','.status','small']){const a=target.querySelector(selector),b=v.querySelector(selector);if(a&&b&&a.textContent!==b.textContent){if(selector==='small'&&a.querySelector('.price'))continue;a.textContent=b.textContent}}})
        return
      }
      const scroll = app.querySelector('.scroller,.panel')?.scrollTop
      render(scroll)
      motion.blinkEye(app.querySelector('.privacy-eye'), hiddenMoney)
      return
    }
    case 'undo': {
      if(!undoData)return
      const context=undoContext
      const scroll=app.querySelector('.scroller,.panel'),pos=scroll?.scrollTop
      const sameDayMove=context?.kind==='move'&&page==='calendar'&&timeline&&context.fromDay===day&&context.toDay===day
      const prior=sameDayMove?app.querySelector('[data-do="edit:'+context.id+'"]')?.closest('.bar')?.getBoundingClientRect():null
      if(!commit(undoData,true))return
      if(page==='money'&&context?.kind==='swipe'){
        updateFinance(false,true,context.action)
        return
      }
      // Preserve current viewport, including its position relative to the
      // now line. Cross-date undo changes data without navigating elsewhere.
      render(pos)
      if(prior){
        const landed=app.querySelector('[data-do="edit:'+context.id+'"]')?.closest('.bar')
        if(landed){
          const delta=prior.top-landed.getBoundingClientRect().top
          animateCalendarUndo(landed,delta)
        }
      }
      return
    }
    case 'now':
    case 'today':
      day = today()
      if (page !== 'money') page = 'calendar'
      positions.delete(day)
      break
    case 'slot':
      return itemForm('visit', null, {
        slot: +uid,
        len: Math.min(60, gaps(day).find(([a]) => a === +uid)[1] - Number(uid)),
      })
    case 'choose':
      return itemForm('visit', null, { day: uid, slot: +value, len: +len })
    case 'refreshApp':
      if(!dirty||await appConfirm('Обновить приложение? Несохранённые изменения будут потеряны.', 'Обновить')) location.reload()
      return
    case 'theme':
      return theme.open()
    case 'reminders':
      return reminders.open(show, () => db.items)
    case 'services':
      return services()
    case 'service':
      return service(find('services', uid))
    case 'hours':
      return hours()
    case 'windows':
      return windows(+uid || 60)
    case 'waitlist':
      return waitlist()
    case 'wait':
      return waiting(uid)
    case 'waitedit':
      return waiting(find('wait', uid).client, find('wait', uid))
    case 'convert': {
      const x = find('wait', uid)
      return itemForm('visit', null, { client: x.client, preset: x, day: x.day, wait: uid })
    }
    case 'details':
      return show(
        dayTitle(day),
        summary(cashFlow().filter((x) => x.day === day)) + rows(db.items.filter((x) => x.day === day)),
      )
    case 'partial':
    case 'adjust':
      return paymentForm(item, Number(value))
    case 'card':
    case 'cash': {
      const amount = item.amount - paid(item)
      if (amount > 0) applyPayments(item, [...payments(item), { day: today(), amount, pay: action }])
      return
    }
    case 'quick':
      return payment(item)
    case 'deletepayment': {
      const index = Number(value), list = payments(item)
      if (list[index] && await appConfirm('Удалить выбранный платёж?', 'Удалить', true)) applyPayments(item, list.filter((_,i)=>i!==index))
      return
    }
    case 'unpay':
      if (await appConfirm(hiddenMoney ? 'Отменить последний платёж?' : 'Отменить последний платёж на ' + rub(payments(item).at(-1).amount) + '?')) applyPayments(item, payments(item).slice(0, -1))
      return
    case 'repeat':
      return itemForm('visit', null, { client: uid, preset: lastVisit(uid) })
    case 'message': {
      const message = `${clientName(item.client)}, добрый день! Напоминаю о записи на ${pretty(item.day, { day: 'numeric', month: 'long' })} в ${time(item.start)}. ${item.title}, ${item.duration} мин. До встречи!`
      show(
        'Напоминание',
        `<textarea rows="5" aria-label="Текст сообщения">${esc(message)}</textarea>${button('copy', 'Скопировать', 'primary')}`,
      )
      return
    }
    case 'copy': {
      const message = sheet.querySelector('textarea')
      navigator.clipboard
        ?.writeText(message.value)
        .then(() => {
          motion.closeSheet()
          toast('Текст скопирован')
        })
        .catch(() => message.select())
      message.select()
      return
    }
    case 'duplicate':
      return itemForm('visit', null, { client: item.client, preset: item })
    case 'book':
      return itemForm('visit', null, { client: uid })
    case 'edit':
      return itemForm(item.type, item)
    case 'delete':
    case 'removeClient': {
      const key = action === 'delete' ? uid : 'clients'
      const record = find(key, value)
      if (
        !await appConfirm(
          key === 'items' && record?.type === 'visit' && paid(record)
            ? 'Удалить визит и все связанные с ним платежи?'
            : 'Удалить запись?', 'Удалить', true
        ) ||
        !commit({ ...db, [key]: db[key].filter((x) => x.id !== (value || uid)) })
      )
        return
      break
    }
    case 'block':
      return itemForm('block')
    case 'close':
      return closeForm()
    case 'calendar':
    case 'money':
    case 'people':
    case 'more':
      if (notice.querySelector('.undo')) notice.replaceChildren()
      if (action === page) {
        const area = app.querySelector('.panel,.scroller')
        const line = area.querySelector('.now')
        const y = line ? area.scrollTop + line.getBoundingClientRect().top - area.getBoundingClientRect().top - area.clientHeight * .35 : 0
        area.scrollTo({ top: y, behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth' })
        return
      }
      page = action
      break
    case 'date':
      day = uid
      motion.closeSheet()
      break
    case 'period':
      if (period === uid) return
      period = uid
      break
    case 'left':
    case 'right': {
      const n = action === 'left' ? -1 : 1
      if (page === 'calendar' || period === 'week') day = shift(day, 7 * n)
      else if (period === 'day') day = shift(day, n)
      else day = moveMonth(day, period === 'year' ? 12 * n : n)
      if (day.length > 10) day = '9999-12-31'
      break
    }
    case 'picker':
      picker = day
      return monthGrid()
    case 'pickleft':
    case 'pickright':
      picker = moveMonth(picker, action === 'pickleft' ? -1 : 1)
      return monthGrid()
    case 'plus':
      return show(
        'Добавить · ' + pretty(day),
        button('visit', icon('calendar') + 'Запись клиента', 'primary') +
          button('expense', icon('expense') + 'Расход', 'secondary') +
          button('income', icon('plus') + 'Доход', 'secondary') +
          button('block', icon('clock') + 'Перерыв', 'secondary') +
          button('windows', icon('search') + 'Свободное время', 'secondary'),
      )
    case 'visit':
    case 'expense':
    case 'income':
      return itemForm(action)
    case 'client':
      return clientForm(uid)
    case 'profile':
      return profile(uid)
    case 'search':
      return search()
    case 'export':
      return backup()
    case 'import':
      return document.querySelector('#file').click()
    default:
      return
  }
  render()
})
document.addEventListener('input', (e) => {
  if (e.target.dataset.points) {
    const range = e.target
    const chart = range.closest('.chart')
    const label = JSON.parse(range.dataset.points)[+range.value]
    chart.querySelector('output').textContent = JSON.parse(range.dataset.display)[+range.value]
    range.setAttribute('aria-valuetext', label)
    const dot = chart.querySelector('circle')
    dot.setAttribute('cx', 320 * range.value / range.max)
    dot.setAttribute('cy', JSON.parse(range.dataset.levels)[+range.value])
  }
  if (e.target.id === 'filter') {
    app.querySelector('.panel').scrollTop = 0
    const finishMove = motion.track(app, '.person')
    const term = e.target.value.toLowerCase().trim()
    let found = 0
    for (const el of app.querySelectorAll('.person')) {
      el.hidden = !el.textContent.toLowerCase().includes(term) &&
        !phoneMatch(el.querySelector('small').textContent, term)
      if (!el.hidden) found++
    }
    app.querySelector('#no-client').hidden = !term || found > 0
    finishMove()
  }
})
function backup() {
  // Another open window may have saved a newer copy since this one loaded.
  let backupData
  try {
    const latest = localStorage.getItem(storageKey)
    if (latest === null && snapshot !== null) throw Error()
    backupData = latest === null ? db : JSON.parse(latest)
    if (!validBackup(backupData)) throw Error()
  } catch {
    return appAlert('Не удалось прочитать данные. Обновите страницу перед экспортом.')
  }
  const link = document.createElement('a')
  link.href = URL.createObjectURL(new Blob([JSON.stringify(backupData)], { type: 'application/json' }))
  link.download = 'Мой-день-' + today() + '.json'
  link.click()
  localStorage.setItem(exportKey, today())
  render()
  toast(localStorage.getItem(storageKey) === snapshot ? 'Проверьте сохранение файла' : 'Копия обновлена. Перезагрузите страницу')
  setTimeout(() => URL.revokeObjectURL(link.href), 60000)
}

function validBackup(data) {
  const date = (d) => typeof d === 'string' && /^\d{4}-\d\d-\d\d$/.test(d) && dateKey(asDate(d)) === d
  const money = (n) => Number.isSafeInteger(n) && n > 0 && n < 1e11
  const title = (x) => typeof x.title === 'string' && x.title.trim()
  const length = (x) => Number.isInteger(x.duration) && x.duration >= 15 && x.duration <= 1440
  const ids = new Set()
  if (!Array.isArray(data?.clients) || !Array.isArray(data.items)) return false
  for (const list of [data.clients, data.items, data.services ?? [], data.wait ?? []]) {
    if (!Array.isArray(list)) return false
    for (const x of list) {
      if (typeof x?.id !== 'string' || !/^[-a-f0-9]{36}$/.test(x.id) || ids.has(x.id)) return false
      ids.add(x.id)
    }
  }
  if (
    data.hours !== undefined &&
    (!Array.isArray(data.hours) ||
      data.hours.length !== 7 ||
      !data.hours.every(
        (v) =>
          Array.isArray(v) &&
          v.length === 2 &&
          v.every(Number.isInteger) &&
          0 <= v[0] &&
          v[0] <= v[1] &&
          v[1] <= 1440,
      ))
  )
    return false
  if (
    !data.clients.every(
      (c) =>
        typeof c.name === 'string' &&
        c.name.trim() &&
        typeof c.phone === 'string' &&
        typeof c.note === 'string',
    )
  )
    return false
  const clients = new Set(data.clients.map((c) => c.id))
  if (![...(data.services || [])].every((x) => title(x) && money(x.amount) && length(x))) return false
  if (
    ![...(data.wait || [])].every(
      (x) => title(x) && clients.has(x.client) && date(x.day) && length(x) && typeof x.note === 'string',
    )
  )
    return false
  return data.items.every((x) => {
    if (
      !date(x.day) ||
      !title(x) ||
      typeof x.note !== 'string' ||
      (x.status !== undefined && !Object.hasOwn(statusNames, x.status))
    )
      return false
    if (x.type !== 'visit' && x.payments?.length) return false
    if (
      x.payments !== undefined &&
      (!Array.isArray(x.payments) ||
        !x.payments.every((p) => date(p.day) && money(p.amount) && methods.includes(p.pay)) ||
        paid(x) > x.amount)
    )
      return false
    if (
      ['visit', 'block'].includes(x.type) &&
      (!length(x) || !Number.isInteger(x.start) || x.start < 0 || end(x) > 1440)
    )
      return false
    if (x.type === 'block') return x.pay === '' && x.amount === 0
    if (!money(x.amount)) return false
    if (x.type === 'visit') return clients.has(x.client) && (x.pay === '' || methods.includes(x.pay))
    return ['income', 'expense'].includes(x.type) && methods.includes(x.pay)
  })
}
document.addEventListener('change', async (e) => {
  if (e.target.id !== 'file' || !e.target.files.length) return
  const file = e.target.files[0]
  e.target.value = ''
  try {
    const data = JSON.parse(await file.text())
    if (!validBackup(data)) throw Error()
    if (
      await appConfirm(
        `Заменить текущие данные копией? Клиентов: ${data.clients.length}, записей и операций: ${data.items.length}.`,
      ) &&
      commit(data)
    ) {
      render()
      toast('Данные восстановлены', true)
    }
  } catch {
    appAlert('Не удалось прочитать резервную копию')
  }
})
let swipe
app.addEventListener('touchcancel', () => { swipe = null })
app.addEventListener(
  'touchstart',
  (event) => {
    swipe = event.touches.length === 1 && event.target.closest('.scroller,.week') ? { start: event.touches[0], step: event.target.closest('.week') ? 7 : 1 } : null
  },
  { passive: true },
)
app.addEventListener(
  'touchend',
  (event) => {
    if (!swipe || dragging || pinching || performance.now()<ignoreGridClick) return
    const touch = event.changedTouches[0]
    const dx = touch.clientX - swipe.start.clientX
    const dy = touch.clientY - swipe.start.clientY
    const step = swipe.step
    swipe = null
    if (Math.abs(dx) > 65 && Math.abs(dx) > 2 * Math.abs(dy)) {
      day = shift(day, dx < 0 ? step : -step)
      render()
    }
  },
  { passive: true },
)
let updateAvailable=false, updateRegistration, lastUpdateCheck=0
function announceUpdate(version){
  if(!version || version===BUILD_VERSION)return
  updateAvailable=true
  if(!sheet.open&&!confirmation.open&&!timeDialog.open&&!dragging&&!pinching){
    notice.textContent='Доступно обновление приложения '
    notice.insertAdjacentHTML('beforeend',button('refreshApp','Обновить','undo'))
    clearTimeout(toastTimer)
  }
}
function inspectVersion(){
  const worker=navigator.serviceWorker?.controller
  if(!worker)return
  const port=new MessageChannel()
  const timeout=setTimeout(()=>port.port1.close(),1200)
  port.port1.onmessage=e=>{clearTimeout(timeout);port.port1.close();if(e.data?.type==='MY_DAY_VERSION')announceUpdate(e.data.version)}
  try { worker.postMessage({type:'MY_DAY_VERSION'},[port.port2]) } catch { clearTimeout(timeout);port.port1.close() }
}
function checkUpdate(){
  if(!updateRegistration || Date.now()-lastUpdateCheck<300000)return
  lastUpdateCheck=Date.now();updateRegistration.update().catch(()=>{})
}
if ('serviceWorker' in navigator){
  navigator.serviceWorker.addEventListener('controllerchange',inspectVersion)
  navigator.serviceWorker.addEventListener('message',e=>{if(e.data?.type==='MY_DAY_VERSION')announceUpdate(e.data.version)})
  navigator.serviceWorker.register('./sw.js',{updateViaCache:'none'}).then(reg=>{updateRegistration=reg;inspectVersion();checkUpdate()}).catch(()=>toast('Офлайн-режим недоступен'))
}

let lastDay = today()
function tick() {
  if (dragging || pinching || sheet.open || confirmation.open || timeDialog.open) return
  if(updateAvailable&&!notice.textContent)announceUpdate('new')
  checkUpdate()
  if (lastDay !== today()) {
    if (day === lastDay) day = today()
    lastDay = today()
    if (page === 'calendar' || page === 'money') render()
  }
  if (page !== 'calendar') return
  const line = app.querySelector('.now time')
  if (line && line.textContent !== time(now())) { if(timeline){line.textContent=time(now());layoutTimeline(app.querySelector('.timeline'))}else render(app.querySelector('.scroller').scrollTop) }
}
setInterval(tick, 30000)
window.addEventListener('pageshow', tick)
sheet.addEventListener('close', tick)
document.addEventListener('visibilitychange', () => { if (!document.hidden) tick() })
render()
window.theme?.mount()
reminders.refresh(db.items)
