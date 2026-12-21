const app = document.querySelector('#app')
const sheet = document.querySelector('#sheet')
const notice = document.querySelector('#notice')
const storageKey = 'atelier-v1:' + new URL('./', location.href).pathname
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
const rub = amount => hiddenMoney ? '•••' : rubles.format(amount / 100) + '\u00a0₽'
const amountInput = cents => String(cents / 100).replace('.', ',')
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
let undoData,
  toastTimer,
  dirty = false
function toast(message, reversible = false) {
  notice.textContent = message + ' '
  if (undoData && reversible) notice.insertAdjacentHTML('beforeend', button('undo', 'Отменить', 'undo'))
  clearTimeout(toastTimer)
  toastTimer = setTimeout(() => (notice.textContent = ''), 3200)
}
function commit(next, undo = false, message = 'Сохранено') {
  try {
    if (localStorage.getItem(storageKey) !== snapshot) {
      alert('Данные изменились в другом окне. Обновите страницу перед сохранением.')
      return false
    }
    if (!validBackup(next)) {
      alert('Некорректные данные. Проверьте поля и дату.')
      return false
    }
    const data = JSON.stringify(next)
    localStorage.setItem(storageKey, data)
    undoData = undo ? null : db
    dirty = false
    snapshot = data
    db = next
    motion.closeSheet()
    toast(undo ? 'Действие отменено' : message, !undo)
    return true
  } catch {
    alert('Сохранение не удалось. Проверьте свободное место и доступ к хранилищу.')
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
  const values = { Доходы: t.income, Расходы: t.expense, Прибыль: t.income - t.expense }
  const cells = Object.entries(values).map(
    ([label, amount]) =>
      `<div><small>${label}</small><strong data-amount="${amount}">${rub(amount)}</strong></div>`,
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
const eye = () =>
  iconBtn(hiddenMoney ? 'hide' : 'eye', hiddenMoney ? 'Показать суммы' : 'Скрыть суммы', 'privacy')

let timeline = localStorage.getItem(storageKey + 'grid') === '1'
const scale = 3.2
function hourly(list) {
  const hours = Array.from(
    { length: 24 },
    (_, i) => `<div class="rule" style="top:${i * 60 * scale}px"><small>${pad(i)}:00</small></div>`,
  )
  const blocks = list.map(
    (
      x,
    ) => `<div class="bar ${x.duration <= 35 ? 'compact' : ''} ${paid(x) && paid(x) === x.amount ? 'settled' : ''}" style="top:${x.start * scale}px;height:${x.duration * scale - 2}px">
 ${button('edit:' + x.id, `<b>${time(x.start)} · ${esc(clientName(x.client) || x.title)}</b>${x.duration >= 25 ? `<small>${esc(x.title)} · ${time(end(x))} ${x.amount ? rub(x.amount) : ''}</small>` : ''}`, 'event')}
 ${button('move:' + x.id, icon('move'), 'drag')}</div>`,
  )
  return `<div class="timeline" style="height:${1440 * scale}px">${hours.join('')}${blocks.join('')}
 ${day === today() ? `<div class="now" style="top:${now() * scale}px"><time>${time(now())}</time><i></i></div>` : ''}</div>`
}
let dragging = false
app.addEventListener('pointerdown', (e) => {
  const handle = e.target.closest('.drag')
  if (!handle || !e.isPrimary || e.button !== 0) return
  const x = find('items', handle.dataset.do.split(':')[1]),
    bar = handle.parentElement
  handle.setPointerCapture(e.pointerId)
  let t = x.start
  dragging = true
  handle.onpointermove = (ev) => {
    t = Math.min(
      1440 - x.duration,
      Math.max(0, x.start + 15 * Math.round((ev.clientY - e.clientY) / (15 * scale))),
    )
    bar.style.translate = '0 ' + (t - x.start) * scale + 'px'
    bar.classList.add('lift')
    bar.querySelector('b').textContent = time(t) + ' – ' + time(t + x.duration)
    bar.classList.toggle('clash', !!conflict(day, t, x.duration, x.id))
  }
  handle.onlostpointercapture =
    handle.onpointercancel =
    handle.onpointerup =
      (ev) => {
        handle.onlostpointercapture =
          handle.onpointercancel =
          handle.onpointerup =
          handle.onpointermove =
            null
        dragging = false
        swipe = null
        if (t !== x.start && ev.type === 'pointerup') {
          const error = conflict(day, t, x.duration, x.id)
          const [a, b] = work(day)
          if (error) toast(error)
          else if (
            confirm('Перенести на ' + time(t) + (t < a || t + x.duration > b ? ' вне смены' : '') + '?')
          ) {
            commit({ ...db, items: db.items.map((y) => (y === x ? { ...x, start: t } : y)) })
          }
        }
        if (bar.classList.contains('lift')) render(app.querySelector('.scroller').scrollTop)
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
 <div class="stats">${button('details', clientsCount(visits.length), '')}${button('details', rub(net.income), '')}${button('windows', windowCount(intervals.length), '')}</div></header>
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
  const keepEmpty = page === 'calendar' && empty && html.includes('class="empty-day"')
  if (keepEmpty) {
    const next = document.createElement('template')
    next.innerHTML = html
    const root = next.content
    for (const selector of ['.head', '.month', '.week', '.stats', '.empty-day b']) {
      const current = main.querySelector(selector)
      const replacement = root.querySelector(selector)
      if (!current.isEqualNode(replacement)) current.replaceWith(replacement)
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
  return button(action,
    `<span class="row-title">${esc(title)}</span>${visit ? '<span class="row-service">' + esc(x.title) + '</span>' : ''}
     <small>${pretty(x.day)} ${visit && !operation ? time(x.start) : ''} · ${note}</small><b class="${tone}">${amount}</b>`,
    'row record' + (partial || outstanding || amount.length > 11 ? ' stacked' : ''))

}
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
function updateFinance() {
  const panel = app.querySelector('.panel')
  const next = document.createElement('template')
  next.innerHTML = finance()
  const segment = panel.querySelector('.segment')
  segment.style.cssText = next.content.querySelector('.segment').style.cssText
  for (const button of segment.children) {
    const selected = button.dataset.do === 'period:' + period
    button.classList.toggle('chosen', selected)
    button.setAttribute('aria-pressed', selected)
  }
  for (const selector of ['.head [data-do="privacy"]', '.datebar .month', '.profit', '.plot',
    '.balance .pair', 'details', '.operations']) {
    const old = panel.querySelector(selector)
    const fresh = next.content.querySelector(selector)
    if (old.open) fresh.open = true
    if (old.isEqualNode(fresh)) continue
    if (selector.startsWith('.head')) old.replaceWith(fresh)
    else {
      const prior = old.querySelector('polyline')?.getAttribute('points')
      old.replaceChildren(...fresh.childNodes)
      if (selector === '.plot') motion.plot(old, prior)
      else if (selector === '.balance .pair') old.querySelectorAll('b').forEach(el => motion.refresh(el))
      else motion.refresh(old)
    }
  }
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
 <div class="glass balance">Прибыль
 <div class="profit"><strong>${rub(profit)}</strong>${before && !hiddenMoney ? `<small class="${profit >= before ? 'in' : 'out'}">${profit >= before ? '↗' : '↘'} ${Math.abs(((profit - before) * 100) / before).toFixed(1).replace('.', ',')}%</small>` : ''}</div>
 <div class="plot">${hiddenMoney ? '' : chart(a, b, items)}</div>
 <div class="pair"><span>Доходы<b>${rub(t.income)}</b></span><span>Расходы<b>${rub(t.expense)}</b></span></div></div>
 <div class="pair">${button('expense', '− Расход', 'secondary')}${button('income', '＋ Доход', 'secondary')}</div>
 <details><summary>Аналитика${outstanding ? " · ожидается " + rub(outstanding) : ""}</summary>
 <p>Прибыль за прошлый период · ${rub(before)}</p>
 <p>По способам оплаты, за вычетом расходов<br>${methods.filter(k => k !== 'sbp' || items.some(x => x.pay === k)).map(k => wallets[k] + ' · ' + rub(t[k])).join('<br>')}</p>
 <p>Визитов · ${visits.length}<br>Средняя стоимость · ${rub(visits.length ? Math.round(sum(visits, (x) => x.amount) / visits.length) : 0)}</p>
 <h3>Оплаты по услугам</h3>${
   [...groups]
     .sort((a, b) => b[1] - a[1])
     .map(([k, v]) => `<p>${esc(k)} · ${rub(v)}</p>`)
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
  sheet.querySelector('form').onsubmit = (e) => {
    e.preventDefault()
    const data = Object.fromEntries(new FormData(e.target))
    if (c && data.phone === displayPhone(c.phone)) data.phone = c.phone
    data.name = data.name.trim()
    if (!data.name) return alert('Введите имя')
    if (data.phone !== c?.phone && !validPhone(e.target.elements.phone)) return
    const digits = phoneKey(data.phone)
    if (digits && db.clients.some(x => x.id !== id && phoneKey(x.phone) === digits)
      && !confirm('Этот номер уже указан у другого клиента. Сохранить ещё одного клиента?')) return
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
sheet.addEventListener('change', syncDate)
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
      if (!amount || !d.title.trim()) return alert('Проверьте название и стоимость')
      storeRecord('services', { id: x?.id || id(), title: d.title.trim(), duration: +d.duration, amount })
    },
    removeButton('services', x),
  )
}
function hours() {
  simpleForm(
    'Рабочая неделя',
    '<p>Снимите отметку для выходного дня. Для конца смены в полночь выберите 00:00.</p>' +
      days
        .map((label, i) => {
          const [a, b] = db.hours?.[i] || [540, 1200]
          return `<div class="hours"><label>${label}<input name="open${i}" type="checkbox" ${b ? 'checked' : ''}></label><input aria-label="Начало ${label}" type="time" required name="a${i}" value="${time(a)}"><input aria-label="Конец ${label}" type="time" required name="b${i}" value="${time(b % 1440)}"></div>`
        })
        .join(''),
    (d) => {
      const hours = days.map((_, i) =>
        d['open' + i] ? [minutes(d['a' + i]), minutes(d['b' + i]) || 1440] : [0, 0],
      )
      if (hours.some(([a, b]) => b && b <= a)) return alert('Конец смены должен быть позже начала')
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
      if (!d.title.trim()) return alert('Укажите услугу')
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
      if (!amount || amount > limit) return alert(hiddenMoney ? 'Проверьте сумму платежа' : 'Введите сумму больше нуля и не больше ' + rub(limit))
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
    const finishMove = motion.track(form, ':scope > label, :scope > .pair, :scope > details, #slots')
    update()
    finishMove()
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
    ? pair(dateField(d), `<label class="start-time">Начало<input type="time" lang="ru" name="start" required value="${time(start)}"><span aria-hidden="true">${time(start)}</span></label>`) +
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
    f.querySelector('.start-time span').textContent = el.start.value || '––:––'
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
    const dx = Math.min(0, rect.left - bounds.left - 4) + Math.max(0, rect.right - bounds.right + 4)
    if (Math.abs(dx) > .5) row.scrollBy({
      left: dx, behavior: initial || matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth'
    })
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
      slots.querySelector('.chips').scrollLeft = left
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
      el.pay.onchange = () => {
        const finishMove = motion.track(f, ':scope > label, :scope > details, #slots')
        f.querySelector('#advance').hidden = !el.pay.value
        f.querySelector('.checkout summary').textContent = el.pay.value ? 'Оплата · ' + wallets[el.pay.value] : 'Оплата и статус'
        finishMove()
      }
      el.pay.onchange()
    }
  }

  f.onsubmit = (e) => {
    e.preventDefault()
    const data = Object.fromEntries(new FormData(f))
    const amount = block ? 0 : amountOf(data.amount)
    if (!block && !amount) return alert('Укажите сумму больше нуля')
    if (!data.title.trim()) return alert('Заполните название')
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
          return alert('Выберите клиента или нажмите «Новый»')
        }
        if (!data.name.trim()) return alert('Введите имя')
        if (!validPhone(el.phone)) return
        const digits = phoneKey(data.phone)
        if (
          digits &&
          clients.some((c) => phoneKey(c.phone) === digits) &&
          !confirm('Этот номер уже указан у другого клиента. Создать ещё одного клиента?')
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
        if (!advance) return alert('Укажите сумму платежа')
        entry.payments = [{ day: today(), amount: advance, pay: entry.pay }]
      }
      if (paid(entry) > amount) return alert('Стоимость меньше уже внесённой суммы')
    }
    if (scheduled) {
      entry.start = minutes(data.start)
      entry.duration = +data.duration
      const count = +data.step ? +data.count : 1
      if (!Number.isInteger(count) || count < (+data.step ? 2 : 1) || count > 52)
        return alert('Укажите число записей от 2 до 52')
      let outside = false
      for (let i = 0; i < count; i++) {
        const x = i
          ? { ...entry, id: id(), day: shift(data.day, i * Number(data.step)), pay: '', payments: [] }
          : entry
        const error = conflict(x.day, x.start, x.duration, item?.id)
        if (end(x) > 1440 || (active(x) && error)) return alert(pretty(x.day) + ' · ' + error)
        const [a, b] = work(x.day)
        if (x.start < a || end(x) > b) outside = true
        items.push(x)
      }
      if (outside && active(entry) && !confirm('Есть запись вне рабочего времени. Сохранить?')) return
    } else items.push(entry)
    const wait = (db.wait || []).filter((x) => x.id !== options.wait)
    if (!commit({ ...db, clients, items, wait })) return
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
  <p id="offline">Проверяем доступ без интернета…</p></section>`
}

function discard() {
  return !dirty || confirm('Закрыть без сохранения?')
}
function closeForm() {
  if (discard()) {
    dirty = false
    motion.closeSheet()
  }
}
sheet.addEventListener('input', (e) => {
  if (e.target.form && e.target.id !== 'lookup') dirty = true
})
document.addEventListener('click', (e) => {
  const target = e.target.closest('[data-do]')
  if (target?.closest('[inert]')) return
  if (!target) {
    const grid = e.target.closest('.timeline')
    if (grid) {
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
    ['quick', 'duplicate', 'delete', 'convert', 'unpay', 'message'].includes(action) &&
    !discard()
  )
    return
  switch (action) {
    case 'layout':
      timeline = !timeline
      positions.clear()
      localStorage.setItem(storageKey + 'grid', timeline ? '1' : '0')
      break
    case 'move':
      return itemForm(item.type, item)
    case 'privacy':
      hiddenMoney = !hiddenMoney
      localStorage.setItem(storageKey + 'hide', hiddenMoney ? '1' : '0')
      break
    case 'undo':
      if (!undoData || !commit(undoData, true)) return
      positions.clear()
      break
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
    case 'unpay':
      if (confirm(hiddenMoney ? 'Отменить последний платёж?' : 'Отменить последний платёж на ' + rub(payments(item).at(-1).amount) + '?')) applyPayments(item, payments(item).slice(0, -1))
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
        !confirm(
          key === 'items' && record?.type === 'visit' && paid(record)
            ? 'Удалить визит и все связанные с ним платежи?'
            : 'Удалить запись?',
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
    return alert('Не удалось прочитать данные. Обновите страницу перед экспортом.')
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
      confirm(
        `Заменить текущие данные копией? Клиентов: ${data.clients.length}, записей и операций: ${data.items.length}.`,
      ) &&
      commit(data)
    ) {
      render()
      toast('Данные восстановлены', true)
    }
  } catch {
    alert('Не удалось прочитать резервную копию')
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
    if (!swipe || dragging) return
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
if ('serviceWorker' in navigator)
  navigator.serviceWorker.register('./sw.js').catch(() => toast('Офлайн-режим недоступен'))

let lastDay = today()
function tick() {
  if (dragging || sheet.open) return
  if (lastDay !== today()) {
    if (day === lastDay) day = today()
    lastDay = today()
    if (page === 'calendar' || page === 'money') render()
  }
  if (page !== 'calendar') return
  const line = app.querySelector('.now time')
  if (line && line.textContent !== time(now())) render(app.querySelector('.scroller').scrollTop)
}
setInterval(tick, 30000)
window.addEventListener('pageshow', tick)
sheet.addEventListener('close', tick)
document.addEventListener('visibilitychange', () => { if (!document.hidden) tick() })
render()
