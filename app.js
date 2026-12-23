const app = document.querySelector('#app')
const sheet = document.querySelector('#sheet')
const notice = document.querySelector('#notice')
const storageKey = 'atelier-v1:' + new URL('./', location.href).pathname
const BUILD_VERSION='crystal-9.13.1'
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
const available = { cash: 'Наличные', card: 'Карта', split: 'Раздельно' }
const wallets = { ...available, sbp: 'СБП' }
// Split is a single operation but its amounts belong to the underlying wallets.
const methods = ['cash', 'card', 'sbp']
const days = ['Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб', 'Вс']
const periods = { day: 'День', week: 'Неделя', month: 'Месяц', year: 'Год' }
const paths = {
  star: 'M12 3L14.8 8.7L21 9.6L16.5 14L17.6 20.2L12 17.3L6.4 20.2L7.5 14L3 9.6L9.2 8.7Z',
  list: 'M4 5H20M4 12H20M4 19H20',
  days3: 'M3 4H21V20H3ZM9 4V20M15 4V20M3 8H21',
  days7: 'M2 4H22V20H2ZM7 4V20M12 4V20M17 4V20M2 8H22',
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
const button = (action, label, cls = 'row', accessible = '') =>
  `<button type="button" ${cls === 'quick' ? `aria-label="${esc(accessible||(label === '₽' ? 'Оплата визита' : 'Оплачено, изменить платёж'))}"` : cls === 'drag' ? 'aria-label="Перенести визит"' : ''} class="${cls}" data-do="${action}">${label}</button>`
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
// Standalone imported operations have no schedule; ignore nonnumeric metadata.
const sortStart = x => Number.isInteger(x.start) ? x.start : 0
// Only visits have a payment ledger. Imported standalone operations may
// carry an empty legacy payments array; their posted amount is still real.
const payments = (x) => x.type === 'visit' && x.payments !== undefined ? x.payments :
  (['visit','income','expense'].includes(x.type) && x.pay ? [{ day: x.day, pay: x.pay, amount: x.amount, ...(x.pay === 'split' ? { split: x.split } : {}) }] : [])
const paid = (x) => payments(x).reduce((s,p)=>s+p.amount,0)
// Materialize only when a legacy paid visit changes date; subsequent
// schedule edits must preserve its original receipt date and allocation.
function rescheduledVisit(item,day,start){
  const next={...item,day,start}
  if(item.day!==day&&item.pay&&item.payments===undefined)next.payments=payments(item)
  return next
}
// Imported payment metadata must never replace the owning item's identity,
// type or descriptive fields. Only receipt-specific fields override the item.
const cashFlow = () => db.items.flatMap((x) => payments(x).map((p, paymentIndex) => ({
  ...x, day: p.day, pay: p.pay, amount: p.amount, split: p.pay === 'split' ? p.split : undefined, paymentIndex,
})))
const sum = (list, fn) => list.reduce((s, x) => s + fn(x), 0)
function amountOf(v) {
  const raw = v.trim()
  if (!/^(?:\d{1,9}|\d{1,3}(?:[ \u00a0\u202f]\d{3}){1,2})(?:[.,]\d{1,2})?$/.test(raw)) return 0
  const [whole, fraction = ''] = raw.replace(/[ \u00a0\u202f]/g, '').split(/[.,]/)
  return Number(whole) * 100 + Number(fraction.padEnd(2, '0'))
}
// A date override never mutates the weekly template or an appointment.
const validWorkException=v=>Array.isArray(v)&&v.length===2&&v.every(Number.isInteger)&&
  ((v[0]===0&&v[1]===0)||(0<=v[0]&&v[0]<v[1]&&v[1]<=1440))
const weeklyWork = d => db.hours?.[(asDate(d).getDay()+6)%7] ?? [540,1200]
const workException = d => {
  const value=db.workExceptions?.[d]
  return validWorkException(value)?value:null
}
const work = d => workException(d) ?? weeklyWork(d)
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
// A canceled animation must never strand a modal or a pending confirmation.
// The motion engine caps animations at 700ms; a bounded fallback covers a
// paused/interrupted effect. All completion paths share one idempotent gate.
function closeDialogAnimated(dialog,after){
  dialog.classList.add('finishing')
  let done=false,fx,timer
  const complete=()=>{
    if(done)return
    done=true;clearTimeout(timer)
    dialog.removeEventListener('close',complete)
    if(fx){fx.onfinish=fx.oncancel=null;try{fx.cancel()}catch{}}
    if(dialog.open)dialog.close()
    dialog.classList.remove('finishing')
    after()
  }
  dialog.addEventListener('close',complete)
  try{
    const distance=innerHeight-dialog.getBoundingClientRect().top+12
    fx=motion.animate(dialog,[{transform:'translateY(0)'},{transform:'translateY('+distance+'px)'}],145,0,undefined,'window')
    if(fx){fx.onfinish=fx.oncancel=complete;timer=setTimeout(complete,800)}
    else complete()
  }catch{complete()}
}
let pendingDialog
function appDialog(message, options = {}) {
  if (pendingDialog) return Promise.resolve(false)
  const { question = false, accept = 'ОК', danger = false } = options
  const origin = document.activeElement
  return new Promise(resolve => {
    pendingDialog = resolve
    confirmation.innerHTML = `<section><h2 id="confirm-title">${esc(question ? 'Подтверждение' : 'Мой день')}</h2><p id="confirm-message">${esc(message)}</p><div class="confirm-actions ${question ? 'pair' : ''}">${question ? '<button type="button" class="secondary" data-answer="no">Отменить</button>' : ''}<button type="button" class="${danger ? 'danger' : 'primary'}" data-answer="yes">${esc(accept)}</button></div></section>`
    let finishing=false
    const externalClose=()=>{if(!confirmation.open)finish(false)}
    function finish(answer) {
      if (finishing || pendingDialog!==resolve) return
      finishing=true
      confirmation.removeEventListener('close',externalClose)
      confirmation.oncancel = confirmation.onclick = null
      const completed=()=>{
        pendingDialog=null
        try{if(origin?.isConnected)origin.focus({preventScroll:true})}finally{resolve(answer)}
      }
      if(confirmation.open)closeDialogAnimated(confirmation,completed)
      else completed()
    }
    confirmation.addEventListener('close',externalClose)
    confirmation.oncancel = event => { event.preventDefault(); finish(false) }
    confirmation.onclick = event => {
      const answer = event.target.closest('[data-answer]')?.dataset.answer
      if (answer) finish(answer === 'yes')
    }
    try{
      confirmation.showModal()
      confirmation.querySelector(question ? '[data-answer=no]' : '[data-answer=yes]').focus({ preventScroll:true })
    }catch{finish(false)}
  })
}
const appConfirm = (message, accept = 'Подтвердить', danger = false) => appDialog(message, {question:true, accept, danger})
const appAlert = message => appDialog(message)
let undoData, undoContext,
  toastTimer,
  dirty = false
let noticeExitTimer=0
function resetNoticeExit(){
  clearTimeout(noticeExitTimer);noticeExitTimer=0
  notice.onanimationend=null
  notice.classList.remove('notice-closing')
  notice.style.removeProperty('--notice-exit-duration')
  notice.inert=false
}
function writeNotice(message){
  clearTimeout(toastTimer)
  resetNoticeExit()
  notice.textContent=message
}
function dismissNotice(animated=true){
  clearTimeout(toastTimer)
  resetNoticeExit()
  if(!notice.textContent.trim()||!animated||motion.isReduced('list')){
    notice.replaceChildren();return
  }
  // Text disappears while the pill is still completely opaque. Only after
  // that does its surface fade away; no background text can bleed through.
  // The expired action is no longer focusable/clickable during this exit.
  const duration=Math.max(80,Math.min(280,window.theme?.motion?.('list')?.duration?.(150)??150))
  notice.style.setProperty('--notice-exit-duration',duration+'ms')
  notice.inert=true
  notice.classList.add('notice-closing')
  const finish=()=>{resetNoticeExit();notice.replaceChildren()}
  notice.onanimationend=e=>{if(e.target===notice&&e.animationName==='notice-out')finish()}
  noticeExitTimer=setTimeout(finish,duration+80)
}
function toast(message, reversible = false) {
  writeNotice(message + ' ')
  if (undoData && reversible) notice.insertAdjacentHTML('beforeend', button('undo', 'Отменить', 'undo'))
  toastTimer = setTimeout(() => dismissNotice(), 3200)
}
// A confirmed swipe deletion is committed before its exit animation.
// Some touch engines swallow the first subsequent click, including Undo.
// Verify only a stationary primary touch of this exact current Undo action;
// all other notice actions, mouse, and keyboard retain native activation.
let swipeUndoTouch=null,retiredUndo=null,repeatUndoTouch=null
document.addEventListener('pointerdown',e=>{
  if(!e.isTrusted)return
  if(e.pointerType==='touch'&&!e.isPrimary){swipeUndoTouch=repeatUndoTouch=retiredUndo=null;return}
  if(!e.isPrimary||e.button!==0)return
  swipeUndoTouch=repeatUndoTouch=null
  const retired=retiredUndo;retiredUndo=null
  // A second tap on the just-vanished Undo button may land on blank toast
  // text, then the native click gets retargeted to a restored record as its
  // animation settles. Guard a repeated blank hit or a near-identical
  // tap at the vanished action's exact point, not a new deliberate target.
  if(e.pointerType==='touch'&&retired&&performance.now()<retired.until&&!undoData
    &&e.clientX>=retired.rect.left&&e.clientX<=retired.rect.right
    &&e.clientY>=retired.rect.top&&e.clientY<=retired.rect.bottom
    &&(Math.hypot(e.clientX-retired.x,e.clientY-retired.y)<=12
      ||!e.target.closest?.('[data-do],button,input,textarea,select,a,[role="button"]'))){
      repeatUndoTouch={id:e.pointerId};return
  }
  if(e.pointerType!=='touch'||undoContext?.kind!=='swipe'||!undoData||notice.inert)return
  const target=e.target.closest('#notice [data-do="undo"]')
  if(target)swipeUndoTouch={id:e.pointerId,x:e.clientX,y:e.clientY,target,context:undoContext,data:undoData,moved:false}
},{capture:true,passive:true})
document.addEventListener('pointermove',e=>{
  const g=swipeUndoTouch
  if(g?.id===e.pointerId&&Math.hypot(e.clientX-g.x,e.clientY-g.y)>9)g.moved=true
},{capture:true,passive:true})
for(const type of ['pointerup','pointercancel','lostpointercapture'])document.addEventListener(type,e=>{
  if(repeatUndoTouch?.id===e.pointerId){
    repeatUndoTouch=null
    if(type==='pointerup'&&e.isTrusted)motion.suppressRetargetedTouchClick()
    return
  }
  const g=swipeUndoTouch
  if(!g||g.id!==e.pointerId)return
  swipeUndoTouch=null
  if(type!=='pointerup'||!e.isTrusted||g.moved||Math.hypot(e.clientX-g.x,e.clientY-g.y)>9
    ||!g.target.isConnected||notice.inert||g.context!==undoContext||g.data!==undoData
    ||g.target!==e.target.closest('#notice [data-do="undo"]')
    ||g.target!==document.elementFromPoint(e.clientX,e.clientY)?.closest('#notice [data-do="undo"]'))return
  retiredUndo={rect:g.target.getBoundingClientRect(),x:e.clientX,y:e.clientY,until:performance.now()+120}
  motion.activateVerifiedTouch(g.target)
},{capture:true,passive:true})
window.addEventListener('blur',()=>{swipeUndoTouch=repeatUndoTouch=retiredUndo=null})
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
    try { refreshBackupStatus() } catch {}
    try { reminders.refresh(db.items) } catch {}
    if(!context?.keepSheet)motion.closeSheet()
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
    const sign = expense ? -1 : 1
    if (item.pay === 'split') {
      result.cash += sign * item.split.cash
      result.card += sign * item.split.card
    } else result[item.pay] += sign * item.amount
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
    `<div class="monthbar"><b class="month">${pretty(picker, { month: 'long', year: 'numeric' })}</b>${arrows('pick')}</div><div class="grid">${days.map((d) => '<span>' + d + '</span>').join('')}${cells.join('')}</div>` + (page==='calendar'?button('weekoverview:'+(picker.slice(0,7)===day.slice(0,7)?day:picker),'Обзор недели'+icon('right'))+button('workexception:'+day,'График на этот день'+icon('right')):''),
  )
}
const field = (label, name, value = '', options = '') =>
  `<label>${label}<input name="${name}" value="${escapeHTML(value)}" ${options}></label>`
const select = (label, name, value, options, disabled = false) =>
  `<label>${label}<select name="${name}" ${disabled?'disabled':''}>${Object.entries(options)
    .map(([k, v]) => `<option value="${k}" ${k === value ? 'selected' : ''}>${escapeHTML(v)}</option>`)
    .join('')}</select></label>`
// Preserve the stored method unless a replacement is explicitly chosen.
function paymentSelect(label, pay, locked = false) {
  if (pay !== 'sbp') return select(label, 'pay', pay, available, locked)
  return select(label, 'pay', '', { '': 'Сохранить СБП', ...available }, locked)
}
function paymentChoice(label, pay, current, locked = false) {
  return '<div class="payment-choice">' + paymentSelect(label, pay, locked) + splitFields(locked ? null : current) + '</div>'
}
function splitFields(current) {
  const split = current?.pay === 'split' ? current.split : null
  return '<div class="split-payment" hidden><div class="pair">' +
    field('Наличные, ₽', 'splitCash', split ? amountInput(split.cash) : '', 'inputmode="decimal" placeholder="0" autocomplete="off" disabled') +
    field('Карта, ₽', 'splitCard', split ? amountInput(split.card) : '', 'inputmode="decimal" placeholder="0" autocomplete="off" disabled') +
    '</div><small class="split-hint" role="status">Остаток рассчитывается автоматически.</small></div>'
}
// Amounts remain integer kopecks. Empty fields denote zero, not missing
// money, and an invalid/unbalanced allocation must never reach storage.
function splitAmount(raw, draft = false) {
  if (typeof raw !== 'string') return null
  const original=raw.trim()
  if (!original) return 0
  if (!/^(?:\d{1,9}|\d{1,3}(?:[ \u00a0\u202f]\d{3}){1,2})(?:[.,]\d{0,2})?$/.test(original)) return null
  const value = original.replace(/[ \u00a0\u202f]/g, '')
  if (!/^\d{1,9}(?:[.,]\d{1,2})?$/.test(value)) {
    if (draft && /^\d{1,9}[.,]$/.test(value)) return Number(value.slice(0, -1)) * 100
    return null
  }
  const [whole, fraction = ''] = value.split(/[.,]/)
  return Number(whole) * 100 + Number(fraction.padEnd(2, '0'))
}
function paymentAllocation(data, amount, pay) {
  if (pay !== 'split') return { pay }
  const cash = splitAmount(data.splitCash), card = splitAmount(data.splitCard)
  if (!amount || cash === null || card === null || cash + card !== amount) return null
  // A zero portion is an ordinary single-method payment, never a fake split.
  if (!cash) return { pay: 'card' }
  if (!card) return { pay: 'cash' }
  return { pay: 'split', split: { cash, card } }
}
function splitHint(payment) {
  return payment.pay === 'split'
    ? 'Наличные ' + rub(payment.split.cash) + ' · Карта ' + rub(payment.split.card)
    : ''
}
function bindSplitPayment(form, targetAmount, advanceBox = null) {
  const panel = form.querySelector('.split-payment')
  if (!panel) return
  const el = form.elements, cash = el.splitCash, card = el.splitCard
  const hint = panel.querySelector('.split-hint')
  let last = cash, effect = null, shown = false, initialized = false
  function sync() {
    const total = targetAmount()
    const chosen = splitAmount(last.value, true)
    const rest = total - chosen
    const invalid = chosen === null || rest < 0
    const other = last === cash ? card : cash
    other.value = invalid || !total ? '' : amountInput(rest)
    hint.textContent = invalid
      ? 'Сумма не должна превышать общую оплату.'
      : 'Остаток рассчитывается автоматически.'
    hint.classList.toggle('invalid', invalid)
    // Only the edited field is marked invalid, and it is cleared immediately
    // when either amount is corrected or the method is switched.
    moneyInputValidity(last,invalid ? 'Проверьте сумму' : '')
    // Complement is freshly computed; any previous invalid manual edit of
    // that side is now superseded by this explicit valid-side edit.
    if(!last.dataset.moneyFormatError)moneyFormatError(other,false)
    moneyInputValidity(other)
  }
  function update() {
    const next = el.pay.value === 'split'
    const changed = !initialized || next !== shown
    cash.disabled = card.disabled = !next
    if (next) sync()
    else {
      moneyFormatError(cash,false);moneyInputValidity(cash)
      moneyFormatError(card,false);moneyInputValidity(card)
    }
    if (!changed) return
    const canAnimate = initialized && !motion.isReduced('list') && !advanceBox?.hidden &&
      !advanceBox?.getAnimations().some(a => a.playState === 'running') && !!el.pay.value
    initialized = true
    shown = next
    if (!canAnimate) {
      effect?.cancel(); effect = null; panel.style.overflow = ''
      // When unpaid collapses the advance wrapper, keep its full geometry
      // until that wrapper's own fade/height animation has completed.
      if (advanceBox && !el.pay.value && !advanceBox.hidden) return
      panel.hidden = !next
      return
    }
    const height = panel.hidden ? 0 : panel.getBoundingClientRect().height
    const opacity = panel.hidden ? 0 : Number(getComputedStyle(panel).opacity)
    effect?.cancel()
    panel.hidden = false
    const natural = panel.getBoundingClientRect().height
    panel.style.overflow = 'hidden'
    const frames = next
      ? [{height:height+'px',opacity}, {height:natural+'px',opacity:0,offset:.65}, {height:natural+'px',opacity:1}]
      : [{height:height+'px',opacity}, {height:height+'px',opacity:0,offset:.3}, {height:'0px',opacity:0}]
    const current = motion.staged(panel,frames,220,'list')
    if(!current){effect=null;panel.hidden=!next;panel.style.overflow='';return}
    effect=current
    const settle=()=>{
      if(effect!==current)return
      panel.hidden=!next;panel.style.overflow='';effect=null;current.onfinish=current.oncancel=null;current.cancel()
    }
    current.onfinish=current.oncancel=settle
  }
  form.addEventListener('moneychange', e => {
    if (el.pay.value !== 'split') return
    if ([cash,card].includes(e.target)) last = e.target
    else if (e.target !== el.amount && e.target !== el.advance) return
    sync()
  })
  el.pay.addEventListener('change', update)
  update()
}
const pair = (left, right) => `<div class="pair">${left}${right}</div>`
const submit = '<button class="primary">Сохранить</button>'

const positions = new Map()
const dayTitle = (d) => pretty(d, { weekday: 'long', day: 'numeric', month: 'long' })
const plural = (n, forms) => n + ' ' + forms[new Intl.PluralRules('ru').select(n)]
const windowCount = (n) => plural(n, { one: 'окно', few: 'окна', many: 'окон' })
const clientsCount = (n) => plural(n, { one: 'клиент', few: 'клиента', many: 'клиентов' })
const eyeGraphic = () => `<svg aria-hidden="true" width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><g class="eye-body"><path d="${paths.eye}"/><path class="eye-lashes" d="M6.4 7.1 4.7 4.8 M10 4.8 9.2 2.1 M14 4.8 14.8 2.1 M17.6 7.1 19.3 4.8" style="display:none"/></g><path class="eye-slash" style="opacity:${hiddenMoney ? 1 : 0}" d="M3 3L21 21"/></svg>`
const eye = () => `<button type="button" class="icon privacy-eye" aria-label="${hiddenMoney ? 'Показать суммы' : 'Скрыть суммы'}" aria-pressed="${hiddenMoney}" data-do="privacy">${eyeGraphic()}</button>`
const privacyRow = () => `<button type="button" class="row privacy-eye" aria-label="${hiddenMoney ? 'Показать суммы' : 'Скрыть суммы'}" aria-pressed="${hiddenMoney}" data-do="privacy"><span class="privacy-label">${hiddenMoney ? 'Показать суммы' : 'Скрыть суммы'}</span>${eyeGraphic()}</button>`

const calendarModes={schedule:'Расписание',day:'День',three:'3 дня',week:'Неделя',month:'Месяц'}
const calendarModeIcons={schedule:'list',day:'clock',three:'days3',week:'days7',month:'calendar'}
const storedCalendarMode=localStorage.getItem(storageKey+'calendarView')
let calendarView=Object.hasOwn(calendarModes,storedCalendarMode)?storedCalendarMode:localStorage.getItem(storageKey+'grid')==='1'?'day':'schedule'
let timeline=calendarView==='day',threeAnchor=day
// A drill-down is session-only. Explicitly selecting a view still persists it.
let calendarReturn=null
function setCalendarView(mode,persist=true){
  if(!Object.hasOwn(calendarModes,mode))return false
  if(calendarView!==mode&&(calendarView==='day'||calendarView==='schedule'||mode==='day'||mode==='schedule'))positions.delete(day)
  if(mode==='three'&&calendarView!==mode)threeAnchor=day
  calendarView=mode;timeline=mode==='day'
  if(persist){
    localStorage.setItem(storageKey+'calendarView',mode)
    localStorage.setItem(storageKey+'grid',timeline?'1':'0')
  }
  return true
}
const multiView=()=>calendarView==='three'||calendarView==='week'
const calendarPositionKey=()=>calendarView==='three'?'three:'+threeAnchor:calendarView==='week'?'week:'+monday(day):calendarView==='month'?'month:'+day.slice(0,7):day
function calendarDates(){
  if(calendarView==='three'&&(day<threeAnchor||day>shift(threeAnchor,2)))threeAnchor=day
  const first=calendarView==='week'?monday(day):threeAnchor
  return Array.from({length:calendarView==='week'?7:3},(_,i)=>shift(first,i))
}
let calendarPickerScroll=null
const calendarBackLabels={three:'Назад к 3 дням',week:'Назад к неделе',month:'Назад к месяцу'}
function drillCalendarDay(target){
  if(page==='calendar'&&(multiView()||calendarView==='month')){
    const key=calendarPositionKey(),scroll=app.querySelector('.scroller')
    const top=calendarPickerScroll?.key===key?calendarPickerScroll.top:scroll?.scrollTop??positions.get(key)??0
    calendarReturn={mode:calendarView,day,threeAnchor,key,top}
    positions.set(key,top)
    day=target
    setCalendarView('day',false)
  }else{
    if(calendarReturn&&target!==day)calendarReturn=null
    day=target
  }
  page='calendar'
}
function viewPicker(){
  const scroll=app.querySelector('.multi-scroller,.month-scroller')
  if(scroll){
    calendarPickerScroll={scroll,key:calendarPositionKey(),top:scroll.scrollTop}
    positions.set(calendarPickerScroll.key,calendarPickerScroll.top)
  }
  const back=calendarView==='day'&&calendarReturn?
    `<button type="button" class="row calendar-mode-choice calendar-context-back" data-do="calendarreturn">${icon('left')}<span>${calendarBackLabels[calendarReturn.mode]}</span>${icon(calendarModeIcons[calendarReturn.mode])}</button>`:''
  show('Вид календаря',back+Object.entries(calendarModes).map(([key,label])=>
    `<button type="button" class="row calendar-mode-choice" data-do="calendarview:${key}" aria-pressed="${calendarView===key}">
      ${icon(calendarModeIcons[key])}<span>${label}</span>${calendarView===key?icon('check'):'<span class="calendar-mode-spacer"></span>'}</button>`).join(''))
}
function calendarLayoutButton(){return iconBtn(calendarModeIcons[calendarView],'Вид календаря: '+calendarModes[calendarView],'layout')}
function changeCalendarPeriod(n){
  calendarReturn=null
  if(calendarView==='month'){
    const target=moveMonth(day,n)
    const last=shift(moveMonth(target,1),-1)
    day=target.slice(0,7)+'-'+pad(Math.min(Number(day.slice(-2)),Number(last.slice(-2))))
  }else{
    const step=calendarView==='three'?3:calendarView==='week'?7:1
    if(calendarView==='three')threeAnchor=shift(threeAnchor,n*step)
    day=shift(day,n*step)
  }
  if(!scheduleDateValid(day))day=n<0?'1900-01-01':'9999-12-31'
  if(calendarView==='three'&&!scheduleDateValid(threeAnchor))threeAnchor=day
}

let scale = Math.max(.65, Math.min(5.2, Number(localStorage.getItem(storageKey + 'scale')) || 3.2))
// Preserve proportional time geometry, including adjacent 15-minute visits.
function timelineBarHeight(duration){return Math.max(6,duration*scale-2)}
function timelineBarDensity(height){return (height<64?' zoom-dense':'')+(height<54?' zoom-compact':'')+(height<20?' zoom-micro':'')+(height<14?' zoom-tiny':'')}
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
  const placed=multiEventLanes(list),denseSeen=new Set()
  const blocks=placed.map(({item:x,lane,lanes,cluster,clusterStart,clusterEnd,clusterCount})=>{
    if(lanes>=6){
      if(denseSeen.has(cluster))return ''
      denseSeen.add(cluster)
      const duration=clusterEnd-clusterStart,height=timelineBarHeight(duration)
      const label=plural(clusterCount,{one:'запись',few:'записи',many:'записей'})
      return `<div class="bar day-overlap-dense${timelineBarDensity(height)}" data-start="${clusterStart}" data-duration="${duration}" style="top:${clusterStart*scale}px;height:${height}px">
        <button type="button" class="event" data-do="calendarview:schedule" aria-label="${esc(time(clusterStart)+'–'+time(clusterEnd)+' · Пересекаются '+label+' · Открыть расписание')}"><b>${time(clusterStart)} · ${esc(label)}</b><small>Пересекаются · Расписание</small></button>
      </div>`
    }
    // Same timeline and untouched full-width style for every non-overlap.
    const laneClass=lanes>1?' day-overlap day-lanes-'+lanes:''
    const laneStyle=lanes>1?`left:calc(${lane*100/lanes}% + ${52*(1-lane/lanes)+1}px);width:calc(${100/lanes}% - ${52/lanes+2}px);right:auto;`:''
    const name=clientName(x.client)||x.title
    const complete=x.type==='visit'&&paid(x)===x.amount
    const quick=x.type==='visit'?button('quick:'+x.id,complete?icon('check'):'₽','quick',(complete?'Изменить оплату визита':'Оплата визита')+' · '+time(x.start)+' · '+name):''
    const heading=lanes>=3?esc(x.type==='block'?x.title:(name.trim().split(/\s+/)[0]||name)):`${time(x.start)} · ${esc(name)}`
    return `<div class="bar ${x.type==='block'?'bar-block':''} ${x.duration <= 35 ? 'compact' : ''} ${paid(x) && paid(x) === x.amount ? 'settled' : ''}${complete?' timeline-paid':''}${timelineBarDensity(timelineBarHeight(x.duration))}${laneClass}" data-start="${x.start}" data-duration="${x.duration}" style="top:${x.start * scale}px;height:${timelineBarHeight(x.duration)}px${laneStyle?';'+laneStyle:''}">
 <button type="button" class="event" data-do="edit:${x.id}" aria-label="${esc(time(x.start)+'–'+time(end(x))+' · '+[clientName(x.client),x.title].filter(Boolean).join(' · ')+(x.type==='block'?' · Открыть перерыв':' · Открыть запись'))}"><b>${heading}</b>${x.duration >= 25 ? `<small>${x.type==='block'?'':esc(x.title)+' · '}<span class="drag-end">${time(end(x))}</span> ${x.amount ? '<span class="price">'+rub(x.amount)+'</span>' : ''}</small>` : ''}</button>
 ${quick}
 <button type="button" class="drag" data-do="move:${x.id}" aria-label="${esc((x.type==='block'?'Перенести перерыв':'Перенести визит')+' · '+time(x.start)+' · '+(clientName(x.client)||x.title))}">${icon('move')}</button></div>`
  })
  return `<div class="timeline" role="region" tabindex="0" aria-label="Календарь по часам. Разведите или сведите два пальца для масштаба; с клавиатуры используйте плюс или минус." style="height:${1440 * scale}px" data-scale="${scale}">${hours.join('')}${blocks.join('')}
 ${currentMinute!==null ? `<div class="now" data-minute="${currentMinute}" style="top:${currentMinute * scale}px"><time>${time(currentMinute)}</time><i></i></div>` : ''}</div>`
}
let dragging = false, cancelCalendarDrag = null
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
let calendarLanding=null,calendarLaneLanding=null
function cancelCalendarLaneLanding(){
  const state=calendarLaneLanding
  if(!state)return
  calendarLaneLanding=null;state.effect.onfinish=state.effect.oncancel=null;state.effect.cancel()
}
function landCalendarLane(card,previous){
  if(!previous||motion.isReduced('list'))return
  const left=card.offsetLeft,width=card.offsetWidth
  if(Math.abs(previous.left-left)<1&&Math.abs(previous.width-width)<1)return
  cancelCalendarLaneLanding()
  const effect=motion.staged(card,[{left:previous.left+'px',width:previous.width+'px'},{left:left+'px',width:width+'px'}],220,'list')
  if(!effect)return
  const state={effect};calendarLaneLanding=state
  const settle=()=>{if(calendarLaneLanding===state)cancelCalendarLaneLanding()}
  effect.onfinish=effect.oncancel=settle
}
function cancelCalendarLanding(){
  const state=calendarLanding
  if(!state)return
  calendarLanding=null;cancelAnimationFrame(state.frame)
  if(state.card.isConnected){state.card.style.removeProperty('translate');state.card.style.removeProperty('scale');state.card.classList.remove('calendar-landing-active')}
}
for(const type of ['pointerdown','touchstart','wheel','keydown'])app.addEventListener(type,()=>{cancelCalendarLanding();cancelCalendarLaneLanding()},{capture:true,passive:true})
function landCalendarCard(card,from){
  cancelCalendarLanding()
  const scroll=card.closest('.scroller')
  if(!scroll)return
  const bounds=scroll.getBoundingClientRect(),rect=card.getBoundingClientRect()
  const nav=app.querySelector('.tabs')?.getBoundingClientRect()
  const status=notice.textContent.trim()?notice.getBoundingClientRect():null
  // A newly shown notice enters from below. Reserve its settled fixed
  // position, not just the animated frame in which the appointment landed.
  const statusLayoutTop=status?innerHeight-parseFloat(getComputedStyle(notice).bottom)-notice.offsetHeight:Infinity
  const statusTop=status?Math.min(status.top,Number.isFinite(statusLayoutTop)?statusLayoutTop:status.top):Infinity
  const top=bounds.top+10
  const bottom=Math.min(bounds.bottom-10,(nav?.top??bounds.bottom)-10,
    status&&status.right>rect.left&&status.left<rect.right?statusTop-12:Infinity)
  const headerHeight=Math.min(rect.height,Math.max(34,card.querySelector('.drag')?.getBoundingClientRect().height??44))
  const visibleHeight=Math.min(headerHeight,Math.max(0,bottom-top))
  let correction=0
  if(visibleHeight>0){
    if(rect.top<top)correction=rect.top-top
    else if(rect.top+visibleHeight>bottom)correction=rect.top+visibleHeight-bottom
  }
  const startTop=scroll.scrollTop
  const endTop=Math.max(0,Math.min(scroll.scrollHeight-scroll.clientHeight,startTop+correction))
  const shift=endTop-startTop
  const initial=from-rect.top
  if(Math.abs(shift)<1){
    motion.animate(card,[{translate:'0 '+initial+'px',scale:1.025,boxShadow:'0 10px 24px #47363435'},{translate:'0 0',scale:1}],220,0,undefined,'list')
    return
  }
  // Only reveal the title/grip if it fell outside the safe viewport. Keep
  // scroll correction and old->new card translation on one clock so the
  // card never teleports or briefly disappears behind the footer.
  if(motion.isReduced('list')){scroll.scrollTop=endTop;return}
  const duration=Math.max(180,Math.min(380,(220+Math.abs(shift)*.25)*(Number(window.theme?.motion?.('list')?.durationScale)||1)))
  const state={card,frame:0,start:null}
  calendarLanding=state;card.classList.add('calendar-landing-active');card.style.translate='0 '+initial+'px';card.style.scale='1.025'
  function animate(ts){
    if(calendarLanding!==state||!card.isConnected||!scroll.isConnected||dragging||pinching){cancelCalendarLanding();return}
    if(state.start===null)state.start=ts
    const fraction=Math.min(1,(ts-state.start)/duration),ease=fraction*fraction*(3-2*fraction)
    scroll.scrollTop=startTop+shift*ease
    card.style.translate='0 '+initial*(1-ease)+'px';card.style.scale=String(1+.025*(1-ease))
    if(fraction<1)state.frame=requestAnimationFrame(animate)
    else cancelCalendarLanding()
  }
  state.frame=requestAnimationFrame(animate)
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
    const height=timelineBarHeight(Number(bar.dataset.duration))
    bar.style.height = height+'px'
    bar.classList.toggle('zoom-dense',height<64)
    bar.classList.toggle('zoom-compact',height<54)
    bar.classList.toggle('zoom-micro',height<20)
    bar.classList.toggle('zoom-tiny',height<14)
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
function changeScale(next, center, grid, scroll, minute) {
  if (!grid?.isConnected || !scroll?.isConnected || !Number.isFinite(next)) return
  next = Math.min(5.2, Math.max(.65, next))
  const anchor = minute ?? (center - grid.getBoundingClientRect().top) / scale
  scale = next
  layoutTimeline(grid)
  scroll.scrollTop += grid.getBoundingClientRect().top + anchor * scale - center
}
// Two fingers directly manipulate the timeline. Keep the time beneath
// their initial midpoint anchored as that midpoint moves with the gesture.
function zoomCenter(scroll){
  const rect=scroll.getBoundingClientRect(),nav=app.querySelector('.tabs')?.getBoundingClientRect()
  const bottom=Math.max(rect.top+1,Math.min(rect.bottom,nav?.top??rect.bottom))
  return (rect.top+bottom)/2
}
function saveCalendarScale(){
  try{localStorage.setItem(storageKey+'scale',scale)}catch{toast('Не удалось сохранить масштаб')}
}
function drawPinch(s){
  s.frame=0
  if(s!==pinching)return
  changeScale(s.next,s.center,s.grid,s.scroll,s.anchor)
}
function stopPinch(){
  const s=pinching
  if(!s)return
  if(s.frame){cancelAnimationFrame(s.frame);drawPinch(s)}
  pinching=null
  swipe=null
  ignoreGridClick=performance.now()+450
  if(scale!==s.scale)saveCalendarScale()
}
app.addEventListener('touchstart',event=>{
  if(pinching){event.preventDefault();return}
  if(event.touches.length!==2||sheet.open||pendingDialog)return
  const [a,b]=event.touches
  const grid=a.target.closest('.timeline'),scroll=grid?.closest('.scroller')
  if(!grid||!scroll||b.target.closest('.timeline')!==grid)return
  const distance=Math.hypot(a.clientX-b.clientX,a.clientY-b.clientY)
  if(distance<2)return
  // A first finger may have hit the move handle before the second landed.
  // Roll that transient drag back immediately: a pinch must never move a record.
  cancelCalendarDrag?.()
  if(zoomWheelTimer){clearTimeout(zoomWheelTimer);zoomWheelTimer=0;saveCalendarScale()}
  const center=(a.clientY+b.clientY)/2
  pinching={grid,scroll,scale,distance,center,next:scale,anchor:(center-grid.getBoundingClientRect().top)/scale,frame:0,ids:[a.identifier,b.identifier]}
  swipe=null
  event.preventDefault()
}, {passive:false})
app.addEventListener('touchmove',event=>{
  const s=pinching
  if(!s)return
  if(event.cancelable)event.preventDefault()
  if(s.releasing||event.touches.length!==2)return
  const fingers=Array.from(event.touches),a=fingers.find(t=>t.identifier===s.ids[0]),b=fingers.find(t=>t.identifier===s.ids[1])
  if(!a||!b)return
  s.next=s.scale*Math.hypot(a.clientX-b.clientX,a.clientY-b.clientY)/s.distance
  s.center=(a.clientY+b.clientY)/2
  if(!s.frame)s.frame=requestAnimationFrame(()=>drawPinch(s))
}, {passive:false})
for(const name of ['touchend','touchcancel'])app.addEventListener(name,event=>{
  if(!pinching)return
  if(event.cancelable)event.preventDefault()
  // Keep the release locked while any finger remains, to suppress a stray tap.
  if(event.touches.length){
    const s=pinching
    if(s.frame){cancelAnimationFrame(s.frame);drawPinch(s)}
    s.releasing=true
    return
  }
  stopPinch()
}, {passive:false})
window.addEventListener('blur',stopPinch)
// Desktop trackpad pinch arrives as a Ctrl-wheel gesture. Ordinary wheel,
// scroll and single-finger swipes are left to their normal handlers.
let zoomWheelTimer=0
app.addEventListener('wheel',event=>{
  const grid=event.target.closest('.timeline'),scroll=grid?.closest('.scroller')
  if(!event.ctrlKey||!scroll||dragging||pinching||sheet.open)return
  event.preventDefault()
  const delta=event.deltaY*(event.deltaMode===1?16:event.deltaMode===2?scroll.clientHeight:1)
  changeScale(scale*Math.exp(-delta*.008),event.clientY,grid,scroll)
  clearTimeout(zoomWheelTimer);zoomWheelTimer=setTimeout(()=>{zoomWheelTimer=0;saveCalendarScale()},140)
},{passive:false})
app.addEventListener('keydown',event=>{
  const grid=event.target.closest('.timeline'),scroll=grid?.closest('.scroller')
  if(!scroll||event.target!==grid||dragging||pinching||sheet.open)return
  const factor=['+','=','Add'].includes(event.key)?1.25:['-','Subtract'].includes(event.key) ? .8 : 0
  if(!factor)return
  event.preventDefault()
  changeScale(scale*factor,zoomCenter(scroll),grid,scroll);saveCalendarScale()
})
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
  const marker=document.createElement('div')
  marker.className='drag-time-target';marker.setAttribute('aria-hidden','true')
  marker.innerHTML='<span></span><i></i>'
  grid.append(marker)
  const markerLabel=marker.firstElementChild,rules=[...grid.querySelectorAll('.rule')],nowLine=grid.querySelector('.now')
  const removeMarker=()=>{
    marker.remove();for(const rule of rules)rule.classList.remove('drag-time-overlap','drag-time-match')
    nowLine?.classList.remove('drag-time-overlap')
  }
  const title = bar.querySelector('b'), originalTitle = title.textContent
  const identityOnly=bar.matches('.day-lanes-3,.day-lanes-4,.day-lanes-5')
  const endLabel=bar.querySelector('.drag-end'), originalEnd=endLabel?.textContent
  handle.setPointerCapture(e.pointerId)
  let t = x.start, y = e.clientY, delta = 0, displayDelta=0, frame, last = performance.now(), moved = false, previewed=false
  const offset = y - bar.getBoundingClientRect().top
  const nav=app.querySelector('.tabs'),barHeight=bar.offsetHeight
  const dragHeaderHeight=Math.min(barHeight,Math.max(34,handle.getBoundingClientRect().height))
  // A notice is shown immediately on valid release. Reserve its prospective
  // footer footprint for the *lifted title/grip*, so even the first landing
  // frame remains clear. Pointer time and edge-scroll math are unaffected.
  const noticeBottom=parseFloat(getComputedStyle(notice).bottom)
  const undoSafeTop=innerHeight-(Number.isFinite(noticeBottom)?noticeBottom:106)-Math.max(64,notice.offsetHeight)-12
  let conflictSource=db,conflictDay=day,intervals=events(day).filter(v=>v.id!==x.id)
  let paintedTime=null,paintedClash=null,paintedDelta=null
  dragging = true
  function update(ts) {
    const dt = Math.min(.035,(ts-last)/1000); last=ts
    if(moved){
      // Read all geometry before visual writes. Scrolling moves the time grid
      // by exactly the effective scroll delta, including boundary clamping.
      const edges=scroll.getBoundingClientRect(), gridTop=grid.getBoundingClientRect().top
      const navTop=nav?.getBoundingClientRect().top??edges.bottom-84
      const previousTop=scroll.scrollTop
      const lower=Math.max(edges.top+44,edges.bottom-84),upper=edges.top+58
      const velocity=y<upper?-Math.min(800,(upper-y)*9):y>lower?Math.min(800,(y-lower)*9):0
      const nextTop=Math.max(0,Math.min(scroll.scrollHeight-scroll.clientHeight,previousTop+velocity*dt))
      if(nextTop!==previousTop)scroll.scrollTop=nextTop
      const actualGridTop=gridTop-(scroll.scrollTop-previousTop)
      const base=y-actualGridTop-offset
      delta=Math.min((1440-x.duration-x.start)*scale,Math.max(-x.start*scale,base-x.start*scale))
      t=Math.min(1440-x.duration,Math.max(0,Math.round((x.start+delta/scale)/15)*15))
      // Cache only this day's active intervals; a replaced database/day
      // invalidates the snapshot. The pointer-up commit still calls conflict().
      if(conflictSource!==db||conflictDay!==day){
        conflictSource=db;conflictDay=day
        intervals=events(day).filter(v=>v.id!==x.id)
        paintedClash=null
      }
      if(t!==paintedTime||paintedClash===null){
        const clash=intervals.some(v=>v.start<t+x.duration&&end(v)>t)
        if(clash!==paintedClash){
          ghost.classList.toggle('clash',clash)
          bar.classList.toggle('clash',clash)
          marker.classList.toggle('clash',clash)
          paintedClash=clash
        }
        if(t!==paintedTime){
          ghost.style.top=t*scale+'px'
          ghost.style.height=bar.style.height
          marker.style.top=t*scale+'px';markerLabel.textContent=time(t)
          // This dedicated axis slot hides only colliding time labels, never
          // appointment text; the existing current-time line remains in place.
          for(const rule of rules){
            const minute=Number(rule.dataset.hour)*60
            rule.classList.toggle('drag-time-overlap',Math.abs(minute-t)*scale<22)
            rule.classList.toggle('drag-time-match',minute===t)
          }
          nowLine?.classList.toggle('drag-time-overlap',Math.abs(Number(nowLine.dataset.minute)-t)*scale<22)
          marker.classList.add('shown')
          if(!identityOnly)title.textContent=time(t)+originalTitle.slice(originalTitle.indexOf(' · '))
          if(endLabel)endLabel.textContent=time(t+x.duration)
          paintedTime=t
        }
      }
      const naturalTop=actualGridTop+x.start*scale
      const viewTop=edges.top+12,viewBottom=Math.min(edges.bottom-84,navTop-10)
      const visibleHeight=Math.min(barHeight,100,Math.max(20,viewBottom-viewTop))
      const clampedTop=Math.max(viewTop,Math.min(viewBottom-visibleHeight,undoSafeTop-dragHeaderHeight,naturalTop+delta))
      displayDelta=clampedTop-naturalTop
      if(displayDelta!==paintedDelta){bar.style.translate='0 '+displayDelta+'px';paintedDelta=displayDelta}
      previewed=true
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
  cancelCalendarDrag=()=>{
    handle.onlostpointercapture=handle.onpointercancel=handle.onpointerup=handle.onpointermove=null
    cancelAnimationFrame(frame);dragging=false;cancelCalendarDrag=null
    if(handle.hasPointerCapture(e.pointerId))handle.releasePointerCapture(e.pointerId)
    bar.style.removeProperty('translate');bar.classList.remove('lift','clash');title.textContent=originalTitle;if(endLabel)endLabel.textContent=originalEnd
    ghost.remove();removeMarker()
  }
  handle.onlostpointercapture = handle.onpointercancel = handle.onpointerup = async ev => {
    handle.onlostpointercapture=handle.onpointercancel=handle.onpointerup=handle.onpointermove=null
    cancelAnimationFrame(frame)
    dragging=false; cancelCalendarDrag=null; swipe=null
    removeMarker()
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
    const oldLane=bar.classList.contains('day-overlap')?{left:bar.offsetLeft,width:bar.offsetWidth}:null
    if (commit({...db,items:db.items.map(y=>y===x?{...x,start:t}:y)},false,outside?'Запись перенесена вне смены':'Запись перенесена',{kind:'move',id:x.id,fromDay:x.day,toDay:x.day})) {
      render(pos)
      const landed=app.querySelector('[data-do="edit:'+x.id+'"]')?.closest('.bar')
      if(landed){landCalendarCard(landed,from);landCalendarLane(landed,oldLane)}
    } else rollback()
  }
})

function durationText(n) {
  return [n >= 60 && Math.floor(n / 60) + ' ч', n % 60 && n % 60 + ' мин'].filter(Boolean).join(' ')
}
// Multi-day columns use shared minute coordinates and interval lanes.
// A historical overlap is kept visible, never painted over its neighbour.
function multiEventLanes(list){
  const sorted=[...list].sort((a,b)=>a.start-b.start||end(a)-end(b)||a.id.localeCompare(b.id))
  const result=[];let cluster=[],lanes=[],clusterEnd=-1,clusterId=0
  const flush=()=>{
    if(cluster.length){
      const clusterStart=cluster[0].item.start,clusterCount=cluster.length
      for(const v of cluster)result.push({...v,lanes:lanes.length,cluster:clusterId,clusterStart,clusterEnd,clusterCount})
      clusterId++
    }
    cluster=[];lanes=[];clusterEnd=-1
  }
  for(const item of sorted){
    if(cluster.length&&item.start>=clusterEnd)flush()
    let lane=lanes.findIndex(t=>t<=item.start)
    if(lane<0)lane=lanes.length
    lanes[lane]=end(item);clusterEnd=Math.max(clusterEnd,end(item));cluster.push({item,lane})
  }
  if(cluster.length)flush()
  return result
}
const multiScale=()=>calendarView==='week'?1.15:1.6
function multiRangeTitle(dates){
  const first=dates[0],last=dates.at(-1)
  return first.slice(0,7)===last.slice(0,7)?Number(first.slice(-2))+' – '+pretty(last,{day:'numeric',month:'long'}):pretty(first)+' – '+pretty(last)
}
function calendarCommonHead(label){
  return `<div class="head"><h1>${button('today',day===today()?'Сегодня':'К сегодня','title')}</h1>${calendarLayoutButton()}${eye()}${iconBtn('search','Поиск')}</div>
  <div class="datebar">${button('picker',esc(label)+icon('down'),'month')}${arrows()}</div>`
}
function multiEvent(item,lane,lanes,px){
  const block=item.type==='block',name=block?item.title:clientName(item.client)||item.title
  const short=name.trim().split(/\s+/)[0]||name
  const status=block?'Перерыв':statusNames[item.status]||'Запланирован'
  const h=Math.max(10,item.duration*px-1)
  const compact=calendarView==='week'||lanes>1||h<44
  const narrow=(calendarView==='week'&&lanes>1)||lanes>=3
  const defaultBreak=block&&name.trim().toLocaleLowerCase('ru')==='перерыв'
  const detail=block?(defaultBreak?'':status):item.title
  const label=esc(pretty(item.day,{weekday:'long',day:'numeric',month:'long'})+' · '+time(item.start)+'–'+time(end(item))+' · '+(block?[name,detail].filter(Boolean).join(' · '):name+' · '+item.title+' · '+status))
  const display=calendarView==='week'?short:name
  const text=h<20?'':`<span class="multi-event-name">${esc(narrow?display.slice(0,1):display)}</span>`
  return `<button type="button" class="multi-event ${block?'multi-block':''} ${paid(item)&&paid(item)===item.amount?'multi-settled':''} ${compact?'multi-compact':''} ${h<20?'multi-tiny':''}" data-do="edit:${item.id}" data-start="${item.start}" data-end="${end(item)}" data-day="${item.day}" data-lane="${lane}" data-lanes="${lanes}" aria-label="${label}" title="${label}" style="top:${item.start*px}px;height:${h}px;left:calc(${lane*100/lanes}% + 1px);width:calc(${100/lanes}% - 2px)">
    ${h>=30&&!narrow?`<time>${time(item.start)}</time>`:h<20?'<span class="multi-event-cue" aria-hidden="true"></span>':''}${text}
    ${!compact&&h>=55&&detail?`<small>${esc(detail)}</small>`:''}
  </button>`
}
function multiCalendar(){
  const dates=calendarDates(),validDates=dates.filter(scheduleDateValid),px=multiScale(),height=1440*px
  const hasToday=dates.includes(today()),currentMinute=hasToday?now():null
  const headers=dates.map(d=>{
    if(!scheduleDateValid(d))return '<span class="multi-day-heading unavailable"></span>'
    const [a,b]=work(d),closed=b<=a
    const label=esc(dayTitle(d)+(closed?' · Выходной':workException(d)?' · Особый график':'')+' · Открыть день')
    return `<button type="button" class="multi-day-heading ${closed?'closed':''} ${d===day?'selected':''} ${d===today()?'current':''}" data-do="calendaropenday:${d}" ${d===today()?'aria-current="date"':''} aria-label="${label}" title="${label}"><span>${days[(asDate(d).getDay()+6)%7]}</span><b>${Number(d.slice(-2))}</b></button>`
  }).join('')
  const labels=Array.from({length:24},(_,i)=>`<span class="multi-hour-label ${currentMinute!==null&&Math.abs(i*60-currentMinute)*px<13?'overlapping':''}" data-hour="${i}" style="top:${i*60*px}px">${pad(i)}:00</span>`).join('')
  const cols=dates.map(d=>{
    if(!scheduleDateValid(d))return '<div class="multi-column multi-closed"></div>'
    const [a,b]=work(d),closed=b<=a
    const shade=closed?`<span class="multi-off-hours" style="top:0;height:${height}px"></span>`:
      (a?`<span class="multi-off-hours" style="top:0;height:${a*px}px"></span>`:'')+(b<1440?`<span class="multi-off-hours" style="top:${b*px}px;height:${(1440-b)*px}px"></span>`:'')
    const cards=multiEventLanes(events(d)).map(v=>multiEvent(v.item,v.lane,v.lanes,px)).join('')
    return `<div class="multi-column ${closed?'multi-closed':''}" data-day="${d}" aria-label="${esc(dayTitle(d)+(closed?' · Выходной':''))}">${shade}${cards}
     ${d===today()?`<div class="multi-now-line" data-minute="${currentMinute}" style="top:${currentMinute*px}px"></div>`:''}</div>`
  }).join('')
  return `<header class="multi-calendar-header">${calendarCommonHead(multiRangeTitle(validDates.length?validDates:[day]))}
    <div class="multi-day-head" style="--multi-cols:${dates.length}"><span aria-hidden="true"></span>${headers}</div></header>
    <section class="scroller multi-scroller"><div class="schedule multi-schedule"><div class="multi-grid" data-scale="${px}" style="--multi-cols:${dates.length};--multi-hour:${60*px}px;height:${height}px">
    <div class="multi-axis">${labels}${hasToday?`<time class="multi-now-label" style="top:${currentMinute*px}px">${time(currentMinute)}</time>`:''}</div>${cols}</div></div></section>`
}
function updateMultiNow(){
  const grid=app.querySelector('.multi-grid'),line=grid?.querySelector('.multi-now-line'),label=grid?.querySelector('.multi-now-label')
  if(!line||!label)return
  const current=now(),px=Number(grid.dataset.scale)
  if(Number(line.dataset.minute)===current)return
  line.dataset.minute=current;line.style.top=label.style.top=current*px+'px';label.textContent=time(current)
  grid.querySelectorAll('.multi-hour-label').forEach(el=>el.classList.toggle('overlapping',Math.abs(Number(el.dataset.hour)*60-current)*px<13))
}
function monthCalendar(){
  const month=day.slice(0,7),first=monday(month+'-01')
  const cells=Array.from({length:42},(_,i)=>{
    const d=shift(first,i)
    if(!scheduleDateValid(d))return '<span class="month-cell month-unavailable"></span>'
    const list=events(d),visits=list.filter(x=>x.type==='visit'),closed=work(d)[1]<=work(d)[0]
    const sample=visits[0],name=sample?(clientName(sample.client)||sample.title).trim().split(/\s+/)[0]:''
    const label=esc(dayTitle(d)+' · '+visitCount(visits.length)+(closed?' · Выходной':'')+' · Открыть день')
    return `<button type="button" class="month-cell ${d.slice(0,7)!==month?'month-dim':''} ${d===day?'month-selected':''} ${d===today()?'month-today':''} ${closed?'month-closed':''}" data-do="calendaropenday:${d}" ${d===today()?'aria-current="date"':''} aria-label="${label}" title="${label}"><b>${Number(d.slice(-2))}</b>
    ${visits.length?`<span class="month-count">${visits.length}</span><span class="month-preview">${esc(name)}</span>`:list.length?'<span class="month-block-dot" aria-hidden="true"></span>':''}</button>`
  }).join('')
  return `<header>${calendarCommonHead(pretty(day,{month:'long',year:'numeric'}))}</header>
    <section class="scroller month-scroller"><div class="schedule month-schedule"><div class="month-view-weekdays">${days.map(d=>'<span>'+d+'</span>').join('')}</div><div class="month-view-grid">${cells}</div><p class="month-view-help">Число на дате — количество записей. Нажмите день, чтобы открыть его расписание.</p></div></section>`
}
function calendar() {
  if(multiView())return multiCalendar()
  if(calendarView==='month')return monthCalendar()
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
      ? (x.title.trim().toLocaleLowerCase('ru') === 'перерыв' ? '' : 'Перерыв')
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
 ${block ? '' : button('quick:' + x.id, complete ? icon('check') : '₽', 'quick',(complete?'Изменить оплату визита':'Оплата визита')+' · '+time(x.start)+' · '+(clientName(x.client)||x.title))}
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
  return `<header><div class="head"><h1>${button('today', day === today() ? 'Сегодня' : 'К сегодня', 'title')}</h1>${calendarLayoutButton()}${eye()}${iconBtn('search', 'Поиск')}</div>
 <div class="datebar">${button('picker', dayTitle(day) + icon('down'), 'month')}${arrows()}</div>
 <div class="week">${week}</div>
 <div class="stats">${button('details', clientsCount(new Set(visits.map(v=>v.client||v.id)).size), '')}<button type="button" data-do="details" class="stats-money money-roll" aria-label="${hiddenMoney?'Доходы за день скрыты. Открыть сводку':esc('Доходы за день: '+formattedMoney(net.income)+'. Открыть сводку')}" style="--money-size:${moneySize(net.income,20)}px">${rub(net.income)}</button>${button('windows', work(day)[1] <= work(day)[0] ? 'Выходной' : windowCount(intervals.length), '')}</div></header>
 <section class="scroller"><div class="schedule">
 ${!visits.length ? `<div class="empty-day"><b>${work(day)[1] ? 'На этот день записей нет' : 'Выходной'}</b>${button('visit', icon('plus') + ' Записать клиента', 'secondary')}</div>` : ''}
 ${timeline ? hourly(list) : lines.map((l) => l.html).join('')}
 ${db.items.some((x) => x.day === day && !active(x)) ? button('details', 'Отмены и неявки', 'row') : ''}
 </div></section>`
}
function render(position, changed) {
  if(page!=='money')dismissFinancePulse()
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
  const keepEmpty = page === 'calendar' && empty && html.includes('class="empty-day"') && timeline === !!main.dataset.grid && main.dataset.view===calendarView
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
    filterClients(filter)
    filter.onkeydown = e => { if (e.key === 'Enter' && !e.isComposing) filter.blur() }
  }
  refreshBackupStatus()
  const scroll = app.querySelector('.scroller,.panel'),
    key = page === 'calendar' ? calendarPositionKey() : page
  const target = changed?.id && app.querySelector('[data-do="edit:' + changed.id + '"]')
  const focus = target || app.querySelector('.now,.multi-now-label') || app.querySelector('.entry,.bar,.multi-event')
  const offset = (el) => el.getBoundingClientRect().top - scroll.getBoundingClientRect().top
  // A new multi-day view should show the working day, not an empty midnight
  // screen when it is before/after shift. Keep manual scroll positions intact.
  let multiDefault
  if(page==='calendar'&&multiView()){
    const dates=calendarDates().filter(scheduleDateValid),hours=dates.map(work).filter(([a,b])=>b>a)
    const entries=dates.flatMap(events)
    let start=Infinity,finish=-Infinity
    for(const [a,b] of hours){start=Math.min(start,a);finish=Math.max(finish,b)}
    for(const x of entries){start=Math.min(start,x.start);finish=Math.max(finish,end(x))}
    const minute=now(),inRange=dates.includes(today())&&minute>=start&&minute<finish
    if(!inRange)multiDefault=Math.max(0,(Number.isFinite(start)?start:540)*multiScale()-30)
  }
  scroll.scrollTop =
    position ?? (keepEmpty && timeline === !!main.dataset.grid ? scroll.scrollTop : undefined) ??
    (target
      ? offset(target) - 70
      : (positions.get(key) ?? multiDefault ??
        (focus
          ? offset(focus) < scroll.clientHeight * 0.62
            ? 0
            : Math.max(0, offset(focus) - scroll.clientHeight * 0.35)
          : page==='calendar'&&(timeline||multiView())
            ? work(day)[0] * (multiView()?multiScale():scale)
            : 0)))
  main.dataset.grid = timeline ? "1" : ""
  main.dataset.view=calendarView
  let timer
  scroll.onscroll = () => {
    if(!scroll.isConnected||calendarPickerScroll?.scroll===scroll)return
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
function row(x, outstanding = false, operation = false) {
  const visit = x.type === 'visit',
    spend = x.type === 'expense'
  const title = visit ? clientName(x.client) : x.title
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
  const accessName=esc([title,visit?x.title:'',pretty(x.day,{day:'numeric',month:'long',year:'numeric'})].filter(Boolean).join(' · '))
  return `<div class="swipe-row"><div class="swipe-action edit-action" aria-hidden="true">${icon('pencil')}</div><div class="swipe-action delete-action" aria-hidden="true">${icon('trash')}</div>${row}<button type="button" class="swipe-access swipe-edit" data-do="${action}" aria-label="Редактировать операцию: ${accessName}">${icon('pencil')}</button><button type="button" class="swipe-access swipe-delete" data-do="${del}" aria-label="Удалить операцию: ${accessName}">${icon('trash')}</button></div>`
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
function rows(items, outstanding = false, operation = false) {
  return (
    items
      .sort((a, b) => b.day.localeCompare(a.day) || sortStart(b) - sortStart(a))
      .map(x => row(x, outstanding, operation))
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
  dismissFinancePulse()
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
  for (const selector of ['.datebar .month','.plot','details','.finance-filter-meta','.operations']) {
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
      const labelHeight=old.querySelector('.chart-label')?.getBoundingClientRect().height
      const ghost=old.firstElementChild.cloneNode(true)
      ghost.querySelectorAll('input,.pulse-tooltip,.pulse-guide').forEach(el=>el.remove())
      const ghostLabel=ghost.querySelector('.chart-label')
      if(ghostLabel){ghostLabel.replaceChildren();ghostLabel.style.height=(labelHeight||0)+'px'}
      ghost.removeAttribute('id');ghost.setAttribute('aria-hidden','true');ghost.classList.add('plot-fading');old.replaceChildren(ghost)
      const a=motion.animate(ghost,[{opacity:1},{opacity:0}],160,0,undefined,'list');if(a)a.onfinish=()=>ghost.remove();else ghost.remove();continue
    }
    // Before the new list reaches the DOM, prepare the restored operation
    // at its current exit height (or zero). Neighbours then expand in flow.
    let restored=null,startHeight=0,railGhost=null
    if(selector==='.operations'&&restoreAction&&!motion.isReduced('list')){
      const findRow=(root)=>[...root.querySelectorAll('.swipe-delete')].find(el=>el.dataset.do===restoreAction)?.closest('.swipe-row')
      restored=findRow(fresh)
      if(restored){
        const outgoing=findRow(old)
        if(outgoing?.classList.contains('swipe-removing')){
          startHeight=outgoing.getBoundingClientRect().height
          railGhost=financeUndoRail(outgoing)
        }
        restored.classList.add('swipe-restoring');restored.inert=true
        restored.style.cssText='height:'+startHeight+'px;box-sizing:border-box;border-bottom-width:0'
        const record=restored.querySelector('.record')
        // rAF owns this crossfade; avoid the ordinary button opacity
        // transition lagging behind the visual rail and exposing a blank.
        record.style.transition='none';record.style.opacity='0'
        if(railGhost)restored.append(railGhost)
      }
    }
    old.replaceChildren(...fresh.childNodes)
    if(restored){restoring=true;restoreFinanceRow(restored,panel,startHeight,savedScroll,railGhost)}
    if(selector==='.plot' && !privacy) motion.plot(old,prior)
    else if(selector==='.plot' && !hiddenMoney) motion.refresh(old,0,0)
    else if(!privacy && !(swipeComplete&&selector==='.operations')) motion.refresh(old)
  }
  if(swipeComplete&&!restoring)panel.scrollTop=savedScroll
  motion.bindSwipe(panel)
}
// Preserve only the departing red rail, never its button or operation text.
// This paint-only bridge has no actions, focus, data identifiers or amounts.
function financeUndoRail(outgoing){
  const rail=outgoing.querySelector('.swipe-delete')
  if(!rail)return null
  const rect=rail.getBoundingClientRect(),style=getComputedStyle(rail)
  if(rect.width<1||rect.height<1||Number(style.opacity)<=0)return null
  const ghost=document.createElement('span')
  ghost.className='undo-rail-ghost';ghost.setAttribute('aria-hidden','true')
  Object.assign(ghost.style,{position:'absolute',top:'0',right:'0',bottom:'0',width:rect.width+'px',maxWidth:'100%',
    zIndex:'1',pointerEvents:'none',overflow:'hidden',backgroundColor:style.backgroundColor,opacity:style.opacity})
  const icon=rail.querySelector('svg')
  if(icon){
    const r=icon.getBoundingClientRect(),s=getComputedStyle(icon)
    if(Number(s.opacity)>0&&r.width>0&&r.height>0){
      const copy=icon.cloneNode(true)
      Object.assign(copy.style,{position:'absolute',width:r.width+'px',height:r.height+'px',
        left:(r.left-rect.left+r.width/2)+'px',top:'50%',transform:'translate(-50%,-50%)',
        color:s.color,stroke:s.stroke,strokeWidth:s.strokeWidth,opacity:s.opacity,display:'block',pointerEvents:'none'})
      ghost.append(copy)
    }
  }
  return ghost
}
function restoreFinanceRow(row,panel,startHeight,savedScroll,railGhost){
  const record=row.querySelector('.record')
  const recordHeight=record.getBoundingClientRect().height,target=recordHeight+1
  const from=Math.min(startHeight,target)
  row.style.height=from+'px';panel.scrollTop=savedScroll
  const above=row.getBoundingClientRect().top<panel.getBoundingClientRect().top+8
  const started=performance.now(),speed=Number(window.theme?.motion?.('list')?.durationScale)||1
  const duration=target-from<.5?0:Math.max(70,190*(target-from)/target)*speed,revealDuration=Math.max(60,95*speed)
  const ghostOpacity=railGhost?Number(railGhost.style.opacity)||0:0
  const ghostIcon=railGhost?.querySelector('svg'),iconOpacity=Number(ghostIcon?.style.opacity)||0
  const iconDuration=iconOpacity>0?Math.max(28,38*speed):0
  let lastScroll=panel.scrollTop,autoAnchor=above,revealStart=null
  function tick(now){
    if(!row.isConnected)return
    if(Math.abs(panel.scrollTop-lastScroll)>3)autoAnchor=false
    const elapsed=now-started,t=duration?Math.min(1,elapsed/duration):1
    const height=from+(target-from)*(1-Math.pow(1-t,3))
    row.style.height=height+'px'
    if(autoAnchor)panel.scrollTop=savedScroll+height-from
    lastScroll=panel.scrollTop
    // A fully sized row is already safe to reveal, even if part of the old
    // deletion animation was still running. No fixed blank waiting period.
    if(height>=recordHeight&&revealStart===null)revealStart=now
    const sinceReveal=revealStart===null?0:now-revealStart
    // Fade the tiny departing icon before any amount appears at its old
    // position. The red rail itself remains painted throughout this beat.
    if(ghostIcon)ghostIcon.style.opacity=String(iconOpacity*(1-Math.min(1,sinceReveal/(iconDuration||1))))
    const reveal=Math.max(0,Math.min(1,(sinceReveal-iconDuration)/revealDuration))
    record.style.opacity=String(reveal)
    if(railGhost)railGhost.style.opacity=String(ghostOpacity*(1-reveal))
    if(reveal>=1)row.inert=false
    if(t<1||reveal<1){requestAnimationFrame(tick);return}
    // Commit full opacity before re-enabling the ordinary button transition.
    // Otherwise cleanup itself may restart a slow opacity transition.
    getComputedStyle(record).opacity
    railGhost?.remove();row.removeAttribute('style');record.style.opacity='';record.style.transition='';row.inert=false
    row.classList.remove('swipe-restoring')
  }
  requestAnimationFrame(tick)
}

// Filters apply only to the operation list. Dashboard and reports always
// use the complete selected accounting period, not the filtered subset.
let financeCriteria = { kind: 'all', method: 'all', query: '' }
const financeKinds = { all: 'Все операции', income: 'Доходы', expense: 'Расходы' }
const financeMethods = { all: 'Все способы', cash: 'Наличные', card: 'Карта', split: 'Раздельно', sbp: 'СБП (архив)' }
function financePeriod() {
  const [a, b] = bounds(day), [prev] = bounds(shift(a, -1)), flow = cashFlow()
  const inside = x => x.day >= a && (b.length > 10 || x.day < b)
  const items = flow.filter(inside), t = totals(items)
  const old = totals(flow.filter(x => x.day >= prev && x.day < a))
  const visits = db.items.filter(x => inside(x) && x.type === 'visit' && active(x))
  const title = period === 'week'
    ? pretty(a) + ' – ' + pretty(b.length > 10 ? '9999-12-31' : shift(b, -1))
    : pretty(a, { year: 'numeric', month: period === 'year' ? undefined : 'long', day: period === 'day' ? 'numeric' : undefined })
  return { a, b, items, t, visits, title, profit: t.income - t.expense, before: old.income - old.expense }
}
const financeNormalize = value => String(value ?? '').trim().toLocaleLowerCase('ru-RU').replaceAll('ё', 'е')
function financeFiltered(items, criteria = financeCriteria) {
  const query = financeNormalize(criteria.query)
  return items.filter(x => {
    if (criteria.kind === 'income' && x.type === 'expense') return false
    if (criteria.kind === 'expense' && x.type !== 'expense') return false
    const method = criteria.method
    if (method !== 'all' && x.pay !== method &&
      !(x.pay === 'split' && (method === 'cash' || method === 'card') && x.split[method] > 0)) return false
    if (!query) return true
    // Amounts are intentionally excluded, including when visible. Privacy
    // must not allow guessing hidden amounts through search results.
    const description = [x.title, x.type === 'visit' ? clientName(x.client) : x.note,
      wallets[x.pay], x.pay === 'split' ? 'наличные карта' : '', russianDate(x.day), x.day, pretty(x.day)].map(financeNormalize).join(' ')
    return query.split(/\s+/).every(word => description.includes(word))
  })
}
function financeFilterActive(criteria = financeCriteria) { return criteria.kind !== 'all' || criteria.method !== 'all' || !!criteria.query.trim() }
function financeFilterMeta(items) {
  const active = financeFilterActive(), filtered = financeFiltered(items)
  const count = active ? 'Показано ' + filtered.length + ' из ' + items.length
    : plural(items.length, {one:'операция',few:'операции',many:'операций'})
  const filteredTotals = active && totals(filtered)
  return '<div class="finance-filter-meta"><div><small role="status">' + count + '</small>' +
    (active ? '<small>Итог выборки: ' + rub(filteredTotals.income-filteredTotals.expense) + '</small>' : '') +
    (active && ['cash','card'].includes(financeCriteria.method) ? '<small>Раздельные платежи показаны целиком.</small>' : '') +
    '</div>' + (active ? button('financeReset','Сбросить','text-action') : '') + '</div>'
}
function financeOperationRows(items) {
  const filtered = financeFiltered(items)
  return filtered.length ? rows(filtered, false, true) : '<p class="empty">' +
    (items.length && financeFilterActive() ? 'По фильтрам ничего не найдено' : 'Пока нет операций') + '</p>'
}
function applyFinanceCriteria(criteria) {
  financeCriteria = criteria
  const panel = app.querySelector('.panel')
  if (page !== 'money' || !panel?.querySelector('.operations') || motion.swipeBusy()) return
  const items = financePeriod().items, fresh = document.createElement('template')
  fresh.innerHTML = financeFilterMeta(items)
  panel.querySelector('.finance-filter-meta').replaceChildren(...fresh.content.firstElementChild.childNodes)
  const list = panel.querySelector('.operations')
  list.innerHTML = financeOperationRows(items)
  motion.bindSwipe(panel)
}
// Applying a filter is an explicit request to see its results. Reveal the
// first result (or the empty message) by only the missing visible distance;
// preserve chart geometry and do not auto-scroll on ordinary renders.
function revealFinanceResults() {
  requestAnimationFrame(() => {
    if (page !== 'money') return
    const panel = app.querySelector('.panel'), nav = app.querySelector('.tabs')
    const target = panel?.querySelector('.operations')?.firstElementChild
    if (!target || !nav) return
    const viewport = panel.getBoundingClientRect(), item = target.getBoundingClientRect()
    const top = viewport.top + 8, bottom = Math.min(viewport.bottom, nav.getBoundingClientRect().top - 10)
    if (bottom <= top) return
    const delta = item.height > bottom-top ? item.top-top
      : item.top < top ? item.top-top : Math.max(0,item.bottom-bottom)
    if (Math.abs(delta) > 1) panel.scrollBy({top:delta,behavior:motion.isReduced('list')?'instant':'smooth'})
  })
}
function financeDraft() {
  return {
    kind: sheet.querySelector('[name=financeKind]')?.value || 'all',
    method: sheet.querySelector('[name=financeMethod]')?.value || 'all',
    query: (sheet.querySelector('#finance-search')?.value || '').trim().slice(0,100)
  }
}
function financeFilterDialog() {
  show('Фильтры операций',
    '<div class="finance-filter-form">' +
    select('Тип операции','financeKind',financeCriteria.kind,financeKinds) +
    select('Способ оплаты','financeMethod',financeCriteria.method,financeMethods) +
    field('Поиск','financeQuery',financeCriteria.query,'id="finance-search" type="search" maxlength="100" autocomplete="off" enterkeyhint="search" placeholder="Категория, клиент, дата"') +
    '<p class="finance-draft-count" role="status"></p><small>Фильтры не меняют итоги периода. При раздельной оплате показывается полная операция.</small>' +
    button('financeApply','Показать операции','primary') + button('financeResetDraft','Сбросить фильтры','secondary') + '</div>')
  const count = () => {
    const items = financePeriod().items
    sheet.querySelector('.finance-draft-count').textContent = 'Найдено ' + financeFiltered(items,financeDraft()).length + ' из ' + items.length
  }
  const form = sheet.querySelector('.finance-filter-form')
  form.addEventListener('change', count)
  form.addEventListener('input', count)
  const search = form.querySelector('#finance-search')
  search.addEventListener('keydown', e => { if(e.key==='Enter'&&!e.isComposing){e.preventDefault();search.blur()} })
  count()
}
function financeMetric(label, value) {
  return '<p><span class="metric-label">' + esc(label) + '</span><b class="metric-value">' + esc(value) + '</b></p>'
}
// Figure spaces reserve the widths of tabular numerals, not their values.
// Only the neutral shape reaches the hidden DOM; no digits or sign remain
// in the sizer, and only the three dots are exposed to accessibility.
function financePrivateValue(amount){
  const formatted=formattedMoney(amount),prefix=/^[-−]/.test(formatted)
  const shape=formatted.replace(/[0-9]/g,'\u2007').replace(/^[-−]/,'')
  // A CSS-only, hidden width sample for a signed column prevents even a
  // two-pixel wrap change. No sign character or numeric value is in its DOM.
  return '<span class="finance-value-sizer" aria-hidden="true">'+(prefix?'<span class="finance-value-prefix"></span>':'')+esc(shape)+'</span><span class="finance-value-mask">•••</span>'
}
function financeMoneyMetric(label,amount){
  return '<p><span class="metric-label">'+esc(label)+'</span><b class="metric-value'+(hiddenMoney?' finance-value-private':'')+'">'+
    (hiddenMoney?financePrivateValue(amount):esc(formattedMoney(amount)))+'</b></p>'
}
function financeWalletRows(data) {
  return methods.filter(k => k !== 'sbp' || data.items.some(x => x.pay === 'sbp'))
    .map(k => financeMoneyMetric(k === 'sbp' ? 'СБП (архив)' : wallets[k],data.t[k])).join('')
}
function financeGrouped(items, filter, empty) {
  const groups = new Map()
  for (const x of items) if (filter(x)) groups.set(x.title, (groups.get(x.title) || 0) + x.amount)
  // Do not leak relative money rankings while amounts are hidden.
  return [...groups].sort((a,b) => (hiddenMoney ? 0 : b[1]-a[1]) || a[0].localeCompare(b[0],'ru'))
    .map(([name,amount]) => financeMoneyMetric(name,amount)).join('') || '<p class="empty">' + empty + '</p>'
}
function financeVisitStats(visits) {
  const settled = visits.filter(x => paid(x) === x.amount).length
  const partial = visits.filter(x => paid(x) > 0 && paid(x) < x.amount).length
  return financeMetric('Визитов',visits.length) + financeMetric('Оплачены полностью',settled) +
    financeMetric('Оплачены частично',partial) + financeMetric('Без оплаты',visits.length-settled-partial) +
    financeMoneyMetric('Получено по визитам периода',sum(visits,paid)) +
    financeMoneyMetric('Осталось по визитам периода',sum(visits,x=>x.amount-paid(x))) +
    financeMoneyMetric('Средняя стоимость визита',visits.length ? Math.round(sum(visits,x=>x.amount)/visits.length) : 0)
}
// Optional monthly gross-income goals live with the existing versioned
// local data and backup. Older records have no goals key and remain valid.
function validGoalMonth(key) {
  return typeof key === 'string' && /^[1-9]\d{3}-(0[1-9]|1[0-2])$/.test(key) && key >= '1900-01'
}
function validGoalAmount(amount) {
  return Number.isSafeInteger(amount) && amount > 0 && amount < 1e11
}
function validIncomeGoals(goals) {
  return goals === undefined || (!!goals && typeof goals === 'object' && !Array.isArray(goals) &&
    (Object.getPrototypeOf(goals) === Object.prototype || Object.getPrototypeOf(goals) === null) &&
    Object.entries(goals).every(([key,amount])=>validGoalMonth(key)&&validGoalAmount(amount)))
}
function goalMonthLabel(key) {
  const label=pretty(key+'-01',{month:'long',year:'numeric'})
  return label.charAt(0).toLocaleUpperCase('ru-RU')+label.slice(1)
}
function goalProgress(amount, income) {
  if(!validGoalAmount(amount)||!Number.isSafeInteger(income)||income<0)return null
  const reached=income>=amount
  return {reached,percent:reached?100:Math.min(99,Number(BigInt(income)*100n/BigInt(amount))),
    remaining:Math.max(0,amount-income),surplus:Math.max(0,income-amount)}
}
function financeGoalSection(data) {
  if(period!=='month')return ''
  const month=data.a.slice(0,7)
  if(!validGoalMonth(month))return ''
  const amount=db.goals?.[month],label=goalMonthLabel(month)
  if(!validGoalAmount(amount))return button('financeGoal:'+month,
    '<span>Цель по доходам<small>'+esc(label)+'</small></span><span class="finance-goal-link">Установить</span>', 'row finance-goal-add')
  const income=data.t.income,progress=goalProgress(amount,income)
  const hidden=hiddenMoney||!progress
  const goalValue=(title,value,conceal=hiddenMoney)=>'<div class="finance-goal-value"><span>'+esc(title)+'</span><b'+(conceal?' class="finance-value-private"':'')+'>'+
    (conceal?financePrivateValue(value):esc(formattedMoney(value)))+'</b></div>'
  // Privacy hides progress ratios, direction and achievement state as well
  // as monetary values. A neutral spacer preserves the block's geometry.
  const bar=hidden?'<div class="finance-goal-private" aria-hidden="true"></div>':
    '<div class="finance-goal-bar" role="progressbar" aria-label="Выполнение цели по доходам" aria-valuemin="0" aria-valuemax="100" aria-valuenow="'+progress.percent+'"><span style="width:'+progress.percent+'%"></span></div>'
  const state=hiddenMoney?'Суммы скрыты':!progress?'Расчёт недоступен':progress.reached?'Цель выполнена':progress.percent+' % выполнено'
  return '<section class="finance-goal" aria-label="Цель по доходам">'+
    '<div class="finance-goal-head"><span><strong>Цель по доходам</strong><small>'+esc(label)+'</small></span>'+
      button('financeGoal:'+month,'Изменить','text-action')+'</div>'+
    goalValue('Получено',income)+goalValue('Цель',amount)+bar+
    '<small class="finance-goal-state'+(!hidden&&progress.reached?' in':'')+'">'+esc(state)+'</small>'+
    (hidden?goalValue('Баланс цели',Math.abs(amount-income),true):
      goalValue(progress.surplus>0?'Сверх цели':'Осталось',progress.surplus>0?progress.surplus:progress.remaining))+
    '<small>По дате оплаты, без вычета расходов.</small></section>'
}
function financeGoalDialog(month) {
  if(page!=='money'||period!=='month'||!validGoalMonth(month)||month!==day.slice(0,7))return
  const current=db.goals?.[month]
  const exists=validGoalAmount(current)
  const old=exists&&!hiddenMoney?amountInput(current):''
  simpleForm(exists?'Изменить цель':'Цель по доходам',
    '<p>'+esc(goalMonthLabel(month))+'</p>'+
    field('Сумма цели, ₽','amount',old,'inputmode="decimal" required autocomplete="off" placeholder="'+(exists&&hiddenMoney?'Сумма скрыта':'Например, 60 000')+'"')+
    '<small class="finance-goal-help">'+(exists&&hiddenMoney?'Текущая цель скрыта. Введите новую сумму или закройте окно без изменений. ':'')+'Учитываются полученные доходы по дате оплаты: визиты, авансы и прочие поступления. Расходы не вычитаются; отменённый платёж перестаёт учитываться. Цель сохраняется в резервной копии.</small>',
    data=>{
      const amount=amountOf(data.amount)
      if(!validGoalAmount(amount))return appAlert('Введите цель больше нуля.')
      if(amount===current){dirty=false;motion.closeSheet();return}
      const goals={...(db.goals||{}),[month]:amount}
      if(commit({...db,goals},false,'Цель сохранена'))render()
    },exists?button('financeGoalRemove:'+month,'Убрать цель','danger'):'')
}
async function removeFinanceGoal(month) {
  if(page!=='money'||period!=='month'||!validGoalMonth(month)||month!==day.slice(0,7)||!validGoalAmount(db.goals?.[month]))return
  if(!await appConfirm('Убрать цель по доходам за этот месяц? Операции и платежи останутся без изменений.','Убрать',true))return
  const next={...db},goals={...db.goals}
  delete goals[month]
  if(Object.keys(goals).length)next.goals=goals
  else delete next.goals
  if(commit(next,false,'Цель убрана'))render()
}
function financeReport() {
  const data = financePeriod()
  show('Отчёт за период',
    '<div class="finance-report"><h3>' + esc(data.title) + '</h3><p>Все операции выбранного периода. Фильтры списка не влияют на отчёт.</p>' +
    financeMetric('Операций',data.items.length) + financeMoneyMetric('Доходы',data.t.income) +
    financeMoneyMetric('Расходы',data.t.expense) + financeMoneyMetric('Итог',data.profit) +
    financeMoneyMetric('Итог прошлого периода',data.before) + financeMoneyMetric('Изменение к прошлому периоду',data.profit-data.before) +
    '<small>CSV содержит суммы всех операций периода, даже если они скрыты. Комментарии к доходам и расходам входят в файл; данные клиентов и комментарии к визитам не добавляются.</small>' +
    button('financeCsv','Скачать CSV с суммами','primary') +
    financeGoalSection(data) +
    '<h3>По способам оплаты, за вычетом расходов</h3>' + financeWalletRows(data) +
    '<h3>Доходы по услугам</h3>' + financeGrouped(data.items,x=>x.type==='visit','Нет оплат') +
    '<h3>Прочие доходы</h3>' + financeGrouped(data.items,x=>x.type==='income','Нет прочих доходов') +
    '<h3>Расходы по категориям</h3>' + financeGrouped(data.items,x=>x.type==='expense','Нет расходов') + '</div>')
}
// CSV text is quoted, and formula-like untrusted strings get a literal
// apostrophe. Amount cells are generated only from integer kopecks.
function financeCsvText(value) {
  let text = String(value ?? '')
  if (/^[\t\r\n]|^[\s\u0000-\u001f\ufeff]*[=+\-@＝＋－＠]/u.test(text)) text = "'" + text
  return '"' + text.replaceAll('"','""') + '"'
}
function financeCsvMoney(cents) {
  const sign = cents < 0 ? '-' : '', abs = Math.abs(cents)
  return sign + Math.floor(abs/100) + ',' + String(abs%100).padStart(2,'0')
}
function financeCsv(items) {
  const header = ['Дата','Тип','Категория','Способ','Сумма, ₽','Наличные, ₽','Карта, ₽','СБП, ₽','Комментарий']
  const lines = [header.map(financeCsvText).join(';')]
  for (const x of [...items].sort((a,b)=>a.day.localeCompare(b.day)||sortStart(a)-sortStart(b))) {
    const sign = x.type === 'expense' ? -1 : 1
    const cash = x.pay==='split' ? x.split.cash : x.pay==='cash' ? x.amount : 0
    const card = x.pay==='split' ? x.split.card : x.pay==='card' ? x.amount : 0
    const sbp = x.pay==='sbp' ? x.amount : 0
    lines.push([russianDate(x.day),x.type==='expense'?'Расход':'Доход',x.title,wallets[x.pay]].map(financeCsvText)
      .concat([x.amount,cash,card,sbp].map(n=>financeCsvMoney(sign*n)),financeCsvText(x.type==='visit'?'':x.note)).join(';'))
  }
  return '\ufeff' + lines.join('\r\n') + '\r\n'
}
async function downloadFinanceCsv() {
  if (page !== 'money') return
  const data = financePeriod()
  if (!await appConfirm('Скачать CSV со всеми суммами выбранного периода? Фильтры и скрытие сумм не действуют на файл.', 'Скачать')) return
  if (localStorage.getItem(storageKey) !== snapshot)
    return appAlert('Данные изменились в другом окне. Обновите приложение перед экспортом.')
  const link = document.createElement('a')
  link.href = URL.createObjectURL(new Blob([financeCsv(data.items)], {type:'text/csv;charset=utf-8'}))
  link.download = 'Мой-день-отчёт-' + data.a + '–' + (data.b.length>10?'9999-12-31':shift(data.b,-1)) + '.csv'
  document.body.append(link); link.click(); link.remove()
  setTimeout(()=>URL.revokeObjectURL(link.href),60000)
}
function finance() {
  const data = financePeriod(), {a,b,items,t,profit,before,visits,title} = data
  const outstanding = sum(visits, x => x.amount - paid(x))
  const longOutstanding=outstanding&&formattedMoney(outstanding).length>14
  return `<section class="panel"><div class="head"><h1>Финансы</h1>${eye()}${iconBtn('search', 'Поиск')}</div>
 <div class="segment" style="--index:${Object.keys(periods).indexOf(period)}">${Object.entries(periods)
   .map(([k,v])=>`<button data-do="period:${k}" class="${k===period?'chosen':''}" aria-pressed="${k===period}">${v}</button>`).join('')}</div>
 <div class="datebar">${iconBtn('left','Назад')}${button('picker',title,'month')}${iconBtn('right','Вперёд')}</div>
 <div class="glass balance" data-net="${hiddenMoney?'zero':profit<0?'loss':profit>0?'profit':'zero'}"><div class="net-label">${hiddenMoney?'Итог':profit<0?'Убыток':profit>0?'Прибыль':'Итог'}</div>
 <div class="profit"><strong class="money-roll" style="--money-size:${moneySize(profit)}px">${rub(profit)}</strong>${before>0&&!hiddenMoney?`<small class="${profit>=before?'in':'out'}">${icon(profit>=before?'trendUp':'trendDown')} ${Math.abs(((profit-before)*100)/before).toFixed(1).replace('.',',')}%</small>`:''}</div>
 <div class="plot">${hiddenMoney?'':chart(a,b,items)}</div>
 <div class="pair"><span class="income-label">Доходы<b class="money-roll" style="--money-size:${moneySize(t.income,20)}px">${rub(t.income)}</b></span><span class="expense-label">Расходы<b class="money-roll" style="--money-size:${moneySize(t.expense,20)}px">${rub(t.expense)}</b></span></div></div>
 <div class="pair">${button('expense','− Расход','secondary')}${button('income','＋ Доход','secondary')}</div>
 <details class="analytics"><summary class="${longOutstanding?'long-summary':''}"><span class="analytics-title">Аналитика</span>${outstanding?`<span class="analytics-outstanding">${longOutstanding?'':'· '}ожидается ${rub(outstanding)}</span>`:''}</summary>
 ${financeMoneyMetric('Итог за прошлый период',before)}
 ${financeMoneyMetric('Изменение к прошлому периоду',profit-before)}
 ${financeGoalSection(data)}
 <h3>По способам оплаты, за вычетом расходов</h3>${financeWalletRows(data)}
 <h3>Визиты выбранного периода</h3>${financeVisitStats(visits)}
 <h3>Оплаты по услугам</h3>${financeGrouped(items,x=>x.type==='visit','Нет оплат')}
 <h3>Прочие доходы</h3>${financeGrouped(items,x=>x.type==='income','Нет прочих доходов')}
 <h3>Расходы по категориям</h3>${financeGrouped(items,x=>x.type==='expense','Нет расходов')}
 <h3>Ожидаются</h3>${rows(visits.filter(x=>paid(x)<x.amount),true)}</details>
 <h2>Операции</h2><div class="pair finance-actions">${button('financeFilters','Фильтры','secondary')}${button('financeReport','Отчёт за период','secondary')}</div>
 ${financeFilterMeta(items)}
 <div class="operations">${financeOperationRows(items)}</div></section>`
}
// Values are receipt-date buckets, independent of the cumulative chart
// geometry. The year chart has month buckets; Day retains operation vertices
// but every selected vertex explicitly describes that whole receipt day.
function financePulseBuckets(a,b,items,range){
  const year=range==='year',grouped=new Map()
  for(const operation of items){
    const key=year?operation.day.slice(0,7):operation.day
    if(!grouped.has(key))grouped.set(key,[])
    grouped.get(key).push(operation)
  }
  const buckets=[]
  for(let d=a;d.length===10&&(b.length>10||d<b);d=year?moveMonth(d,1):shift(d,1)){
    const operations=grouped.get(year?d.slice(0,7):d)||[],sum=totals(operations)
    const label=pretty(d,year?{month:'long',year:'numeric'}:{day:'numeric',month:'long'})
    buckets.push({d,label,operations,income:sum.income,expense:sum.expense,net:sum.income-sum.expense})
  }
  return buckets
}
const pulseDescription=b=>b.label+' · Доходы '+rub(b.income)+' · Расходы '+rub(b.expense)+' · '+b.scope+' '+rub(b.net)
function chart(a,b,items){
  if(!items.length)return '<p>Пока нет операций</p>'
  const year=period==='year',points=[],pulse=[null]
  let total=0
  for(const bucket of financePulseBuckets(a,b,items,period)){
    const {d,label,income,expense,net}=bucket
    const detail={d,label,income,expense,net,scope:year?'За месяц':'За день'}
    if(period==='day'){
      for(const operation of bucket.operations){
        total+=operation.type==='expense'?-operation.amount:operation.amount
        points.push([operation.title,total]);pulse.push(detail)
      }
    }else{
      total+=net;points.push([pretty(d,year?{month:'short'}:undefined),total]);pulse.push(detail)
    }
  }
  if(!points.length)return '<p>Пока нет операций</p>'
  const values=[0,...points.map(x=>x[1])],hi=Math.max(...values),lo=Math.min(...values)
  const y=v=>76-(68*(v-lo))/(hi-lo||1),line=values.map((v,i)=>[(i*320)/points.length,y(v)].join(',')).join(' ')
  const last=period==='day'?'№'+points.length+' · '+rub(total):points.at(-1)[0]+' · '+rub(total)
  const heading=year?'Месяц':period==='day'?'День':'Дата'
  return `<div class="chart">
    <svg viewBox="0 0 320 82" preserveAspectRatio="none" aria-hidden="true">
      <defs><linearGradient id="wash" x2="0" y2="1"><stop stop-color="#dc7134" stop-opacity=".18"/><stop offset="1" stop-color="#dc7134" stop-opacity=".02"/></linearGradient></defs>
      <path d="M0 ${y(0)} H320" stroke="#857d79" stroke-dasharray="3 4" stroke-width="1"/>
      <polygon fill="url(#wash)" points="0,${y(0)} ${line} 320,${y(0)}"/>
      <polyline fill="none" stroke="#b65324" stroke-linejoin="round" stroke-width="2.3" points="${line}"/>
      <line class="pulse-guide" x1="320" x2="320" y1="1" y2="81" stroke="currentColor" stroke-width="1" stroke-dasharray="3 3" hidden/>
      <circle cx="320" cy="${y(total)}" r="3.5" fill="#a74115"/>
    </svg>
    <div class="chart-label"><span>${period==='day'?'По операциям':esc(points[0][0])}</span><output for="plot-range">${esc(last)}</output></div>
    <input type="range" id="plot-range" min="1" max="${points.length}" value="${points.length}" aria-label="Пульс денег: ${heading}, ${periods[period]}"
      aria-valuetext="${esc(pulseDescription(pulse.at(-1)))}" data-levels="${JSON.stringify(values.map(y))}" data-pulse="${esc(JSON.stringify(pulse))}">
    <div class="pulse-tooltip" aria-hidden="true" hidden><b class="pulse-date"></b><span class="pulse-income">Доходы<strong></strong></span><span class="pulse-expense">Расходы<strong></strong></span><span class="pulse-net">${year?'За месяц':'За день'}<strong></strong></span></div>
  </div>`
}
let pulseGesture=null,pulseMeasureContext
function pulseTextInkBottom(node,box){
  // Some embedded rounded faces reserve substantial empty descender space
  // even for figures. If canvas and the DOM agree on font metrics, use the
  // actual glyph descent plus a conservative pixel rather than that blank.
  try{
    pulseMeasureContext??=document.createElement('canvas').getContext('2d')
    if(!pulseMeasureContext)return box.bottom
    const style=getComputedStyle(node.parentElement)
    pulseMeasureContext.font=[style.fontStyle,style.fontWeight,style.fontSize,style.fontFamily].join(' ')
    const metrics=pulseMeasureContext.measureText(node.textContent)
    const desc=metrics.fontBoundingBoxDescent,asc=metrics.fontBoundingBoxAscent,ink=metrics.actualBoundingBoxDescent
    if([desc,asc,ink].every(Number.isFinite)&&Math.abs(box.height-asc-desc)<=2){
      return box.bottom-Math.max(0,desc-Math.max(0,ink)-1)
    }
  }catch{}
  return box.bottom
}
function showFinancePulse(chart,index){
  if(hiddenMoney||!chart?.isConnected||chart.classList.contains('plot-fading'))return
  const range=chart.querySelector('[data-pulse]')
  if(!range)return
  const points=JSON.parse(range.dataset.pulse),levels=JSON.parse(range.dataset.levels)
  const i=Math.max(1,Math.min(points.length-1,Math.round(index))),bucket=points[i]
  if(chart.classList.contains('pulse-active')&&chart.dataset.pulseIndex===String(i))return
  chart.dataset.pulseIndex=String(i)
  range.value=String(i);range.setAttribute('aria-valuetext',pulseDescription(bucket))
  const x=320*i/(points.length-1),dot=chart.querySelector('circle'),guide=chart.querySelector('.pulse-guide')
  dot.setAttribute('cx',x);dot.setAttribute('cy',levels[i])
  guide.setAttribute('x1',x);guide.setAttribute('x2',x);guide.removeAttribute('hidden')
  const tooltip=chart.querySelector('.pulse-tooltip')
  tooltip.querySelector('.pulse-date').textContent=bucket.label
  const figures=tooltip.querySelectorAll('strong')
  figures[0].textContent=rub(bucket.income);figures[1].textContent=rub(bucket.expense);figures[2].textContent=rub(bucket.net)
  tooltip.classList.toggle('pulse-left',x>=160)
  tooltip.classList.add('pulse-band')
  tooltip.hidden=false;chart.classList.add('pulse-active')
  // Prefer the existing whitespace immediately above the plotted SVG. The
  // date/net and both receipt figures form two legible rows, and the guide
  // remains fully exposed. In compact layouts where a comparison percentage
  // occupies this band, fall back to a narrow popover on the opposite side.
  const svgRect=chart.querySelector('svg').getBoundingClientRect(),chartRect=chart.getBoundingClientRect()
  const profit=chart.closest('.balance').querySelector('.profit')
  // Measure actual visible text rather than the strong element's reserved
  // line box: its lower leading is blank even at 120% type scaling.
  const textRects=[],walker=document.createTreeWalker(profit,NodeFilter.SHOW_TEXT)
  while(walker.nextNode()){
    const node=walker.currentNode
    if(!node.textContent.trim()||getComputedStyle(node.parentElement).visibility==='hidden')continue
    const range=document.createRange();range.selectNodeContents(node)
    const box=range.getBoundingClientRect(),clip=node.parentElement?.closest('.digit-frame')?.getBoundingClientRect()
    if(box.width&&box.height)textRects.push(Math.min(pulseTextInkBottom(node,box),clip?.bottom??Infinity))
  }
  const figuresBottom=textRects.length?Math.max(...textRects):Math.max(...[...profit.children].map(e=>e.getBoundingClientRect().bottom))
  const bandTop=svgRect.top-tooltip.offsetHeight-1
  const fits=[...tooltip.querySelectorAll('span,strong,b')].every(e=>e.scrollWidth<=e.clientWidth+1)
  if(fits&&bandTop>=figuresBottom+1){
    tooltip.style.top=bandTop-chartRect.top+'px'
  }else{
    tooltip.classList.remove('pulse-band');tooltip.style.removeProperty('top')
  }
}
function dismissFinancePulse(){
  if(pulseGesture){
    const {chart,id}=pulseGesture
    pulseGesture=null
    if(chart.hasPointerCapture?.(id))try{chart.releasePointerCapture(id)}catch{}
  }
  for(const chart of app.querySelectorAll('.chart.pulse-active')){
    const range=chart.querySelector('[data-pulse]')
    if(!range)continue
    const points=JSON.parse(range.dataset.pulse),levels=JSON.parse(range.dataset.levels),last=points.length-1
    range.value=String(last);range.setAttribute('aria-valuetext',hiddenMoney?'Суммы скрыты':pulseDescription(points[last]))
    const dot=chart.querySelector('circle');dot.setAttribute('cx',320);dot.setAttribute('cy',levels[last])
    chart.querySelector('.pulse-guide').setAttribute('hidden','')
    const tooltip=chart.querySelector('.pulse-tooltip');tooltip.hidden=true;tooltip.classList.remove('pulse-band');tooltip.style.removeProperty('top')
    tooltip.querySelector('.pulse-date').textContent='';tooltip.querySelectorAll('strong').forEach(e=>e.textContent='')
    chart.classList.remove('pulse-active');delete chart.dataset.pulseIndex
  }
}
function pulseIndex(chart,x){
  const svg=chart.querySelector('svg').getBoundingClientRect(),range=chart.querySelector('[data-pulse]')
  return Math.round(Math.max(0,Math.min(1,(x-svg.left)/Math.max(1,svg.width)))*Number(range.max))
}
document.addEventListener('pointerdown',e=>{
  const chart=e.target.closest?.('.chart:has([data-pulse])')
  if(!chart||hiddenMoney){dismissFinancePulse();return}
  if(!e.isPrimary||e.button!==0)return
  pulseGesture={chart,id:e.pointerId,x:e.clientX,y:e.clientY,drag:false}
  if(e.pointerType==='mouse')showFinancePulse(chart,pulseIndex(chart,e.clientX))
},{capture:true,passive:true})
document.addEventListener('pointermove',e=>{
  const g=pulseGesture
  if(!g||e.pointerId!==g.id||hiddenMoney)return
  const dx=Math.abs(e.clientX-g.x),dy=Math.abs(e.clientY-g.y)
  if(!g.drag&&dy>9&&dy>dx){dismissFinancePulse();return}
  if(!g.drag&&dx>6&&dx>dy){
    g.drag=true
    try{g.chart.setPointerCapture(e.pointerId)}catch{}
  }
  if(g.drag)showFinancePulse(g.chart,pulseIndex(g.chart,e.clientX))
},{passive:true})
document.addEventListener('pointerup',e=>{
  const g=pulseGesture
  if(!g||e.pointerId!==g.id)return
  pulseGesture=null
  if(g.chart.hasPointerCapture?.(g.id))try{g.chart.releasePointerCapture(g.id)}catch{}
  if(!hiddenMoney)showFinancePulse(g.chart,pulseIndex(g.chart,e.clientX))
},{passive:true})
document.addEventListener('pointercancel',e=>{if(pulseGesture?.id===e.pointerId)dismissFinancePulse()},{passive:true})
window.addEventListener('blur',dismissFinancePulse)
document.addEventListener('focusin',e=>{if(e.target.matches?.('[data-pulse]'))showFinancePulse(e.target.closest('.chart'),Number(e.target.value))})
document.addEventListener('focusout',e=>{if(e.target.matches?.('[data-pulse]'))dismissFinancePulse()})
document.addEventListener('keydown',e=>{if(e.key==='Escape'&&app.querySelector('.chart.pulse-active'))dismissFinancePulse()})
// Keep these client metrics derived from records, never written to storage.
const clientModes = { all:'Все · по имени', recent:'Недавние', upcoming:'Предстоящие', due:'К оплате' }
let clientMode = 'all', clientQuery = ''
const clientTagKey = value => value.toLocaleLowerCase('ru')
const clientTagClean = value => value.normalize('NFC').trim().replace(/\s+/gu,' ')
const clientTagValid = value => typeof value==='string'&&value.length>=1&&[...value].length<=24&&
  !/[,\p{Cc}\p{Cf}]/u.test(value)&&value===clientTagClean(value)
function clientTagsValid(tags){
  return tags===undefined||Array.isArray(tags)&&tags.length<=5&&tags.every(clientTagValid)&&
    new Set(tags.map(clientTagKey)).size===tags.length
}
function parseClientTags(text){
  const result=[],keys=new Set()
  for(const raw of text.split(',')){
    const tag=clientTagClean(raw)
    if(!tag)continue
    if(!clientTagValid(tag))return null
    const key=clientTagKey(tag)
    if(keys.has(key))continue
    keys.add(key);result.push(tag)
    if(result.length>5)return null
  }
  return result
}
function availableClientModes(){
  const modes={...clientModes},tags=new Map()
  if(db.clients.some(c=>c.favorite===true))modes.favorite='Избранные'
  for(const c of db.clients)for(const tag of c.tags||[])if(!tags.has(clientTagKey(tag)))tags.set(clientTagKey(tag),tag)
  for(const [key,label] of [...tags].sort((a,b)=>a[1].localeCompare(b[1],'ru')))modes['tag:'+key]='Метка: '+label
  return modes
}
function clientHasTag(c,key){return (c.tags||[]).some(tag=>clientTagKey(tag)===key)}
function clientFavoriteMarkup(c){
  return `<button type="button" class="row client-favorite" data-do="clientfavorite:${c.id}" aria-pressed="${c.favorite===true}"><span>${c.favorite?'В избранном':'В избранное'}</span>${icon('star')}</button>`
}
function toggleClientFavorite(id,target){
  const c=find('clients',id)
  if(!c)return
  const next={...c}
  if(c.favorite)delete next.favorite
  else next.favorite=true
  if(!commit({...db,clients:db.clients.map(x=>x.id===id?next:x)},false,next.favorite?'Добавлено в избранное':'Удалено из избранного',{keepSheet:true}))return
  if(target.isConnected){
    target.setAttribute('aria-pressed',String(!!next.favorite))
    target.querySelector('span').textContent=next.favorite?'В избранном':'В избранное'
  }
  render()
}
const clientWhen = (a,b) => a.day.localeCompare(b.day) || a.start - b.start
function futureClientVisit(x, currentDay = today(), minute = now()) {
  return active(x) && x.status !== 'done' && (x.day > currentDay || (x.day === currentDay && x.start >= minute))
}
function clientFacts(history) {
  const visits = history.filter(x => x.type === 'visit')
  const actual = visits.filter(active)
  const currentDay = today(), minute = now()
  const elapsed = x => x.day < currentDay || (x.day === currentDay && end(x) <= minute)
  const past = actual.filter(elapsed)
  const upcoming = actual.filter(x => futureClientVisit(x,currentDay,minute)).sort(clientWhen)
  const completed = actual.filter(x => x.status === 'done').sort((a,b) => clientWhen(b,a))
  const last = past.sort((a,b) => clientWhen(b,a))[0]
  // A future unpaid booking is expected revenue, not client debt.
  const due = sum(actual.filter(x => x.status === 'done' || elapsed(x)), x => Math.max(0,x.amount-paid(x)))
  return { visits, count:actual.length, completed:completed.length, lastDone:completed[0], last,
    next:upcoming[0], upcoming:upcoming.length, paidTotal:sum(visits,paid), due }
}
function clientListMarkup() {
  const grouped = new Map()
  for (const x of db.items) if (x.type === 'visit') {
    if (!grouped.has(x.client)) grouped.set(x.client,[])
    grouped.get(x.client).push(x)
  }
  const list = db.clients.map(c => ({c, facts:clientFacts(grouped.get(c.id)||[])}))
  const nameOrder = (a,b) => a.c.name.localeCompare(b.c.name,'ru')
  const sorted = (clientMode === 'recent' ? list.filter(x => x.facts.last || x.facts.lastDone)
    .sort((a,b) => clientWhen(b.facts.last || b.facts.lastDone,a.facts.last || a.facts.lastDone) || nameOrder(a,b))
    : clientMode === 'upcoming' ? list.filter(x => x.facts.next)
    .sort((a,b) => clientWhen(a.facts.next,b.facts.next) || nameOrder(a,b))
    : clientMode === 'due' ? list.filter(x => x.facts.due).sort((a,b) => b.facts.due-a.facts.due || nameOrder(a,b))
    : clientMode === 'favorite' ? list.filter(x=>x.c.favorite===true).sort(nameOrder)
    : clientMode.startsWith('tag:') ? list.filter(x=>clientHasTag(x.c,clientMode.slice(4))).sort(nameOrder)
    : list.sort(nameOrder))
  return sorted.map(({c,facts}) => {
    const visit = clientMode === 'upcoming' ? facts.next : clientMode === 'recent' ? (facts.last || facts.lastDone) : null
    const extra = visit ? '<small class="client-list-detail">'+esc(pretty(visit.day))+' · '+time(visit.start)+'</small>'
      : clientMode === 'due' ? '<small class="client-list-detail">К оплате · '+rub(facts.due)+'</small>' : ''
    return button('profile:'+c.id, '<span>'+esc(c.name)+(c.favorite?'<span class="client-list-star" aria-label="Избранный клиент">'+icon('star')+'</span>':'')+'<small>'+esc(displayPhone(c.phone))+'</small>'+extra+((c.tags||[]).length?'<small class="client-list-tags">'+esc(c.tags.join(' · '))+'</small>':'')+'</span>'+icon('right'),'row person')
  }).join('')
}
function filterClients(input) {
  if (!input) return
  const term = input.value.toLocaleLowerCase('ru').trim()
  clientQuery = input.value
  const list = new Map(db.clients.map(c => [c.id,c]))
  let count = 0
  for (const el of app.querySelectorAll('#client-list .person')) {
    const c = list.get(el.dataset.do.split(':')[1])
    el.hidden = !c || (term && !c.name.toLocaleLowerCase('ru').includes(term) && !phoneMatch(c.phone,term) && !(c.tags||[]).some(tag=>clientTagKey(tag).includes(term))) ? true : false
    if (!el.hidden) count++
  }
  const empty = app.querySelector('#no-client')
  empty.textContent = term ? 'Клиент не найден'
    : {recent:'Пока нет прошедших записей',upcoming:'Нет предстоящих записей',due:'Нет задолженностей по прошедшим записям',favorite:'Нет избранных клиентов'}[clientMode]
      || (clientMode.startsWith('tag:')?'Нет клиентов с этой меткой':'')
      || 'Добавьте первого клиента или создайте запись в календаре.'
  empty.hidden = count > 0
}
// Read-only attendance and retention analytics by appointment date.
// The chosen insights period is independent from finance and calendar state.
const clientInsightState={date:today(),range:'month',days:30,limit:15}
const clientInsightRanges={day:'День',week:'Неделя',month:'Месяц',year:'Год'}
const clientInsightThresholds={30:'Больше 30 дней',60:'Больше 60 дней',90:'Больше 90 дней'}
function clientInsightBounds(date,range) {
  if(range==='day')return [date,shift(date,1)]
  if(range==='week'){const a=monday(date);return [a,shift(a,7)]}
  const a=range==='year'?date.slice(0,4)+'-01-01':date.slice(0,7)+'-01'
  return [a,moveMonth(a,range==='year'?12:1)]
}
function clientInsightDate(date,range,direction) {
  let next
  if(range==='day'||range==='week')next=shift(date,direction*(range==='week'?7:1))
  else next=moveMonth(date,direction*(range==='year'?12:1))
  if(next.length>10||next>'9999-12-31')return '9999-12-31'
  if(next<'1900-01-01')return '1900-01-01'
  return next
}
function clientInsightPeriodTitle(a,b,range) {
  if(range==='week')return russianDate(a)+' – '+russianDate(b.length>10?'9999-12-31':shift(b,-1))
  const title=pretty(a,{year:'numeric',month:range==='year'?undefined:'long',day:range==='day'?'numeric':undefined})
  return title.charAt(0).toLocaleUpperCase('ru-RU')+title.slice(1)
}
function clientInsightCounts(data,a,b) {
  const status={planned:0,confirmed:0,done:0,cancel:0,missed:0}
  const completed=new Set(),prior=new Set(),known=new Set(data.clients.map(c=>c.id))
  let total=0
  for(const x of data.items) {
    if(x.type!=='visit')continue
    if(x.day<a){
      if(x.status==='done'&&known.has(x.client))prior.add(x.client)
      continue
    }
    if(b.length===10&&x.day>=b)continue
    total++
    // Old records without an explicit status are ordinary planned visits.
    const key=Object.hasOwn(status,x.status)?x.status:'planned'
    status[key]++
    if(key==='done'&&known.has(x.client))completed.add(x.client)
  }
  const returning=[...completed].filter(uid=>prior.has(uid)).length
  return {total,...status,unique:completed.size,new:completed.size-returning,returning}
}
const insightDayNumber=date=>Date.parse(date+'T00:00:00Z')/86400000
function clientRebooking(data,currentDay,minute,threshold) {
  const latest=new Map(),upcoming=new Set()
  const known=new Map(data.clients.map(c=>[c.id,c]))
  for(const x of data.items){
    if(x.type!=='visit'||!known.has(x.client))continue
    if(x.status==='done'&&(x.day<currentDay||x.day===currentDay&&x.start<=minute)){
      const old=latest.get(x.client)
      if(!old||x.day>old.day||x.day===old.day&&x.start>old.start)latest.set(x.client,x)
    }else if((x.status==='planned'||x.status==='confirmed'||x.status===undefined)&&
      (x.day>currentDay||x.day===currentDay&&x.start+x.duration>minute)){
      // A booking that's already ongoing also blocks a new rebooking
      // suggestion. Canceled, missed and past unfinished visits do not.
      upcoming.add(x.client)
    }
  }
  const result=[]
  for(const [uid,last] of latest){
    const ago=insightDayNumber(currentDay)-insightDayNumber(last.day)
    if(ago>threshold&&!upcoming.has(uid))result.push({client:known.get(uid),last,ago})
  }
  return result.sort((a,b)=>b.ago-a.ago||a.client.name.localeCompare(b.client.name,'ru')||a.client.id.localeCompare(b.client.id))
}
function clientInsightMetric(key,label,value) {
  return '<div class="insight-metric" data-insight="'+key+'"><span>'+esc(label)+'</span><b>'+value+'</b></div>'
}
function clientInsightPeriodMarkup(c) {
  return '<h3>Записи за период</h3>'+clientInsightMetric('total','Всего записей',c.total)+
    clientInsightMetric('done','Завершены',c.done)+clientInsightMetric('planned','Запланированы',c.planned)+
    clientInsightMetric('confirmed','Подтверждены',c.confirmed)+clientInsightMetric('cancel','Отменены',c.cancel)+
    clientInsightMetric('missed','Неявки',c.missed)+
    (!c.total?'<p class="insight-empty">В выбранном периоде нет записей.</p>':'')+
    '<h3>Клиенты с завершёнными визитами</h3>'+
    clientInsightMetric('unique','Уникальные клиенты',c.unique)+clientInsightMetric('new','Новые в истории',c.new)+
    clientInsightMetric('returning','Вернувшиеся',c.returning)+
    '<small>Новые — без завершённых визитов до периода. Вернувшиеся — посещали раньше. Каждый клиент учитывается один раз, по дате и статусу записи, не оплаты.</small>'
}
function clientRebookingCount(results) {
  return results.length?plural(results.length,{one:'клиент',few:'клиента',many:'клиентов'})+' без предстоящей записи':'Нет подходящих клиентов'
}
function clientRebookingMarkup(results,limit) {
  return results.slice(0,limit).map(({client,last,ago})=>
    button('profile:'+client.id,
      '<span><b>'+esc(client.name)+'</b><small>Последний завершённый визит: '+esc(pretty(last.day,{day:'numeric',month:'long',year:'numeric'}))+
      ' · '+plural(ago,{one:'день',few:'дня',many:'дней'})+' назад</small></span>'+icon('right'),'row insight-client-row')
  ).join('')+(results.length>limit?button('insightMore','Показать ещё '+Math.min(15,results.length-limit),'secondary'):'')
}
function clientInsightNavState(view) {
  const {date,range}=clientInsightState,[a]=clientInsightBounds(date,range)
  view.querySelector('[data-do=insightPrev]').disabled=clientInsightBounds(clientInsightDate(date,range,-1),range)[0]===a
  view.querySelector('[data-do=insightNext]').disabled=clientInsightBounds(clientInsightDate(date,range,1),range)[0]===a
}
function refreshClientInsightPeriod() {
  const view=sheet.querySelector('.client-insights')
  if(!view)return
  const {date,range}=clientInsightState,[a,b]=clientInsightBounds(date,range),c=clientInsightCounts(db,a,b)
  view.querySelector('.insight-period-title').textContent=clientInsightPeriodTitle(a,b,range)
  clientInsightNavState(view)
  view.querySelector('.insight-period-content').innerHTML=clientInsightPeriodMarkup(c)
}
function refreshClientRebooking() {
  const view=sheet.querySelector('.client-insights')
  if(!view)return
  const {days,limit}=clientInsightState,results=clientRebooking(db,today(),now(),days)
  view.querySelector('.insight-rebooking-count').textContent=clientRebookingCount(results)
  view.querySelector('.insight-rebooking').innerHTML=clientRebookingMarkup(results,limit)
}
function clientInsights() {
  const {date,range,days,limit}=clientInsightState,[a,b]=clientInsightBounds(date,range)
  const counts=clientInsightCounts(db,a,b),results=clientRebooking(db,today(),now(),days)
  // Give the sheet its final content before motion.openSheet measures the
  // natural height; avoid a post-open height jump on long reports.
  show('Статистика клиентов',
    '<div class="client-insights">'+
    select('Период','insightRange',range,clientInsightRanges)+
    '<div class="insight-date-nav">'+iconBtn('left','Предыдущий период','insightPrev')+
    '<b class="insight-period-title" role="status">'+esc(clientInsightPeriodTitle(a,b,range))+'</b>'+iconBtn('right','Следующий период','insightNext')+'</div>'+
    button('insightToday','Текущий период','text-action')+
    '<div class="insight-period-content">'+clientInsightPeriodMarkup(counts)+'</div>'+
    '<div class="insight-rebooking-section"><h3>Кого можно записать снова</h3>'+
    '<small>На сегодня · не зависит от периода. Давно не были и сейчас нет активной записи.</small>'+
    select('С последнего визита','insightDays',String(days),clientInsightThresholds)+
    '<p class="insight-rebooking-count" role="status">'+esc(clientRebookingCount(results))+'</p><div class="insight-rebooking">'+clientRebookingMarkup(results,limit)+'</div></div></div>')
  const view=sheet.querySelector('.client-insights')
  clientInsightNavState(view)
  view.addEventListener('change',e=>{
    if(e.target.name==='insightRange'&&Object.hasOwn(clientInsightRanges,e.target.value)){
      clientInsightState.range=e.target.value
      refreshClientInsightPeriod()
    }else if(e.target.name==='insightDays'&&Object.hasOwn(clientInsightThresholds,e.target.value)){
      clientInsightState.days=Number(e.target.value);clientInsightState.limit=15
      refreshClientRebooking()
    }
  })
}
function clients() {
  const list = db.wait || [],modes=availableClientModes()
  if(!Object.hasOwn(modes,clientMode))clientMode='all'
  return `<section class="panel client-panel"><div class="head"><h1>Клиенты</h1>${iconBtn('plus', 'Новый клиент', 'client')}</div>
 ${button('waitlist', 'Лист ожидания · ' + list.length + icon('right'))}
 ${button('clientInsights', 'Статистика клиентов' + icon('right'))}
 <label class="client-filter-line">Список<select id="client-mode" aria-label="Фильтр клиентов">${Object.entries(modes).map(([key,label])=>`<option value="${esc(key)}" ${clientMode===key?'selected':''}>${esc(label)}</option>`).join('')}</select></label>
 <p id="no-client" hidden role="status"></p><div id="client-list">${clientListMarkup()}</div>
 ${!db.clients.length ? button('client', '＋ Новый клиент', 'secondary') : ''}</section>
 <input id="filter" aria-label="Поиск клиентов" placeholder="${db.clients.some(c=>c.tags?.length)?'Имя, телефон или метка':'Имя или телефон'}" value="${esc(clientQuery)}" enterkeyhint="done" type="search">`
}
function profileVisit(label,x) {
  if (!x) return ''
  return button('edit:'+x.id,
    `<span><small>${label}</small>${esc(pretty(x.day,{day:'numeric',month:'long',year:'numeric'}))} · ${time(x.start)}<small class="client-visit-title">${esc(x.title)}</small></span>${icon('right')}`,
    'row client-visit')
}
function profile(uid) {
  const c = find('clients', uid)
  if (!c) return
  const history = db.items.filter(x => x.client === uid)
  const facts = clientFacts(history)
  const longName = c.name.length > 24
  const tel = nationalPhone(c.phone) ? '+' + phoneKey(c.phone) : ''
  const recent = facts.lastDone || facts.last
  show(
    longName ? 'Клиент' : c.name,
    `${longName ? '<h3 class="profile-name">' + esc(c.name) + '</h3>' : ''}
 ${String(c.phone??'').trim()?'<div class="client-contact">'+(tel?'<a href="tel:'+tel+'">'+esc(displayPhone(c.phone))+'</a>':esc(c.phone))+(tel?button('clientPhone:'+uid,'Скопировать','text-action'):'')+'</div>':''}
 ${c.tags?.length?'<div class="client-profile-tags" aria-label="Метки клиента">'+c.tags.map(tag=>'<span>'+esc(tag)+'</span>').join('')+'</div>':''}
 ${clientFavoriteMarkup(c)}
 ${c.note?'<p class="client-profile-note">'+esc(c.note)+'</p>':''}
 ${button('book:' + uid, '＋ Записать', 'primary')}
 ${history.some(active) ? button('repeat:' + uid, recent?'Повторить последний визит':'Повторить запись', 'secondary') : ''}
 <div class="client-profile-overview">
   ${profileVisit('Следующая запись',facts.next) || '<p class="client-empty-next">Нет предстоящих записей</p>'}
   ${facts.next?button('message:'+facts.next.id,'Скопировать напоминание','text-action'):''}
   ${profileVisit(facts.lastDone?'Последний завершённый визит':'Последняя прошедшая запись',recent)}
   <p class="client-visit-count">Завершено: ${facts.completed} из ${facts.count} · Предстоит: ${facts.upcoming}</p>
   <div class="client-metrics" aria-label="Сводка по клиенту">
     <span><small>Оплачено всего</small><b>${rub(facts.paidTotal)}</b></span>
     <span><small>Долг за визиты</small><b>${rub(facts.due)}</b></span>
   </div>
 </div>
 ${button('wait:' + uid, 'В лист ожидания', 'secondary')}
 ${button('client:' + uid, 'Изменить данные', 'secondary')}
 <h2 class="history-total">История записей</h2>${history.length?rows(history):'<p class="empty">Пока нет записей</p>'}`,
  )
}
function duplicatePhone(value, exclude, original) {
  const digits = nationalPhone(value)
  // Existing duplicate or legacy numbers remain editable without data loss.
  if (!digits || (exclude && digits === nationalPhone(original))) return []
  return db.clients.filter(c => c.id !== exclude && nationalPhone(c.phone) === digits)
}
function bindClientDuplicate(input, warning, exclude, original, booking = false) {
  const inspect = () => {
    const matches = duplicatePhone(input.value,exclude,original)
    warning.hidden = !matches.length || input.disabled
    const signature = warning.hidden ? '' : matches.map(c=>c.id+'|'+c.name).join(',')
    if (warning.dataset.matches !== signature) {
      warning.dataset.matches = signature
      warning.innerHTML = warning.hidden ? '' : '<small>Номер уже зарегистрирован. Выберите существующего клиента.</small>'
        + matches.map(c => button((booking?'existing:':'duplicateProfile:')+c.id,
          '<span>'+esc(c.name)+'</span>'+icon('right'))).join('')
    }
    if (warning.hidden) {
      if (input.dataset.duplicatePhone) input.setCustomValidity(input.dataset.phoneFormatError||'')
      delete input.dataset.duplicatePhone
    } else {
      input.dataset.duplicatePhone = '1'
      input.setCustomValidity(input.dataset.phoneFormatError||'Номер уже зарегистрирован')
    }
    return !matches.length || input.disabled
  }
  input.addEventListener('clientphonechange',inspect)
  input.addEventListener('input',inspect)
  input.addEventListener('change',inspect)
  inspect()
  return inspect
}
function clientForm(id) {
  const c = db.clients.find((x) => x.id === id)
  show(
    c ? 'Данные клиента' : 'Новый клиент',
    `<form>${field('Имя', 'name', c?.name, 'required maxlength="80"')}${field('Телефон', 'phone', c?.phone, 'type="tel"')}<div class="client-duplicate" role="status" hidden></div>${field('Заметка', 'note', c?.note)}${field('Метки', 'tags', c?.tags?.join(', '), 'maxlength="250" placeholder="Через запятую"')}<small class="client-tags-help">До 5 меток, по 24 символа.</small>${submit}</form>${c && ![...db.items, ...(db.wait || [])].some((x) => x.client === id) ? button('removeClient:' + id, 'Удалить клиента', 'danger') : ''}`,
  )
  const form = sheet.querySelector('form')
  const checkDuplicate = bindClientDuplicate(form.elements.phone,form.querySelector('.client-duplicate'),id,c?.phone)
  let saved=false
  form.onsubmit = async (e) => {
    e.preventDefault()
    if(saved)return
    const data = Object.fromEntries(new FormData(e.target))
    if (c && data.phone === displayPhone(c.phone)) data.phone = c.phone
    data.name = data.name.trim()
    if (!data.name) return appAlert('Введите имя')
    if ((e.target.elements.phone.dataset.phoneFormatError||data.phone !== c?.phone) && !validPhone(e.target.elements.phone)) return
    if (!checkDuplicate()) { e.target.elements.phone.reportValidity(); return }
    const tags=parseClientTags(data.tags||'')
    if(!tags)return appAlert('Укажите до 5 разных меток, до 24 символов каждая.')
    delete data.tags
    const next = { ...c,...data, id: id || crypto.randomUUID() }
    if(tags.length)next.tags=tags
    else delete next.tags
    if (commit({ ...db, clients: c?db.clients.map(x=>x.id===id?next:x):[...db.clients,next] })) {saved=true;render()}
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
function amountField(label, n, locked=false) {
  return field(label,'amount',locked?'':n?amountInput(n):'',
    'required inputmode="decimal" '+(locked?'disabled data-money-concealed placeholder="•••"':'placeholder="0"'))
}
const priceField = (n,locked=false) => amountField('Стоимость, ₽',n,locked)
const moneyRevealMarkup = () => '<button type="button" class="row money-reveal" data-money-reveal><span>Показать суммы для редактирования</span>'+icon('eye')+'</button>'
const moneyOfferMarkup = (label,enabled=true) => '<button type="button" class="row money-reveal" data-money-offer '+(enabled?'':'disabled')+'><span>'+esc(label)+'</span>'+icon('eye')+'</button>'
// Actual existing cents are kept only in the saved record/closure. An empty,
// disabled input and split panel have no hidden actual value in HTML or AX.
function existingMoneyState(record) {
  return { locked:!!record&&hiddenMoney, record }
}
function existingMoneyAmount(state, data) {
  return state.locked ? state.record.amount : amountOf(data.amount||'')
}
function existingMoneyAllocation(state, data, amount, pay) {
  if (!state.locked) return paymentAllocation(data,amount,pay)
  const record=state.record
  return record.pay==='split'?{pay:record.pay,split:record.split}:{pay:record.pay}
}
function bindExistingMoney(form,state,lockPayment=false) {
  if(!state.locked)return
  const control=form.querySelector('[data-money-reveal]'),el=form.elements
  control.addEventListener('click',()=>{
    if(!state.locked)return
    state.locked=false
    el.amount.disabled=false
    el.amount.removeAttribute('data-money-concealed')
    el.amount.placeholder='0'
    el.amount.value=amountInput(state.record.amount)
    if(lockPayment){
      el.pay.disabled=false
      if(state.record.pay==='split'){
        el.splitCash.value=amountInput(state.record.split.cash)
        el.splitCard.value=amountInput(state.record.split.card)
      }
      bindSplitPayment(form,()=>amountOf(el.amount.value))
    }
    // Keep the same row geometry; don't reshow numbers globally or mark dirty.
    control.disabled=true
    control.innerHTML='<span>Суммы показаны только здесь</span>'+icon('check')
  })
}
// For a new transaction/visit, let the user type known amounts as usual.
// Only a deliberate tap imports a stored preset/remainder into that new draft.
function bindMoneyOffer(form,initialAmount=0) {
  const control=form.querySelector('[data-money-offer]')
  let offered=initialAmount
  const offer=amount=>{
    offered=amount
    if(control)control.disabled=!offered
  }
  if(control)control.addEventListener('click',()=>{
    if(!offered)return
    const input=form.elements.amount
    input.value=amountInput(offered)
    input.dispatchEvent(new CustomEvent('moneychange',{bubbles:true}))
    dirty=true
  })
  return offer
}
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
// Whole values (paste, autofill, dictation) must be valid, without
// truncation, country substitution or silently discarding non-phone text.
function phoneDraft(value) {
  if (!String(value??'').trim()) return ''
  const part=nationalPhone(value)
  return part?maskPhone(part):null
}
function partialPhoneDigits(value){
  const text=String(value??'')
  if(!text)return ''
  if(text==='+7')return ''
  if(!text.startsWith('+7 ('))return null
  const digits=digitsOf(text).slice(1)
  if(digits.length>10)return null
  const basic=maskPhone(digits)
  const suffix='+7 (___) ___-__-__'
  const slots=[4,5,6,9,10,11,13,14,16,17,18]
  const padded=basic&&basic.length<slots[digits.length]?basic+suffix.slice(basic.length,slots[digits.length]):basic
  return text===basic||text===padded?digits:null
}
function bindPhone(input) {
  input.inputMode = 'tel'
  const mask = '+7 (___) ___-__-__',slots=[4,5,6,9,10,11,13,14,16,17,18]
  input.placeholder = mask
  input.setAttribute('aria-description', '10 цифр после +7')
  const control = document.createElement('span'),hint = document.createElement('span'),error=document.createElement('small')
  control.className = 'phone-control'
  hint.setAttribute('aria-hidden', 'true')
  error.className='phone-format-error';error.hidden=true
  error.id='phone-format-error';error.setAttribute('role','status')
  input.setAttribute('aria-describedby',error.id)
  input.before(control)
  control.append(input, hint)
  control.parentElement.append(error)
  input.value = displayPhone(input.value)
  let accepted=input.value,pendingSelection=null
  function syncMask() {
    const value = input.value
    hint.textContent = !value ? mask : partialPhoneDigits(value)!==null
      ? ' '.repeat(value.length) + mask.slice(value.length) : ''
  }
  syncMask()
  input.addEventListener('change', syncMask)
  function validity(message=''){
    if(message){
      input.dataset.phoneFormatError=message;error.textContent=message;error.hidden=false
      input.setAttribute('aria-invalid','true')
    }else{
      delete input.dataset.phoneFormatError;error.textContent='';error.hidden=true;input.removeAttribute('aria-invalid')
    }
    input.setCustomValidity(message||(input.dataset.duplicatePhone?'Номер уже зарегистрирован':''))
  }
  function reject(selection,message='Номер не принят. Введите 10 цифр после +7.'){
    input.value=accepted;syncMask();validity(message)
    try{input.setSelectionRange(Math.min(accepted.length,selection?.[0]??accepted.length),Math.min(accepted.length,selection?.[1]??accepted.length))}catch{}
  }
  function write(text, count) {
    const end = slots[Math.max(0, digitsOf(text).length - 1)]
    input.value = text && end > text.length ? text + mask.slice(text.length,end) : text
    accepted=input.value
    syncMask()
    const position = Math.min(input.value.length, slots[count] ?? input.value.length)
    input.setSelectionRange(position,position)
    validity()
    dirty = true
    input.dispatchEvent(new CustomEvent('clientphonechange',{bubbles:true}))
  }
  function edit(insert, direction = 0, whole = false, selection=[input.selectionStart,input.selectionEnd]) {
    const text=accepted,[a,b]=selection
    const replaceAll=!text||(a===0&&b===text.length)
    if(whole){
      // A complete pasted number replaces the entire field even with an
      // existing caret. Never append/truncate a complete telephone number.
      const value=phoneDraft(insert)
      if(value===null||!String(insert??'').trim())return reject(selection)
      return write(value,10)
    }
    if(insert&&!/^\d$/.test(insert))return reject(selection)
    if(replaceAll){
      const result=direction?'':insert
      return write(maskPhone(result),result.length)
    }
    const old=partialPhoneDigits(text)
    if(old===null)return reject(selection,'Чтобы заменить сохранённый номер, выделите его целиком и введите российский номер.')
    const index=pos=>Math.max(0,digitsOf(text.slice(0,pos)).length-1)
    let start=index(a),end=index(b)
    if(direction&&a===b){
      if(direction<0)start=Math.max(0,start-1)
      else end=Math.min(old.length,end+1)
    }
    if(insert.length>10-old.length+end-start)return reject(selection,'Номер не изменён: после +7 должно быть ровно 10 цифр.')
    const result=old.slice(0,start)+insert+old.slice(end)
    write(maskPhone(result),start+insert.length)
  }
  input.addEventListener('paste',e=>{
    if(!e.clipboardData)return
    e.preventDefault()
    edit(e.clipboardData.getData('text/plain'),0,true)
  })
  input.addEventListener('beforeinput',e=>{
    if(e.isComposing)return
    pendingSelection=[input.selectionStart,input.selectionEnd]
    if(!e.cancelable)return
    if(e.inputType==='deleteContentBackward'||e.inputType==='deleteContentForward'){
      e.preventDefault();pendingSelection=null;edit('',e.inputType.endsWith('Backward')?-1:1)
    }else if(e.inputType==='insertText'&&e.data!=null){
      e.preventDefault();pendingSelection=null;edit(e.data,0,e.data.length!==1)
    }
  })
  // Some mobile keyboards and autofill bypass cancellable beforeinput.
  // Reuse a captured selection for a single edit; all other changes are
  // whole replacements and must pass the same strict parser as paste.
  input.addEventListener('input',e=>{
    if(e.isComposing)return
    const captured=pendingSelection,selection=captured||[accepted.length,accepted.length]
    pendingSelection=null
    if(captured&&e.inputType==='insertText'&&e.data&&e.data.length===1)return edit(e.data,0,false,selection)
    if(captured&&(e.inputType==='deleteContentBackward'||e.inputType==='deleteContentForward'))return edit('',e.inputType.endsWith('Backward')?-1:1,false,selection)
    // Native one-key input may omit beforeinput or data. Only recover a
    // single-digit change when the previous value was our own mask and the
    // resulting text still has the same country prefix. Entire foreign or
    // oversized values never enter this partial path.
    if(['insertText','deleteContentBackward','deleteContentForward'].includes(e.inputType)&&(!e.data||e.data.length===1)){
      const raw=input.value,old=partialPhoneDigits(accepted)
      if(old!==null){
        const part=!accepted&&/^\d$/.test(raw)?raw:
          /^\+7(?:[\d() -]*)$/.test(raw)?digitsOf(raw).slice(1):raw===''?'':null
        const deleting=e.inputType.startsWith('delete')
        if(part!==null&&part.length<=10&&(deleting?old.length-part.length<=1&&part.length<=old.length:part.length-old.length<=1&&part.length>=old.length)){
          const cursor=Math.max(0,digitsOf(raw.slice(0,input.selectionStart)).length-(raw.startsWith('+7')?1:0))
          return write(maskPhone(part),Math.min(part.length,cursor))
        }
      }
    }
    const value=phoneDraft(input.value)
    if(value===null)return reject(selection)
    write(value,value?10:0)
  })
  input.addEventListener('compositionend',()=>{
    if(input.value===accepted)return
    const value=phoneDraft(input.value)
    if(value===null)return reject([accepted.length,accepted.length])
    write(value,value?10:0)
  })
}
// Clipboard input must be a complete valid number or an ordinary decimal
// fragment; do not silently remove malformed grouping or accept an old value.
const moneyFormatMessage='До 9 цифр и 2 знаков после запятой. Проверьте сумму.'
function moneyPasteValue(raw){
  const value=raw.trim().replace(/[ \u00a0\u202f]*₽$/,'')
  return /^(?:(?:\d{1,9}|\d{1,3}(?:[ \u00a0\u202f]\d{3}){1,2})(?:[.,]\d{1,2})?|[.,]\d{1,2})$/.test(value)?value:null
}
function moneyInputValidity(input,allocation=''){
  input.dataset.moneyAllocationError=allocation
  input.setCustomValidity(input.dataset.moneyFormatError?moneyFormatMessage:allocation)
  if(input.dataset.moneyFormatError||allocation)input.setAttribute('aria-invalid','true')
  else input.removeAttribute('aria-invalid')
}
function moneyFormatError(input,invalid){
  const error=input.parentElement.querySelector('.money-format-error')
  if(invalid)input.dataset.moneyFormatError='1';else delete input.dataset.moneyFormatError
  if(error){error.hidden=!invalid;error.textContent=invalid?moneyFormatMessage:''}
  moneyInputValidity(input,input.dataset.moneyAllocationError||'')
}
function bindMoneyFields(root) {
  for (const input of root.querySelectorAll('input[name=amount],input[name=advance],input[name=splitCash],input[name=splitCard]')) {
    if (input.dataset.moneyBound) continue
    input.dataset.moneyBound = '1'
    const error=document.createElement('small')
    error.className='money-format-error';error.id='money-error-'+input.name;error.hidden=true
    error.setAttribute('aria-live','polite');error.setAttribute('role','status')
    input.parentElement.append(error)
    input.setAttribute('aria-describedby',[input.getAttribute('aria-describedby'),error.id].filter(Boolean).join(' '))
    const clean = value => value.replace(/[ \u00a0\u202f]/g, '').replace('.', ',')
    const group = value => {
      const [whole, fraction] = value.split(',')
      return whole.replace(/\B(?=(\d{3})+(?!\d))/g, '\u202f') + (fraction === undefined ? '' : ',' + fraction)
    }
    const draftValid=value=>/^(?:\d{0,9})(?:,\d{0,2})?$/.test(value)
    function apply(value, index) {
      input.value = group(value)
      const text = input.value
      let pos = 0, count = 0
      while (pos < text.length && count < index) { if (!/\s/.test(text[pos])) count++; pos++ }
      try { input.setSelectionRange(pos, pos) } catch {}
      moneyFormatError(input,false)
      moneyInputValidity(input)
      dirty = true
      input.dispatchEvent(new CustomEvent('moneychange', {bubbles:true}))
    }
    function edit(data, direction) {
      const value = clean(input.value)
      let a = clean(input.value.slice(0, input.selectionStart)).length
      let b = clean(input.value.slice(0, input.selectionEnd)).length
      if (a === b && direction < 0) a = Math.max(0, a - 1)
      if (a === b && direction > 0) b = Math.min(value.length, b + 1)
      // Large insertText can be dictation/keyboard autocomplete; validate
      // its whitespace before it is stripped just as for clipboard input.
      if(/[ \u00a0\u202f₽]/.test(data||'')&&moneyPasteValue(data)===null){
        moneyFormatError(input,true);return false
      }
      let insert = clean(data || '')
      let next = value.slice(0, a) + insert + value.slice(b)
      let position = a + insert.length
      if (next.startsWith(',')) { next = '0'+next; position++ }
      if (!draftValid(next)){moneyFormatError(input,true);return false}
      apply(next, position)
      return true
    }
    input.addEventListener('paste', e => {
      if (!e.clipboardData) return
      e.preventDefault()
      const value=moneyPasteValue(e.clipboardData.getData('text/plain'))
      if(value===null){moneyFormatError(input,true);return}
      edit(value,0)
    })
    input.addEventListener('beforeinput', e => {
      if (!e.cancelable || e.isComposing) return
      if (e.inputType === 'deleteContentBackward' || e.inputType === 'deleteContentForward') {
        e.preventDefault(); edit('', e.inputType.endsWith('Backward') ? -1 : 1)
      } else if (e.inputType === 'insertText' && e.data != null) {
        e.preventDefault(); edit(e.data, 0)
      }
    })
    function fallback(){
      const raw=clean(input.value)
      // Fallback for noncancelable insertion and IME. Invalid raw text is
      // visibly invalid and cannot be submitted until actually corrected.
      if(draftValid(raw)&&(!/[ \u00a0\u202f]/.test(input.value)||moneyPasteValue(input.value)!==null)){
        apply(raw,clean(input.value.slice(0,input.selectionStart)).length)
      }else moneyFormatError(input,true)
    }
    input.addEventListener('input', e => {if(!e.isComposing)fallback()})
    input.addEventListener('compositionend',fallback)
    input.value = group(clean(input.value))
  }
}
function validPhone(input) {
  if(input.dataset.phoneFormatError){input.reportValidity();return false}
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
const lastVisit = uid => {
  const list = db.items.filter(x => x.client === uid && active(x) && x.type === 'visit')
  const facts = clientFacts(list)
  return facts.lastDone || facts.last || facts.next || list.sort((a,b)=>clientWhen(b,a))[0]
}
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
// Optional service catalog categorization; never rewrites old visits or prices.
const catalogCategory=value=>String(value??'').trim().replace(/\s+/g,' ')
const catalogFold=value=>String(value??'').toLocaleLowerCase('ru').replace(/ё/g,'е')
const catalogCategoryValid=value=>value===undefined||typeof value==='string'&&value.length>0&&value.length<=40&&catalogCategory(value)===value&&!/[\u0000-\u001f\u007f]/.test(value)
function catalogCategories(list){
  const categories=new Map()
  for(const x of list)if(x.category&&!categories.has(catalogFold(x.category)))categories.set(catalogFold(x.category),x.category)
  return [...categories.entries()].sort((a,b)=>a[1].localeCompare(b[1],'ru'))
}
function catalogFilter(list,query='',category='all',order='original',keys=[]){
  const term=catalogFold(query.trim())
  let filtered=list.filter(x=>(!term||catalogFold(x.title).includes(term))&&
    (category==='all'||category==='none'&&!x.category||/^c\d+$/.test(category)&&catalogFold(x.category)===keys[Number(category.slice(1))]?.[0]))
  if(order==='name')filtered=filtered.map((x,i)=>({x,i})).sort((a,b)=>a.x.title.localeCompare(b.x.title,'ru')||a.i-b.i).map(y=>y.x)
  return filtered
}
function serviceRows(list){
  const names=new Map(catalogCategories(db.services||[]))
  return list.map(x=>button('service:'+x.id,
    '<span class="catalog-service-name"><b>'+esc(x.title)+'</b><small>'+x.duration+' мин'+(x.category?' · '+esc(names.get(catalogFold(x.category))||x.category):'')+'</small></span><span class="catalog-service-price">'+rub(x.amount)+'</span>',
    'row catalog-service-row')).join('')
}
function services() {
  const list=db.services||[],keys=catalogCategories(list),hasCategories=keys.length>0
  const controls=list.length?
    '<div class="catalog-controls"><input type="search" name="catalogQuery" class="catalog-query" placeholder="Поиск услуг" aria-label="Поиск услуг" autocomplete="off">'+
    '<div class="pair">'+(hasCategories?'<label>Категория<select name="catalogCategory" aria-label="Категория услуг"><option value="all">Все категории</option>'+keys.map((k,i)=>'<option value="c'+i+'">'+esc(k[1])+'</option>').join('')+(list.some(x=>!x.category)?'<option value="none">Без категории</option>':'')+'</select></label>':'')+
    '<label>Порядок<select name="catalogOrder" aria-label="Порядок услуг"><option value="original">Как добавлены</option><option value="name">По названию</option></select></label></div></div>':''
  sheet.style.removeProperty('--catalog-floor')
  show('Услуги',button('service','＋ Добавить услугу','primary')+controls+
    '<div id="catalog-results">'+(list.length?serviceRows(list):'<p class="empty">Пока нет услуг. Добавьте первую.</p>')+'</div>')
  const ui=sheet.querySelector('.catalog-controls')
  if(!ui)return
  // A search filters only the results. Keep the initial control position so
  // short results never pull the focused input or header down.
  sheet.style.setProperty('--catalog-floor',sheet.offsetHeight+'px')
  const query=ui.querySelector('[name=catalogQuery]'),category=ui.querySelector('[name=catalogCategory]'),order=ui.querySelector('[name=catalogOrder]'),results=sheet.querySelector('#catalog-results')
  const refresh=()=>{
    const visible=catalogFilter(list,query.value,category?.value||'all',order.value,keys)
    results.innerHTML=visible.length?serviceRows(visible):'<p class="empty">Услуги не найдены.</p><button type="button" class="secondary" data-catalog-reset>Сбросить поиск</button>'
  }
  const reset=()=>{query.value='';if(category)category.value='all';order.value='original';refresh()}
  query.addEventListener('input',refresh);order.addEventListener('change',refresh);category?.addEventListener('change',refresh)
  results.addEventListener('click',e=>{if(e.target.closest('[data-catalog-reset]'))reset()})
}
function service(x) {
  const money=existingMoneyState(x)
  const categories=catalogCategories(db.services||[])
  simpleForm('Услуга',
    field('Название','title',x?.title,'required maxlength="100"')+
    field('Категория (необязательно)','serviceCategory',x?.category,'maxlength="40" autocomplete="off" list="service-catalog-categories"')+
    '<datalist id="service-catalog-categories">'+categories.map(([,name])=>'<option value="'+esc(name)+'"></option>').join('')+'</datalist>'+
    pair(durationField(x?.duration||60),priceField(x?.amount,money.locked))+(money.locked?moneyRevealMarkup():''),
    d=>{
      const amount=existingMoneyAmount(money,d),title=d.title.trim(),duration=+d.duration,category=catalogCategory(d.serviceCategory)
      if(!amount||!title||title.length>100||!Number.isInteger(duration)||duration<15||duration>1440||category&&!catalogCategoryValid(category))return appAlert('Проверьте название, стоимость, длительность и категорию.')
      const list=db.services||[],match=categories.find(k=>k[0]===catalogFold(category)),next={id:x?.id||id(),title,duration,amount}
      if(category)next.category=match?.[1]||category
      // Keep the original order/identity when an existing service is edited.
      if(x&&!list.some(v=>v.id===x.id))return appAlert('Услуга больше не найдена.')
      if(commit({...db,services:x?list.map(v=>v.id===x.id?next:v):[...list,next]}))render()
    }, removeButton('services',x))
  bindExistingMoney(sheet.querySelector('form'),money)
}
// Local consumables. Quantities are integer thousandths of the chosen unit;
// arithmetic never accumulates floating-point drift, and no money is stored.
const inventoryUnits={piece:'шт.',pack:'упак.',pair:'пара',ml:'мл',l:'л',g:'г',kg:'кг',m:'м'}
const inventoryLimit=999999999
const inventoryMaxItems=1000
const inventoryHistoryPerItem=100,inventoryHistoryLimit=5000
const inventoryHistoryKinds={initial:'Начальный остаток',receive:'Пополнение',use:'Использование',adjust:'Уточнение остатка',edit:'Изменение'}
const inventoryQuantityValid=n=>Number.isSafeInteger(n)&&n>=0&&n<=inventoryLimit
function inventoryQuantity(value){
  const raw=String(value??'').trim()
  if(!/^\d{1,6}(?:[.,]\d{1,3})?$/.test(raw))return null
  const [whole,fraction='']=raw.replace('.',',').split(',')
  const n=Number(whole)*1000+Number(fraction.padEnd(3,'0'))
  return inventoryQuantityValid(n)?n:null
}
const inventoryQuantityInput=n=>String(n/1000).replace('.',',')
const inventoryQuantityFormat=n=>new Intl.NumberFormat('ru-RU',{maximumFractionDigits:3}).format(n/1000)
const inventoryName=x=>String(x??'').trim().replace(/\s+/g,' ')
function validInventoryMovement(m){
  if(!m||typeof m!=='object'||Array.isArray(m)||typeof m.kind!=='string'||!Object.hasOwn(inventoryHistoryKinds,m.kind)||
    typeof m.at!=='string'||!/^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d\.\d{3}Z$/.test(m.at)||
    !Number.isFinite(Date.parse(m.at))||new Date(m.at).toISOString()!==m.at||
    typeof m.unit!=='string'||!Object.hasOwn(inventoryUnits,m.unit)||!inventoryQuantityValid(m.after))return false
  if(m.kind==='initial')return m.before===null&&m.beforeUnit===null
  if(!inventoryQuantityValid(m.before)||typeof m.beforeUnit!=='string'||!Object.hasOwn(inventoryUnits,m.beforeUnit))return false
  if(m.kind==='receive')return m.beforeUnit===m.unit&&m.after>m.before
  if(m.kind==='use')return m.beforeUnit===m.unit&&m.after<m.before
  if(m.kind==='adjust')return m.beforeUnit===m.unit&&m.after!==m.before
  return m.beforeUnit!==m.unit||m.after!==m.before
}
function validInventoryHistory(x){
  if(x.history===undefined)return true
  if(!Array.isArray(x.history)||x.history.length>inventoryHistoryPerItem||!x.history.every(validInventoryMovement))return false
  for(let i=1;i<x.history.length;i++){
    const prior=x.history[i-1],entry=x.history[i]
    if(entry.kind==='initial'||entry.before!==prior.after||entry.beforeUnit!==prior.unit)return false
  }
  const last=x.history.at(-1)
  return !last||(last.after===x.quantity&&last.unit===x.unit)
}
const validInventoryItem=x=>x&&typeof x.name==='string'&&inventoryName(x.name).length>0&&x.name.length<=80&&
  typeof x.unit==='string'&&Object.hasOwn(inventoryUnits,x.unit)&&inventoryQuantityValid(x.quantity)&&inventoryQuantityValid(x.low)&&validInventoryHistory(x)
function recordInventoryMovement(previous,next,kind){
  const entry={at:new Date().toISOString(),kind,before:previous?.quantity??null,beforeUnit:previous?.unit??null,after:next.quantity,unit:next.unit}
  return {...next,history:[...(previous?.history||[]),entry].slice(-inventoryHistoryPerItem)}
}
// Trim only the oldest prefix of a journal, preserving the chain even if
// the device clock changes. Never mutate the prior Undo snapshot.
function boundInventoryHistory(items){
  let result=items.map(x=>x.history?.length>inventoryHistoryPerItem?{...x,history:x.history.slice(-inventoryHistoryPerItem)}:x)
  let total=result.reduce((n,x)=>n+(x.history?.length||0),0)
  while(total>inventoryHistoryLimit){
    let oldest=-1
    for(let i=0;i<result.length;i++){
      const first=result[i].history?.[0]
      if(first&&(oldest<0||first.at<result[oldest].history[0].at))oldest=i
    }
    if(oldest<0)break
    result[oldest]={...result[oldest],history:result[oldest].history.slice(1)}
    total--
  }
  return result
}
const inventoryMovementAmount=(n,unit)=>inventoryQuantityFormat(n)+' '+inventoryUnits[unit]
function inventoryMovementRows(history){
  return [...history].reverse().map(m=>{
    const date=new Intl.DateTimeFormat('ru-RU',{day:'numeric',month:'short',year:'numeric',hour:'2-digit',minute:'2-digit',hour12:false}).format(new Date(m.at))
    const after=inventoryMovementAmount(m.after,m.unit)
    const transition=m.before===null?'<span class="inventory-quantity">'+esc(after)+'</span>':
      '<span class="inventory-quantity">'+esc(inventoryMovementAmount(m.before,m.beforeUnit))+'</span><span class="inventory-quantity">→ '+esc(after)+'</span>'
    return `<div class="inventory-movement"><span><b>${inventoryHistoryKinds[m.kind]}</b><small>${esc(date)}</small></span><span class="inventory-movement-amount">${transition}</span></div>`
  }).join('')
}
function inventoryHistorySection(x){
  const history=x.history||[]
  return `<details class="inventory-history"><summary>История движений${history.length?' · '+history.length:''}</summary>`+
    (history.length?inventoryMovementRows(history.slice(-12)):'<p class="empty">Новых движений пока нет.</p>')+
    (history.length>12?button('inventoryjournal:'+x.id,'Все движения'+icon('right')):'')+'</details>'
}
function inventoryJournal(uid){
  const x=find('inventory',uid)
  if(!x)return inventoryList()
  show('История движений',`<p><b>${esc(x.name)}</b></p>`+
    (x.history?.length?inventoryMovementRows(x.history):'<p class="empty">Новых движений пока нет.</p>')+
    button('inventoryitem:'+uid,'К расходнику','secondary'))
}
// An inventory form accepts only one save while a confirmation or commit is
// pending. A second submit cannot apply another stock movement.
function inventorySimpleForm(title,body,save,extra=''){
  show(title,'<form class="inventory-form">'+body+submit+'</form>'+extra)
  const form=sheet.querySelector('.inventory-form'),buttonEl=form.querySelector('button.primary')
  let submitting=false
  form.onsubmit=async e=>{
    e.preventDefault()
    if(submitting||!sheet.open||!form.isConnected)return
    submitting=true;buttonEl.disabled=true
    try{await save(Object.fromEntries(new FormData(form)),form)}
    finally{if(form.isConnected&&sheet.open){submitting=false;buttonEl.disabled=false}}
  }
}
const inventoryItems=()=>Array.isArray(db.inventory)?db.inventory:[]
const inventoryLow=x=>x.quantity<=x.low
const inventoryAmount=(x,n=x.quantity)=>inventoryQuantityFormat(n)+' '+inventoryUnits[x.unit]
const inventoryCount=n=>plural(n,{one:'позиция',few:'позиции',many:'позиций'})
function inventoryCommit(items,message){
  const next={...db}
  if(items.length)next.inventory=boundInventoryHistory(items)
  else delete next.inventory
  const pos=app.querySelector('.scroller,.panel')?.scrollTop
  if(!commit(next,false,message))return false
  render(pos)
  return true
}
function inventoryRow(x){
  const low=inventoryLow(x)
  return button('inventoryitem:'+x.id,`<span class="inventory-name"><b>${esc(x.name)}</b><small>Минимум ${esc(inventoryAmount(x,x.low))}</small></span><span class="inventory-count ${low?'inventory-low':''}">${esc(inventoryAmount(x))}${icon('right')}</span>`,'row inventory-row')
}
// A shopping draft covers only actual deficits, not items exactly at the
// configured minimum. Inventory uses integer thousandths, avoiding rounding.
function inventoryShoppingText(items){
  const deficits=items.filter(x=>x.quantity<x.low).sort((a,b)=>a.name.localeCompare(b.name,'ru')||a.unit.localeCompare(b.unit))
  return deficits.length?'Список покупок · до минимального остатка\n'+deficits.map(x=>'• '+inventoryName(x.name)+' — '+inventoryAmount(x,x.low-x.quantity)).join('\n'):''
}
function inventoryShoppingSnapshotCurrent(){
  try{return localStorage.getItem(storageKey)===snapshot}catch{return false}
}
function inventoryShopping(){
  if(!inventoryShoppingSnapshotCurrent())return appAlert('Данные могли измениться в другой вкладке. Обновите страницу перед составлением списка.')
  const draft=inventoryShoppingText(inventoryItems())
  if(!draft)return inventoryList()
  show('Список покупок',
    '<p class="inventory-shopping-intro">Количество рассчитано до минимального остатка. Расходники на уровне минимума не включены.</p>'+
    '<textarea class="client-draft inventory-shopping-draft" rows="7" readonly aria-label="Список покупок">'+esc(draft)+'</textarea>'+
    button('inventoryshoppingcopy','Скопировать','primary')+
    '<p class="client-copy-help" role="status">Текст можно скопировать и отправить самостоятельно. Остатки не изменятся.</p>'+
    button('inventory','К расходникам','secondary'))
}
function inventoryShoppingInvalidate(preview){
  preview.value=''
  const copy=sheet.querySelector('[data-do="inventoryshoppingcopy"]'),help=sheet.querySelector('.client-copy-help')
  if(copy)copy.disabled=true
  if(help)help.textContent='Данные изменились в другой вкладке. Обновите страницу перед составлением списка.'
}
window.addEventListener('storage',e=>{
  if(e.key!==storageKey&&e.key!==null)return
  const preview=sheet.open&&sheet.querySelector('.inventory-shopping-draft')
  if(preview&&!inventoryShoppingSnapshotCurrent())inventoryShoppingInvalidate(preview)
})
async function inventoryShoppingCopy(){
  const preview=sheet.querySelector('.inventory-shopping-draft')
  if(!preview)return
  if(!inventoryShoppingSnapshotCurrent())return inventoryShoppingInvalidate(preview)
  const latest=inventoryShoppingText(inventoryItems())
  if(latest!==preview.value){
    if(!latest){inventoryList();toast('Недостающих расходников больше нет.');return}
    inventoryShopping()
    const help=sheet.querySelector('.client-copy-help')
    if(help)help.textContent='Остатки изменились. Проверьте обновлённый список перед копированием.'
    return
  }
  try{
    if(!navigator.clipboard?.writeText)throw Error('Clipboard unavailable')
    await navigator.clipboard.writeText(latest)
    if(preview.isConnected){
      if(!inventoryShoppingSnapshotCurrent())return inventoryShoppingInvalidate(preview)
      const help=sheet.querySelector('.client-copy-help')
      if(help)help.textContent='Список скопирован. Остатки не изменены.'
    }
  }catch{
    if(!preview.isConnected)return
    if(!inventoryShoppingSnapshotCurrent())return inventoryShoppingInvalidate(preview)
    preview.focus({preventScroll:true});preview.select()
    const help=sheet.querySelector('.client-copy-help')
    if(help)help.textContent='Текст выделен. Выберите «Скопировать» в меню.'
  }
}
function inventoryList(){
  const items=[...inventoryItems()].sort((a,b)=>a.name.localeCompare(b.name,'ru'))
  const low=items.filter(inventoryLow),normal=items.filter(x=>!inventoryLow(x))
  const content=items.length?
    `<p class="inventory-summary">${inventoryCount(items.length)}</p>`+
    (low.length?'<h3 class="inventory-section">Заканчиваются · '+low.length+'</h3>'+
      (low.some(x=>x.quantity<x.low)?button('inventoryshopping','Составить список покупок','text-action inventory-shopping-action'):'')+
      low.map(inventoryRow).join(''):'')+
    (normal.length?'<h3 class="inventory-section">В наличии</h3>'+normal.map(inventoryRow).join(''):''):
    '<p class="empty">Пока нет расходников. Добавьте то, что используете в работе.</p>'
  show('Расходники',button('inventoryedit','＋ Добавить расходник','primary')+content)
}
function inventoryDetail(uid){
  const x=find('inventory',uid)
  if(!x)return inventoryList()
  show('Расходник',`<div class="inventory-detail"><h3>${esc(x.name)}</h3><strong>${esc(inventoryAmount(x))}</strong><p class="${inventoryLow(x)?'inventory-low':''}">${x.quantity<x.low?'Ниже минимума · ':x.quantity===x.low?'Достигнут минимум · ':'Минимум: '}${esc(inventoryAmount(x,x.low))}</p></div>`+
    '<div class="pair inventory-peer-actions">'+button('inventorychange:'+uid+':receive','＋ Пополнить','primary')+button('inventorychange:'+uid+':use','− Использовать','secondary')+'</div>'+
    button('inventorychange:'+uid+':adjust','Уточнить остаток'+icon('right'))+
    button('inventoryedit:'+uid,'Изменить сведения'+icon('right'))+
    inventoryHistorySection(x)+
    button('inventorydelete:'+uid,'Удалить расходник','danger')+
    button('inventory','К расходникам','secondary'))
}
function inventoryForm(x){
  if(!x&&inventoryItems().length>=inventoryMaxItems)return appAlert('Достигнут предел: 1000 расходников.')
  inventorySimpleForm(x?'Изменить расходник':'Новый расходник',
    field('Название','inventoryName',x?.name,'required maxlength="80" autocomplete="off"')+
    select('Единица измерения','inventoryUnit',x?.unit||'piece',inventoryUnits)+
    pair(field('Остаток','inventoryQuantity',inventoryQuantityInput(x?.quantity??0),'inputmode="decimal" required maxlength="10"'),
         field('Минимум','inventoryLow',inventoryQuantityInput(x?.low??0),'inputmode="decimal" required maxlength="10"'))+
    '<p class="inventory-hint">Количество в выбранной единице. Допустимо до трёх знаков после запятой.</p>',
    async d=>{
      const name=inventoryName(d.inventoryName),quantity=inventoryQuantity(d.inventoryQuantity),low=inventoryQuantity(d.inventoryLow),unit=d.inventoryUnit
      if(!name||name.length>80||!Object.hasOwn(inventoryUnits,unit)||quantity===null||low===null)return appAlert('Проверьте название и количество. Допустимо от 0 до 999 999,999.')
      if(inventoryItems().some(i=>i.id!==x?.id&&i.unit===unit&&inventoryName(i.name).toLocaleLowerCase('ru')===name.toLocaleLowerCase('ru')))return appAlert('Расходник с таким названием и единицей уже есть.')
      if(x&&x.unit!==unit&&x.quantity>0&&!await appConfirm('Единица измерения изменится без автоматического пересчёта. Новый остаток: '+inventoryQuantityFormat(quantity)+' '+inventoryUnits[unit]+'. Сохранить?'))return
      if(x&&!find('inventory',x.id))return appAlert('Расходник больше не найден.')
      if(x&&x.name===name&&x.unit===unit&&x.quantity===quantity&&x.low===low){dirty=false;motion.closeSheet();return}
      let next={...(x||{}),id:x?.id||id(),name,unit,quantity,low}
      if(!x)next=recordInventoryMovement(null,next,'initial')
      else if(x.quantity!==quantity||x.unit!==unit)next=recordInventoryMovement(x,next,'edit')
      inventoryCommit([...inventoryItems().filter(i=>i.id!==next.id),next],x?'Расходник изменён':'Расходник добавлен')
    },button(x?'inventoryitem:'+x.id:'inventory','Назад','secondary'))
}
function inventoryChange(uid,operation){
  const x=find('inventory',uid),modes={receive:'Пополнить',use:'Использовать',adjust:'Уточнить остаток'}
  if(!x||!Object.hasOwn(modes,operation))return inventoryList()
  const label=operation==='adjust'?'Фактический остаток':'Количество'
  inventorySimpleForm(modes[operation],
    `<div class="inventory-detail inventory-compact"><h3>${esc(x.name)}</h3><p>Сейчас: ${esc(inventoryAmount(x))}</p></div>`+
    field(label+', '+inventoryUnits[x.unit],'stockChange',operation==='adjust'?inventoryQuantityInput(x.quantity):'','inputmode="decimal" required maxlength="10"')+
    '<p class="inventory-hint">До трёх знаков после запятой.</p>',
    d=>{
      const current=find('inventory',uid),n=inventoryQuantity(d.stockChange)
      if(!current||n===null||(operation!=='adjust'&&n===0))return appAlert('Введите корректное количество'+(operation==='adjust'?'.':' больше нуля.'))
      const quantity=operation==='receive'?current.quantity+n:operation==='use'?current.quantity-n:n
      if(quantity<0)return appAlert('Нельзя использовать больше, чем есть в наличии.')
      if(!inventoryQuantityValid(quantity))return appAlert('Максимальный остаток: 999 999,999.')
      if(quantity===current.quantity){dirty=false;motion.closeSheet();return}
      const next=recordInventoryMovement(current,{...current,quantity},operation)
      inventoryCommit(inventoryItems().map(i=>i.id===uid?next:i),operation==='receive'?'Остаток пополнен':operation==='use'?'Расход учтён':'Остаток уточнён')
    },button('inventoryitem:'+uid,'Назад','secondary'))
}
async function inventoryDelete(uid){
  const x=find('inventory',uid)
  if(!x)return inventoryList()
  if(!await appConfirm('Удалить расходник «'+x.name+'» из списка?','Удалить',true))return
  inventoryCommit(inventoryItems().filter(i=>i.id!==uid),'Расходник удалён')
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
  let finishing=false
  function finalize(save){
    if(finishing)return
    finishing=true
    timers.forEach(clearTimeout);wheelElements.forEach(w=>{w.onscroll=w.onkeydown=null})
    if(save){
      wheelElements.forEach((wheel,i)=>update(i,Math.round(wheel.scrollTop/44)))
      input.value=pad(selected[0])+':'+pad(selected[1]);input.dispatchEvent(new Event('input',{bubbles:true}));input.dispatchEvent(new Event('change',{bubbles:true}));if(!input.closest('.window-search'))dirty=true
    }
    timeDialog.oncancel=timeDialog.onclick=null
    closeDialogAnimated(timeDialog,()=>{if(trigger.isConnected)trigger.focus({preventScroll:true})})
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
    button('workexceptions','Исключения по датам','secondary'),
  )
}
// Individual-day settings are stored separately from the recurring workweek.
const shiftDescription=hours=>hours[1]>hours[0]?time(hours[0])+' – '+(hours[1]===1440?'00:00':time(hours[1])):'Выходной'
function workExceptions(){
  const records=Object.entries(db.workExceptions||{}).filter(([d,v])=>scheduleDateValid(d)&&validWorkException(v)).sort(([a],[b])=>a.localeCompare(b))
  show('График по датам',
    '<p>Настройте выходной или особые часы на отдельную дату. Обычная рабочая неделя не изменится.</p>'+
    button('workexception:'+day,'＋ Настроить день','primary')+
    (records.length?records.map(([d,hours])=>button('workexception:'+d,`<span><b>${esc(pretty(d,{weekday:'long',day:'numeric',month:'long',year:'numeric'}))}</b><small>${esc(shiftDescription(hours))}</small></span>${icon('right')}`,'row work-exception-row')).join(''):'<p class="empty">Исключений пока нет.</p>')+
    button('hours','К рабочей неделе','secondary'))
}
function workExceptionForm(d=day){
  if(!scheduleDateValid(d))d=day
  const override=workException(d),baseline=weeklyWork(d)
  const mode=override?(override[1]?'custom':'closed'):'weekly'
  const initial=override&&override[1]?override:baseline[1]>baseline[0]?baseline:[540,1200]
  show('График на этот день',
    `<form class="work-exception-form">${dateField(d)}
     <p class="work-exception-baseline"><b>По рабочей неделе</b><span>${esc(shiftDescription(baseline))}</span></p>
     ${select('График','exceptionMode',mode,{weekly:'Обычный график',closed:'Выходной',custom:'Особые часы'})}
     <div class="pair work-exception-times"><label>Начало${clockField('Начало смены','exceptionStart',initial[0])}</label><label>Конец${clockField('Конец смены','exceptionEnd',initial[1]%1440)}</label></div>
     <p class="work-exception-hint">Для конца смены в полночь выберите 00:00.</p>
     <p class="work-exception-warning" role="status" aria-live="polite"></p>
     <div class="save"><button class="primary">Сохранить график</button></div></form>`+
     button('workexceptions','Все исключения','secondary'))
  const form=sheet.querySelector('.work-exception-form'),el=form.elements,warning=form.querySelector('.work-exception-warning')
  const fields=form.querySelector('.work-exception-times'),hint=form.querySelector('.work-exception-hint'),save=form.querySelector('.save button')
  let edited=false
  const proposed=()=>{
    if(el.exceptionMode.value==='weekly')return baseline
    if(el.exceptionMode.value==='closed')return [0,0]
    if(!el.exceptionStart.value||!el.exceptionEnd.value)return null
    const hours=[minutes(el.exceptionStart.value),minutes(el.exceptionEnd.value)||1440]
    return validWorkException(hours)?hours:null
  }
  const outsideCount=hours=>hours?events(d).filter(x=>x.type==='visit'&&(hours[1]<=hours[0]||x.start<hours[0]||end(x)>hours[1])).length:0
  const outsideMessage=n=>visitCount(n)+' вне смены. '+(n===1?'Запись останется':'Записи останутся')+' в календаре без изменений.'
  function update(){
    const custom=el.exceptionMode.value==='custom'
    fields.hidden=hint.hidden=!custom
    fields.querySelectorAll('input,button').forEach(x=>x.disabled=!custom)
    const hours=proposed(),n=outsideCount(hours)
    warning.textContent=!hours?'Конец смены должен быть позже начала.':n?outsideMessage(n):''
    warning.hidden=!warning.textContent
    save.textContent=el.exceptionMode.value==='weekly'&&override?'Вернуть обычный график':'Сохранить график'
    save.disabled=!hours
  }
  form.addEventListener('input',e=>{if(e.target!==el.day){edited=true;update()}})
  form.addEventListener('change',e=>{if(e.target!==el.day){edited=true;update()}})
  el.day.onchange=async()=>{
    const next=el.day.value
    if(!scheduleDateValid(next)||(edited&&!await appConfirm('Перейти к другой дате без сохранения?'))){
      el.day.value=d;syncDate({target:el.day});dirty=edited;return
    }
    workExceptionForm(next)
  }
  form.onsubmit=async e=>{
    e.preventDefault()
    const hours=proposed()
    if(!hours||!scheduleDateValid(d))return update()
    const regular=el.exceptionMode.value==='weekly'
    const same=regular?!override:override&&override[0]===hours[0]&&override[1]===hours[1]
    if(same){dirty=false;motion.closeSheet();return}
    const n=outsideCount(hours)
    if(n&&!await appConfirm(outsideMessage(n)+' Сохранить график?',regular?'Вернуть график':'Сохранить график'))return
    const next={...db,workExceptions:{...(db.workExceptions||{})}}
    if(regular)delete next.workExceptions[d]
    else next.workExceptions[d]=hours
    if(!Object.keys(next.workExceptions).length)delete next.workExceptions
    const pos=app.querySelector('.scroller,.panel')?.scrollTop
    if(commit(next,false,regular?'Обычный график восстановлен':'График на день сохранён'))render(pos)
  }
  update()
}
// Scheduling productivity: summaries use the union of appointments and
// breaks inside working hours, so overlapping records cannot double-count.
const scheduleDateValid=d=>typeof d==='string'&&/^\d{4}-\d\d-\d\d$/.test(d)&&d>='1900-01-01'&&d<='9999-12-31'&&dateKey(asDate(d))===d
const scheduleDuration=n=>durationText(n)||'0 мин'
const visitCount=n=>plural(n,{one:'запись',few:'записи',many:'записей'})
function scheduleDaySummary(d){
  const [start,finish]=work(d),list=events(d)
  const visits=list.filter(x=>x.type==='visit')
  let occupied=0,cursor=start
  for(const x of list){
    const a=Math.max(start,x.start),b=Math.min(finish,end(x))
    if(b<=a)continue
    occupied+=Math.max(0,b-Math.max(cursor,a))
    cursor=Math.max(cursor,b)
  }
  return {d,visits:visits.length,visitMinutes:sum(visits,x=>x.duration),occupied,free:Math.max(0,finish-start-occupied),closed:finish<=start}
}
function weekOverview(anchor=day){
  if(!scheduleDateValid(anchor))anchor=day
  const start=monday(anchor),dates=Array.from({length:7},(_,i)=>shift(start,i)).filter(scheduleDateValid)
  if(!dates.length)return
  const records=dates.map(scheduleDaySummary),previous=shift(start,-7),next=shift(start,7)
  const total=sum(records,x=>x.visits),booked=sum(records,x=>x.visitMinutes),busy=sum(records,x=>x.occupied),free=sum(records,x=>x.free)
  const range=pretty(dates[0])+' – '+pretty(dates.at(-1),{day:'numeric',month:'short',year:'numeric'})
  const navButton=(d,label,direction)=>scheduleDateValid(d)?iconBtn(direction,label,'weekoverview:'+d):
    `<button type="button" class="icon" aria-label="${label}" disabled>${icon(direction)}</button>`
  show('Обзор недели',
    `<div class="datebar schedule-week-nav">${navButton(previous,'Предыдущая неделя','left')}<b class="month">${esc(range)}</b>${navButton(next,'Следующая неделя','right')}</div>
     <div class="schedule-week-summary"><b>${visitCount(total)} · ${scheduleDuration(booked)}</b><span>Занято ${scheduleDuration(busy)} · свободно ${scheduleDuration(free)}</span></div>
     <p>Свободное время в пределах рабочей смены, с учётом перерывов.</p>`+
     records.map(x=>{
       const label=pretty(x.d,{weekday:'long',day:'numeric',month:'long'})
       const detail=(x.closed?'Выходной':`занято ${scheduleDuration(x.occupied)} · свободно ${scheduleDuration(x.free)}`)+(workException(x.d)?' · особый график':'')
       const info=visitCount(x.visits)+(x.visits?' · '+scheduleDuration(x.visitMinutes):'')
       return button('weekopen:'+x.d,`<span><b>${esc(label)}${x.d===today()?' · сегодня':''}</b><small>${esc(info)}<br>${esc(detail)}</small></span>${icon('right')}`,'row schedule-week-row')
     }).join('')+button('weekback',page==='calendar'?'К выбору даты':'Назад','secondary'))
}
// Optional waitlist preferences use the same free-slot search as Day.
// The latest date is absolute (not a rolling deadline); legacy records
// have the exact old 14-day window beginning at max(today, requested day).
function waitPreferenceError(wait){
  const mode=wait.timePreference??'all'
  if(wait.latestDay!==undefined&&(!scheduleDateValid(wait.day)||!scheduleDateValid(wait.latestDay)||wait.latestDay<wait.day||wait.latestDay>windowLast(wait.day,30)))
    return 'Конечная дата должна быть в пределах 30 дней от начальной.'
  if(wait.timePreference!==undefined&&typeof wait.timePreference!=='string')return 'Выберите время дня.'
  if(mode!=='custom'&&(wait.preferredFrom!==undefined||wait.preferredTo!==undefined))return 'Проверьте интервал.'
  const criteria=windowSearchCriteria({length:wait.duration,range:'14',timeMode:mode,fromTime:wait.preferredFrom,toTime:wait.preferredTo},today())
  return criteria.error||''
}
function waitCriteria(wait){
  const first=windowFirst(wait.day),last=wait.latestDay??windowLast(first,14)
  const error=waitPreferenceError(wait)
  if(error||last<first)return {first,last,error:error||'Желаемый период закончился.'}
  return windowSearchCriteria({length:wait.duration,range:'custom',from:first,to:last,timeMode:wait.timePreference??'all',fromTime:wait.preferredFrom,toTime:wait.preferredTo},first)
}
function waitMatches(wait){
  const criteria=waitCriteria(wait)
  return {first:criteria.first,last:criteria.last,error:criteria.error,days:windowSearchDays(criteria)}
}
function waitSlotAvailable(wait,d,start,len=wait.duration){
  return len===wait.duration&&windowSearchTimes(waitCriteria(wait),d).includes(start)
}
function waitTimeLabel(x){
  const mode=x.timePreference??'all'
  return mode==='custom'?x.preferredFrom+'–'+x.preferredTo:mode==='all'?'':windowTimes[mode]?.label||''
}
function waitPreferenceLabel(x){
  return [x.latestDay?'до '+pretty(x.latestDay):'',waitTimeLabel(x)].filter(Boolean).join(' · ')
}
function waitlist() {
  show(
    'Лист ожидания',
    button('wait', '＋ Добавить', 'primary') +
      ((db.wait || []).length?(db.wait || []).map(x=>{
        const match=waitMatches(x).days[0]
        const nearest=match?'Ближайшее окно: '+pretty(match.d)+' · '+time(match.times[0]):x.latestDay&&x.latestDay<today()?'Желаемый период закончился':waitPreferenceLabel(x)?'Нет подходящих окон по условиям':'Нет подходящих окон в следующие 14 дней'
        return `<div class="schedule-wait-entry">${button('waitedit:'+x.id,`<span>${esc(clientName(x.client))}<small>От ${pretty(x.day)} · ${esc(x.title)} · ${scheduleDuration(x.duration)}${waitPreferenceLabel(x)?' · '+esc(waitPreferenceLabel(x)):''}${x.note?' · '+esc(x.note):''}</small></span>${icon('right')}`,'row schedule-wait-name')}
          ${button('convert:'+x.id,`<span>${esc(nearest)}<small>Подобрать время</small></span>${icon('right')}`,'row schedule-wait-match')}</div>`
      }).join(''):'<p class="empty">Пока никто не ожидает записи.</p>'),
  )
}
function waiting(uid, x) {
  if (!db.clients.length) return clientForm()
  const start=x?.day||day,latest=x?.latestDay,mode=x?.timePreference??'all'
  const modes={...Object.fromEntries(Object.entries(windowTimes).map(([k,v])=>[k,v.label])),custom:'Свой интервал'}
  simpleForm(
    'Ожидание',
    select('Клиент', 'client', uid, clientOptions()) +
      field('Услуга', 'title', x?.title, 'required') +
      pair(dateField(start), durationField(x?.duration || 60)) +
      '<details class="wait-preferences" '+(latest||mode!=='all'?'open':'')+'><summary>Пожелания клиента</summary><div class="wait-preference-fields">'+
      select('Период','waitDeadline',latest?'until':'default',{default:'Ближайшие 14 дней',until:'До выбранной даты'})+
      '<div class="wait-latest" '+(latest?'':'hidden')+'>'+windowSearchDateField('Последняя дата','latestDay',latest||windowLast(start,14),start,windowLast(start,30))+'</div>'+
      select('Время дня','timePreference',mode,modes)+
      '<div class="wait-preference-clock" '+(mode==='custom'?'':'hidden')+'>'+pair('<label>С'+clockField('Начало интервала','preferredFrom',x?.preferredFrom?minutes(x.preferredFrom):540)+'</label>','<label>До'+clockField('Конец интервала','preferredTo',x?.preferredTo?minutes(x.preferredTo):1080)+'</label>')+'<small>Конец в полночь — 00:00.</small></div></div></details>'+
      noteField(x),
    (d) => {
      if (!d.title.trim()) return appAlert('Укажите услугу')
      const next={id:x?.id||id(),client:d.client,title:d.title.trim(),day:d.day,duration:+d.duration,note:d.note}
      if(d.waitDeadline==='until')next.latestDay=d.latestDay
      if(d.timePreference!=='all')next.timePreference=d.timePreference
      if(d.timePreference==='custom'){next.preferredFrom=d.preferredFrom;next.preferredTo=d.preferredTo}
      const error=waitPreferenceError(next)
      if(error){sheet.querySelector('.wait-preferences').open=true;return appAlert(error)}
      storeRecord('wait',next)
    },
    x ? button('convert:' + x.id, 'Подобрать время', 'secondary') + removeButton('wait', x) : '',
  )
  const form=sheet.querySelector('form'),el=form.elements
  let selectedDeadline=!!latest
  const refresh=()=>{
    const until=el.waitDeadline.value==='until',custom=el.timePreference.value==='custom'
    form.querySelector('.wait-latest').hidden=!until;el.latestDay.disabled=!until
    form.querySelector('.wait-preference-clock').hidden=!custom
    el.preferredFrom.disabled=el.preferredTo.disabled=!custom
    if(scheduleDateValid(el.day.value)){
      el.latestDay.min=el.day.value;el.latestDay.max=windowLast(el.day.value,30)
      if(!selectedDeadline&&until){el.latestDay.value=windowLast(el.day.value,14);syncDate({target:el.latestDay});selectedDeadline=true}
    }
  }
  form.addEventListener('change',refresh)
  el.latestDay.oninvalid=()=>{form.querySelector('.wait-preferences').open=true}
  refresh()
}
function waitMatching(uid){
  const x=find('wait',uid)
  if(!x)return waitlist()
  const {first,last:endDate,error,days:matches}=waitMatches(x)
  // A small selection of genuine openings on each date; the existing
  // booking form shows every available start if another time is preferred.
  const options=matches.map(({d,times})=>{
    const choices=[...new Set([times[0],times[Math.floor((times.length-1)/2)],times.at(-1)])]
    return `<section class="schedule-match-day"><h3>${esc(dayTitle(d))}</h3><div class="schedule-match-times">${choices.map(t=>button('waitslot:'+uid+':'+d+':'+t,time(t)+' – '+time(t+x.duration),'secondary')).join('')}</div></section>`
  }).join('')
  const dateLabel=d=>pretty(d,{day:'numeric',month:'long'})
  const preferred=!!waitPreferenceLabel(x)
  const period=error?'':first===endDate&&preferred?dateLabel(first):'С '+dateLabel(first)+' по '+dateLabel(endDate)
  const timeLabel=waitTimeLabel(x)
  const caption=error||period+(timeLabel?' · '+timeLabel:'')+'. В форме можно выбрать другое свободное время.'
  show('Подходящие окна',
    `<p><b>${esc(clientName(x.client))}</b> · ${esc(x.title)} · ${scheduleDuration(x.duration)}</p>
     <p>${esc(caption)}</p>`+
     (options||'<p class="empty">'+(waitPreferenceLabel(x)?'Нет подходящих окон по условиям. Измените пожелания или длительность.':'Нет подходящих окон за 14 дней. Измените дату или длительность в листе ожидания.')+'</p>')+
     button('waitedit:'+uid,'Изменить ожидание','secondary'))
}
// Free-time search: optional, session-only criteria. The default remains
// the calendar's next 14 days and the existing duration chips / slot grid.
const windowDurations=[15,30,45,60,90,120,150,180]
const windowRanges={7:'7 дней',14:'14 дней',30:'30 дней',custom:'Свои даты'}
const windowTimes={
  all:{label:'Весь рабочий день',start:0,end:1440},
  morning:{label:'Утро · до 12:00',start:0,end:720},
  afternoon:{label:'День · 12:00–18:00',start:720,end:1080},
  evening:{label:'Вечер · после 18:00',start:1080,end:1440}
}
const validWindowLength=n=>Number.isInteger(n)&&n>=15&&n<=1440
function windowFirst(base=day){
  const current=today()
  return scheduleDateValid(base)&&base>=current?base:current
}
function windowLast(first,count){
  const last=shift(first,count-1)
  return scheduleDateValid(last)?last:'9999-12-31'
}
function windowSearchCriteria(raw,base){
  const len=Number(raw.length),range=raw.range,timeMode=raw.timeMode
  if(!validWindowLength(len))return {error:'Укажите длительность от 15 до 1440 минут.'}
  let first,last
  if(range==='custom'){
    first=raw.from;last=raw.to
    if(!scheduleDateValid(first)||!scheduleDateValid(last))return {error:'Выберите обе даты.'}
    if(first<today())return {error:'Начало периода не может быть раньше сегодня.'}
    if(last<first)return {error:'Конец периода должен быть не раньше начала.'}
    if(last>windowLast(first,30))return {error:'Выберите период не более 30 дней.'}
  }else{
    const count=Number(range)
    if(![7,14,30].includes(count))return {error:'Выберите период поиска.'}
    first=windowFirst(base);last=windowLast(first,count)
  }
  let min,max
  if(timeMode==='custom'){
    const valid=v=>typeof v==='string'&&/^(?:[01]\d|2[0-3]):[0-5]\d$/.test(v)
    if(!valid(raw.fromTime)||!valid(raw.toTime))return {error:'Укажите начало и конец интервала.'}
    min=minutes(raw.fromTime);max=minutes(raw.toTime)||1440
    if(max<=min)return {error:'Конец интервала должен быть позже начала.'}
  }else{
    const period=Object.hasOwn(windowTimes,timeMode)?windowTimes[timeMode]:null
    if(!period)return {error:'Выберите время дня.'}
    min=period.start;max=period.end
  }
  if(len>max-min)return {error:'Длительность записи больше выбранного интервала.'}
  return {len,range,timeMode,first,last,min,max}
}
function windowSearchTimes(criteria,d){
  if(criteria.error||!scheduleDateValid(d)||d<today()||d<criteria.first||d>criteria.last)return []
  // Existing slot arithmetic respects overridden shifts, breaks, overlapping
  // visits, canceled/no-show exclusions, past times, and midnight.
  return slots(d,criteria.len).filter(t=>t>=criteria.min&&t+criteria.len<=criteria.max)
}
function windowSearchDays(criteria){
  const result=[]
  if(criteria.error)return result
  for(let i=0;i<30;i++){
    const d=shift(criteria.first,i)
    if(!scheduleDateValid(d)||d>criteria.last)break
    const times=windowSearchTimes(criteria,d)
    if(times.length)result.push({d,times})
  }
  return result
}
function windowSearchDateField(label,name,value,min,max){
  return `<label class="date-field">${label}<span class="date-control">
    <input name="${name}" type="date" lang="ru-RU" value="${esc(value)}" min="${esc(min)}" max="${esc(max)}" required>
    <span aria-hidden="true">${esc(russianDate(value))}</span></span></label>`
}
function windowSlotButton(d,t,len){
  return `<button type="button" data-do="choose:${d}:${t}:${len}" aria-label="${esc(dayTitle(d)+' · '+time(t)+'–'+time(t+len))}">${time(t)}</button>`
}
function windowSearchHasHours(criteria){
  if(criteria.error)return false
  for(let i=0;i<30;i++){
    const d=shift(criteria.first,i)
    if(!scheduleDateValid(d)||d>criteria.last)break
    const [a,b]=work(d)
    if(b>a)return true
  }
  return false
}
function windowNoSlots(criteria,filtered){
  return !windowSearchHasHours(criteria)?
    '<p>Подходящих окон нет: в выбранные даты нет рабочих часов.</p>':
    (filtered?'<p>Подходящих окон нет. Измените период, время или длительность.</p>':'<p>Подходящих окон нет. Измените длительность или параметры поиска.</p>')
}
// Only representatives of actual verified openings, not a guessed or
// reserved time. The draft has no client, service or money fields.
function windowShareText(criteria,groups){
  if(criteria.error||!groups.length)return ''
  const dates=groups.filter(x=>x.times.length).slice(0,3)
  if(!dates.length)return ''
  const rows=dates.map(({d,times})=>{
    const chosen=[...new Set([times[0],times[Math.floor((times.length-1)/2)],times.at(-1)])]
    return pretty(d,{weekday:'long',day:'numeric',month:'long',year:'numeric'})+': '+
      chosen.map(t=>time(t)+'–'+time(t+criteria.len)).join(', ')
  })
  return ['Свободные варианты на '+criteria.len+' мин:',...rows,'Время может измениться до записи.'].join('\n')
}
function windowShareSnapshotCurrent(){
  try{return localStorage.getItem(storageKey)===snapshot}catch{return false}
}
function windowSearchMarkup(criteria,filtered){
  const groups=windowSearchDays(criteria),nearest=groups[0],n=sum(groups,x=>x.times.length)
  const quick=nearest?button('choose:'+nearest.d+':'+nearest.times[0]+':'+criteria.len,`<span>Ближайшее окно<small>${esc(pretty(nearest.d))} · ${time(nearest.times[0])} – ${time(nearest.times[0]+criteria.len)}</small></span>${icon('right')}`,'row schedule-wait-match'):''
  const html=groups.map(({d,times})=>`<section class="window-result-day"><h3>${esc(dayTitle(d))}</h3><div class="chips">${times.map(t=>windowSlotButton(d,t,criteria.len)).join('')}</div></section>`).join('')
  return {markup:quick+(html||windowNoSlots(criteria,filtered)),count:'Подходящих вариантов: '+n+' · дней: '+groups.length,groups}
}
function windows(len = 60) {
  const initialLength=validWindowLength(len)?len:60, base=windowFirst(), initialEnd=windowLast(base,14)
  const times={...Object.fromEntries(Object.entries(windowTimes).map(([k,v])=>[k,v.label])),custom:'Свой интервал'}
  // Render the complete initial sheet before it enters the dialog. Its
  // open/replacement animation measures the actual result list, not an empty body.
  const initialFiltered=!windowDurations.includes(initialLength)
  const initial=windowSearchMarkup(windowSearchCriteria({length:initialLength,range:'14',timeMode:'all'},base),initialFiltered)
  show(
    'Свободное время',
    `<section class="window-search"><p data-window-caption>Ближайшие 14 дней · длительность в минутах</p>
    <div class="chips window-duration-chips">${windowDurations.map(v=>button('windows:'+v,v,v===initialLength?'chosen':'')).join('')}</div>
    <details class="window-filter"><summary>Параметры поиска<small class="window-filter-active" ${initialFiltered?'':'hidden'}>Изменены</small></summary>
      <div class="window-filter-fields">
        ${select('Период','windowRange','14',windowRanges)}
        <div class="pair window-date-fields" hidden>
          ${windowSearchDateField('С','windowFrom',base,today(),'9999-12-31')}
          ${windowSearchDateField('По','windowTo',initialEnd,base,windowLast(base,30))}
        </div>
        ${select('Время дня','windowTimeMode','all',times)}
        <div class="window-time-fields" hidden><div class="pair">
          <label>С${clockField('Начало интервала','windowFromTime',540)}</label>
          <label>До${clockField('Конец интервала','windowToTime',1080)}</label></div>
          <small>Конец в полночь — 00:00.</small>
        </div>
        ${field('Длительность, мин','windowLength',initialLength,'type="number" inputmode="numeric" min="15" max="1440" step="1" required')}
        <button type="button" class="secondary window-filter-reset">Сбросить параметры</button>
      </div>
    </details>
    <p class="window-search-status" role="status" aria-live="polite" ${initialFiltered?'':'hidden'}>${initialFiltered?esc(initial.count):''}</p>
    <div class="window-share-tools" ${initial.groups.length?'':'hidden'}>
      <button type="button" class="text-action window-share-open" aria-expanded="false" aria-controls="window-share-draft">Скопировать варианты</button>
      <div class="window-share-draft" id="window-share-draft" hidden>
        <small>Первые 3 доступные даты, до 3 вариантов на каждую.</small>
        <label>Текст для клиента<textarea class="window-share-text client-draft" rows="10" readonly aria-label="Варианты свободного времени"></textarea></label>
        <p class="window-share-help" role="status" aria-live="polite">Проверьте текст, скопируйте и отправьте самостоятельно.</p>
        <div class="pair"><button type="button" class="secondary window-share-close">Закрыть</button><button type="button" class="primary window-share-copy">Скопировать текст</button></div>
      </div>
    </div>
    <div class="window-search-results">${initial.markup}</div></section>`,
  )
  const scope=sheet.querySelector('.window-search'),get=name=>scope.querySelector('[name="'+name+'"]')
  const dateFields=scope.querySelector('.window-date-fields'),timeFields=scope.querySelector('.window-time-fields')
  const caption=scope.querySelector('[data-window-caption]'),status=scope.querySelector('.window-search-status'),results=scope.querySelector('.window-search-results')
  const shareTools=scope.querySelector('.window-share-tools'),shareOpen=scope.querySelector('.window-share-open')
  const shareDraft=scope.querySelector('.window-share-draft'),shareText=scope.querySelector('.window-share-text')
  const shareHelp=scope.querySelector('.window-share-help'),shareCopy=scope.querySelector('.window-share-copy')
  const shareDefaultHelp='Проверьте текст, скопируйте и отправьте самостоятельно.'
  const shareStaleHelp='Расписание изменилось в другом окне. Обновите приложение перед копированием.'
  let shareScroll=null,sharePending=false,shareVersion=0,shareTimer
  let previousRange='14',customDatesUsed=false,lastMarkup=initial.markup
  const raw=()=>({
    length:get('windowLength').value,range:get('windowRange').value,from:get('windowFrom').value,to:get('windowTo').value,
    timeMode:get('windowTimeMode').value,fromTime:get('windowFromTime').value,toTime:get('windowToTime').value
  })
  function closeShare(restoreScroll=true){
    if(shareDraft.hidden)return
    const position=shareScroll
    shareVersion++
    shareDraft.hidden=true;shareOpen.setAttribute('aria-expanded','false')
    shareText.value='';shareCopy.disabled=false;shareHelp.textContent=shareDefaultHelp;shareScroll=null
    if(restoreScroll&&position!==null)sheet.scrollTop=position
  }
  function shareFresh(){
    if(!windowShareSnapshotCurrent())return {error:shareStaleHelp}
    const criteria=windowSearchCriteria(raw(),base)
    if(criteria.error)return {error:criteria.error}
    const groups=windowSearchDays(criteria),text=windowShareText(criteria,groups)
    return text?{text}:{error:'Подходящих вариантов больше нет. Измените параметры поиска.'}
  }
  function setShareText(text,help=shareDefaultHelp){
    if(shareText.value!==text)shareVersion++
    shareText.value=text;shareCopy.disabled=sharePending||!text;shareHelp.textContent=help
  }
  function shareWarning(message){
    if(!shareDraft.hidden)setShareText('',message)
    else {
      status.textContent=message;status.hidden=false
      status.classList.add('invalid')
    }
  }
  function openShare(){
    if(!shareDraft.hidden){closeShare();return}
    const fresh=shareFresh()
    if(fresh.error){shareWarning(fresh.error);return}
    clearTimeout(shareTimer);shareOpen.textContent='Скопировать варианты'
    shareScroll=sheet.scrollTop
    shareDraft.hidden=false;shareOpen.setAttribute('aria-expanded','true')
    setShareText(fresh.text)
    sheet.scrollTop=shareScroll
  }
  function checkDraft(){
    const fresh=shareFresh()
    if(fresh.error){shareWarning(fresh.error);return null}
    if(fresh.text!==shareText.value){
      setShareText(fresh.text,'Варианты обновились. Проверьте список и скопируйте ещё раз.')
      return null
    }
    return fresh.text
  }
  async function copyShare(){
    if(sharePending||shareDraft.hidden)return
    const text=checkDraft()
    if(!text)return
    const version=shareVersion
    sharePending=true;shareCopy.disabled=true
    try{
      if(!navigator.clipboard?.writeText)throw Error('Clipboard unavailable')
      await navigator.clipboard.writeText(text)
      if(!scope.isConnected)return
      if(version===shareVersion){
        closeShare()
        shareOpen.textContent='Скопировано'
        clearTimeout(shareTimer)
        shareTimer=setTimeout(()=>{if(shareOpen.isConnected)shareOpen.textContent='Скопировать варианты'},2200)
      }else if(!shareDraft.hidden)shareHelp.textContent='Предыдущий список скопирован. Проверьте текущие варианты.'
    }catch{
      if(!scope.isConnected||shareDraft.hidden||version!==shareVersion)return
      // The promise may reject after a date changes; never leave an outdated
      // draft selected for manual copying.
      if(!checkDraft())return
      let selected=false
      try{
        shareText.focus({preventScroll:true});shareText.select();shareText.setSelectionRange(0,shareText.value.length)
        selected=shareText.selectionStart===0&&shareText.selectionEnd===shareText.value.length
      }catch{}
      shareHelp.textContent=selected?
        'Автокопирование недоступно. Текст выделен — выберите «Скопировать» в меню.':
        'Автокопирование недоступно. Выделите и скопируйте текст вручную.'
    }finally{
      sharePending=false
      if(scope.isConnected)shareCopy.disabled=!shareText.value
    }
  }
  // Native selection/copy from the readonly field must also revalidate.
  shareText.addEventListener('copy',e=>{if(!checkDraft())e.preventDefault()})
  function setDate(name,value){
    const input=get(name);input.value=value;syncDate({target:input})
  }
  function setClock(name,value){
    const input=get(name),trigger=input.nextElementSibling
    input.value=time(value);trigger.setAttribute('aria-label',trigger.dataset.clockLabel+', '+input.value)
    motion.rollTime(trigger.querySelector('.clock-visible'),input.value,true)
  }
  function refresh(note=''){
    const value=raw(),criteria=windowSearchCriteria(value,base),requestedLength=Number(value.length)
    dateFields.hidden=value.range!=='custom'
    timeFields.hidden=value.timeMode!=='custom'
    get('windowFrom').min=today()
    if(scheduleDateValid(value.from)){
      get('windowTo').min=value.from
      get('windowTo').max=windowLast(value.from,30)
    }else{
      get('windowTo').min=today();get('windowTo').max='9999-12-31'
    }
    for(const chip of scope.querySelectorAll('.window-duration-chips button')){
      const selected=validWindowLength(requestedLength)&&Number(chip.dataset.do.split(':')[1])===requestedLength
      chip.classList.toggle('chosen',selected);chip.setAttribute('aria-pressed',String(selected))
    }
    motion.liquidChips(scope.querySelector('.window-duration-chips'))
    const filtered=value.range!=='14'||value.timeMode!=='all'||!windowDurations.includes(requestedLength)
    scope.querySelector('.window-filter-active').hidden=!filtered
    caption.textContent=value.range==='custom'
      ? !criteria.error?(criteria.first===criteria.last?pretty(criteria.first,{day:'numeric',month:'long'})+' · '+criteria.len+' мин':'С '+russianDate(criteria.first)+' по '+russianDate(criteria.last)+' · длительность в минутах'):'Свой период · длительность в минутах'
      : ('Ближайшие '+(windowRanges[value.range]||'14 дней')+' · длительность в минутах')
    if(criteria.error){
      if(lastMarkup){results.replaceChildren();lastMarkup=''}status.textContent=criteria.error;status.hidden=false
      status.classList.add('invalid')
      closeShare(false);shareTools.hidden=true
      return
    }
    status.classList.remove('invalid')
    const view=windowSearchMarkup(criteria,filtered)
    shareTools.hidden=!view.groups.length
    if(!view.groups.length)closeShare(false)
    else if(!shareDraft.hidden){
      const fresh=shareFresh()
      if(fresh.error)shareWarning(fresh.error)
      else if(fresh.text!==shareText.value)setShareText(fresh.text,'Варианты обновлены по текущим параметрам. Проверьте список.')
    }
    status.textContent=note||(filtered?view.count:'')
    status.hidden=!status.textContent
    // A stale/tampered action must rebuild even if the computed set is unchanged.
    if(note||view.markup!==lastMarkup){results.innerHTML=view.markup;lastMarkup=view.markup}
  }
  scope.addEventListener('change',e=>{
    if(e.target.name==='windowLength')return
    if(e.target.name==='windowRange'){
      const next=e.target.value
      if(next==='custom'&&!customDatesUsed){
        const from=windowFirst(base),count=[7,14,30].includes(Number(previousRange))?Number(previousRange):14
        setDate('windowFrom',from);setDate('windowTo',windowLast(from,count));customDatesUsed=true
      }
      previousRange=next
    }
    if(e.target.closest('.window-filter-fields'))refresh()
  })
  scope.addEventListener('input',e=>{if(e.target.name==='windowLength')refresh()})
  scope.addEventListener('click',e=>{
    const shareAction=e.target.closest('.window-share-open,.window-share-close,.window-share-copy')
    if(shareAction){
      e.preventDefault();e.stopPropagation()
      if(shareAction===shareOpen)openShare()
      else if(shareAction===shareCopy)copyShare()
      else closeShare()
      return
    }
    const reset=e.target.closest('.window-filter-reset')
    if(reset){
      e.preventDefault();e.stopPropagation()
      get('windowRange').value='14';get('windowTimeMode').value='all';get('windowLength').value=initialLength
      const from=windowFirst(base);setDate('windowFrom',from);setDate('windowTo',windowLast(from,14))
      setClock('windowFromTime',540);setClock('windowToTime',1080);previousRange='14';customDatesUsed=false
      refresh();return
    }
    const target=e.target.closest('[data-do]'),[action,d,t,l]=target?.dataset.do.split(':')||[]
    if(action==='windows'&&target.closest('.window-duration-chips')){
      e.preventDefault();e.stopPropagation();get('windowLength').value=d;refresh();return
    }
    if(action==='choose'){
      e.preventDefault();e.stopPropagation()
      const criteria=windowSearchCriteria(raw(),base),start=Number(t),duration=Number(l)
      if(criteria.error||duration!==criteria.len||!Number.isInteger(start)||!windowSearchTimes(criteria,d).includes(start)){
        refresh('Это время уже недоступно. Выберите другое окно.');return
      }
      itemForm('visit',null,{day:d,slot:start,len:duration,durationIntent:true})
    }
  })
  refresh()
}
function visitActionsButton(item) {
  return button('visitactions:' + item.id,
    '<span>Действия с визитом<small>' + esc(statusNames[item.status] || statusNames.planned) + '</small></span>' + icon('right'),
    'row visit-action-entry')
}
function visitActionRow(item, status, label, symbol, danger = false) {
  return button('visitstatus:' + item.id + ':' + status, '<span>' + icon(symbol) + esc(label) + '</span>', 'row visit-action-row' + (danger ? ' visit-action-danger' : status === 'done' ? ' visit-action-complete' : ''))
}
function visitContext(item) {
  return '<div class="visit-action-context"><strong>' + esc(clientName(item.client)) + '</strong><small>' + esc(item.title) + ' · ' + esc(pretty(item.day)) + ', ' + time(item.start) + '–' + time(end(item)) + '</small></div>'
}
function visitActions(item) {
  if (!item || item.type !== 'visit') return
  const status = item.status || 'planned'
  const planned = status === 'planned' || status === 'confirmed'
  const inactive = !active(item)
  const completeAvailable = item.day < today() || (item.day === today() && item.start <= now())
  show('Действия с визитом', visitContext(item) +
    '<p class="visit-action-state">Статус: ' + esc(statusNames[status]) + '</p>' +
    (planned ? button('reschedule:' + item.id, '<span>' + icon('calendar') + 'Перенести визит</span>' + icon('right'), 'row visit-action-row') : '') +
    (status === 'planned' ? visitActionRow(item, 'confirmed', 'Подтвердить визит', 'check') : '') +
    (planned && completeAvailable ? visitActionRow(item, 'done', 'Завершить визит', 'check') : '') +
    (status === 'confirmed' || inactive || status === 'done' ? visitActionRow(item, 'planned', 'Вернуть в запланированные', 'clock') : '') +
    (planned && completeAvailable ? visitActionRow(item, 'missed', 'Отметить неявку', 'close', true) : '') +
    (planned ? visitActionRow(item, 'cancel', 'Отменить визит', 'close', true) : '') +
    '<p class="visit-action-note">Статус не меняет оплату. Отменённые визиты и неявки сохраняются в истории.</p>')
}
function setVisitStatus(item, status) {
  if (!item || item.type !== 'visit' || !Object.hasOwn(statusNames, status) || (item.status || 'planned') === status) return
  const from = item.status || 'planned'
  const planned = from === 'planned' || from === 'confirmed'
  const began = item.day < today() || (item.day === today() && item.start <= now())
  if (status !== 'planned' && !planned || ['done', 'missed'].includes(status) && !began || status === 'confirmed' && from !== 'planned') return
  if (!active(item) && status === 'planned') {
    const error = conflict(item.day, item.start, item.duration, item.id)
    const [a,b] = work(item.day)
    if (error || item.start < a || end(item) > b) return appAlert(error || 'Время вне смены. Измените дату или время в записи.')
  }
  const message = { planned: 'Визит запланирован', confirmed: 'Визит подтверждён', done: 'Визит завершён', cancel: 'Визит отменён', missed: 'Неявка отмечена' }[status]
  const pos = app.querySelector('.scroller,.panel')?.scrollTop
  const finish = motion.track(app, '.schedule > *')
  if (!commit({ ...db, items: db.items.map(x => x.id === item.id ? { ...x, status } : x) }, false, message, { kind: 'visitstatus', id: item.id })) return
  render(pos)
  finish?.()
}
function rescheduleVisit(item) {
  if (!item || item.type !== 'visit' || !active(item) || item.status === 'done') return
  show('Перенести визит', visitContext(item) +
    '<form class="visit-reschedule">' +
    pair(dateField(item.day), '<label>Начало' + clockField('Начало', 'start', item.start) + '</label>') +
    '<div id="slots" class="visit-reschedule-slots"><small>Свободное время · ' + esc(durationText(item.duration)) + '</small><div class="chips"></div></div>' +
    '<p class="visit-reschedule-warning" role="status"></p><button class="primary">Перенести</button></form>' +
    button('rescheduleedit:' + item.id, '<span>Редактировать дату и время вручную</span>' + icon('right'), 'row visit-action-entry'))
  const f = sheet.querySelector('form'), el = f.elements, chips = f.querySelector('.chips'),
    warning = f.querySelector('.visit-reschedule-warning'), save = f.querySelector('button.primary')
  let key = ''
  function refresh(initial = false) {
    if (!el.day.value || !el.start.value) { save.disabled = true; return }
    const date = el.day.value, len = item.duration
    const times = slots(date, len, item.id)
    // Date-only rescheduling retains the chosen wall-clock time. A conflict
    // is shown below and disables this quick save; never substitute a slot.
    const t = minutes(el.start.value), [a,b] = work(date)
    const error = conflict(date, t, len, item.id)
    const outside = t < a || t + len > b
    warning.textContent = error || (outside ? 'Вне рабочего времени' : '')
    save.disabled = !!error || outside || (date === item.day && t === item.start)
    const clock = f.querySelector('.clock-value')
    clock.setAttribute('aria-label', clock.dataset.clockLabel + ', ' + el.start.value)
    motion.rollTime(clock.querySelector('.clock-visible'), el.start.value, initial === true)
    const currentKey = date + ':' + times.join(',')
    if (currentKey !== key) {
      key = currentKey
      chips.innerHTML = times.map(v => button('reschedulepick:' + v, time(v), '')).join('') || '<span class="visit-no-slots">Нет окон · выберите другую дату</span>'
      chips.scrollLeft = 0
      motion.bindChips(chips)
    }
    let selected
    for (const child of chips.querySelectorAll('button')) {
      const match = child.dataset.do === 'reschedulepick:' + t
      child.classList.toggle('chosen', match)
      child.setAttribute('aria-pressed', String(match))
      if (match) selected = child
    }
    motion.liquidChips(chips)
    if (selected && (selected.offsetLeft < chips.scrollLeft || selected.offsetLeft + selected.offsetWidth > chips.scrollLeft + chips.clientWidth)) {
      const index = [...chips.children].indexOf(selected)
      const first = chips.children[Math.min(Math.floor(index/3)*3, Math.max(0,chips.children.length-3))]
      chips.scrollTo({left:first.offsetLeft-chips.children[0].offsetLeft, behavior: initial || motion.isReduced('list') ? 'instant' : 'smooth'})
    }
  }
  el.day.onchange = () => refresh()
  el.start.oninput = () => refresh()
  chips.onclick = e => {
    const pick = e.target.closest('[data-do^="reschedulepick:"]')
    if (!pick) return
    el.start.value = time(Number(pick.dataset.do.split(':')[1]))
    dirty = true
    refresh()
  }
  refresh(true)
  f.onsubmit = e => {
    e.preventDefault()
    const date = el.day.value, start = minutes(el.start.value)
    if (!date || !Number.isFinite(start) || start < 0 || start > 1439) return
    const error = conflict(date, start, item.duration, item.id)
    if (error) { warning.textContent=error;return }
    if (date === item.day && start === item.start) return
    const [a,b] = work(date)
    const outside = start < a || start + item.duration > b
    if (outside) { warning.textContent='Вне рабочего времени. Выберите другую дату или время.';return }
    const context = { kind:'move', id:item.id, fromDay:item.day, toDay:date }
    const pos = day === date && page === 'calendar' ? app.querySelector('.scroller')?.scrollTop : undefined
    if (!commit({ ...db, items:db.items.map(x => x.id === item.id ? rescheduledVisit(x,date,start) : x) }, false, 'Запись перенесена', context)) return
    if(date!==day)calendarReturn=null
    day = date
    page = 'calendar'
    render(pos)
  }
}
function payment(item) {
  const left = item.amount - paid(item)
  const list = payments(item)
  show(left ? 'К оплате · ' + rub(left) : '✓ Оплачено · ' + rub(item.amount),
    `<p>${esc(clientName(item.client))} · ${esc(item.title)}</p>` +
    (left ? `<div class="pair payment-methods">${Object.keys(available).map(k => button(k + ':' + item.id, wallets[k], 'primary')).join('')}</div>` +
      button('partial:' + item.id, 'Другая сумма или дата' + icon('right'), 'row') : '') +
    list.map((p, i) => button('adjust:' + item.id + ':' + i,
      `<span>${wallets[p.pay]} · ${rub(p.amount)}<small>${pretty(p.day)}${p.pay === 'split' ? '<br>' + splitHint(p) : ''}</small></span>Изменить`)).join('') +
    button('edit:' + item.id, 'Редактировать запись', 'secondary') +
    (item.type === 'visit' ? visitActionsButton(item) : '') +
    (list.length ? button('unpay:' + item.id, 'Отменить последний платёж', 'danger') : ''))
}

function paymentForm(item, index, method) {
  const list = payments(item)
  const current = list[index]
  const limit = item.amount - paid(item) + (current?.amount || 0)
  const money=existingMoneyState(current), offer=hiddenMoney&&!current
  simpleForm(current ? 'Изменить платёж' : 'Внести оплату',
    amountField('Сумма, ₽',offer?0:current?.amount??limit,money.locked) +
    (money.locked?moneyRevealMarkup():offer?moneyOfferMarkup('Подставить остаток оплаты'): '') +
    paymentChoice('Способ', method || current?.pay, current,money.locked) + dateField(current?.day || today()),
    (d) => {
      const amount = existingMoneyAmount(money,d)
      if (!amount || amount > limit) return appAlert(hiddenMoney ? 'Проверьте сумму платежа' : 'Введите сумму больше нуля и не больше ' + rub(limit))
      const allocation = existingMoneyAllocation(money,d,amount,d.pay || current?.pay)
      if (!allocation) return appAlert('Проверьте распределение оплаты')
      const next = list.slice()
      next[current ? index : list.length] = { day: d.day, amount, ...allocation }
      applyPayments(item, next)
    })
  const form = sheet.querySelector('form')
  if(money.locked)bindExistingMoney(form,money,true)
  else {
    bindSplitPayment(form, () => amountOf(form.elements.amount.value))
    if(offer)bindMoneyOffer(form,limit)
  }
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
    <div id="newClient">${field('Имя клиента', 'name', '', 'maxlength="80" autocomplete="off"')}${field('Телефон', 'phone', '', 'type="tel" autocomplete="off"')}<div class="client-duplicate" role="status" hidden></div></div>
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
  const checkDuplicate = bindClientDuplicate(el.phone,newClient.querySelector('.client-duplicate'),null,null,true)
  function update() {
    const current = find('clients', el.client.value)
    if (searchBox) searchBox.hidden = !!current || adding
    if (matches) {
      matches.hidden = true
    }
    newClient.hidden = !adding
    el.phone.disabled = !adding
    checkDuplicate()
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
    let rejectedLookupPhone=false
    if (adding && lookup.value && !name.value) {
      const value = lookup.value.trim()
      if (/^[+()\d\s-]+$/.test(value)) {
        el.phone.value = value
        el.phone.dispatchEvent(new Event('input'))
        rejectedLookupPhone=!!el.phone.dataset.phoneFormatError
      }
      else name.value = value.slice(0,80)
    }
    el.client.value = id || ''
    lookup.value = ''
    dirty = true
    // The client-picker changes form height in normal flow. Never FLIP
    // independent fields over adjacent controls.
    update()
    // An invalid phone search explicitly requested a new phone entry.
    // Transfer focus directly from the search to the phone, not via name.
    if (adding) (rejectedLookupPhone?el.phone:name).focus({preventScroll:true})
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
  const money=existingMoneyState(block?null:item), priceOffer=hiddenMoney&&!item&&visit
  const savedNote=item||(options.wait?preset:null)
  const d = options.draftSchedule?.day || item?.day || options.day || day
  const len = scheduled ? (preset?.duration || options.len || 60) : 60
  const start = scheduled ? (
    options.draftSchedule?.start ??
    item?.start ??
    options.slot ??
    slots(d, len)[0] ??
    gaps(d).find(([a, b]) => b - a >= len)?.[0] ??
    work(d)[0]) : 0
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
  const canOfferPrice=priceOffer&&(!!preset?.amount||services.length>0||db.items.some(x=>x.type==='visit'))
  const choices = new Set([
    ...db.items.filter((x) => x.type === type).map((x) => x.title),
    ...(visit?services.map(x=>x.title):[]),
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
      (visit ? pair(durationField(len),priceField(priceOffer?0:preset?.amount,money.locked)) +
        (money.locked?moneyRevealMarkup():canOfferPrice?moneyOfferMarkup('Подставить стоимость услуги',!!preset?.amount):'') : durationField(len)) +
      '<div role="status" id="warning"></div>'
    : ''
  const pay = visit
    ? item
      ? button('quick:' + item.id, `Оплата · ${rub(paid(item))} из ${rub(item.amount)}`, 'secondary')
      : select('Оплата', 'pay', '', { '': 'Не оплачено', ...available }) +
        `<div id="advance">${field('Внести, ₽', 'advance', '', 'inputmode="decimal" placeholder="Вся сумма"')}${splitFields()}</div>`
    : block
      ? ''
      : paymentChoice('Способ оплаты', item?.pay, item,money.locked)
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
    : pay + status + (visit && item ? visitActionsButton(item) : '')
  show(
    title,
    `<form class="booking">${client}${scheduled ? label + schedule : priceField(item?.amount,money.locked) + (money.locked?moneyRevealMarkup():'') + label + dateField(d)}${payment}
 <details ${savedNote?.note ? 'open' : ''}><summary>Комментарий${extra ? ' и повтор' : ''}</summary>${noteField(savedNote)}${extra}</details>
 <div class="save"><button class="primary">${visit && !item ? 'Создать запись' : 'Сохранить'}</button></div>
 ${!item && type === 'expense' ? '<button class="secondary" value="again">Сохранить и добавить ещё</button>' : ''}</form>
 ${visit && item ? button('duplicate:' + item.id, 'Повторить визит', 'secondary') + button('message:' + item.id, 'Напоминание клиенту', 'secondary') : ''}${removeButton('items', item)}`,
  )
  const f = sheet.querySelector('form'),
    el = f.elements
  const updateOffer=priceOffer?bindMoneyOffer(f,preset?.amount):null
  if(money.locked)bindExistingMoney(f,money,!visit&&!block)
  // A committed catalog name may supply defaults for a genuinely new draft.
  // Duration and price ownership are separate: touching even an invalid/empty
  // amount is deliberate user intent, and explicit chips/price offers win.
  const catalogIntent=visit&&!item&&!preset&&!options.wait
  let durationChosen=!!options.durationIntent,amountChosen=false
  let autoDuration=false,autoAmount=false,autoOfferId=null,writingAutoAmount=false
  function markDuration(){
    if(!catalogIntent)return
    durationChosen=true;autoDuration=false
  }
  function markAmount(){
    if(!catalogIntent||writingAutoAmount)return
    amountChosen=true;autoAmount=false
  }
  function writeAutoAmount(amount){
    writingAutoAmount=true
    try {
      el.amount.value=amount==null?'':amountInput(amount)
      el.amount.dispatchEvent(new CustomEvent('moneychange',{bubbles:true}))
    } finally { writingAutoAmount=false }
  }
  function applyCatalogTitle(){
    const typed=el.title.value.trim().toLocaleLowerCase('ru')
    const matches=typed?services.filter(s=>s.title.trim().toLocaleLowerCase('ru')===typed):[]
    const service=matches.length===1?matches[0]:null
    if(service&&!durationChosen){
      el.duration.value=service.duration
      autoDuration=true
    } else if(!service&&autoDuration&&!durationChosen){
      el.duration.value=len
      autoDuration=false
    }
    // A previous implicit suggestion must never survive a retargeted title.
    // The amount itself remains untouched once the user types or chooses it.
    if(priceOffer&&autoOfferId&&autoOfferId!==service?.id){
      updateOffer(0);autoOfferId=null
    }
    if(service&&!amountChosen){
      if(priceOffer){updateOffer(service.amount);autoOfferId=service.id}
      else {writeAutoAmount(service.amount);autoAmount=true}
    } else if(!service&&autoAmount&&!amountChosen){
      writeAutoAmount(null);autoAmount=false
    }
    // Don't silently pick a new time when the new duration conflicts.
    refresh(false)
  }
  if(catalogIntent){
    el.duration.addEventListener('input',markDuration)
    el.duration.addEventListener('change',markDuration)
    for(const event of ['beforeinput','paste','input','compositionstart','moneychange','change'])
      el.amount.addEventListener(event,markAmount)
    el.title.addEventListener('change',applyCatalogTitle)
    el.title.addEventListener('keydown',e=>{if(e.key==='Enter'&&!e.isComposing)applyCatalogTitle()})
  }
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
    if (!chip) { motion.liquidChips(f.querySelector('#slots .chips'));return }
    const row = chip.parentElement
    motion.liquidChips(row)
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
  // Existing entries, explicit slot entry points and manually selected
  // times have an intent independent of the date. Only a pristine new
  // draft may continue suggesting the earliest available slot.
  let startExplicit=!!item||options.slot!==undefined||options.draftSchedule?.start!==undefined
  function refresh(auto = false) {
    if (!scheduled) return
    if (!el.day.value || !el.start.value) return selectTime(null)
    const date = el.day.value,
      n = +el.duration.value
    const waiting=options.wait?find('wait',options.wait):null
    const times = options.wait ? waiting&&n===waiting.duration?windowSearchTimes(waitCriteria(waiting),date):[] : n >= 15 ? slots(date, n, item?.id) : []
    if (auto && !startExplicit && times.length) el.start.value = time(times[0])
    const t = minutes(el.start.value)
    const [a, b] = work(date)
    const warn = conflict(date, t, n, item?.id) || (t < a || t + n > b ? 'Вне рабочего времени' : '') || (options.wait&&!times.includes(t)?'Не соответствует пожеланиям клиента или уже недоступно':'')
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
    el.day.onchange = () => refresh(!startExplicit)
    el.duration.oninput = () => refresh()
    el.start.oninput = () => {startExplicit=true;refresh()}
    f.onclick = (e) => {
      const [key, v] = e.target.closest('button')?.dataset.do?.split(':') || []
      if (key === 'picktime') {
        el.start.value = time(+v)
        startExplicit=true;dirty = true
        refresh()
      }
      if (key === 'fill') {
        const x = v ? find('services', v) : lastVisit(el.client.value)
        if(catalogIntent){markDuration();markAmount();autoOfferId=null}
        el.title.value = x.title
        el.duration.value = x.duration
        if(priceOffer)updateOffer(x.amount)
        else if(!money.locked) {
          el.amount.value = amountInput(x.amount)
          el.amount.dispatchEvent(new CustomEvent('moneychange',{bubbles:true}))
        }
        dirty = true
        refresh(!startExplicit&&!item && !!conflict(el.day.value, minutes(el.start.value), x.duration))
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
      // Initial unpaid state must be hidden before the split listener runs.
      advance.hidden = !el.pay.value
      bindSplitPayment(f, () => el.advance.value ? amountOf(el.advance.value) : amountOf(el.amount.value), advance)
      let advanceMotion,initialized=false,advanceVisible
      el.pay.onchange = () => {
        const visible=!!el.pay.value
        if(!visible){moneyFormatError(el.advance,false);moneyInputValidity(el.advance)}
        f.querySelector('.checkout summary').textContent = visible ? 'Оплата · ' + wallets[el.pay.value] : 'Оплата и статус'
        if(!initialized||motion.isReduced('list')){
          advanceMotion?.cancel();advanceMotion=null;advance.hidden=!visible
          initialized=true;advanceVisible=visible;return
        }
        // A method can change while its parent is still opening. Remeasure
        // the natural height in that case instead of snapping at completion.
        if(visible===advanceVisible&&!advanceMotion)return
        advanceVisible=visible
        const height=advance.hidden?0:advance.getBoundingClientRect().height
        const opacity=advance.hidden?0:Number(getComputedStyle(advance).opacity)
        advanceMotion?.cancel()
        advance.hidden=false
        const natural=advance.getBoundingClientRect().height
        advance.style.overflow='hidden'
        const frames=visible?[{height:height+'px',opacity},{height:natural+'px',opacity:0,offset:.7},{height:natural+'px',opacity:1}]:
          [{height:height+'px',opacity},{height:height+'px',opacity:0,offset:.35},{height:'0px',opacity:0}]
        const effect=motion.staged(advance,frames,200,'list')
        if(!effect){advanceMotion=null;advance.hidden=!visible;advance.style.overflow='';if(!visible)advance.querySelector('.split-payment').hidden=true;return}
        advanceMotion=effect
        const settle=()=>{
          if(advanceMotion!==effect)return
          advance.hidden=!visible;advance.style.overflow='';advanceMotion=null;effect.onfinish=effect.oncancel=null;effect.cancel()
          if(!visible)advance.querySelector('.split-payment').hidden=true
        }
        effect.onfinish=effect.oncancel=settle
      }
      el.pay.onchange()
    }
  } else if (!block&&!money.locked) bindSplitPayment(f, () => amountOf(el.amount.value))

  f.onsubmit = async (e) => {
    e.preventDefault()
    const data = Object.fromEntries(new FormData(f))
    const amount = block ? 0 : existingMoneyAmount(money,data)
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
        if (duplicatePhone(data.phone).length) {
          el.phone.setCustomValidity('Номер уже зарегистрирован. Выберите существующего клиента.')
          el.phone.reportValidity()
          return
        }
        entry.client = id()
        clients.push({ id: entry.client, name: data.name.trim(), phone: data.phone, note: '' })
      }
      if (item) {
        entry.payments = payments(item)
        entry.pay = item.pay
      } else if (entry.pay) {
        const advance = data.advance ? amountOf(data.advance) : amount
        if (!advance) return appAlert('Укажите сумму платежа')
        const allocation = paymentAllocation(data, advance, entry.pay)
        if (!allocation) return appAlert('Проверьте распределение оплаты')
        entry.pay = allocation.pay
        entry.payments = [{ day: today(), amount: advance, ...allocation }]
      }
      if (paid(entry) > amount) return appAlert('Стоимость меньше уже внесённой суммы')
    }
    let saveMessage='Сохранено',moveContext=null
    if (scheduled) {
      entry.start = minutes(data.start)
      entry.duration = +data.duration
      if(options.wait){
        const wait=find('wait',options.wait)
        if(!wait||entry.client!==wait.client||entry.title.trim().toLocaleLowerCase('ru')!==wait.title.trim().toLocaleLowerCase('ru')||!active(entry)||!waitSlotAvailable(wait,entry.day,entry.start,entry.duration)){
          const message='Запись не соответствует ожиданию или время уже недоступно. Выберите подходящее окно.'
          f.querySelector('#warning').textContent=message;return appAlert(message)
        }
      }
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
    } else {
      const allocation = existingMoneyAllocation(money,data,amount,entry.pay)
      if (!allocation) return appAlert('Проверьте распределение оплаты')
      Object.assign(entry, allocation)
      items.push(entry)
    }
    const waitingItem=options.wait?find('wait',options.wait):null
    const fulfilled=waitingItem&&entry.type==='visit'&&active(entry)&&entry.client===waitingItem.client&&waitSlotAvailable(waitingItem,entry.day,entry.start,entry.duration)&&entry.title.trim().toLocaleLowerCase('ru')===waitingItem.title.trim().toLocaleLowerCase('ru')
    // Revalidate after any awaited form confirmation as well; a stale
    // conversion must not silently book and leave the waiting request.
    if(options.wait&&!fulfilled)return appAlert('Это время уже недоступно. Выберите другое окно.')
    const wait = (db.wait || []).filter(x=>!fulfilled||x.id!==waitingItem.id)
    if (!commit({ ...db, clients, items, wait },false,saveMessage,moveContext)) return
    if(entry.day!==day)calendarReturn=null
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
  const pageSize=40
  // Immutable local search index for this sheet. Sort once with the same stable
  // date/start comparison as rows(), then preserve that order in both groups.
  const clients=new Map(db.clients.map(c=>[c.id,c]))
  const index=db.items.slice().sort((a,b)=>b.day.localeCompare(a.day)||sortStart(b)-sortStart(a)).map(x=>{
    const client=clients.get(x.client)
    return {x,client,name:client?.name.toLowerCase(),text:[client?.name,x.title,x.note].join(' ').toLowerCase()}
  })
  show(
    'Поиск записей',
    '<input type="search" aria-label="Поиск записей" enterkeyhint="search" placeholder="Имя, телефон, услуга или расход"><div id="results"></div>',
  )
  const input=sheet.querySelector('input'),results=sheet.querySelector('#results')
  results.style.overflowAnchor='none'
  let ordered=[],shown=0,emptyMessage='',initialized=false
  const markup=(from,to)=>ordered.slice(from,to).map(x=>row(x)).join('')
  function footerMarkup(){
    const remaining=ordered.length-shown
    return '<p role="status">Показано '+shown+' из '+ordered.length+'</p>'+
      (remaining>0?'<button type="button" class="secondary" data-search-more>Показать ещё '+Math.min(pageSize,remaining)+'</button>':'')
  }
  input.oninput=()=>{
    const term=input.value.toLowerCase().trim(), names=[],others=[]
    const phoneTerm=/^[+()\d\s-]+$/.test(term),byPhone=new Map()
    for(const entry of index){
      let match=entry.text.includes(term)
      if(!match&&phoneTerm&&entry.client){
        const id=entry.client.id
        if(!byPhone.has(id))byPhone.set(id,phoneMatch(entry.client.phone,term))
        match=byPhone.get(id)
      }
      if(!match)continue
      // A matching name wins over an incidental service match.
      (term&&entry.name?.startsWith(term)?names:others).push(entry.x)
    }
    const next=names.concat(others),message=term?'Ничего не найдено':'Пока нет записей'
    // If a term refinement didn't alter the ordered matches, don't discard
    // previously loaded pages or shift the user's scroll position.
    if(initialized&&next.length===ordered.length&&next.every((x,i)=>x===ordered[i])&&(next.length||message===emptyMessage))return
    initialized=true;ordered=next;shown=Math.min(pageSize,ordered.length);emptyMessage=message
    results.scrollTop=0
    results.innerHTML=shown?markup(0,shown)+(ordered.length>pageSize?'<div class="search-page-footer">'+footerMarkup()+'</div>':''):
      '<p class="empty">'+message+'</p>'
    motion.refresh(results.firstElementChild)
  }
  results.addEventListener('click',e=>{
    const more=e.target.closest('[data-search-more]')
    if(!more||shown>=ordered.length)return
    const footer=more.closest('.search-page-footer'),previous=footer.previousElementSibling
    const position=results.scrollTop,focused=document.activeElement===more
    const end=Math.min(shown+pageSize,ordered.length)
    footer.insertAdjacentHTML('beforebegin',markup(shown,end))
    shown=end
    footer.querySelector('[role="status"]').textContent='Показано '+shown+' из '+ordered.length
    const remaining=ordered.length-shown
    if(remaining>0)more.textContent='Показать ещё '+Math.min(pageSize,remaining)
    else more.remove()
    // The old footer position now starts the next page. Keep visible rows
    // stationary; for keyboard navigation land at the first new result.
    if(focused)previous?.nextElementSibling?.focus({preventScroll:true})
    results.scrollTop=position
  })
  input.oninput()
  input.onkeydown=e=>{if(e.key==='Enter'&&!e.isComposing)input.blur()}
  input.focus({preventScroll:true})
}

const exportKey = storageKey + 'export'
const exportSignatureKey = exportKey + ':signature'
const recoveryKey = storageKey + 'recovery'
// Keep one local recovery snapshot, separate from the exported backup and working data.
// A large diary must never be overwritten if a safe local copy cannot be saved.
const recoveryLimit = 1000000 // UTF-16 characters; bounded to about 2 MB before browser quota.
// Reject unexpectedly massive imported files before allocating a decoded string
// or parsing JSON. This is a byte preflight, not a record/data schema cap.
const backupImportByteLimit = 10 * 1024 * 1024
let restoringBackup = false
function backupDate() {
  try { const d=localStorage.getItem(exportKey); return /^\d{4}-\d{2}-\d{2}$/.test(d || '') && dateKey(asDate(d))===d ? d : '' } catch { return '' }
}
// Compare the content of the exact prepared payload, ignoring JSON whitespace
// and object key insertion order. Never imply the user saved the file.
// Store only a SHA-256 digest and preparation date.
function backupHasData(data) {
  return ['items','clients','services','wait','inventory','dailyTemplates','hours'].some(k=>Array.isArray(data?.[k])&&data[k].length>0) ||
    ['goals','workExceptions','dayChecklist'].some(k=>data?.[k]&&typeof data[k]==='object'&&Object.keys(data[k]).length>0)
}
function canonicalBackup(raw) {
  return JSON.stringify(JSON.parse(raw),(_,value)=>value&&typeof value==='object'&&!Array.isArray(value)
    ? Object.fromEntries(Object.keys(value).sort().map(key=>[key,value[key]])) : value)
}
async function backupDigest(raw) {
  try {
    const bytes=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(canonicalBackup(raw)))
    return Array.from(new Uint8Array(bytes),n=>n.toString(16).padStart(2,'0')).join('')
  } catch { return null }
}
function readExportSignature(last) {
  try {
    const marker=JSON.parse(localStorage.getItem(exportSignatureKey)||'null')
    return marker?.version===1&&marker.date===last&&typeof marker.digest==='string'&&/^[a-f0-9]{64}$/.test(marker.digest)
      ? marker.digest : null
  } catch { return null }
}
let backupHashCheck, pendingBackupMarker
function checkBackupDigest(raw) {
  if (backupHashCheck?.raw===raw) return backupHashCheck
  const check={raw,digest:null,pending:true}
  backupHashCheck=check
  // Let the save/navigation render finish before walking a potentially large
  // diary. A rapid second save supersedes the first check without hashing twice.
  const calculate=()=>{
    if (backupHashCheck!==check)return
    backupDigest(raw).then(digest=>{
      if (backupHashCheck!==check) return
      check.digest=digest
      check.pending=false
      refreshBackupStatus()
    })
  }
  if(typeof requestIdleCallback==='function')requestIdleCallback(calculate,{timeout:350})
  else setTimeout(calculate,0)
  return check
}
function backupStatusModel() {
  const last=backupDate(), signature=last?readExportSignature(last):null
  let currentRaw, meaningful=backupHasData(db), readable=true
  try {
    currentRaw=localStorage.getItem(storageKey)
    if (currentRaw===null) {
      if (snapshot!==null) readable=false
      else currentRaw=JSON.stringify(db)
    } else if (currentRaw!==snapshot) {
      const external=JSON.parse(currentRaw)
      meaningful=backupHasData(external)
    }
  } catch { readable=false }
  let state='unknown'
  if (!last) state='none'
  else if (signature&&readable) {
    const check=checkBackupDigest(currentRaw)
    state=check.pending?'checking':!check.digest?'unknown':check.digest===signature?'same':'changed'
  } else if (pendingBackupMarker) {
    try { if(localStorage.getItem(exportSignatureKey)===pendingBackupMarker)state='checking' } catch {}
  }
  const old=!!last&&last<=shift(today(),-7)
  const due=state==='changed'||!!meaningful&&(!last||old||state==='unknown')
  return {last,state,old,due}
}
function backupStatusText(model=backupStatusModel()) {
  const {last,state,old,due}=model
  if (!last) return (due?'Подготовьте копию. ':'')+'Резервный файл ещё не подготовлен.'
  const prefix='Последняя подготовка файла · '+russianDate(last)+'.'
  if (state==='changed') return prefix+' Есть изменения после подготовки копии.'
  if (state==='same') return prefix+' После подготовки изменений нет.'+(old&&due?' Можно подготовить свежую копию.':'')
  if (state==='checking') return prefix
  return prefix+' Не удалось проверить, изменились ли данные.'+(due?' Подготовьте новую копию.':'')
}
function reminder() { return backupStatusModel().due }
function refreshBackupStatus() {
  const model=backupStatusModel(), status=app.querySelector('#backup-freshness'),tab=app.querySelector('nav [data-do=more]')
  if (status) {
    const label=backupStatusText(model)
    if(status.textContent!==label)status.textContent=label
  }
  if (tab) {
    tab.classList.toggle('due',model.due)
    tab.setAttribute('aria-label',model.due?'Ещё, пора сохранить копию':'Ещё')
  }
}
window.addEventListener('storage', e=>{
  if(e.key===null||e.key===storageKey||e.key===exportKey||e.key===exportSignatureKey)refreshBackupStatus()
})
function readRecovery() {
  try {
    const raw = localStorage.getItem(recoveryKey)
    if (!raw) return null
    if (raw.length > recoveryLimit) throw Error()
    const copy = JSON.parse(raw)
    if (copy.version !== 1 || typeof copy.payload !== 'string' || typeof copy.createdAt !== 'string' || !Number.isFinite(Date.parse(copy.createdAt))) throw Error()
    const data = JSON.parse(copy.payload)
    if (!validBackup(data) || copy.clients !== data.clients.length || copy.items !== data.items.length) throw Error()
    return { raw, copy, data }
  } catch { return { invalid: true } }
}
function recoveryDate(createdAt) {
  return new Date(createdAt).toLocaleString('ru-RU', { day:'numeric', month:'short', year:'numeric', hour:'2-digit', minute:'2-digit' })
}
function recoverySection() {
  const recovery = readRecovery()
  if (!recovery) return '<p class="recovery-status">Локальная копия перед восстановлением пока не создавалась.</p>'
  if (recovery.invalid) return '<p class="recovery-status">Не удалось прочитать предыдущую локальную копию. Текущие данные остаются без изменений.</p>'
  const { copy } = recovery
  return `<p class="recovery-status"><strong>Предыдущие данные</strong><br>${esc(recoveryDate(copy.createdAt))} · клиентов: ${copy.clients}, записей и операций: ${copy.items}.</p>${button('recover', 'Восстановить предыдущие данные', 'secondary')}${button('exportRecovery', 'Скачать предыдущую копию', 'secondary')}`
}
// Called only after user confirmation. Write/read back the safety snapshot before commit.
// If the working data changed externally or either write fails, do not overwrite it.
function restoreSafely(next, expectedRecoveryRaw) {
  let oldRecovery, newRecovery, workingRaw, wrote = false, restored = false
  try {
    workingRaw = localStorage.getItem(storageKey)
    if (workingRaw !== snapshot) throw Error('changed')
    if (!validBackup(next)) throw Error('invalid')
    oldRecovery = localStorage.getItem(recoveryKey)
    if (expectedRecoveryRaw !== undefined && oldRecovery !== expectedRecoveryRaw) throw Error('changed')
    const currentText = snapshot === null ? JSON.stringify(db) : snapshot
    const current = JSON.parse(currentText)
    if (!validBackup(current)) throw Error('invalid')
    newRecovery = JSON.stringify({ version:1, createdAt:new Date().toISOString(), clients:current.clients.length, items:current.items.length, payload:currentText })
    if (newRecovery.length > recoveryLimit) throw Error('limit')
    localStorage.setItem(recoveryKey, newRecovery)
    wrote = true
    if (localStorage.getItem(recoveryKey) !== newRecovery) throw Error('verification')
    if (commit(next)) { restored = true; return true }
  } catch (error) {
    const changed = error.message === 'changed'
    appAlert(changed ? 'Данные изменились в другом окне. Обновите страницу и повторите восстановление.' : 'Не удалось сохранить локальную копию перед восстановлением. Текущие данные не изменены. Освободите место и повторите попытку.')
    return false
  } finally {
    // Failed commit: keep the old recovery snapshot if it is still ours to replace.
    if (wrote && !restored) {
      try {
        if (localStorage.getItem(storageKey) === workingRaw && localStorage.getItem(recoveryKey) === newRecovery) {
          if (oldRecovery === null) localStorage.removeItem(recoveryKey)
          else localStorage.setItem(recoveryKey, oldRecovery)
        }
      } catch { /* Working data remain untouched even if the snapshot rollback cannot be written. */ }
    }
  }
  return false
}
async function recoverPrevious() {
  if (restoringBackup) return
  const recovery = readRecovery()
  if (!recovery || recovery.invalid) return appAlert('Предыдущая локальная копия недоступна.')
  restoringBackup = true
  try {
    const { copy } = recovery
    if (!await appConfirm(`Заменить текущие данные локальной копией от ${recoveryDate(copy.createdAt)}? Клиентов: ${copy.clients}, записей и операций: ${copy.items}. Перед заменой текущие данные будут сохранены в единственную локальную копию.`, 'Восстановить', true)) return
    if (!restoreSafely(recovery.data, recovery.raw)) return
    render(); toast('Предыдущие данные восстановлены', true)
  } finally { restoringBackup = false }
}
// Optional date-specific personal checklist, not linked to visits or
// clients. No default entry is stored and no tasks copy to other dates.
const dailyMaxTasks=100,dailyMaxTitle=160,dailyMaxNote=1000
// Generous local limits protect backup restore from oversized checklist maps.
const dailyMaxDates=10000,dailyMaxTotalTasks=50000,dailyMaxTotalText=2000000
function dailyPlainObject(x){
  return !!x&&typeof x==='object'&&!Array.isArray(x)&&
    (Object.getPrototypeOf(x)===Object.prototype||Object.getPrototypeOf(x)===null)
}
function validDailyTask(task){
  return dailyPlainObject(task)&&Object.keys(task).length===3&&
    typeof task.id==='string'&&/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/.test(task.id)&&
    typeof task.title==='string'&&task.title.trim()===task.title&&!!task.title&&task.title.length<=dailyMaxTitle&&!/[\r\n]/.test(task.title)&&
    typeof task.done==='boolean'
}
function dailyChecklistCapExceeded(map){
  if(!dailyPlainObject(map))return false
  const dates=Object.keys(map)
  if(dates.length>dailyMaxDates)return true
  let tasks=0,text=0
  for(const d of dates){
    const entry=map[d]
    if(!dailyPlainObject(entry))continue
    if(typeof entry.note==='string')text+=entry.note.length
    if(Array.isArray(entry.tasks)){
      tasks+=entry.tasks.length
      if(tasks>dailyMaxTotalTasks)return true
      for(const task of entry.tasks){
        if(typeof task?.title==='string')text+=task.title.length
        if(text>dailyMaxTotalText)return true
      }
    }
    if(text>dailyMaxTotalText)return true
  }
  return false
}
function validDailyChecklist(map,existingIds=new Set()){
  if(map===undefined)return true
  if(!dailyPlainObject(map)||dailyChecklistCapExceeded(map))return false
  const ids=new Set(existingIds)
  for(const [d,entry] of Object.entries(map)){
    if(!scheduleDateValid(d)||!dailyPlainObject(entry)||Object.keys(entry).length!==2||
      typeof entry.note!=='string'||entry.note.length>dailyMaxNote||entry.note.trim()!==entry.note||
      !Array.isArray(entry.tasks)||entry.tasks.length>dailyMaxTasks||!entry.note&&!entry.tasks.length)return false
    for(const task of entry.tasks){
      if(!validDailyTask(task)||ids.has(task.id))return false
      ids.add(task.id)
    }
  }
  return true
}
function dailyRecord(data,d){return data.dayChecklist?.[d]||{note:'',tasks:[]}}
function dailyDataWith(data,d,record){
  const next={...data},map={...(data.dayChecklist||{})}
  if(record.note||record.tasks.length)map[d]={note:record.note,tasks:record.tasks}
  else delete map[d]
  if(Object.keys(map).length)next.dayChecklist=map
  else delete next.dayChecklist
  return next
}
function dailyCount(record){
  return record.tasks.length?'Выполнено '+record.tasks.filter(x=>x.done).length+' из '+record.tasks.length:''
}
function dailyDetailsLink(d){
  const record=dailyRecord(db,d),count=dailyCount(record)
  return button('dailyChecklist:'+d,
    '<span>Дела дня'+(count?'<small>'+esc(count)+'</small>':'')+'</span>'+icon('right'),'row daily-details-link')
}
function dayDetails(d=day){
  if(!scheduleDateValid(d))return
  show(dayTitle(d),summary(cashFlow().filter(x=>x.day===d))+dailyDetailsLink(d)+rows(db.items.filter(x=>x.day===d)))
}
function canUndoDaily(d){
  return !!undoData&&undoContext?.kind==='dailyChecklist'&&undoContext.date===d
}
function dailyNoteMarkup(d,record){
  return button('dailyNote:'+d,
    '<span>Заметка дня<small class="daily-note-text">'+(record.note?esc(record.note):'Добавить заметку')+'</small></span>'+icon('right'),'row daily-note-row')
}
function dailyTasksMarkup(d,record){
  if(!record.tasks.length)return '<p class="daily-task-empty">На эту дату дел пока нет.</p>'
  return record.tasks.map(task=>'<div class="daily-task'+(task.done?' done':'')+'" data-task-id="'+task.id+'">'+
    '<label class="daily-task-toggle"><span class="check-control"><input type="checkbox" data-task-id="'+task.id+'" '+(task.done?'checked':'')+
    '><svg aria-hidden="true" viewBox="0 0 24 24"><path d="M5 12L10 17L19 7"/></svg></span>'+
    '<span class="daily-task-title">'+esc(task.title)+'</span></label>'+
    iconBtn('pencil','Изменить дело','dailyTaskEdit:'+d+':'+task.id)+'</div>').join('')
}
function refreshDailyChecklist(d){
  const view=sheet.querySelector('.daily-checklist')
  if(view?.dataset.date!==d)return
  const record=dailyRecord(db,d),list=view.querySelector('.daily-task-list')
  const previous=[...list.querySelectorAll('.daily-task')]
  const same=previous.length===record.tasks.length&&previous.every((row,i)=>row.dataset.taskId===record.tasks[i].id)
  if(same&&previous.length){
    // Keep the input and SVG mounted when only completion changes, so the
    // existing C9 stroke animation and keyboard focus are not reset.
    previous.forEach((row,i)=>{
      const task=record.tasks[i],input=row.querySelector('input[type=checkbox]')
      if(input.checked!==task.done)input.checked=task.done
      row.classList.toggle('done',task.done)
      row.querySelector('.daily-task-title').textContent=task.title
    })
  }else if(!same||!previous.length)list.innerHTML=dailyTasksMarkup(d,record)
  const note=view.querySelector('.daily-note-text')
  if(note)note.textContent=record.note||'Добавить заметку'
  view.querySelector('.daily-checklist-count').textContent=dailyCount(record)
  view.querySelector('[data-do^="dailyUndo:"]').hidden=!canUndoDaily(d)
  const add=view.querySelector('[data-do^="dailyTaskAdd:"]')
  add.disabled=record.tasks.length>=dailyMaxTasks
  add.textContent=add.disabled?'Лимит '+dailyMaxTasks+' дел':'＋ Добавить дело'
}
function saveDailyRecord(d,record,message){
  if(!scheduleDateValid(d))return false
  const next=dailyDataWith(db,d,record)
  if(dailyChecklistCapExceeded(next.dayChecklist)){
    appAlert('Достигнут лимит хранения дел и заметок. Удалите ненужные записи перед добавлением. Ничего не удалено автоматически.')
    return false
  }
  return commit(next,false,message,{kind:'dailyChecklist',date:d,keepSheet:true})
}
function dailyChecklist(d=day){
  if(!scheduleDateValid(d))return
  const record=dailyRecord(db,d)
  show('Дела дня',
    '<div class="daily-checklist" data-date="'+d+'"><p class="daily-checklist-date">'+esc(pretty(d,{weekday:'long',day:'numeric',month:'long',year:'numeric'}))+'</p>'+
    dailyNoteMarkup(d,record)+
    '<div class="daily-checklist-tools"><div><h3>Список дел</h3><small class="daily-checklist-count" role="status">'+esc(dailyCount(record))+'</small></div>'+
    '<button type="button" data-do="dailyUndo:'+d+'" class="text-action daily-undo" '+(canUndoDaily(d)?'':'hidden')+'>Отменить</button></div>'+
    '<button type="button" data-do="dailyTaskAdd:'+d+'" class="primary" '+(record.tasks.length>=dailyMaxTasks?'disabled':'')+'>'+
    (record.tasks.length>=dailyMaxTasks?'Лимит '+dailyMaxTasks+' дел':'＋ Добавить дело')+'</button>'+
    '<div class="daily-task-list">'+dailyTasksMarkup(d,record)+'</div>'+
    button('dailyTemplates:'+d,'<span>Шаблоны</span>'+icon('right'),'row daily-template-link')+
    button('dailyDayBack:'+d,'К сведениям о дне','secondary')+'</div>')
  const view=sheet.querySelector('.daily-checklist')
  view.addEventListener('change',event=>{
    const input=event.target
    if(!input.matches('.daily-task input[type=checkbox][data-task-id]'))return
    const current=dailyRecord(db,d),task=current.tasks.find(x=>x.id===input.dataset.taskId)
    if(!task)return refreshDailyChecklist(d)
    const done=input.checked
    if(done===task.done)return
    const next={...current,tasks:current.tasks.map(x=>x===task?{...x,done}:x)}
    if(saveDailyRecord(d,next,done?'Дело выполнено':'Дело снова в списке'))refreshDailyChecklist(d)
    else input.checked=task.done
  })
}
function dailyTaskForm(d,uid){
  if(!scheduleDateValid(d))return
  const current=dailyRecord(db,d),task=uid?current.tasks.find(x=>x.id===uid):null
  if(uid&&!task)return dailyChecklist(d)
  if(!task&&current.tasks.length>=dailyMaxTasks)return appAlert('На один день можно добавить до '+dailyMaxTasks+' дел.')
  simpleForm(task?'Изменить дело':'Новое дело',
    '<p class="daily-checklist-date">'+esc(pretty(d,{weekday:'long',day:'numeric',month:'long',year:'numeric'}))+'</p>'+
    field('Дело','dailyTitle',task?.title||'','required maxlength="'+dailyMaxTitle+'" autocomplete="off" placeholder="Например, проверить материалы"'),
    values=>{
      const title=values.dailyTitle.trim(),latest=dailyRecord(db,d),original=uid?latest.tasks.find(x=>x.id===uid):null
      if(!title||title.length>dailyMaxTitle||/[\r\n]/.test(title))return appAlert('Введите название дела.')
      if(uid&&!original)return appAlert('Дело уже недоступно.')
      if(!original&&latest.tasks.length>=dailyMaxTasks)return appAlert('На этот день уже добавлено максимум дел.')
      if(original&&original.title===title){dirty=false;return dailyChecklist(d)}
      const tasks=original?latest.tasks.map(x=>x===original?{...x,title}:x):[...latest.tasks,{id:id(),title,done:false}]
      if(saveDailyRecord(d,{...latest,tasks},original?'Дело изменено':'Дело добавлено'))dailyChecklist(d)
    },button('dailyBack:'+d,'К делам дня','secondary')+(task?button('dailyTaskDelete:'+d+':'+task.id,'Удалить дело','danger'):''))
}
function dailyNoteForm(d){
  if(!scheduleDateValid(d))return
  const record=dailyRecord(db,d)
  simpleForm('Заметка дня',
    '<p class="daily-checklist-date">'+esc(pretty(d,{weekday:'long',day:'numeric',month:'long',year:'numeric'}))+'</p>'+
    '<label>Заметка<textarea name="dailyNote" rows="5" maxlength="'+dailyMaxNote+'" placeholder="Напишите, что важно помнить">'+esc(record.note)+'</textarea></label><small class="daily-note-help">Заметка относится только к выбранной дате. Пустая заметка удаляется при сохранении.</small>',
    values=>{
      const note=values.dailyNote.trim(),current=dailyRecord(db,d)
      if(note.length>dailyMaxNote)return appAlert('Заметка не должна быть длиннее '+dailyMaxNote+' символов.')
      if(note===current.note){dirty=false;return dailyChecklist(d)}
      if(saveDailyRecord(d,{...current,note},note?'Заметка сохранена':'Заметка удалена'))dailyChecklist(d)
    },button('dailyBack:'+d,'К делам дня','secondary'))
}
function deleteDailyTask(d,uid){
  if(!scheduleDateValid(d))return
  const current=dailyRecord(db,d),tasks=current.tasks.filter(x=>x.id!==uid)
  if(tasks.length===current.tasks.length)return dailyChecklist(d)
  if(saveDailyRecord(d,{...current,tasks},'Дело удалено'))dailyChecklist(d)
}
function undoDailyChecklist(d){
  if(!canUndoDaily(d)||sheet.querySelector('.daily-checklist')?.dataset.date!==d)return
  if(commit(undoData,true,'Действие отменено',{keepSheet:true}))refreshDailyChecklist(d)
}

// Optional, explicitly applied personal checklist templates. Only titles
// are stored; no note, completed state, client, or scheduled information.
const dailyTemplateMax=30,dailyTemplateTasksMax=40,dailyTemplateNameMax=80
const dailyTemplateKey=x=>x.normalize('NFC').trim().replace(/\s+/gu,' ').toLocaleLowerCase('ru-RU')
const dailyTemplateTitle=x=>typeof x==='string'&&x.trim()===x&&x.length>0&&x.length<=dailyMaxTitle&&!/[\r\n]/.test(x)
function dailyTemplateUnique(titles){
  const seen=new Set()
  return titles.filter(t=>{const key=dailyTemplateKey(t);if(seen.has(key))return false;seen.add(key);return true})
}
function validDailyTemplates(value,globalIds,checklist){
  if(value===undefined)return true
  if(!Array.isArray(value)||value.length>dailyTemplateMax)return false
  const ids=new Set(globalIds)
  for(const record of Object.values(checklist||{}))for(const task of record.tasks)ids.add(task.id)
  for(const t of value){
    if(!dailyPlainObject(t)||Object.keys(t).length!==3||typeof t.id!=='string'||!/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/.test(t.id)||ids.has(t.id)||
      !dailyTemplateTitle(t.name)||t.name.length>dailyTemplateNameMax||
      !Array.isArray(t.titles)||!t.titles.length||t.titles.length>dailyTemplateTasksMax||!t.titles.every(dailyTemplateTitle)||dailyTemplateUnique(t.titles).length!==t.titles.length)return false
    ids.add(t.id)
  }
  return true
}
function dailyTemplateNewTitles(record,template){
  const exists=new Set(record.tasks.map(x=>dailyTemplateKey(x.title)))
  return dailyTemplateUnique(template.titles).filter(t=>!exists.has(dailyTemplateKey(t)))
}
function dailyTemplatePlan(data,d,template,makeId=id){
  const record=dailyRecord(data,d),titles=dailyTemplateNewTitles(record,template)
  if(record.tasks.length+titles.length>dailyMaxTasks)return {error:'На один день можно добавить до '+dailyMaxTasks+' дел. Шаблон не добавлен.'}
  if(!titles.length)return {count:0}
  const next=dailyDataWith(data,d,{...record,tasks:[...record.tasks,...titles.map(title=>({id:makeId(),title,done:false}))]})
  if(dailyChecklistCapExceeded(next.dayChecklist))return {error:'Достигнут лимит хранения дел. Шаблон не добавлен.'}
  return {next,count:titles.length}
}
function dailyTemplateSave(d,templates,message){
  const next={...db}
  if(templates.length)next.dailyTemplates=templates;else delete next.dailyTemplates
  return commit(next,false,message,{kind:'dailyTemplates',date:d,keepSheet:true})
}
function dailyTemplates(d){
  if(!scheduleDateValid(d))return
  const templates=db.dailyTemplates||[],undo=undoData&&undoContext?.kind==='dailyTemplates'&&undoContext.date===d
  show('Шаблоны дел','<section class="daily-template-panel">'+
    '<p>Сохраняйте повторяющиеся списки и добавляйте их в нужный день вручную.</p>'+
    (undo?button('dailyTemplateUndo:'+d,'Отменить последнее изменение','text-action'):'')+
    (templates.length?templates.map(t=>button('dailyTemplatePreview:'+d+':'+t.id,'<span>'+esc(t.name)+'<small>Дел: '+t.titles.length+'</small></span>'+icon('right'),'row daily-template-link')).join(''):'<p class="empty">Шаблонов пока нет.</p>')+
    (templates.length<dailyTemplateMax?button('dailyTemplateAdd:'+d,'Новый шаблон','primary'):
      '<p>Можно сохранить до '+dailyTemplateMax+' шаблонов.</p>')+
    (templates.length<dailyTemplateMax&&dailyRecord(db,d).tasks.length?button('dailyTemplateFromDay:'+d,'Из дел этого дня','secondary'):'')+
    button('dailyBack:'+d,'К делам дня','secondary')+'</section>')
}
function dailyTemplateForm(d,uid,fromDay=false){
  if(!scheduleDateValid(d))return
  const templates=db.dailyTemplates||[],template=uid?templates.find(t=>t.id===uid):null
  if(uid&&!template)return dailyTemplates(d)
  if(!template&&templates.length>=dailyTemplateMax)return appAlert('Достигнут лимит шаблонов.')
  // Prepopulate at most the template limit; when there are more, require
  // manually choosing titles instead of silently truncating the day.
  const from=dailyTemplateUnique(dailyRecord(db,d).tasks.map(t=>t.title))
  const titles=template?.titles||(fromDay&&from.length<=dailyTemplateTasksMax?from:[])
  simpleForm(template?'Изменить шаблон':'Новый шаблон',
    field('Название','templateName',template?.name||'','required maxlength="'+dailyTemplateNameMax+'" autocomplete="off" placeholder="Например, начало смены"')+
    (fromDay&&from.length>dailyTemplateTasksMax?'<p>В этом дне больше '+dailyTemplateTasksMax+' дел. Введите нужные вручную.</p>':'')+
    '<label>Дела — каждое с новой строки<textarea name="templateTitles" rows="6" maxlength="'+(dailyTemplateTasksMax*(dailyMaxTitle+1))+'" required placeholder="Проверить материалы">'+esc(titles.join('\n'))+'</textarea></label>'+
    '<small class="daily-note-help">До '+dailyTemplateTasksMax+' дел. Удалите лишние строки. Повторы не добавляются.</small>',
    values=>{
      const name=values.templateName.trim(),lines=values.templateTitles.split(/\r?\n/).map(x=>x.trim()).filter(Boolean),titles=dailyTemplateUnique(lines),latest=db.dailyTemplates||[]
      if(!dailyTemplateTitle(name)||name.length>dailyTemplateNameMax||!titles.length||titles.length>dailyTemplateTasksMax||!titles.every(dailyTemplateTitle))return appAlert('Введите название и от 1 до '+dailyTemplateTasksMax+' дел, каждое до '+dailyMaxTitle+' символов.')
      const old=uid?latest.find(t=>t.id===uid):null
      if(uid&&!old)return appAlert('Шаблон уже недоступен.')
      if(!old&&latest.length>=dailyTemplateMax)return appAlert('Достигнут лимит шаблонов.')
      if(old&&old.name===name&&JSON.stringify(old.titles)===JSON.stringify(titles)){dirty=false;return dailyTemplates(d)}
      const entry={id:old?.id||id(),name,titles},next=old?latest.map(t=>t===old?entry:t):[...latest,entry]
      if(dailyTemplateSave(d,next,'Шаблон сохранён'))dailyTemplates(d)
    },button('dailyTemplateBack:'+d,'К шаблонам','secondary')+
    (template?button('dailyTemplateDelete:'+d+':'+template.id,'Удалить шаблон','danger'):''))
}
function dailyTemplatePreview(d,uid){
  if(!scheduleDateValid(d))return
  const t=(db.dailyTemplates||[]).find(x=>x.id===uid)
  if(!t)return dailyTemplates(d)
  const record=dailyRecord(db,d),titles=dailyTemplateNewTitles(record,t),newKeys=new Set(titles.map(dailyTemplateKey)),limit=record.tasks.length+titles.length>dailyMaxTasks
  show(t.name,'<section class="daily-template-panel"><p class="daily-checklist-date">'+esc(pretty(d,{weekday:'long',day:'numeric',month:'long',year:'numeric'}))+'</p>'+
    '<p>'+(!titles.length?'Все дела уже добавлены.':limit?'Недостаточно места в списке дел.':'Будет добавлено дел: '+titles.length)+'</p>'+
    '<ul class="daily-template-preview">'+t.titles.map(title=>'<li>'+esc(title)+(newKeys.has(dailyTemplateKey(title))?'':'<small>Уже в списке</small>')+'</li>').join('')+'</ul>'+
    (titles.length&&!limit?button('dailyTemplateApply:'+d+':'+uid,'Добавить в этот день','primary'):'')+
    button('dailyTemplateEdit:'+d+':'+uid,'Изменить шаблон','secondary')+button('dailyTemplateBack:'+d,'К шаблонам','secondary')+'</section>')
}
function dailyTemplateApply(d,uid){
  if(!scheduleDateValid(d))return
  const template=(db.dailyTemplates||[]).find(t=>t.id===uid)
  if(!template)return dailyTemplates(d)
  const plan=dailyTemplatePlan(db,d,template)
  if(plan.error)return appAlert(plan.error)
  if(!plan.count)return dailyTemplatePreview(d,uid)
  if(commit(plan.next,false,'Добавлено дел: '+plan.count,{kind:'dailyChecklist',date:d,keepSheet:true}))dailyChecklist(d)
}
async function deleteDailyTemplateSafe(d,uid){
  if(await discard())return dailyTemplateRemove(d,uid)
}
function dailyTemplateRemove(d,uid){
  if(!scheduleDateValid(d))return
  const current=db.dailyTemplates||[],next=current.filter(x=>x.id!==uid)
  if(next.length===current.length)return dailyTemplates(d)
  if(dailyTemplateSave(d,next,'Шаблон удалён'))dailyTemplates(d)
}

function more() {
  const actionRow=(action,label)=>button(action,label+icon('right'),'row more-chevron')
  return `<section class="panel"><h1>Мой день</h1>

 ${actionRow('theme','Тема')}
 ${actionRow('reminders','Напоминания')}
 ${actionRow('services','Услуги и цены')}
 ${actionRow('inventory','Расходники')}
 ${actionRow('hours','Рабочая неделя')}
 ${actionRow('workexceptions','Исключения по датам')}
 ${actionRow('weekoverview:'+day,'Обзор недели')}
 ${actionRow('block','Добавить перерыв')}
 ${actionRow('waitlist','Лист ожидания')}
 ${privacyRow()}
 ${undoData ? button('undo', 'Отменить последнее действие', 'secondary') : ''}
 <h2>Данные</h2>
 <p id="backup-freshness" role="status">${esc(backupStatusText())}</p><p>Данные хранятся на этом устройстве. Резервная копия включает данные дневника, но не тему и оформление. Перед сменой телефона сохраните файл в «Файлах».</p>
  ${button('export', 'Сохранить резервную копию', 'primary')}${button('import', 'Восстановить из файла', 'secondary')}<input hidden type="file" id="file" accept=".json,application/json">
  ${recoverySection()}
  <details><summary>Подсказки и установка</summary><p>В сетке часов разведите или сведите два пальца, чтобы изменить масштаб. Тяните за стрелки вверх и вниз в углу записи, чтобы перенести её.</p><p>В Safari нажмите «Поделиться» → «На экран Домой» → «Открыть как веб-приложение». Начните вести записи после запуска с иконки.</p></details>
  <p id="offline">Проверяем доступ без интернета…</p><p class="build-label">Версия Crystal 9.13.1</p>${updateAvailable ? button('refreshApp','Установить обновление','secondary') : ''}</section>`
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
  const swipeAction = motion.swipeClickAction(e,target)
  if (e.target.closest('.swipe-row') && !swipeAction) return
  if (target?.closest('[inert]') || ((pinching||performance.now() < ignoreGridClick) && e.target.closest('.timeline,.multi-grid,.month-schedule'))) return
  if (!target) {
    const column=e.target.closest('.multi-column[data-day]')
    if(column&&performance.now()>=ignoreGridClick){
      const d=column.dataset.day,px=Number(column.closest('.multi-grid').dataset.scale)
      const slot=Math.max(0,Math.min(1425,Math.floor((e.clientY-column.getBoundingClientRect().top)/px/15)*15))
      if(scheduleDateValid(d))return itemForm('visit',null,{day:d,slot,len:Math.min(60,1440-slot)})
    }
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
  const [action, uid, value, len] = swipeAction.split(':')
  const item = find('items', uid)
  if (
    sheet.open &&
    ['quick', 'duplicate', 'delete', 'deletepayment', 'convert', 'unpay', 'message', 'visitactions', 'reschedule'].includes(action) &&
    !await discard()
  )
    return
  switch (action) {
    case 'layout':
      return viewPicker()
    case 'calendarview':
      if(!Object.hasOwn(calendarModes,uid))return
      calendarReturn=null
      if(uid===calendarView){setCalendarView(uid);return motion.closeSheet()}
      if(calendarPickerScroll){
        positions.set(calendarPickerScroll.key,calendarPickerScroll.top)
        calendarPickerScroll=null
      }
      setCalendarView(uid);motion.closeSheet()
      break
    case 'calendarreturn': {
      if(!calendarReturn||page!=='calendar'||calendarView!=='day')return
      const previous=calendarReturn
      calendarReturn=null
      day=previous.day
      setCalendarView(previous.mode,false)
      threeAnchor=previous.threeAnchor
      calendarPickerScroll=null
      positions.set(previous.key,previous.top)
      motion.closeSheet()
      render(previous.top)
      return
    }
    case 'calendaropenday':
      if(!scheduleDateValid(uid))return
      drillCalendarDay(uid);motion.closeSheet()
      break
    case 'move':
      return itemForm(item.type, item)
    case 'privacy': {
      hiddenMoney = !hiddenMoney
      localStorage.setItem(storageKey + 'hide', hiddenMoney ? '1' : '0')
      if (page === 'money' && !sheet.open) { updateFinance(true); return }
      if (page === 'more' && !sheet.open) { motion.blinkEye(app.querySelector('.privacy-eye'), hiddenMoney); return }
      if(page==='calendar'&&!sheet.open){
        motion.blinkEye(app.querySelector('.privacy-eye'),hiddenMoney)
        if(multiView()||calendarView==='month')return
        const fresh=document.createElement('template');fresh.innerHTML=calendar()
        const oldMoney=app.querySelector('.stats-money'), nextMoney=fresh.content.querySelector('.stats-money')
        if(oldMoney&&nextMoney){motion.rollMoney(oldMoney,nextMoney.textContent,true);oldMoney.setAttribute('aria-label',nextMoney.getAttribute('aria-label'))}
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
      calendarReturn=null
      day = today();if(calendarView==='three')threeAnchor=day
      if (page !== 'money') page = 'calendar'
      positions.delete(day)
      if(page==='calendar'&&(multiView()||calendarView==='month'))positions.delete(calendarPositionKey())
      break
    case 'slot':
      return itemForm('visit', null, {
        slot: +uid,
        len: Math.min(60, gaps(day).find(([a]) => a === +uid)[1] - Number(uid)),
      })
    case 'choose': {
      const start=Number(value),duration=Number(len)
      if(!scheduleDateValid(uid)||uid<today()||!validWindowLength(duration)||!Number.isInteger(start)||!slots(uid,duration).includes(start)){
        toast('Это время уже недоступно. Выберите другое окно.')
        return windows(validWindowLength(duration)?duration:60)
      }
      return itemForm('visit',null,{day:uid,slot:start,len:duration,durationIntent:true})
    }
    case 'refreshApp':
      if(!dirty||await appConfirm('Обновить приложение? Несохранённые изменения будут потеряны.', 'Обновить')) location.reload()
      return
    case 'theme':
      return theme.open()
    case 'reminders':
      return reminders.open(show, () => db.items)
    case 'inventory':
      if(sheet.open&&!await discard())return
      return inventoryList()
    case 'inventoryshopping':
      if(sheet.open&&!await discard())return
      return inventoryShopping()
    case 'inventoryshoppingcopy':
      return inventoryShoppingCopy()
    case 'inventoryitem':
      if(sheet.open&&!await discard())return
      return inventoryDetail(uid)
    case 'inventoryjournal':
      if(sheet.open&&!await discard())return
      return inventoryJournal(uid)
    case 'inventoryedit':
      if(sheet.open&&!await discard())return
      return uid&&!find('inventory',uid)?inventoryList():inventoryForm(find('inventory',uid))
    case 'inventorychange':
      if(sheet.open&&!await discard())return
      return inventoryChange(uid,value)
    case 'inventorydelete':
      if(sheet.open&&!await discard())return
      return inventoryDelete(uid)
    case 'services':
      return services()
    case 'service':
      return service(find('services', uid))
    case 'hours':
      return hours()
    case 'workexceptions':
      if(sheet.open&&!await discard())return
      return workExceptions()
    case 'workexception':
      if(sheet.open&&!await discard())return
      return workExceptionForm(uid||day)
    case 'windows':
      return windows(+uid || 60)
    case 'waitlist':
      return waitlist()
    case 'wait':
      return waiting(uid)
    case 'waitedit':
      return waiting(find('wait', uid).client, find('wait', uid))
    case 'convert':
      return waitMatching(uid)
    case 'waitslot': {
      const x=find('wait',uid),start=Number(len),d=value
      if(!x)return waitlist()
      if(!waitSlotAvailable(x,d,start)){
        toast('Это время уже недоступно. Выберите другое окно.')
        return waitMatching(uid)
      }
      const service=(db.services||[]).find(s=>s.title.trim().toLocaleLowerCase('ru')===x.title.trim().toLocaleLowerCase('ru'))
      const preset={...x,...(service?{amount:service.amount}:{})}
      return itemForm('visit',null,{client:x.client,preset,day:d,slot:start,wait:uid})
    }
    case 'weekoverview':
      return weekOverview(uid||day)
    case 'weekback':
      if(page==='calendar')return monthGrid()
      return motion.closeSheet()
    case 'weekopen':
      if(!scheduleDateValid(uid))return
      if(page==='calendar'&&(multiView()||calendarView==='month'))drillCalendarDay(uid)
      else{if(calendarReturn&&uid!==day)calendarReturn=null;day=uid;page='calendar';if(multiView()||calendarView==='month')setCalendarView('day')}
      motion.closeSheet()
      break
    case 'details':
      return dayDetails(day)
    case 'dailyChecklist':
      return dailyChecklist(uid)
    case 'dailyTemplates':
      return dailyTemplates(uid)
    case 'dailyTemplateAdd':
      return dailyTemplateForm(uid)
    case 'dailyTemplateFromDay':
      return dailyTemplateForm(uid,null,true)
    case 'dailyTemplatePreview':
      return dailyTemplatePreview(uid,value)
    case 'dailyTemplateEdit':
      return dailyTemplateForm(uid,value)
    case 'dailyTemplateApply':
      return dailyTemplateApply(uid,value)
    case 'dailyTemplateDelete':
      return deleteDailyTemplateSafe(uid,value)
    case 'dailyTemplateBack':
      if(await discard()){dirty=false;return dailyTemplates(uid)}
      return
    case 'dailyTemplateUndo':
      if(undoData&&undoContext?.kind==='dailyTemplates'&&undoContext.date===uid&&commit(undoData,true,'Действие отменено',{keepSheet:true}))return dailyTemplates(uid)
      return
    case 'dailyTaskAdd':
      return dailyTaskForm(uid)
    case 'dailyTaskEdit':
      return dailyTaskForm(uid,value)
    case 'dailyTaskDelete':
      return deleteDailyTask(uid,value)
    case 'dailyNote':
      return dailyNoteForm(uid)
    case 'dailyUndo':
      return undoDailyChecklist(uid)
    case 'dailyBack':
      if(await discard()){dirty=false;return dailyChecklist(uid)}
      return
    case 'dailyDayBack':
      return dayDetails(uid)
    case 'partial':
    case 'adjust':
      return paymentForm(item, Number(value))
    case 'split':
      return paymentForm(item, NaN, 'split')
    case 'card':
    case 'cash': {
      const amount = item.amount - paid(item)
      if (amount > 0) applyPayments(item, [...payments(item), { day: today(), amount, pay: action }])
      return
    }
    case 'quick':
      return payment(item)
    case 'visitactions':
      return visitActions(item)
    case 'visitstatus':
      return setVisitStatus(item, value)
    case 'reschedule':
      return rescheduleVisit(item)
    case 'rescheduleedit': {
      const form = sheet.querySelector('.visit-reschedule')
      if (!item || !form) return
      const d = form.elements.day.value, t = minutes(form.elements.start.value)
      const draftSchedule = d && Number.isFinite(t) && t >= 0 && t < 1440 ? { day:d, start:t } : null
      itemForm('visit', item, { draftSchedule })
      dirty = !!draftSchedule && (draftSchedule.day !== item.day || draftSchedule.start !== item.start)
      return
    }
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
    case 'duplicateProfile':
      if (await discard()) return profile(uid)
      return
    case 'clientPhone': {
      const person = find('clients',uid)
      if (!person || !nationalPhone(person.phone)) return
      const phone = displayPhone(person.phone)
      try {
        if (!navigator.clipboard?.writeText) throw new Error('Clipboard unavailable')
        await navigator.clipboard.writeText(phone)
        if (target.isConnected) { target.textContent = 'Скопировано'; setTimeout(()=>{if(target.isConnected) target.textContent='Скопировать'},2200) }
      } catch {
        show('Телефон клиента', '<textarea class="client-draft" rows="2" readonly aria-label="Телефон">'+esc(phone)+'</textarea>'+button('copy','Скопировать','primary')+'<p class="client-copy-help">Можно выделить и скопировать номер вручную.</p>')
        sheet.querySelector('textarea').select()
      }
      return
    }
    case 'message': {
      if (!item || item.type !== 'visit') return
      const message = `Здравствуйте, ${clientName(item.client)}! Напоминаю о записи на ${pretty(item.day, { day: 'numeric', month: 'long' })} в ${time(item.start)}.`
      show(
        'Напоминание',
        `<textarea class="client-draft" rows="7" aria-label="Текст сообщения">${esc(message)}</textarea>${button('copy', 'Скопировать', 'primary')}<p class="client-copy-help">Текст можно скопировать и отправить самостоятельно.</p>`,
      )
      return
    }
    case 'copy': {
      const message = sheet.querySelector('textarea')
      if (!message) return
      try {
        if (!navigator.clipboard?.writeText) throw new Error('Clipboard unavailable')
        await navigator.clipboard.writeText(message.value)
        if (message.isConnected) motion.closeSheet()
        toast('Текст скопирован')
      } catch {
        message.focus({preventScroll:true})
        message.select()
        const help = sheet.querySelector('.client-copy-help')
        if (help) help.textContent = 'Текст выделен. Выберите «Скопировать» в меню.'
      }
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
      if (notice.querySelector('.undo')) dismissNotice(false)
      if (action === page) {
        // Multi-day grids have their own explicit Today navigation. Retapping
        // an already selected tab must not silently reset a week to midnight.
        if(page==='calendar'&&(multiView()||calendarView==='month'))return
        const area = app.querySelector('.panel,.scroller')
        const line = area.querySelector('.now')
        const y = line ? area.scrollTop + line.getBoundingClientRect().top - area.getBoundingClientRect().top - area.clientHeight * .35 : 0
        area.scrollTo({ top: y, behavior: motion.isReduced('list') ? 'instant' : 'smooth' })
        return
      }
      page = action
      break
    case 'date':
      if(!scheduleDateValid(uid))return
      if(uid!==day)calendarReturn=null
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
      calendarReturn=null
      if(page==='calendar'){if(calendarView==='schedule'||calendarView==='day')day=shift(day,7*n);else changeCalendarPeriod(n)}
      else if (period === 'week') day = shift(day, 7 * n)
      else if (period === 'day') day = shift(day, n)
      else day = moveMonth(day, period === 'year' ? 12 * n : n)
      if (day.length > 10) day = '9999-12-31'
      if(day<'1900-01-01')day='1900-01-01'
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
    case 'clientfavorite':
      return toggleClientFavorite(uid,target)
    case 'clientInsights':
      return clientInsights()
    case 'insightPrev':
    case 'insightNext':
    case 'insightToday':
      if(!sheet.querySelector('.client-insights'))return
      clientInsightState.date=action==='insightToday'?today():
        clientInsightDate(clientInsightState.date,clientInsightState.range,action==='insightPrev'?-1:1)
      return refreshClientInsightPeriod()
    case 'insightMore':
      if(!sheet.querySelector('.client-insights'))return
      clientInsightState.limit+=15
      return refreshClientRebooking()
    case 'search':
      return search()
    case 'financeFilters':
      return financeFilterDialog()
    case 'financeResetDraft': {
      sheet.querySelector('[name=financeKind]').value='all'
      sheet.querySelector('[name=financeMethod]').value='all'
      const input=sheet.querySelector('#finance-search')
      input.value=''; input.dispatchEvent(new Event('input',{bubbles:true}))
      return
    }
    case 'financeApply':
      applyFinanceCriteria(financeDraft())
      motion.closeSheet()
      revealFinanceResults()
      return
    case 'financeReset':
      applyFinanceCriteria({kind:'all',method:'all',query:''})
      revealFinanceResults()
      return
    case 'financeReport':
      return financeReport()
    case 'financeGoal':
      return financeGoalDialog(uid)
    case 'financeGoalRemove':
      return removeFinanceGoal(uid)
    case 'financeCsv':
      return downloadFinanceCsv()
    case 'export':
      return backup()
    case 'import':
      if (!restoringBackup) return document.querySelector('#file')?.click()
      return
    case 'recover':
      return recoverPrevious()
    case 'exportRecovery':
      return exportRecovery()
    case 'dismissReminder':
      dismissNotice(); return
    default:
      return
  }
  render()
})
document.addEventListener('input', (e) => {
  if(e.target.dataset.pulse&&!hiddenMoney)showFinancePulse(e.target.closest('.chart'),Number(e.target.value))
  if (e.target.id === 'filter') {
    app.querySelector('.panel').scrollTop = 0
    const finishMove = motion.track(app, '.person')
    filterClients(e.target)
    finishMove()
  }
})

document.addEventListener('change', e => {
  if (e.target.id !== 'client-mode' || !Object.hasOwn(availableClientModes(),e.target.value)) return
  clientMode = e.target.value
  const list = app.querySelector('#client-list')
  if (!list) return
  const finishMove = motion.track(app,'.person')
  list.innerHTML = clientListMarkup()
  filterClients(app.querySelector('#filter'))
  app.querySelector('.panel').scrollTop = 0
  finishMove()
})
function downloadBackup(raw, filename) {
  // Keep the original JSON shape and bytes. A browser download cannot prove the file reached Files.
  const parsed = JSON.parse(raw)
  if (!validBackup(parsed)) throw Error('invalid backup')
  const link = document.createElement('a')
  link.href = URL.createObjectURL(new Blob([raw], { type: 'application/json' }))
  link.download = filename
  try { document.body.append(link); link.click() } finally {
    link.remove(); setTimeout(() => URL.revokeObjectURL(link.href), 60000)
  }
}
function backup() {
  // Another window may have saved newer data. Hash the exact validated bytes
  // passed to Blob, never an in-memory copy that may be older.
  let latest, raw
  const date=today()
  try {
    latest=localStorage.getItem(storageKey)
    if (latest===null&&snapshot!==null)throw Error()
    raw=latest===null?JSON.stringify(db):latest
    downloadBackup(raw,'Мой-день-'+date+'.json')
  } catch { return appAlert('Не удалось подготовить резервный файл. Обновите страницу перед экспортом.') }
  // A unique pending marker prevents old asynchronous results (including
  // another tab's export, or two exports on the same day) becoming authoritative.
  const marker=JSON.stringify({version:1,date,request:globalThis.crypto?.randomUUID?.()||Date.now()+'-'+Math.random()})
  try { localStorage.setItem(exportSignatureKey,marker);pendingBackupMarker=marker } catch { pendingBackupMarker=null }
  try { localStorage.setItem(exportKey,date) }
  catch {
    pendingBackupMarker=null
    refreshBackupStatus()
    toast('Резервный файл подготовлен. Дату экспорта сохранить не удалось.')
    return
  }
  let unchanged=true
  try { unchanged=localStorage.getItem(storageKey)===snapshot } catch {}
  render()
  toast(unchanged?'Резервный файл подготовлен. Проверьте сохранение':'Копия подготовлена. Перезагрузите страницу')
  if(pendingBackupMarker!==marker)return
  backupDigest(raw).then(digest=>{
    try {
      if(digest&&localStorage.getItem(exportSignatureKey)===marker&&backupDate()===date)
        localStorage.setItem(exportSignatureKey,JSON.stringify({version:1,date,digest}))
    } catch {}
    if(pendingBackupMarker===marker)pendingBackupMarker=null
    refreshBackupStatus()
  })
}
function exportRecovery() {
  const recovery = readRecovery()
  if (!recovery || recovery.invalid) return appAlert('Предыдущая локальная копия недоступна.')
  try { downloadBackup(recovery.copy.payload, 'Мой-день-предыдущая-' + today() + '.json') }
  catch { return appAlert('Не удалось подготовить предыдущую копию.') }
  toast('Предыдущая копия подготовлена. Проверьте сохранение')
}

function validBackup(data) {
  const date = (d) => typeof d === 'string' && /^\d{4}-\d\d-\d\d$/.test(d) && dateKey(asDate(d)) === d
  const money = (n) => Number.isSafeInteger(n) && n > 0 && n < 1e11
  const validMethod = p => methods.includes(p.pay) || p.pay === 'split' &&
    money(p.split?.cash) && money(p.split?.card) && p.split.cash + p.split.card === p.amount
  const title = (x) => typeof x.title === 'string' && x.title.trim()
  const length = (x) => Number.isInteger(x.duration) && x.duration >= 15 && x.duration <= 1440
  const ids = new Set()
  if (!Array.isArray(data?.clients) || !Array.isArray(data.items)) return false
  if (!validIncomeGoals(data.goals)) return false
  if(data.inventory!==undefined&&(!Array.isArray(data.inventory)||data.inventory.length>inventoryMaxItems||!data.inventory.every(validInventoryItem)||data.inventory.reduce((n,x)=>n+(x.history?.length||0),0)>inventoryHistoryLimit))return false
  for (const list of [data.clients, data.items, data.services ?? [], data.wait ?? [], data.inventory ?? []]) {
    if (!Array.isArray(list)) return false
    for (const x of list) {
      if (typeof x?.id !== 'string' || !/^[-a-f0-9]{36}$/.test(x.id) || ids.has(x.id)) return false
      ids.add(x.id)
    }
  }
  if (!validDailyChecklist(data.dayChecklist,ids)) return false
  if (!validDailyTemplates(data.dailyTemplates,ids,data.dayChecklist)) return false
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
  if(data.workExceptions!==undefined&&(
    !data.workExceptions||typeof data.workExceptions!=='object'||Array.isArray(data.workExceptions)||
    !Object.entries(data.workExceptions).every(([d,hours])=>date(d)&&d>='1900-01-01'&&d<='9999-12-31'&&validWorkException(hours))
  ))return false
  if (
    !data.clients.every(
      (c) =>
        typeof c.name === 'string' &&
        c.name.trim() &&
        typeof c.phone === 'string' &&
        typeof c.note === 'string' && clientTagsValid(c.tags) && (c.favorite===undefined||typeof c.favorite==='boolean'),
    )
  )
    return false
  const clients = new Set(data.clients.map((c) => c.id))
  if (![...(data.services || [])].every((x) => title(x) && money(x.amount) && length(x) && catalogCategoryValid(x.category))) return false
  if (
    ![...(data.wait || [])].every(
      (x) => title(x) && clients.has(x.client) && date(x.day) && length(x) && typeof x.note === 'string' && !waitPreferenceError(x),
    )
  )
    return false
  return data.items.every((x) => {
    if (
      !date(x.day) ||
      !title(x) ||
      typeof x.note !== 'string' ||
      (x.status !== undefined && (typeof x.status !== 'string' || !Object.hasOwn(statusNames, x.status)))
    )
      return false
    if (x.type !== 'visit' && x.payments?.length) return false
    if (
      x.payments !== undefined &&
      (!Array.isArray(x.payments) ||
        !x.payments.every((p) => p && typeof p === 'object' && !Array.isArray(p) && date(p.day) && money(p.amount) && validMethod(p)) ||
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
    if (x.type === 'visit') return clients.has(x.client) && (x.pay === '' || methods.includes(x.pay) ||
      x.pay === 'split' && Array.isArray(x.payments) && x.payments.at(-1)?.pay === 'split')
    return ['income', 'expense'].includes(x.type) && validMethod(x)
  })
}
document.addEventListener('change', async (e) => {
  if (e.target.id !== 'file' || !e.target.files.length) return
  const file = e.target.files[0]
  e.target.value = ''
  if (restoringBackup) return
  restoringBackup = true
  try {
    if (file.size > backupImportByteLimit) {
      appAlert('Резервная копия слишком большая (больше 10 МБ). Текущие данные не изменены.')
      return
    }
    const data = JSON.parse(await file.text())
    if(dailyChecklistCapExceeded(data?.dayChecklist)){
      appAlert('В резервной копии превышен лимит хранения дел и заметок. Текущие данные не изменены.')
      return
    }
    if (!validBackup(data)) throw Error()
    if (!await appConfirm(`Заменить текущие данные копией? Клиентов: ${data.clients.length}, записей и операций: ${data.items.length}. Перед заменой текущие данные будут сохранены в единственную локальную копию.`, 'Восстановить', true)) return
    if (!restoreSafely(data)) return
    render(); toast('Данные восстановлены', true)
  } catch {
    appAlert('Не удалось прочитать резервную копию')
  } finally { restoringBackup = false }
})
let swipe,calendarTouchActive=false
// Do not replace a scrolling calendar while a finger is held, even when no
// horizontal swipe has been recognized. Document-level release sees gestures
// that end outside the app. Native inertia is covered by main.moving.
document.addEventListener('touchstart',event=>{
  if(page==='calendar'&&event.target.closest?.('#app .scroller,#app .week'))calendarTouchActive=true
},{capture:true,passive:true})
for(const name of ['touchend','touchcancel'])document.addEventListener(name,event=>{
  if(!event.touches.length)calendarTouchActive=false
},{capture:true,passive:true})
window.addEventListener('blur',()=>{calendarTouchActive=false})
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
    if (!swipe || dragging || pinching || performance.now()<ignoreGridClick){swipe=null;return}
    const touch = event.changedTouches[0]
    const dx = touch.clientX - swipe.start.clientX
    const dy = touch.clientY - swipe.start.clientY
    const step = swipe.step
    swipe = null
    if (Math.abs(dx) > 65 && Math.abs(dx) > 2 * Math.abs(dy)) {
      calendarReturn=null
      if(page==='calendar'&&(multiView()||calendarView==='month')){ignoreGridClick=performance.now()+350;changeCalendarPeriod(dx<0?1:-1)}
      else day = shift(day, dx < 0 ? step : -step)
      render()
    }
  },
  { passive: true },
)
let updateAvailable=false, updateRegistration, lastUpdateCheck=0
function announceUpdate(version){
  if(!version || version===BUILD_VERSION)return
  updateAvailable=true
  if(!document.querySelector('dialog[open]')&&!dragging&&!pinching&&!calendarTouchActive&&!app.querySelector('main.moving')&&!notice.textContent.trim()){
    writeNotice('Доступно обновление приложения ')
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

// Schedule rows/free intervals depend on appointments and work hours,
// not on the clock. At a minute boundary only move the existing Now marker
// after the last row whose start is <= current minute (the render rule).
// All appointment controls, focus, animated sums and scroll nodes survive.
function updateScheduleNow(marker,minute){
  const schedule=marker?.parentElement
  if(!schedule?.matches('.schedule')||!marker.matches('button.now'))return
  const rows=[...schedule.children].filter(el=>el.matches('.entry,.gap'))
  const start=el=>Number(el.dataset.start??el.dataset.do?.split(':')[1])
  const following=rows.find(el=>start(el)>minute)
  const timeLabel=marker.querySelector('time')
  if(timeLabel)timeLabel.textContent=time(minute)
  const focused=document.activeElement===marker
  if(following){
    if(marker.nextElementSibling!==following)schedule.insertBefore(marker,following)
  }else{
    const last=rows.at(-1)
    if(last&&last.nextElementSibling!==marker)last.after(marker)
  }
  if(focused&&document.activeElement!==marker)marker.focus({preventScroll:true})
}
let lastDay = today(),idleTickTimer=0
function tick() {
  if (dragging || pinching || document.querySelector('dialog[open]')) return
  if(page==='calendar'&&(calendarTouchActive||app.querySelector('main.moving'))){
    if(!idleTickTimer)idleTickTimer=setTimeout(()=>{idleTickTimer=0;tick()},350)
    return
  }
  clearTimeout(idleTickTimer);idleTickTimer=0
  if(updateAvailable&&!notice.textContent)announceUpdate('new')
  checkUpdate()
  if (lastDay !== today()) {
    if (day === lastDay){calendarReturn=null;day=today()}
    lastDay = today()
    refreshBackupStatus()
    if (page === 'calendar' || page === 'money') render()
  }
  if (page !== 'calendar') return
  if(multiView()){updateMultiNow();return}
  const line = app.querySelector('.now time')
  if (line && line.textContent !== time(now())) { if(timeline){line.textContent=time(now());layoutTimeline(app.querySelector('.timeline'))}else updateScheduleNow(line.closest('.now'),now()) }
}
setInterval(tick, 30000)
window.addEventListener('pageshow', tick)
sheet.addEventListener('close', () => {
  const saved=calendarPickerScroll
  calendarPickerScroll=null
  if(saved?.scroll.isConnected&&calendarPositionKey()===saved.key){
    saved.scroll.scrollTop=saved.top
    positions.set(saved.key,saved.top)
  }
  tick()
})
document.addEventListener('visibilitychange', () => { if (!document.hidden) tick() })
render()
window.theme?.mount()
reminders.setLocalPresenter({
  canShow: () => !document.hidden && !sheet.open && !confirmation.open && !timeDialog.open && !dragging && !pinching && !notice.textContent.trim(),
  show: ({ count, minutes }) => {
    // Use the existing notice surface, never interrupt a dialog or overwrite Undo.
    const wording = count === 1 ? `Скоро запись · через ${minutes} мин` : `Скоро записей: ${count} · ближайшая через ${minutes} мин`
    writeNotice(wording + ' ')
    notice.insertAdjacentHTML('beforeend', button('dismissReminder', 'Закрыть', 'undo'))
    clearTimeout(toastTimer)
    toastTimer = setTimeout(() => { if (notice.querySelector('[data-do="dismissReminder"]')) dismissNotice() }, 7000)
  }
})
sheet.addEventListener('close', () => reminders.checkLocal())
reminders.refresh(db.items)
