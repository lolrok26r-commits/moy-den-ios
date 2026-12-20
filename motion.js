const motion = (() => {
  const reduced = matchMedia('(prefers-reduced-motion: reduce)')
  const ease = 'cubic-bezier(.2,.75,.25,1)'
  const spring = 'cubic-bezier(.22,1.45,.4,1)'
  let previous
  let closing
  let pressed

  function animate(el, frames, duration, delay = 0, easing = ease) {
    if (!el || reduced.matches) return
    return el.animate(frames, { duration, easing, delay, fill: 'backwards' })
  }

  function enter(el, x, y, delay = 0) {
    animate(
      el,
      [
        { opacity: 0, transform: 'translate(' + x + 'px,' + y + 'px)' },
        { opacity: 1, transform: 'none' },
      ],
      310,
      delay,
    )
  }

  function cascade(root, selector, delay = 0) {
    const bounds = root.getBoundingClientRect()
    let i = 0
    for (const el of root.querySelectorAll(selector)) {
      const rect = el.getBoundingClientRect()
      if (rect.bottom < bounds.top || rect.top > bounds.bottom) continue
      enter(el, 0, 9, delay + i++ * 36)
      if (i === 10) break
    }
  }

  function count(el, from, to) {
    if (from === to || !Number.isFinite(from)) return
    const start = performance.now()
    function frame(now) {
      if (!el.isConnected) return
      const t = reduced.matches ? 1 : Math.min(1, Math.max(0, (now - start) / 380))
      const value = to + (from - to) * (1 - t) ** 3
      const step = from % 100 || to % 100 ? 1 : 100
      el.textContent = rub(t === 1 ? to : Math.round(value / step) * step)
      if (t < 1) requestAnimationFrame(frame)
    }
    requestAnimationFrame(frame)
  }

  function render(changed) {
    const amounts = [...app.querySelectorAll('.summary strong')]
    const current = { page, day, period, amounts: amounts.map((el) => Number(el.dataset.amount)) }
    const old = previous
    previous = current
    if (reduced.matches) return
    const main = app.querySelector('main')
    if (!old) {
      app.classList.add('launch')
      setTimeout(() => app.classList.remove('launch'), 900)
    } else if (page !== old.page) {
      const tabs = ['calendar', 'money', 'people', 'more']
      enter(main, 22 * Math.sign(tabs.indexOf(page) - tabs.indexOf(old.page)), 0)
      animate(
        app.querySelector('.tabs .active svg'),
        [{ transform: 'scale(.76)' }, { transform: 'scale(1)' }],
        330,
        0,
        spring,
      )
      cascade(main, '.panel h1,.panel .balance,.panel .row', 45)
    } else if (old.day !== day || old.period !== period) {
      const dx = day === old.day ? 0 : day > old.day ? 32 : -32
      enter(main.querySelector('.scroller,.panel'), dx, 0)
      if (monday(day) !== monday(old.day)) enter(main.querySelector('.week'), dx, 0)
      animate(
        main.querySelector('.selected b,.chosen'),
        [{ transform: 'scale(.8)' }, { transform: 'scale(1)' }],
        280,
        0,
        spring,
      )
    }
    if (old && old.page === page) amounts.forEach((el, i) => count(el, old.amounts[i], current.amounts[i]))
    if (changed) {
      const el = app.querySelector('[data-do="edit:' + changed.id + '"]')
      if (!el) return
      enter(el, 0, 7)
      if (changed.payment && el.matches('.event')) {
        const paid = el.matches('.paid')
        animate(
          el,
          [
            {
              backgroundColor: paid ? '#ffe3c9' : '#d6f2e2',
              boxShadow: 'inset 4px 0 ' + (paid ? '#f19756' : '#40af80'),
            },
            {
              backgroundColor: getComputedStyle(el).backgroundColor,
              boxShadow: getComputedStyle(el).boxShadow,
            },
          ],
          530,
          90,
        )
        animate(
          el.querySelector('.status'),
          [
            { opacity: 0, transform: 'scale(.76) translateY(4px)' },
            { opacity: 1, transform: 'none' },
          ],
          360,
          235,
          spring,
        )
      }
    } else if (!old || old.page !== page || old.day !== day) {
      const scroll = main.querySelector('.scroller')
      if (scroll) cascade(scroll, '.event,.first-visit', 80)
    }
  }

  function openSheet() {
    if (closing) {
      closing.cancel()
      closing = null
      sheet.inert = false
    }
    if (!sheet.open) sheet.showModal()
    else enter(sheet.querySelector('form,.grid,p,input'), 12, 0)
    sheet.scrollTop = 0
    if (!reduced.matches) cascade(sheet, '.sheethead h2,form > label,form > .pair, #sheet > button', 25)
  }

  function closeSheet() {
    if (!sheet.open || closing) return
    if (reduced.matches) return sheet.close()
    sheet.inert = true
    closing = animate(
      sheet,
      [
        { transform: 'translateY(0)', opacity: 1 },
        { transform: 'translateY(38px)', opacity: 0 },
      ],
      160,
    )
    closing.onfinish = () => {
      sheet.close()
      sheet.inert = false
      closing = null
    }
  }

  document.addEventListener(
    'cancel',
    (event) => {
      if (event.target === sheet) {
        event.preventDefault()
        closeForm()
      }
    },
    true,
  )
  document.addEventListener(
    'pointerdown',
    (event) => {
      if (!event.isPrimary || event.button !== 0 || reduced.matches) return
      pressed = event.target.closest('button')
      pressed?.classList.add('pressed')
    },
    true,
  )
  function release() {
    const el = pressed
    pressed = null
    if (el)
      setTimeout(() => {
        if (pressed !== el) el.classList.remove('pressed')
      }, 90)
  }
  for (const name of ['pointerup', 'pointercancel', 'blur']) window.addEventListener(name, release)

  // Keep selection, dictation and composition in the native input.
  const typing = new WeakMap()
  document.addEventListener('input', (event) => {
    const field = event.target
    if (
      reduced.matches ||
      event.isComposing ||
      !field.value ||
      !field.matches('input:is([type=text],[type=tel],[type=search],:not([type])),textarea')
    )
      return
    typing.get(field)?.cancel()
    typing.set(
      field,
      animate(
        field,
        [
          { color: '#795642', textIndent: '1px' },
          { color: getComputedStyle(field).color, textIndent: '0px' },
        ],
        175,
      ),
    )
  })
  return { render, openSheet, closeSheet }
})()
