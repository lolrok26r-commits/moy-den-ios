/* Reminder settings are separate from diary backups. No network request is made unless
 * the owner explicitly configures and connects a reminder server. No client data is sent. */
const reminders = (() => {
  'use strict'
  const key = 'atelier-reminders-v1:' + new URL('./', location.href).pathname
  const defaults = { lead: 15, server: '', token: '', synced: 0, localEnabled: false }
  let settings = { ...defaults }
  try { settings = { ...defaults, ...JSON.parse(localStorage.getItem(key) || '{}') } } catch {}
  const leads = [5, 10, 15, 30, 60]
  if (!leads.includes(settings.lead)) settings.lead = 15
  settings.localEnabled = settings.localEnabled === true
  const ledgerKey = key + ':shown'
  let localPresenter, localStatus = ''
  let records = [], root, registration, pending, lastSignature, syncTimer, syncing = false, syncAgain = false
  let status = '', busy = false
  const supported = () => window.isSecureContext && 'Notification' in window && 'serviceWorker' in navigator
  const installed = () => matchMedia('(display-mode: standalone)').matches || navigator.standalone === true
  const appleMobile = () => /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)
  const permission = () => supported() ? Notification.permission : 'unsupported'
  const canPush = () => supported() && (!appleMobile() || installed()) && 'PushManager' in window
  const save = () => { try { localStorage.setItem(key, JSON.stringify(settings)); return true } catch { status = 'Не удалось сохранить настройки.'; return false } }
  function localStart(item) {
    if (!/^\d{4}-\d\d-\d\d$/.test(item.day || '') || !Number.isInteger(item.start) || item.start < 0 || item.start > 1439) return NaN
    const [y, m, d] = item.day.split('-').map(Number)
    const t = new Date(y, m - 1, d, Math.floor(item.start / 60), item.start % 60)
    return t.getTime()
  }
  function upcoming(items, now = Date.now()) {
    return items.filter(x => x.type === 'visit' && !['cancel', 'missed', 'done'].includes(x.status) && /^[-a-f0-9]{36}$/.test(x.id || ''))
      .map(x => ({ id: x.id, start: localStart(x), duration: x.duration }))
      .filter(x => Number.isFinite(x.start) && x.start > now && x.start <= now + 30 * 86400000)
      .sort((a, b) => a.start - b.start)
  }
  // Local reminders are opt-in, generic, and shown only while the app is visible.
  // A durable id/start ledger prevents repeats on renders, lead changes, and reload.
  function localDue(items, lead, now = Date.now(), ledger = {}) {
    if (!leads.includes(lead)) return []
    return upcoming(items, now).filter(x => x.start <= now + lead * 60000 && !Object.hasOwn(ledger, x.id + ':' + x.start))
  }
  function shownLedger(now) {
    const raw = localStorage.getItem(ledgerKey)
    if (!raw) return { raw: null, values: {} }
    if (raw.length > 100000) throw Error('ledger limit')
    const parsed = JSON.parse(raw)
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) throw Error('ledger malformed')
    const values = {}
    for (const [id, start] of Object.entries(parsed)) {
      if (!/^[-a-f0-9]{36}:\d+$/.test(id) || !Number.isSafeInteger(start) || id.split(':').at(-1) !== String(start)) throw Error('ledger malformed')
      if (start >= now - 48 * 3600000) values[id] = start
    }
    if (Object.keys(values).length > 512) throw Error('ledger limit')
    return { raw, values }
  }
  function checkLocal(now = Date.now()) {
    if (!settings.localEnabled || document.hidden || !localPresenter?.canShow()) return false
    let before, serialized
    try {
      before = shownLedger(now)
      const due = localDue(records, settings.lead, now, before.values)
      if (!due.length) { localStatus = ''; draw(); return false }
      const values = { ...before.values }
      for (const x of due) values[x.id + ':' + x.start] = x.start
      // Bounded storage, keep every current/upcoming marker; old completed markers can be dropped.
      for (const [id, start] of Object.entries(values).sort((a,b) => a[1] - b[1])) {
        if (Object.keys(values).length <= 512 || start > now) break
        delete values[id]
      }
      if (Object.keys(values).length > 512) throw Error('ledger limit')
      serialized = JSON.stringify(values)
      // Never display if the deduplication state cannot be persisted.
      localStorage.setItem(ledgerKey, serialized)
      if (localStorage.getItem(ledgerKey) !== serialized) throw Error('ledger persistence')
      localPresenter.show({ count: due.length, minutes: Math.max(1, Math.ceil((due[0].start - now) / 60000)) })
      localStatus = ''; draw(); return true
    } catch {
      // Do not erase another window's newer ledger; on failure, the existing state remains intact.
      try { if (serialized && localStorage.getItem(ledgerKey) === serialized) { if (before.raw === null) localStorage.removeItem(ledgerKey); else localStorage.setItem(ledgerKey, before.raw) } } catch {}
      localStatus = 'Не удалось сохранить отметку напоминания. Проверьте свободное место и повторите.'
      draw(); return false
    }
  }
  function setLocalPresenter(presenter) { localPresenter = presenter }
  setInterval(() => checkLocal(), 10000)
  const text = (value) => String(value ?? '').replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;')
  const control = (action, label, cls = 'secondary') => `<button type="button" class="${cls} notify-action" data-reminder="${action}">${label}</button>`
  function stateText() {
    if (busy) return 'Подождите…'
    if (status) return status
    if (settings.token) return settings.synced ? 'Подключено · последняя синхронизация ' + new Date(settings.synced).toLocaleString('ru-RU', { hour: '2-digit', minute: '2-digit', day: 'numeric', month: 'short' }) : 'Подключено · ожидаем синхронизацию'
    if (!supported()) return 'Системные уведомления в этом браузере недоступны.'
    if (appleMobile() && !installed()) return 'На iPhone сначала откройте «Мой день» с экрана «Домой».'
    if (permission() === 'denied') return 'Уведомления запрещены. Проверьте настройки iPhone.'
    if (permission() === 'granted') return 'Разрешение получено. Для напоминаний при закрытом приложении подключите сервер.'
    return 'Уведомления пока выключены.'
  }
  function draw() {
    if (!root?.isConnected) return
    const output = root.querySelector('[data-reminder-status]')
    output.textContent = stateText()
    const local = root.querySelector('[data-reminder-local]')
    if (local) local.checked = settings.localEnabled
    const localOutput = root.querySelector('[data-reminder-local-status]')
    if (localOutput) localOutput.textContent = localStatus || (settings.localEnabled ? 'Включено · только когда приложение открыто' : 'Выключено · не требует разрешения iOS')
    root.querySelectorAll('[data-reminder]').forEach(btn => {
      const a = btn.dataset.reminder
      btn.disabled = busy || (a === 'permission' && (!canPush() || permission() !== 'default' || !registration)) ||
        (a === 'test' && (!registration || permission() !== 'granted')) || (a === 'prepare' && (!canPush() || permission() !== 'granted' || !registration || !!settings.token)) ||
        (a === 'connect' && (!pending || !!settings.token)) || (a === 'sync' && !settings.token) || (a === 'disconnect' && !settings.token)
      btn.hidden = a === 'connect' && !pending || a === 'permission' && permission() !== 'default'
    })
  }
  async function ready() {
    if (!supported() || !('serviceWorker' in navigator)) return
    try {
      registration = await Promise.race([navigator.serviceWorker.ready, new Promise((_, reject) => setTimeout(() => reject(Error()), 5000))])
    } catch { status = 'Системный модуль пока не готов. Откройте настройки позже.' }
    draw()
  }
  function open(show, getRecords) {
    records = getRecords() || []
    status = ''; pending = null
    const count = upcoming(records).length
    show('Напоминания', `<section class="notify-settings">
      <div class="notify-card"><div class="notify-head"><span class="notify-glyph" aria-hidden="true"><svg width="23" height="23" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round"><path d="M18 8a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9M10 21h4"/></svg></span><div><h3>До записи</h3><p>Предупреждение заранее</p></div></div>
      <label class="notify-choice">За сколько минут<select data-reminder-lead aria-label="Время напоминания">${leads.map(n => `<option value="${n}"${n === settings.lead ? ' selected' : ''}>${n} мин.</option>`).join('')}</select></label>
      <label class="notify-choice notify-local-choice"><span>Напоминания в приложении</span><span class="check-control"><input type="checkbox" data-reminder-local${settings.localEnabled ? ' checked' : ''}><svg aria-hidden="true" viewBox="0 0 24 24"><path d="M5 12L10 17L19 7"/></svg></span></label>
      <p class="notify-local-state" role="status" data-reminder-local-status></p><p>Показываем краткое напоминание без имени, телефона и суммы. При закрытом приложении этот способ не работает.</p>
      <h3 class="notify-subhead">Системные уведомления</h3><p class="notify-status" role="status" data-reminder-status></p>
      ${control('permission', 'Разрешить уведомления', 'primary')}${control('test', 'Проверить уведомление')}
      <p>Проверка отправляет одно пробное уведомление сейчас, но не включает расписание.</p></div>
      <div class="notify-card"><h3>Календарь iPhone</h3><p>Экспортируйте предстоящие записи на 30 дней с выбранным временем напоминания. В файл попадут только даты и время. В Календаре нужно включить уведомления.</p><p>Это снимок расписания: после переноса или удаления записи обновите её в Календаре вручную. Не импортируйте один и тот же файл повторно.</p>${control('calendar', `Экспорт в календарь · ${count}`, 'secondary')}</div>
      <details class="notify-server"${settings.token ? ' open' : ''}><summary>Уведомления самого приложения</summary><p>Чтобы уведомления приходили при закрытом «Мой день», нужен подключённый сервер. Имена, телефоны, суммы и комментарии не отправляются; только время и случайный идентификатор напоминания. При проблемах с соединением старое напоминание может остаться на сервере до следующей синхронизации.</p>
      ${settings.token ? `<p>Сервер: ${text(settings.server)}</p>${control('sync', 'Обновить расписание')}${control('disconnect', 'Отключить и удалить расписание', 'secondary')}` : `<label class="notify-field">Адрес своего сервера<input data-reminder-endpoint type="url" inputmode="url" placeholder="https://…" value="${text(settings.server)}" autocomplete="off" autocapitalize="none"></label><label class="notify-field">Код подключения<input data-reminder-code type="password" autocomplete="off" placeholder="Код сервера"></label>${control('prepare', 'Проверить подключение')}${control('connect', 'Подключить и включить напоминания', 'primary')}`}
      </details><p class="notify-foot">Включайте только доверенный сервер. Отправка начинается после подключения. Уведомления зависят от интернета, настроек iOS и режима фокусирования.</p></section>`)
    root = document.querySelector('.notify-settings')
    if (!root) return
    root.addEventListener('change', e => {
      if (e.target.matches('[data-reminder-lead]')) {
        const lead = Number(e.target.value)
        if (!leads.includes(lead)) return
        const old = settings.lead
        settings.lead = lead
        if (!save()) { settings.lead = old; e.target.value = old; draw(); return }
        lastSignature = undefined; refresh(getRecords())
      }
      if (e.target.matches('[data-reminder-local]')) {
        const old = settings.localEnabled
        settings.localEnabled = e.target.checked
        localStatus = ''
        if (!save()) { settings.localEnabled = old; localStatus = 'Не удалось сохранить настройку.' }
        draw(); refresh(getRecords())
      }
    })
    root.addEventListener('input', e => {
      if (e.target.matches('[data-reminder-endpoint],[data-reminder-code]')) { pending = null; status = ''; draw() }
    })
    root.addEventListener('click', e => {
      const btn = e.target.closest('[data-reminder]')
      if (!btn || btn.disabled) return
      e.preventDefault()
      const action = btn.dataset.reminder
      switch (action) {
        case 'permission': return requestPermission()
        case 'test': return sendTest()
        case 'calendar': return exportCalendar(getRecords())
        case 'prepare': return prepare()
        case 'connect': return connect(show, getRecords)
        case 'sync': lastSignature = undefined; return syncNow()
        case 'disconnect': return disconnect(show, getRecords)
      }
    })
    draw(); ready()
  }
  async function requestPermission() {
    if (!canPush() || !registration || permission() !== 'default') return
    try {
      // Call directly from the user gesture, before unrelated awaits (required on iOS).
      const request = Notification.requestPermission(); busy = true; draw()
      await request; status = ''
    } catch { status = 'Не удалось открыть запрос разрешения.' }
    finally { busy = false; draw() }
  }
  async function sendTest() {
    if (permission() !== 'granted' || !registration) return
    busy = true; draw()
    try { await registration.showNotification('Мой день', { body: 'Пробное уведомление', icon: './sun192.png', tag: 'my-day-test' }); status = 'Пробное уведомление отправлено. Проверьте экран блокировки.' }
    catch { status = 'Пробное уведомление не отправилось. Проверьте разрешения iOS.' }
    finally { busy = false; draw() }
  }
  const iso = n => new Date(n).toISOString().replaceAll('-', '').replaceAll(':', '').replace(/\.\d+Z$/, 'Z')
  function calendarText(items, lead, now = Date.now()) {
    const lines = ['BEGIN:VCALENDAR','VERSION:2.0','PRODID:-//My Day//Reminders//RU','CALSCALE:GREGORIAN','METHOD:PUBLISH']
    for (const x of upcoming(items, now)) {
      lines.push('BEGIN:VEVENT', 'UID:' + x.id + '@my-day.local', 'DTSTAMP:' + iso(now), 'DTSTART:' + iso(x.start), 'DTEND:' + iso(x.start + Math.max(15, Math.min(1440, Number(x.duration) || 30)) * 60000), 'SUMMARY:Запись в Мой день', 'BEGIN:VALARM', 'TRIGGER:-PT' + lead + 'M', 'ACTION:DISPLAY', 'DESCRIPTION:Скоро запись', 'END:VALARM', 'END:VEVENT')
    }
    return lines.concat('END:VCALENDAR','').join('\r\n')
  }
  function exportCalendar(items) {
    if (!upcoming(items).length) { status = 'Нет предстоящих записей на ближайшие 30 дней.'; draw(); return }
    const url = URL.createObjectURL(new Blob([calendarText(items, settings.lead)], { type: 'text/calendar;charset=utf-8' }))
    const a = document.createElement('a'); a.href = url; a.download = 'Мой-день-напоминания.ics'; document.body.append(a); a.click(); a.remove()
    setTimeout(() => URL.revokeObjectURL(url), 60000)
    status = 'Файл подготовлен. Откройте его в Календаре и проверьте напоминания.'; draw()
  }
  function endpoint(raw) {
    const u = new URL(raw)
    if (u.protocol !== 'https:' || u.username || u.password || u.search || u.hash) throw Error('endpoint')
    return u.href.replace(/\/$/, '')
  }
  const decode = base64 => Uint8Array.from(atob(base64.replace(/-/g, '+').replace(/_/g, '/') + '='.repeat((4 - base64.length % 4) % 4)), c => c.charCodeAt(0))
  async function request(server, path, init = {}) {
    const controller = new AbortController()
    const timeout = setTimeout(() => controller.abort(), 10000)
    try {
      const reply = await fetch(server + path, { ...init, signal: controller.signal, credentials: 'omit', redirect: 'error', referrerPolicy: 'no-referrer', cache: 'no-store' })
      if (!reply.ok) throw Error('HTTP ' + reply.status)
      return await reply.json()
    } finally { clearTimeout(timeout) }
  }
  async function prepare() {
    if (!registration || permission() !== 'granted') return
    let server
    try { server = endpoint(root.querySelector('[data-reminder-endpoint]').value.trim()) } catch { status = 'Введите действующий HTTPS-адрес сервера.'; draw(); return }
    const code = root.querySelector('[data-reminder-code]').value.trim()
    if (!code) { status = 'Введите код подключения.'; draw(); return }
    pending = null; busy = true; draw()
    try {
      const response = await request(server, '/vapid')
      if (typeof response.publicKey !== 'string' || decode(response.publicKey).length !== 65) throw Error()
      pending = { server, code, vapid: decode(response.publicKey) }
      status = 'Сервер ответил. Нажмите «Подключить» для отправки расписания.'
    } catch { status = 'Не удалось подключиться. Проверьте адрес и доступность сервера.' }
    finally { busy = false; draw() }
  }
  async function connect(show, getRecords) {
    if (!pending || !registration || permission() !== 'granted') return
    const prepared = pending; busy = true; draw()
    try {
      // Start subscription in the click itself (before network calls).
      const subscription = await registration.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: prepared.vapid })
      const response = await request(prepared.server, '/register', { method: 'POST', headers: { 'Content-Type': 'application/json', 'Authorization': 'Bearer ' + prepared.code }, body: JSON.stringify({ subscription: subscription.toJSON() }) })
      if (typeof response.token !== 'string' || !/^[a-f0-9]{64}$/.test(response.token)) throw Error()
      settings.server = prepared.server; settings.token = response.token; settings.synced = 0
      if (!save()) throw Error()
      pending = null; busy = false; open(show, getRecords); await syncNow()
    } catch { status = 'Подключение не завершилось. Проверьте код и повторите.' }
    finally { busy = false; draw() }
  }
  function auth() { return { 'Content-Type': 'application/json', Authorization: 'Bearer ' + settings.token } }
  // Visit IDs are random, but hashing with a local random salt avoids exposing shared backup IDs.
  function salt() {
    if (!settings.salt) { settings.salt = crypto.randomUUID(); save() }
    return settings.salt
  }
  async function schedule(items, lead, now = Date.now()) {
    return Promise.all(upcoming(items, now).map(async x => {
      const at = x.start - lead * 60000
      if (at <= now) return null
      const digest = new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(salt() + ':' + x.id + ':' + at)))
      const id = Array.from(digest, b => b.toString(16).padStart(2, '0')).join('')
      return { id, at }
    })).then(x => x.filter(Boolean))
  }
  async function syncNow() {
    if (!settings.token) return
    if (syncing) { syncAgain = true; return }
    syncing = true
    try {
      const jobs = await schedule(records, settings.lead)
      const signature = JSON.stringify(jobs)
      if (signature === lastSignature) return
      await request(settings.server, '/sync', { method: 'POST', headers: auth(), body: signature })
      lastSignature = signature; settings.synced = Date.now(); status = ''; save()
    } catch { status = 'Расписание не обновлено; старые напоминания возможны. Повторим при подключении к интернету.' }
    finally { syncing = false; draw(); if (syncAgain) { syncAgain = false; refresh(records) } }
  }
  function refresh(items) {
    records = items || []
    // Let the caller finish its save/navigation toast first; do not mark a reminder that gets overwritten.
    if (settings.localEnabled) setTimeout(() => checkLocal(), 0)
    if (!settings.token) return
    clearTimeout(syncTimer); syncTimer = setTimeout(syncNow, 400)
  }
  window.addEventListener('online', () => { lastSignature = undefined; refresh(records) })
  document.addEventListener('visibilitychange', () => { if (!document.hidden) refresh(records) })
  async function disconnect(show, getRecords) {
    if (!settings.token) return
    busy = true; draw(); clearTimeout(syncTimer)
    try {
      // Wait until any in-flight reconciliation completes, then delete the server's schedule.
      for (let i = 0; syncing && i < 50; i++) await new Promise(resolve => setTimeout(resolve, 200))
      if (syncing) throw Error()
      await request(settings.server, '/disconnect', { method: 'POST', headers: auth(), body: '{}' })
      const subscription = await registration?.pushManager.getSubscription()
      try { await subscription?.unsubscribe() } catch {}
      settings.token = ''; settings.synced = 0; settings.server = ''; lastSignature = undefined; save(); busy = false
      open(show, getRecords); status = 'Расписание удалено, напоминания выключены.'
    } catch { status = 'Не удалось отключить сервер. Повторите при доступе к интернету; до подтверждения старые напоминания возможны.' }
    finally { busy = false; draw() }
  }
  return { open, refresh, calendarText, schedule, upcoming, localDue, checkLocal, setLocalPresenter }
})()
