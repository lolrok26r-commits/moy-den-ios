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
    if (!old || page !== old.page) {
      refresh(main, 0, 6)
    } else if (old.day !== day || old.timeline !== timeline) {
      const dx = old.day === day ? 0 : day > old.day ? 12 : -12
      refresh(main.querySelector('.scroller'), dx, 0)
      refresh(main.querySelector('.month'))
      if (monday(day) !== monday(old.day)) refresh(main.querySelector('.week'), dx, 0)
    }
    if (changed) {
      const el = app.querySelector('[data-do="edit:' + changed.id + '"]')
      if (!el) return
      refresh(changed.payment ? el.querySelector('.status') || el : el)
      if (changed.payment) animate(el.parentElement.querySelector('.quick span'), [
        { opacity: .5, scale: '.8', translate: '0 2px' }, { opacity: 1, scale: '1', translate:'0 0' }
      ], 180, 80)
    }
  }

  // iOS can pan the visual viewport without resizing the layout viewport.
  const viewport = window.visualViewport
  let frame
  function fit() {
    if (!document.querySelector('#sheet[open]')) return
    const height = viewport?.height ?? innerHeight
    sheet.classList.toggle('keyboard', innerHeight - height > 120)
    const bottom = Math.max(0, innerHeight - height - (viewport?.offsetTop || 0))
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
    clearText?.()
    scheduleFit()
  })
  viewport?.addEventListener('scroll', scheduleFit)
  sheet.addEventListener('focusin', scheduleFit)
  sheet.addEventListener('animationend', scheduleFit)
  sheet.addEventListener('scroll', () => clearText?.(), {passive:true})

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
      }, 90)
  }
  for (const name of ['pointerup', 'pointercancel', 'blur']) window.addEventListener(name, release)

  // Only the inserted suffix moves. The actual input owns focus, caret and IME.
  let clearText
  for (const name of ['beforeinput', 'focusout', 'compositionstart', 'pointerdown'])
    document.addEventListener(name, () => clearText?.(), true)
  document.addEventListener('input', (event) => {
    clearText?.()
    const field = event.target
    if (reduced.matches || event.isComposing || event.inputType !== 'insertText' ||
        !event.data || !field.matches('input:is([type=text],[type=tel],[type=search],:not([type]))') ||
        field.selectionStart !== field.value.length || !field.value.endsWith(event.data) ||
        field.scrollLeft || field.scrollWidth > field.clientWidth + 1) return
    const host = field.closest('dialog,.panel')
    if (!host || matchMedia('(forced-colors: active)').matches) return
    if (host.getAnimations().length) return
    const style = getComputedStyle(field)
    const box = field.getBoundingClientRect()
    const origin = host.getBoundingClientRect()
    const mirror = document.createElement('span')
    mirror.className = 'typing'
    mirror.setAttribute('aria-hidden', 'true')
    Object.assign(mirror.style, {
      left: box.left - origin.left - host.clientLeft + 'px',
      top: box.top - origin.top + host.scrollTop - host.clientTop + 'px',
      width: box.width + 'px', height: box.height + 'px',
      padding: style.padding, border: style.borderWidth + ' solid transparent',
      textAlign: style.textAlign, font: style.font, color: style.color,
    })
    const tail = document.createElement('span')
    tail.textContent = event.data
    mirror.append(field.value.slice(0, -event.data.length), tail)
    host.append(mirror)
    field.classList.add('typing-source')
    const effect = animate(tail, [{opacity: .2, translate:'0 3px'}, {opacity:1, translate:'0 0'}], 140)
    clearText = effect.onfinish = () => {
      effect.onfinish = null
      effect.cancel()
      field.classList.remove('typing-source')
      mirror.remove()
      clearText = null
    }
  })
  return { render, openSheet, closeSheet, refresh, track, selectTab }
})()
