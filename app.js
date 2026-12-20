const app = document.querySelector('#app')
const sheet = document.querySelector('#sheet')
const notice = document.querySelector('#notice')
const storageKey = 'atelier-v1:' + new URL('./', location.href).pathname
const pad = (n) => String(n).padStart(2, '0')
const dateKey = (d) => [d.getFullYear(), pad(d.getMonth() + 1), pad(d.getDate())].join('-')
const today = () => dateKey(new Date())
const asDate = (day) => new Date(day + 'T12:00:00')
function shift(day, n) {
  const d = asDate(day)
  d.setDate(d.getDate() + n)
  return dateKey(d)
}
const monday = (day) => shift(day, -((asDate(day).getDay() + 6) % 7))
const pretty = (day, options = { day: 'numeric', month: 'short' }) =>
  asDate(day).toLocaleDateString('ru-RU', options)
const rub = (amount) =>
  hiddenMoney ? '•••' : (amount / 100).toLocaleString('ru-RU', { maximumFractionDigits: 2 }) + ' ₽'
const escapeHTML = (value) =>
  String(value ?? '')
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
const time = (minutes) => pad(Math.floor(minutes / 60)) + ':' + pad(minutes % 60)
const minutes = (t) => Number(t.slice(0, 2)) * 60 + Number(t.slice(3))
const wallets = { cash: 'Наличные', card: 'Карта' }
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
  expense: 'M4 12H20',
  search: 'M17 10A7 7 0 1 1 3 10A7 7 0 1 1 17 10M15 15L21 21',
}
const icon = (name) =>
  `<svg aria-hidden="true" width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="${paths[name]}"/></svg>`
const button = (action, label, cls = 'row') =>
  `<button type="button" ${cls === 'quick' ? 'aria-label="Оплата визита"' : cls === 'drag' ? 'aria-label="Перенести визит"' : ''} class="${cls}" data-do="${action}">${label}</button>`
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
const cashFlow = () => db.items.flatMap((x) => payments(x).map((p) => ({ ...x, ...p })))
const sum = (list, fn) => list.reduce((s, x) => s + fn(x), 0)
const amountOf = (v) =>
  /^\d{1,9}([.,]\d{1,2})?$/.test(v.trim()) ? Math.round(Number(v.replace(',', '.')) * 100) : 0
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
function toast(message) {
  notice.textContent = message + ' '
  if (undoData) notice.insertAdjacentHTML('beforeend', button('undo', 'Отменить', 'undo'))
  clearTimeout(toastTimer)
  toastTimer = setTimeout(() => (notice.textContent = ''), 5500)
}
function commit(next, undo = false) {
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
    toast(undo ? 'Действие отменено' : 'Сохранено')
    return true
  } catch {
    alert('Сохранение не удалось. Проверьте свободное место и доступ к хранилищу.')
    return false
  }
}
const clientName = (id) => db.clients.find((c) => c.id === id)?.name || ''
function totals(items) {
  const result = { income: 0, expense: 0, cash: 0, card: 0 }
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
  dirty = false
  sheet.innerHTML = `<div class="sheethead"><h2>${escapeHTML(title)}</h2>${iconBtn('close', 'Закрыть')}</div>${body}`
  motion.openSheet()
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
    ) => `<div class="bar ${paid(x) && paid(x) === x.amount ? 'settled' : ''}" style="top:${x.start * scale}px;height:${x.duration * scale - 2}px">
 ${button('edit:' + x.id, `<b>${time(x.start)} · ${esc(clientName(x.client) || x.title)}</b>${x.duration >= 25 ? `<small>${esc(x.title)} · ${time(end(x))} ${x.amount ? rub(x.amount) : ''}</small>` : ''}`, 'event')}
 ${button('move:' + x.id, '↕', 'drag')}</div>`,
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
        ? '✓ Оплачено'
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
 <small>${block ? time(end(x)) : esc(x.title) + ' · ' + rub(x.amount)}</small>
 <span class="status">${[state, x.status && x.status !== 'planned' ? statusNames[x.status] : ''].filter(Boolean).join(' · ')}</span></span>`,
   'event ' + (complete ? 'paid' : ''),
 )}
 ${block ? '' : button('quick:' + x.id, complete ? '✓' : '₽', 'quick')}
 </div>`,
    }
  })
  for (const [a, b] of intervals)
    lines.push({
      start: a,
      finish: b,
      html: button(
        'slot:' + a,
        `<time>${time(a)}</time><span class="copy">Свободно до ${time(b)}<small>${b - a} мин</small></span><i>${icon('plus')}</i>`,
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
 ${!visits.length ? button('visit', '＋ Записать клиента', 'secondary') : ''}
 ${work(day)[1] === 0 ? '<p>Выходной</p>' : ''}
 ${timeline ? hourly(list) : lines.map((l) => l.html).join('')}
 ${button('windows', 'Найти свободное время', 'secondary')}
 ${db.items.some((x) => x.day === day && !active(x)) ? button('details', 'Отмены и неявки', 'row') : ''}
 </div></section>`
}
function render(position, changed) {
  app.classList.remove('launch')
  const tabs = { calendar: 'День', money: 'Финансы', plus: 'Добавить', people: 'Клиенты', more: 'Ещё' }
  const oldX = app.querySelector('.week .selected b')?.getBoundingClientRect().left
  app.innerHTML = `<main>${{ calendar, money: finance, people: clients, more }[page]()}</main>
 <nav class="tabs">${Object.entries(tabs)
   .map(
     ([k, v]) =>
       `<button data-do="${k}" aria-label="${v}" class="${k === page ? 'active' : k === 'plus' ? 'plus' : ''}">${icon(k)}${k === 'plus' ? '' : v}</button>`,
   )
   .join('')}</nav>`
  const scroll = app.querySelector('.scroller,.panel'),
    key = page === 'calendar' ? day : page
  const target = changed?.id && app.querySelector('[data-do="edit:' + changed.id + '"]')
  const focus = target || app.querySelector('.now') || app.querySelector('.entry,.bar')
  const offset = (el) => el.getBoundingClientRect().top - scroll.getBoundingClientRect().top
  scroll.scrollTop =
    position ??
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
  let timer
  scroll.onscroll = () => {
    positions.set(key, scroll.scrollTop)
    scroll.parentNode?.classList.add('moving')
    clearTimeout(timer)
    timer = setTimeout(() => scroll.parentNode?.classList.remove('moving'), 300)
  }
  motion.render(changed)
  const lens = app.querySelector('.week .selected b')
  if (lens && oldX && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
    const dx = oldX - lens.getBoundingClientRect().left
    if (Math.abs(dx) > 10)
      lens.animate(
        [
          { translate: dx + 'px', scale: '1.15 .9' },
          { translate: '0px', scale: '1' },
        ],
        { duration: 285, easing: 'cubic-bezier(.22,.85,.35,1.08)' },
      )
  }
  if (page === 'calendar' && reminder()) app.querySelector('[data-do="more"]').classList.add('due')
  if (page === 'more' && navigator.serviceWorker)
    navigator.serviceWorker.ready.then(() => {
      const info = document.querySelector('#offline')
      if (info) info.textContent = '✓ Доступно без интернета'
    })
}
function row(x) {
  const visit = x.type === 'visit',
    spend = x.type === 'expense'
  const title = (visit ? clientName(x.client) + ' · ' : '') + x.title
  return button(
    'edit:' + x.id,
    `<span>${esc(title)}<small>${pretty(x.day)} ${visit ? time(x.start) : ''} · ${x.type === 'block' ? 'Перерыв' : !active(x) ? statusNames[x.status] : x.payments && paid(x) < x.amount ? 'Внесено ' + rub(paid(x)) : wallets[x.pay] || 'Ожидает оплаты'}</small></span><b class="${spend ? 'out' : x.pay ? 'in' : ''}">${x.type === 'block' ? '' : (spend ? '−' : x.pay ? '+' : '') + rub(x.amount)}</b>`,
  )
}
function rows(items) {
  return (
    items
      .sort((a, b) => b.day.localeCompare(a.day) || (b.start || 0) - (a.start || 0))
      .map(row)
      .join('') || '<p class="empty">Пока нет операций</p>'
  )
}

function bounds(d) {
  if (period === 'week') return [monday(d), shift(monday(d), 7)]
  if (period === 'day') return [d, shift(d, 1)]
  const a = period === 'year' ? d.slice(0, 4) + '-01-01' : d.slice(0, 7) + '-01'
  return [a, moveMonth(a, period === 'year' ? 12 : 1)]
}
function finance() {
  const [a, b] = bounds(day),
    [prev] = bounds(shift(a, -1)),
    flow = cashFlow()
  const inside = (x) => x.day >= a && x.day < b
  const items = flow.filter(inside),
    t = totals(items),
    profit = t.income - t.expense
  const old = totals(flow.filter((x) => x.day >= prev && x.day < a))
  const before = old.income - old.expense
  const visits = db.items.filter((x) => inside(x) && x.type === 'visit' && active(x))
  const title =
    period === 'week'
      ? pretty(a) + ' – ' + pretty(shift(b, -1))
      : pretty(a, {
          year: 'numeric',
          month: period === 'year' ? undefined : 'long',
          day: period === 'day' ? 'numeric' : undefined,
        })
  const groups = new Map()
  for (const x of items) if (x.type === 'visit') groups.set(x.title, (groups.get(x.title) || 0) + x.amount)
  return `<section class="panel"><div class="head"><h1>Финансы</h1>${eye()}${iconBtn('search', 'Поиск')}</div>
 <div class="segment">${Object.entries(periods)
   .map(([k, v]) => button('period:' + k, v, k === period ? 'chosen' : ''))
   .join('')}</div>
 <div class="datebar">${iconBtn('left', 'Назад')}${button('picker', title, 'month')}${iconBtn('right', 'Вперёд')}</div>
 <div class="glass balance">Прибыль
 <div class="profit"><strong>${rub(profit)}</strong>${before && !hiddenMoney ? `<small class="${profit >= before ? 'in' : 'out'}">${profit >= before ? '↗' : '↘'} ${Math.abs(((profit - before) * 100) / before).toFixed(1)}%</small>` : ''}</div>
 ${hiddenMoney ? '' : chart(a, b, items)}
 <div class="pair"><span>Доходы<b>${rub(t.income)}</b></span><span>Расходы<b>${rub(t.expense)}</b></span></div></div>
 <div class="pair">${button('expense', '− Расход', 'secondary')}${button('income', '＋ Доход', 'secondary')}</div>
 <details><summary>Аналитика · ожидается ${rub(sum(visits, (x) => x.amount - paid(x)))}</summary>
 <p>Прибыль за прошлый период · ${rub(before)}</p>
 <p>Прибыль по способу оплаты<br>Наличные ${rub(t.cash)} · Карта ${rub(t.card)}</p>
 <p>Визитов · ${visits.length}<br>Средняя стоимость · ${rub(visits.length ? Math.round(sum(visits, (x) => x.amount) / visits.length) : 0)}</p>
 <h3>Оплаты по услугам</h3>${
   [...groups]
     .sort((a, b) => b[1] - a[1])
     .map(([k, v]) => `<p>${esc(k)} · ${rub(v)}</p>`)
     .join('') || 'Нет оплат'
 }
 <h3>Ожидаются</h3>${rows(visits.filter((x) => paid(x) < x.amount))}</details>
 <h2>Операции</h2>${rows(items)}</section>`
}
function chart(a, b, items) {
  let points = [],
    total = 0
  const year = period === 'year'
  for (let d = a; d < b; d = year ? moveMonth(d, 1) : shift(d, 1)) {
    const chunk = items.filter((x) => x.day.startsWith(year ? d.slice(0, 7) : d))
    if (period === 'day') {
      for (const x of chunk) {
        total += x.type === 'expense' ? -x.amount : x.amount
        points.push([esc(x.title), total])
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
  const line = values
    .map((v, i) => [(i * 320) / points.length, 76 - (68 * (v - lo)) / (hi - lo || 1)].join(','))
    .join(' ')
  return `<div class="chart"><svg viewBox="0 0 320 82" aria-label="Прибыль нарастающим итогом"><defs><linearGradient id="wash" x2="0" y2="1"><stop stop-color="#ffab70" stop-opacity=".45"/><stop offset="1" stop-color="#ffbb99" stop-opacity=".04"/></linearGradient></defs>
 <polygon fill="url(#wash)" points="0,82 ${line} 320,82"/><polyline fill="none" stroke="#dc7134" stroke-linejoin="round" stroke-width="2.3" points="${line}" pathLength="1"/></svg>
 <output></output><input type="range" min="0" max="${points.length - 1}" aria-label="Значение графика" data-points="${esc(JSON.stringify(points.map(([d, v]) => d + ' · ' + rub(v))))}"></div>`
}
function clients() {
  const list = db.wait || []
  return `<section class="panel"><div class="head"><h1>Клиенты</h1>${iconBtn('plus', 'Новый клиент', 'client')}</div>
 <input id="filter" placeholder="Имя или телефон" type="search">
 ${button('waitlist', 'Лист ожидания · ' + list.length + icon('right'))}
 ${
   [...db.clients]
     .sort((a, b) => a.name.localeCompare(b.name, 'ru'))
     .map((c) =>
       button(
         'profile:' + c.id,
         `<span>${esc(c.name)}<small>${esc(c.phone)}</small></span>${icon('right')}`,
         'row person',
       ),
     )
     .join('') || '<p>Добавьте первого клиента или создайте запись в календаре.</p>'
 }
 ${button('client', '＋ Новый клиент', 'secondary')}</section>`
}
function profile(uid) {
  const c = find('clients', uid),
    history = db.items.filter((x) => x.client === uid)
  const tel = c.phone.replace(/[^+0-9]/g, '')
  show(
    c.name,
    `<p><a href="tel:${tel}">${esc(c.phone)}</a><br>${esc(c.note)}</p>
 ${button('book:' + uid, '＋ Записать', 'primary')}
 ${history.some(active) ? button('repeat:' + uid, 'Повторить последний визит', 'secondary') : ''}
 ${button('wait:' + uid, 'В лист ожидания', 'secondary')}
 ${button('client:' + uid, 'Изменить данные', 'secondary')}
 <h2>Визиты · ${rub(sum(history, paid))}</h2>${rows(history)}`,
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
    data.name = data.name.trim()
    if (!data.name) return alert('Введите имя')
    const next = { ...data, id: id || crypto.randomUUID() }
    if (commit({ ...db, clients: [...db.clients.filter((c) => c.id !== id), next] })) render()
  }
}

const dateField = (d) => field('Дата', 'day', d, 'type="date" required min="1900-01-01" max="9999-12-31"')
const durationField = (n) =>
  field('Минут', 'duration', n, 'type="number" inputmode="numeric" min="15" max="1440" required')
const priceField = (n) =>
  field(
    'Стоимость, ₽',
    'amount',
    n ? String(n / 100).replace('.', ',') : '',
    'required inputmode="decimal" placeholder="0"',
  )
const clientOptions = () =>
  Object.fromEntries(db.clients.map((c) => [c.id, c.name + (c.phone ? ' · ' + c.phone : '')]))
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
  simpleForm(
    'Оплата',
    `<p>${esc(clientName(item.client))} · ${esc(item.title)}<br>Внесено ${rub(paid(item))} · Осталось ${rub(left)}</p>` +
      (left
        ? field('Внести, ₽', 'amount', left / 100, 'inputmode="decimal" required') +
          select('Способ', 'pay', 'cash', wallets) +
          dateField(today())
        : '<p>✓ Оплачено полностью</p>') +
      payments(item)
        .map((p) => `<div>${pretty(p.day)} · ${wallets[p.pay]} · ${rub(p.amount)}</div>`)
        .join(''),
    (d) => {
      if (!left) return motion.closeSheet()
      const amount = amountOf(d.amount)
      if (!amount || amount > left) return alert('Укажите сумму в пределах остатка')
      applyPayments(item, [...payments(item), { ...d, amount }])
    },
    paid(item) ? button('unpay:' + item.id, 'Отменить последний платёж', 'danger') : '',
  )
}
function applyPayments(item, list) {
  const next = { ...item, payments: list, pay: list.at(-1)?.pay || '' }
  if (commit({ ...db, items: db.items.map((x) => (x === item ? next : x)) }))
    render(undefined, { id: item.id, payment: true })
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
    ? (db.clients.length
        ? '<details class="lookup"><summary>Поиск клиента</summary><input type="search" id="lookup" placeholder="Найти по имени или телефону"></details>'
        : '') +
      select('Клиент', 'client', uid, { '': '+ Новый клиент', ...clientOptions() }) +
      `<div id="newClient">${field('Имя клиента', 'name', '', 'maxlength="80"')}${field('Телефон', 'phone', '', 'type="tel"')}</div><div id="last"></div>` +
      (services.length
        ? `<div class="chips">${services.map((x) => button('fill:' + x.id, esc(x.title), '')).join('')}</div>`
        : '')
    : ''

  const schedule = scheduled
    ? pair(dateField(d), field('Начало', 'start', time(start), 'type="time" required')) +
      '<div id="slots"></div>' +
      (visit ? pair(durationField(len), priceField(preset?.amount)) : durationField(len)) +
      '<div role="status" id="warning"></div>'
    : ''
  const pay = visit
    ? item
      ? button('quick:' + item.id, `Оплата · ${rub(paid(item))} из ${rub(item.amount)}`, 'secondary')
      : select('Оплата', 'pay', '', { '': 'Не оплачено', ...wallets }) +
        `<div id="advance">${field('Внести сейчас, ₽', 'advance', '', 'inputmode="decimal" placeholder="Вся сумма"')}</div>`
    : block
      ? ''
      : select('Способ оплаты', 'pay', item?.pay, wallets)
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
  show(
    title,
    `<form class="booking">${client}${scheduled ? label + schedule : priceField(item?.amount) + label + dateField(d)}${pay}
 ${visit ? select('Статус', 'status', item?.status, statusNames) : ''}
 <details ${item?.note ? 'open' : ''}><summary>Комментарий${extra ? ' и повтор' : ''}</summary>${noteField(item)}${extra}</details>
 <div class="save"><button class="primary">${visit && !item ? 'Создать запись' : 'Сохранить'}</button></div>
 ${!item && type === 'expense' ? '<button class="secondary" value="again">Сохранить и добавить ещё</button>' : ''}</form>
 ${visit && item ? button('duplicate:' + item.id, 'Повторить визит', 'secondary') + button('message:' + item.id, 'Напоминание клиенту', 'secondary') : ''}${removeButton('items', item)}`,
  )
  const f = sheet.querySelector('form'),
    el = f.elements
  function refresh(auto = false) {
    if (!scheduled || !el.day.value || !el.start.value) return
    const date = el.day.value,
      n = +el.duration.value
    const times = n >= 15 ? slots(date, n, item?.id) : []
    if (auto && times.length) el.start.value = time(times[0])
    const t = minutes(el.start.value)
    const [a, b] = work(date)
    const warn = conflict(date, t, n, item?.id) || (t < a || t + n > b ? 'Вне рабочего времени' : '')
    f.querySelector('#warning').textContent = warn
    f.querySelector('#slots').innerHTML =
      `<small>Свободное время</small><div class="chips">${times.map((k) => button('picktime:' + k, time(k), k === t ? 'chosen' : '')).join('') || 'Нет подходящих окон'}</div>`
    const chip = f.querySelector('#slots .chosen')
    if (chip) chip.parentElement.scrollLeft = chip.offsetLeft - chip.parentElement.offsetLeft - 30
  }
  if (scheduled) {
    el.day.onchange = () => refresh(true)
    el.duration.oninput = el.start.oninput = () => refresh()
    f.onclick = (e) => {
      const [key, v] = e.target.closest('button')?.dataset.do?.split(':') || []
      if (key === 'picktime') {
        el.start.value = time(+v)
        dirty = true
        refresh()
      }
      if (key === 'fill') {
        const x = v ? find('services', v) : lastVisit(el.client.value)
        el.title.value = x.title
        el.duration.value = x.duration
        el.amount.value = x.amount / 100
        dirty = true
        refresh(!item && !!conflict(el.day.value, minutes(el.start.value), x.duration))
      }
    }
    refresh()
  }
  if (visit) {
    const update = () => {
      const existing = !!el.client.value
      f.querySelector('#newClient').hidden = existing
      el.namedItem('name').required = !existing
      f.querySelector('#last').innerHTML =
        existing && !preset && lastVisit(el.client.value)
          ? button('fill', 'Повторить · ' + esc(lastVisit(el.client.value).title), 'row')
          : ''
    }
    el.client.onchange = update
    const lookup = f.querySelector('#lookup')
    if (lookup)
      lookup.oninput = () => {
        const term = lookup.value.toLowerCase().trim()
        const matches = db.clients.filter((c) => (c.name + ' ' + c.phone).toLowerCase().includes(term))
        el.client.innerHTML =
          '<option value="">+ Новый клиент</option>' +
          matches.map((c) => `<option value="${c.id}">${esc(c.name + ' ' + c.phone)}</option>`).join('')
        if (matches.length === 1) el.client.value = matches[0].id
        update()
      }
    if (!item) {
      el.pay.onchange = () => (f.querySelector('#advance').hidden = !el.pay.value)
      el.pay.onchange()
    }
    update()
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
      pay: data.pay || '',
      note: data.note,
    }
    const clients = [...db.clients],
      items = db.items.filter((x) => x.id !== entry.id)
    if (visit) {
      entry.status = data.status
      entry.client = data.client
      if (!entry.client) {
        if (!data.name.trim()) return alert('Введите имя')
        const digits = data.phone.replace(/\D/g, '')
        if (
          digits &&
          clients.some((c) => c.phone.replace(/\D/g, '') === digits) &&
          !confirm('Такой телефон уже есть. Создать ещё одного клиента?')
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
    '<input type="search" placeholder="Клиент, услуга или расход"><div id="results"></div>',
  )
  const input = sheet.querySelector('input')
  input.oninput = () => {
    const term = input.value.toLowerCase().trim()
    sheet.querySelector('#results').innerHTML = rows(
      db.items.filter((x) =>
        (clientName(x.client) + ' ' + x.title + ' ' + x.note).toLowerCase().includes(term),
      ),
    )
  }
  input.oninput()
  input.focus()
}

const exportKey = storageKey + 'export'
function reminder() {
  const last = localStorage.getItem(exportKey)
  return (db.items.length || db.clients.length) && (!last || last <= shift(today(), -7))
}
function more() {
  return `<section class="panel"><h1>Мой день</h1>
 <p>В календаре переключайтесь между списком и сеткой часов кнопкой вверху. В сетке потяните ↕ для переноса.</p>
 ${button('services', 'Услуги и цены' + icon('right'))}
 ${button('hours', 'Рабочая неделя' + icon('right'))}
 ${button('block', 'Добавить перерыв' + icon('right'))}
 ${button('waitlist', 'Лист ожидания' + icon('right'))}
 ${button('privacy', (hiddenMoney ? 'Показать' : 'Скрыть') + ' суммы' + icon(hiddenMoney ? 'hide' : 'eye'))}
 ${undoData ? button('undo', 'Отменить последнее действие', 'secondary') : ''}
 <h2>Данные</h2>
 <p>${reminder() ? 'Пора сохранить резервную копию. ' : ''}Последний запуск экспорта · ${esc(localStorage.getItem(exportKey) || 'ещё не было')}</p><p>Записи хранятся на этом устройстве. Сохраните копию в «Файлы» перед очисткой данных или сменой телефона.</p>
  ${button('export', 'Сохранить резервную копию', 'primary')}${button('import', 'Восстановить из файла', 'secondary')}<input hidden type="file" id="file" accept=".json,application/json">
  <h2>Установка на iPhone</h2><p>В Safari нажмите «Поделиться» → «На экран Домой» → «Открыть как веб-приложение». Начните вести записи после запуска с иконки.</p>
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
  if (e.target.form) dirty = true
})
document.addEventListener('click', (e) => {
  const target = e.target.closest('[data-do]')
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
    case 'quick':
      return payment(item)
    case 'unpay':
      if (confirm('Убрать последний платёж?')) applyPayments(item, payments(item).slice(0, -1))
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
      page = action
      break
    case 'date':
      day = uid
      motion.closeSheet()
      break
    case 'period':
      period = uid
      break
    case 'left':
    case 'right': {
      const n = action === 'left' ? -1 : 1
      if (page === 'calendar' || period === 'week') day = shift(day, 7 * n)
      else if (period === 'day') day = shift(day, n)
      else day = moveMonth(day, period === 'year' ? 12 * n : n)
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
        button('visit', 'Запись клиента', 'primary') +
          button('expense', 'Расход', 'secondary') +
          button('income', 'Доход', 'secondary') +
          button('block', 'Перерыв', 'secondary') +
          button('windows', 'Найти свободное время', 'secondary'),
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
  if (e.target.dataset.points)
    e.target.previousElementSibling.textContent = JSON.parse(e.target.dataset.points)[+e.target.value]
  if (e.target.id === 'filter')
    for (const el of document.querySelectorAll('.person'))
      el.hidden = !el.textContent.toLowerCase().includes(e.target.value.toLowerCase().trim())
})
function backup() {
  const link = document.createElement('a')
  link.href = URL.createObjectURL(new Blob([JSON.stringify(db)], { type: 'application/json' }))
  link.download = 'Мой-день-' + today() + '.json'
  link.click()
  localStorage.setItem(exportKey, today())
  render()
  toast('Проверьте сохранение файла')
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
    if (
      x.payments !== undefined &&
      (!Array.isArray(x.payments) ||
        !x.payments.every((p) => date(p.day) && money(p.amount) && ['cash', 'card'].includes(p.pay)) ||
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
    if (x.type === 'visit') return clients.has(x.client) && ['', 'card', 'cash'].includes(x.pay)
    return ['income', 'expense'].includes(x.type) && ['card', 'cash'].includes(x.pay)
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
      toast('Данные восстановлены')
    }
  } catch {
    alert('Не удалось прочитать резервную копию')
  }
})
let swipe
app.addEventListener(
  'touchstart',
  (event) => {
    swipe = event.touches.length === 1 && event.target.closest('.scroller,.week') ? event.touches[0] : null
  },
  { passive: true },
)
app.addEventListener(
  'touchend',
  (event) => {
    if (!swipe || dragging) return
    const touch = event.changedTouches[0]
    const dx = touch.clientX - swipe.clientX
    const dy = touch.clientY - swipe.clientY
    swipe = null
    if (Math.abs(dx) > 65 && Math.abs(dx) > 2 * Math.abs(dy)) {
      day = shift(day, dx < 0 ? 1 : -1)
      render()
    }
  },
  { passive: true },
)
if ('serviceWorker' in navigator)
  navigator.serviceWorker.register('./sw.js').catch(() => toast('Офлайн-режим недоступен'))

let lastDay = today()
function tick() {
  if (dragging || sheet.open || page !== 'calendar') return
  if (lastDay !== today()) {
    if (day === lastDay) day = today()
    lastDay = today()
    render()
  }
  const line = app.querySelector('.now time')
  if (line && line.textContent !== time(now())) render(app.querySelector('.scroller').scrollTop)
}
setInterval(tick, 30000)
window.addEventListener('pageshow', tick)
render()
if (reminder() && localStorage.getItem(exportKey + 'seen') !== today()) {
  localStorage.setItem(exportKey + 'seen', today())
  toast('Сохраните копию данных в разделе «Ещё»')
}
