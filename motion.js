const motion = (() => {
  const reduced = matchMedia('(prefers-reduced-motion: reduce)')
  const ease = 'cubic-bezier(.2,.75,.25,1)'
  let previous
  let closing
  let pressed

  function animate(el, frames, duration, delay = 0, easing = ease) {
    if (!el || reduced.matches) return
    return el.animate(frames, { duration, easing, delay, fill: 'backwards' })
  }

  function refresh(el, x = 0, y = 3) {
    animate(el, [{ opacity: .78, translate: x + 'px ' + y + 'px' },
      { opacity: 1, translate: '0 0' }], 170)
  }

  function track(root, selector) {
    if (reduced.matches || root.closest('dialog')?.getAnimations().length) return () => {}
    function visible() {
      const result = new Map()
      for (const el of root.querySelectorAll(selector)) {
        if (el.hidden) continue
        const rect = el.getBoundingClientRect()
        if (rect.top > innerHeight) break
        if (rect.bottom > 0) result.set(el.dataset.do || el.querySelector('[data-do]')?.dataset.do || el, { el, top: rect.top })
      }
      return result
    }
    const before = visible()
    return () => {
      for (const [key, { el, top }] of visible()) {
        const dy = (before.get(key)?.top ?? top + 5) - top
        if (Math.abs(dy) > 1 && Math.abs(dy) < 170)
          animate(el, [{translate:'0 ' + dy + 'px'}, {translate:'0 0'}], 190)
      }
    }
  }

  function selectTab(nav) {
    const target = nav?.querySelector('.active')
    if (!target) return
    nav.style.setProperty('--tab-x', target.offsetLeft + 'px')
    nav.style.setProperty('--tab-width', target.offsetWidth + 'px')
  }
  window.addEventListener('resize', () => selectTab(document.querySelector('.tabs')))

  function render(changed) {
    const old = previous
    previous = { page, day, timeline }
    const main = app.querySelector('main')
    if (!old) return
    if (page !== old.page) {
      refresh(main, 0, 6)
    } else if (old.day !== day || old.timeline !== timeline) {
      const dx = old.day === day ? 0 : day > old.day ? 12 : -12
      refresh(main.querySelector('.scroller'), dx, 0)
      refresh(main.querySelector('.month'))
      if (monday(day) !== monday(old.day)) refresh(main.querySelector('.week'), dx * 2, 0)
      else if (dx) {
        // Keep every numeral anchored and legible, even on a six-day jump.
        animate(main.querySelector('.week .selected b'), [
          { backgroundColor: '#86401f', scale: '.89', translate: -Math.sign(dx) * 3 + 'px' },
          { backgroundColor: '#a74115', scale: '1', translate: '0px' }
        ], 210)
      }
    }
    if (changed) {
      const el = app.querySelector('[data-do="edit:' + changed.id + '"]')
      if (!el) return
      refresh(changed.payment ? el.querySelector('.status') || el : el)
      if (changed.payment) {
        const quick = el.parentElement.querySelector('.quick')
        const check = quick?.querySelector('path')
        if (check) {
          animate(quick, [{ backgroundColor: '#aa45110c', color: '#a74115' },
            { backgroundColor: '#26824910', color: '#226431' }], 240)
          animate(check, [{ strokeDasharray: '24', strokeDashoffset: '24' },
            { strokeDasharray: '24', strokeDashoffset: '0' }], 215, 95)
        }
      }
    }
  }

  // iOS can pan the visual viewport without resizing the layout viewport.
  const viewport = window.visualViewport
  let frame
  function fit() {
    const height = viewport?.height ?? innerHeight
    const bottom = Math.max(0, innerHeight - height - (viewport?.offsetTop || 0))
    document.querySelector('#filter')?.style.setProperty('--covered', bottom + 'px')
    if (!sheet.open) return
    sheet.classList.toggle('keyboard', innerHeight - height > 120)
    sheet.style.setProperty('--visible', height + 'px')
    sheet.style.setProperty('--covered', bottom + 'px')
    const field = document.activeElement
    if (!sheet.contains(field) || !field.matches('input,textarea,select') || sheet.classList.contains('searching')) return
    const rect = field.getBoundingClientRect()
    const area = sheet.getBoundingClientRect()
    const top = area.top + sheet.querySelector('.sheethead').offsetHeight + 10
    const save = sheet.querySelector('.save')
    const limit = Math.min(area.bottom, save?.getBoundingClientRect().top ?? area.bottom) - 14
    if (rect.bottom > limit) sheet.scrollTop += Math.ceil(rect.bottom - limit)
    else if (rect.top < top) sheet.scrollTop -= top - rect.top
  }
  function scheduleFit() {
    cancelAnimationFrame(frame)
    frame = requestAnimationFrame(fit)
  }
  viewport?.addEventListener('resize', () => {
    sizeEffect?.cancel()
    scheduleFit()
  })
  viewport?.addEventListener('scroll', scheduleFit)
  sheet.addEventListener('focusin', scheduleFit)
  sheet.addEventListener('animationend', scheduleFit)

  let sizeEffect
  function openSheet(previousHeight) {
    sizeEffect?.cancel()
    if (closing) {
      closing.onfinish = null
      closing.cancel()
      sheet.classList.remove('leaving')
      closing = null
      sheet.inert = false
    }
    if (!sheet.open) sheet.showModal()
    else {
      // The caller populates slots and hides optional form rows synchronously.
      queueMicrotask(() => {
        const height = sheet.offsetHeight
        if (sheet.open && !closing && previousHeight && height !== previousHeight && !sheet.classList.contains('searching')) {
          // Move the fully laid-out form as a single layer on expansion. Resizing
          // it each frame caused sticky controls to reflow while it was opening.
          const delta = height - previousHeight
          sizeEffect = delta > 0
            ? animate(sheet, [{ translate: '0 ' + delta + 'px' }, { translate: '0 0' }],
              delta > 160 ? 275 : 190, 0, 'cubic-bezier(.27,.08,.45,1)')
            : animate(sheet, [{ height: previousHeight + 'px' }, { height: height + 'px' }], 210)
          if (sizeEffect) sizeEffect.onfinish = scheduleFit
        }
      })
      refresh(sheet.querySelector('.sheethead h2'), 0, 4)
      refresh(sheet.querySelector('.sheethead + *'), 0, 5)
    }
    sheet.scrollTop = 0
    fit()
  }

  function closeSheet() {
    if (!sheet.open || closing) return
    if (reduced.matches) return sheet.close()
    // Release the modal immediately. Only the non-interactive surface fades.
    sizeEffect?.cancel()
    sheet.classList.add('leaving')
    sheet.close()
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
      sheet.classList.remove('leaving')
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
      }, 55)
  }
  for (const name of ['pointerup', 'pointercancel', 'blur']) window.addEventListener(name, release)

  // Match vertices at both sets of x coordinates, including interrupted transitions.
  function plot(root, prior) {
    const line = root.querySelector('polyline')
    if (!line || !prior || reduced.matches) return refresh(root)
    const area = root.querySelector('polygon')
    const dot = root.querySelector('circle')
    const axis = root.querySelector('path')
    const final = line.getAttribute('points')
    const polygon = area.getAttribute('points')
    const read = text => text.split(' ').map(pair => pair.split(',').map(Number))
    const a = read(prior), b = read(final)
    const xs = [...new Set([...a, ...b].map(p => p[0]))].sort((x,y) => x-y)
    function sample(points) {
      let i = 1
      return xs.map(x => {
        while (points[i][0] < x) i++
        const [left, y] = points[i-1], [right, end] = points[i]
        return y + (end-y) * (x-left) / (right-left)
      })
    }
    const start = sample(a), end = sample(b)
    const time = performance.now()
    let finished = false
    function frame(now) {
      if (finished || !line.isConnected) return
      const t = reduced.matches ? 1 : 1 - Math.pow(Math.max(0, 1-(now-time)/245), 3)
      const ys = start.map((y,i) => y + (end[i]-y)*t)
      const points = xs.map((x,i) => x + ',' + ys[i]).join(' ')
      line.setAttribute('points', t === 1 ? final : points)
      area.setAttribute('points', t === 1 ? polygon : '0,' + ys[0] + ' ' + points + ' 320,' + ys[0])
      axis.setAttribute('d', 'M0 ' + ys[0] + ' H320')
      dot.setAttribute('cy', ys.at(-1))
      if (t < 1) requestAnimationFrame(frame)
      else finished = true
    }
    root.querySelector('input').addEventListener('input', () => frame(time + 245), { once: true })
    frame(time)
  }

  return { fit, plot, render, openSheet, closeSheet, refresh, track, selectTab }
})()
