const motion = (() => {
  const reduced = matchMedia('(prefers-reduced-motion: reduce)')
  const ease = 'cubic-bezier(.2,.75,.25,1)'
  let previous
  let closing
  let pressed
  let liquidHotspotGroup

  function preference(kind='list') { return window.theme?.motion?.(kind) || { preset:'smooth',durationScale:1,easing:ease } }
  function isReduced(kind) { return reduced.matches || preference(kind).preset === 'instant' }
  function animate(el, frames, duration, delay = 0, easing, kind='list') {
    if (!el || isReduced(kind)) return
    const config = preference(kind)
    let list=frames
    if(config.preset==='blur'){const reverse=(frames.at(-1)?.opacity??1)<(frames[0]?.opacity??1);list=frames.map((x,i)=>({...x,filter:(reverse?i===frames.length-1:i===0)?'blur(3px)':'blur(0px)'}))}
    if(config.preset==='bounce'&&frames.length===2&&!frames.some(x=>x.height||x.width||x.scale||x.transform?.includes('scaleY'))){list=[{...list[0],scale:.98},{...list[1],offset:.72,scale:1.025},{...list[1],scale:1}]}
    const scale=Number(config.durationScale)||1
    return el.animate(list, { duration: Math.max(50, Math.min(700, duration*scale)), easing: easing || config.easing || ease, delay, fill: 'backwards' })
  }

  function boundedCurve(value){
    const match=/^cubic-bezier\(\s*([-\d.]+)\s*,\s*([-\d.]+)\s*,\s*([-\d.]+)\s*,\s*([-\d.]+)\s*\)$/.exec(value||'')
    return match?match.slice(1).map(v=>Math.min(1,Math.max(0,Number(v)))):null
  }
  function curveProgress(curve,t){
    if(t<=0||t>=1||!curve)return Math.max(0,Math.min(1,t))
    const [x1,y1,x2,y2]=curve
    const bezier=(a,b,p)=>3*(1-p)*(1-p)*p*a+3*(1-p)*p*p*b+p*p*p
    let lo=0,hi=1
    for(let i=0;i<12;i++){const p=(lo+hi)/2;if(bezier(x1,x2,p)<t)lo=p;else hi=p}
    return Math.max(0,Math.min(1,bezier(y1,y2,(lo+hi)/2)))
  }

  // Layout-dependent disclosures stage opacity and height independently.
  // Apply the user's curve *inside each phase* so hidden text cannot leak
  // through an incompletely expanded clip. Spring/bounce preserve their
  // acceleration but clamp overshoot: negative or excess heights are unsafe.
  function staged(el,frames,ms,kind='list'){
    if(!el||isReduced(kind))return null
    const config=preference(kind)
    const curve=boundedCurve(config.easing)
    const easing=curve?'cubic-bezier('+curve.join(',')+')':config.easing==='linear'?'linear':ease
    const duration=Math.max(50,Math.min(700,ms*(Number(config.durationScale)||1)))
    try{return el.animate(frames.map((frame,i)=>i===frames.length-1?frame:{...frame,easing}),{duration,easing:'linear',fill:'both'})}catch{return null}
  }

  function refresh(el, x = 0, y = 3) {
    animate(el, [{ opacity: .78, translate: x + 'px ' + y + 'px' },
      { opacity: 1, translate: '0 0' }], 170)
  }

  function track(root, selector) {
    if (isReduced('list') || root.closest('dialog')?.getAnimations().length) return () => {}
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

  // Liquid lenses are visual-only: pointer-transparent, no new chip
  // children, no change to calendar/scroll math. Geometry is read once per
  // selection, and interrupted animations continue from their painted position.
  const isLiquid=()=>document.documentElement.dataset.themeBase==='liquid'
  let previousLiquidWeek
  function liquidWeek() {
    const week=app.querySelector('.week'),target=week?.querySelector('.selected b')
    let lens=week?.querySelector('.liquid-week-lens')
    if(!isLiquid()||!week||!target){
      lens?.remove();if(week)delete week.dataset.liquidLens;previousLiquidWeek=null;return
    }
    const wr=week.getBoundingClientRect(),tr=target.getBoundingClientRect()
    if(!wr.width||!tr.width)return
    const next={x:tr.left-wr.left,y:tr.top-wr.top,w:tr.width,h:tr.height,key:monday(day),day}
    const prev=lens?(()=>{const r=lens.getBoundingClientRect();return {...previousLiquidWeek,x:r.left-wr.left,y:r.top-wr.top,w:r.width,h:r.height}})():previousLiquidWeek
    if(!lens){
      lens=document.createElement('span');lens.className='liquid-week-lens';lens.setAttribute('aria-hidden','true');week.append(lens)
    }
    lens.getAnimations().forEach(a=>a.cancel())
    lens.style.width=next.w+'px';lens.style.height=next.h+'px'
    lens.style.transform=`translate(${next.x}px,${next.y}px)`
    week.dataset.liquidLens='1'
    if(prev&&prev.key===next.key&&prev.day!==next.day&&!isReduced('list')&&typeof lens.animate==='function'){
      const duration=Math.min(360,Math.max(100,260*preference('list').durationScale))
      lens.animate([{transform:`translate(${prev.x}px,${prev.y}px)`},{transform:lens.style.transform}],{duration,easing:'cubic-bezier(.18,.8,.25,1)'})
    }
    previousLiquidWeek=next
  }
  function liquidChips(row) {
    if(!row)return
    const target=row.querySelector('button.chosen')
    if(!isLiquid()||!target){delete row.dataset.liquidLens;return}
    if(!target.offsetWidth||!target.offsetHeight)return
    const fresh=!row.dataset.liquidLens
    if(fresh)row.dataset.liquidInstant='1'
    row.style.setProperty('--liquid-chip-x',target.offsetLeft+'px')
    row.style.setProperty('--liquid-chip-y',target.offsetTop+'px')
    row.style.setProperty('--liquid-chip-width',target.offsetWidth+'px')
    row.style.setProperty('--liquid-chip-height',target.offsetHeight+'px')
    row.dataset.liquidLens='1'
    if(fresh)requestAnimationFrame(()=>requestAnimationFrame(()=>{delete row.dataset.liquidInstant}))
  }
  function syncLiquidLenses(){
    liquidWeek()
    for(const row of document.querySelectorAll('#sheet :is(#slots .chips,.visit-reschedule-slots .chips,.window-duration-chips)'))liquidChips(row)
  }
  window.addEventListener('theme-material-change',()=>requestAnimationFrame(syncLiquidLenses))
  window.addEventListener('resize',()=>requestAnimationFrame(syncLiquidLenses))

  function selectTab(nav) {
    const target = nav?.querySelector('.active')
    if (!target) return
    nav.style.setProperty('--tab-x', target.offsetLeft + 'px')
    nav.style.setProperty('--tab-width', target.offsetWidth + 'px')
  }
  window.addEventListener('resize', () => selectTab(document.querySelector('.tabs')))

  function render(changed) {
    const old = previous
    const empty = app.querySelector('.empty-day')
    previous = { page, day, timeline, empty }
    liquidWeek()
    const main = app.querySelector('main')
    if (!old) return
    if (page !== old.page) {
      refresh(main, 0, 6)
    } else if (page==='calendar'&&(multiView()||calendarView==='month')) {
      // Multi-day column headers and hourly coordinates must stay aligned;
      // never translate the scrolling grid independently of its header.
    } else if (old.day !== day || old.timeline !== timeline) {
      const dx = old.day === day ? 0 : day > old.day ? 12 : -12
      if (!empty || old.empty !== empty) refresh(main.querySelector('.scroller'), dx, 0)
      else if (old.timeline !== timeline) refresh(main.querySelector('.timeline, .gap'))
      if (dx) refresh(main.querySelector('.month'))
      if (monday(day) !== monday(old.day)) refresh(main.querySelector('.week'), dx * 2, 0)
      else if (dx && !isLiquid()) {
        // Keep every numeral anchored and legible, even on a six-day jump.
        animate(main.querySelector('.week .selected b'), [
          { backgroundColor: 'var(--accent)', translate: -Math.sign(dx) * 3 + 'px' },
          { backgroundColor: 'var(--accent)', translate: '0px' }
        ], 210)
      }
    }
    if (changed && !(page==='calendar'&&(multiView()||calendarView==='month'))) {
      const el = app.querySelector('[data-do="edit:' + changed.id + '"]')
      if (!el) return
      refresh(changed.payment ? el.querySelector('.status') || el : el)
      if (changed.payment) {
        const quick = el.parentElement.querySelector('.quick')
        const check = quick?.querySelector('path')
        if (check) {
          // The hourly shortcut now uses the current event/theme palette.
          // Keep the check stroke animation without flashing schedule-default colors.
          if(!quick.closest('.timeline'))animate(quick, [{ backgroundColor: '#aa45110c', color: '#a74115' },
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
    const delta = rect.bottom > limit ? Math.ceil(rect.bottom - limit) : Math.min(0, rect.top - top)
    if (delta) sheet.scrollBy({top: delta, behavior: reduced.matches ? 'instant' : 'smooth'})
  }
  function scheduleFit() {
    cancelAnimationFrame(frame)
    frame = requestAnimationFrame(fit)
  }
  viewport?.addEventListener('resize', () => {
    cancelSizeEffect()
    scheduleFit()
  })
  viewport?.addEventListener('scroll', scheduleFit)
  sheet.addEventListener('focusin', e=>{if(e.target.matches('input,textarea,select'))cancelSizeEffect();scheduleFit()})
  sheet.addEventListener('animationend', scheduleFit)

  let sizeEffect,reentryEffect,closeFallback,sizeRevision=0
  function cancelSizeEffect(){
    sizeRevision++
    const fx=sizeEffect;sizeEffect=null
    if(fx){fx.onfinish=fx.oncancel=null;fx.cancel()}
  }
  function replaceSheetSize(previousHeight){
    const revision=sizeRevision
    // Replacement is a layout-height transition, not movement of an
    // already shortened/expanded surface. The actual bottom edge remains
    // anchored. New contents, sticky controls and scrolling stay in normal
    // layout, with no ghost or detached, negatively translated panel.
    sheet.classList.add('size-anchored')
    if(reentryEffect){reentryEffect.onfinish=reentryEffect.oncancel=null;reentryEffect.cancel();reentryEffect=null}
    queueMicrotask(()=>{
      if(revision!==sizeRevision||!sheet.open||closing||!previousHeight||isReduced('window'))return
      // Don't fight the visual viewport or a deliberately full-screen
      // result-list layout; those settle instantly at their natural size.
      if(sheet.classList.contains('searching')||sheet.classList.contains('keyboard')||
        sheet.contains(document.activeElement)&&document.activeElement.matches('input,textarea,select'))return
      const height=sheet.offsetHeight
      if(Math.abs(height-previousHeight)<2)return
      const config=preference('window')
      const duration=Math.max(100,Math.min(400,220*(Number(config.durationScale)||1)))
      // Do not use the generic animation helper: its optional scale/bounce/
      // blur effects could move the bottom or change the readable contents.
      let fx
      try{fx=sheet.animate([{height:previousHeight+'px'},{height:height+'px'}],{duration,easing:ease,fill:'backwards'})}
      catch{return}
      sizeEffect=fx
      const done=()=>{if(sizeEffect!==fx)return;sizeEffect=null;fx.onfinish=fx.oncancel=null;fx.cancel();scheduleFit()}
      fx.onfinish=fx.oncancel=done
    })
  }
  function shadeFactor(el,pseudo) {
    const style=getComputedStyle(el,pseudo)
    const color=style.backgroundColor
    const alpha=color.startsWith('rgba(')?Number(color.slice(5,-1).split(',').at(-1)):color==='transparent'?0:1
    const factor=alpha*Number(style.opacity)/(71/255)
    return Number.isFinite(factor)?Math.max(0,Math.min(1,factor)):1
  }
  function openSheet(previousHeight) {
    cancelSizeEffect()
    if (closing) {
      // Reopening may replace a tall closing form with a short action
      // menu. Carry only a bounded offset from the old exit: an entire
      // viewport of inherited travel moves buttons across a real tap.
      const distance=Math.max(0,Math.min(18,sheet.getBoundingClientRect().top-sheet.offsetTop))
      sheet.style.setProperty('--entry-shade',shadeFactor(document.body,'::before'))
      closing.onfinish=closing.oncancel=null
      clearTimeout(closeFallback)
      closing.cancel()
      sheet.classList.remove('leaving')
      sheet.style.removeProperty('--leaving-height')
      closing=null
      sheet.inert=false
      sheet.classList.remove('size-anchored')
      sheet.classList.add('reentering')
      sheet.showModal()
      // Bounded easing without scale/blur keeps each action's hit target
      // inside its own 44px row throughout the fast re-entry.
      reentryEffect=staged(sheet,[{transform:'translateY('+distance+'px)'},{transform:'translateY(0)'}],220,'window')
      if(reentryEffect){
        const fx=reentryEffect,done=()=>{
          if(reentryEffect!==fx)return
          reentryEffect=null;fx.onfinish=fx.oncancel=null;fx.cancel();scheduleFit()
        }
        fx.onfinish=fx.oncancel=done
      }
    }
    else if (!sheet.open) {
      sheet.classList.remove('size-anchored','reentering')
      sheet.showModal()
    } else replaceSheetSize(previousHeight)
    sheet.scrollTop = 0
    fit()
  }

  let pull, rebound
  function resetPull() {
    pull = null
    sheet.style.removeProperty('translate')
    sheet.style.removeProperty('--shade')
  }
  sheet.addEventListener('pointerdown', e => {
    if (!e.isPrimary || e.button !== 0 || !e.target.closest('.sheethead,.grip') || e.target.closest('button')) return
    cancelSizeEffect()
    rebound?.cancel()
    pull = { id: e.pointerId, y: e.clientY, distance: 0, start: e.timeStamp }
    sheet.setPointerCapture(e.pointerId)
  })
  sheet.addEventListener('pointermove', e => {
    if (!pull || pull.id !== e.pointerId) return
    pull.distance = Math.max(0, e.clientY - pull.y)
    sheet.style.translate = '0 ' + pull.distance + 'px'
    sheet.style.setProperty('--shade', Math.max(0, 1 - pull.distance / sheet.offsetHeight))
  })
  function releasePull(e) {
    if (!pull || pull.id !== e.pointerId) return
    const { distance, start } = pull
    if (e.type === 'pointerup' && (distance > Math.min(115, sheet.offsetHeight * .3) ||
        (distance > 35 && distance > (e.timeStamp - start) * .55))) closeForm()
    resetPull()
    if (sheet.open && distance)
      rebound = animate(sheet, [{translate: '0 ' + distance + 'px'}, {translate: '0 0'}], 155)
  }
  for (const type of ['pointerup', 'pointercancel', 'lostpointercapture']) sheet.addEventListener(type, releasePull)

  function closeSheet() {
    if (!sheet.open || closing) return
    if (isReduced('window')) {
      cancelSizeEffect();reentryEffect?.cancel();reentryEffect=null;resetPull()
      sheet.classList.remove('reentering','size-anchored');return sheet.close()
    }
    // Release the modal immediately. Only the non-interactive surface fades.
    const distance = sheet.getBoundingClientRect().top - sheet.offsetTop
    // If the user closes mid-resize, preserve the painted surface height
    // until the exit completes, instead of jumping to the natural height.
    if(sizeEffect)sheet.style.setProperty('--leaving-height',sheet.offsetHeight+'px')
    cancelSizeEffect()
    if(reentryEffect){reentryEffect.onfinish=reentryEffect.oncancel=null;reentryEffect.cancel();reentryEffect=null}
    sheet.classList.remove('reentering','size-anchored')
    document.body.style.setProperty('--exit-shade',shadeFactor(sheet,'::backdrop'))
    resetPull()
    sheet.classList.add('leaving')
    sheet.close()
    sheet.inert = true
    try { closing = animate(
      sheet,
      [
        { transform: 'translateY(' + distance + 'px)' },
        { transform: 'translateY(' + (distance + sheet.offsetHeight + 20) + 'px)' },
      ],
      280, 0, undefined, 'window'
    ) } catch { closing=null }
    if(!closing){sheet.classList.remove('leaving');sheet.style.removeProperty('--leaving-height');sheet.inert=false;return}
    const fx=closing
    function complete(){
      if(closing!==fx)return
      clearTimeout(closeFallback)
      sheet.classList.remove('leaving')
      sheet.style.removeProperty('--leaving-height')
      sheet.inert=false
      closing=null
      fx.onfinish=fx.oncancel=null;fx.cancel()
    }
    fx.onfinish=fx.oncancel=complete
    closeFallback=setTimeout(complete,Math.min(700,fx.effect?.getTiming().duration||280)+100)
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
      const next=event.target.closest('button:not(:disabled)')
      if(pressed&&pressed!==next)pressed.classList.remove('pressed')
      pressed=next
      if(liquidHotspotGroup){liquidHotspotGroup.classList.remove('liquid-hotspot');liquidHotspotGroup=null}
      if(isLiquid()&&next&&preference('icon').preset!=='instant'){
        const group=next.closest('#app .head>.icon')?.parentElement
          || next.closest('#app header .datebar .arrows')
          || next.closest('#app .panel .datebar')
        if(group){
          const r=group.getBoundingClientRect()
          let x=r.left,y=r.top,w=r.width,h=r.height
          if(group.matches('.head')){
            const capsule=getComputedStyle(group,'::before')
            w=parseFloat(capsule.width)||w;h=parseFloat(capsule.height)||46
            x=r.right+4-w;y=r.top+r.height/2+3-h/2
          }
          group.style.setProperty('--liquid-hotspot-x',Math.max(0,Math.min(100,(event.clientX-x)/Math.max(1,w)*100))+'%')
          group.style.setProperty('--liquid-hotspot-y',Math.max(0,Math.min(100,(event.clientY-y)/Math.max(1,h)*100))+'%')
          group.classList.add('liquid-hotspot');liquidHotspotGroup=group
        }else if(next.matches('.icon,.tabs .plus,.primary,.secondary,.chips button,.segment button')){
          const r=next.getBoundingClientRect()
          next.style.setProperty('--liquid-touch-x',Math.max(0,Math.min(100,(event.clientX-r.left)/Math.max(1,r.width)*100))+'%')
          next.style.setProperty('--liquid-touch-y',Math.max(0,Math.min(100,(event.clientY-r.top)/Math.max(1,r.height)*100))+'%')
        }
      }
      pressed?.classList.add('pressed')
    },
    true,
  )
  function release() {
    if(liquidHotspotGroup){liquidHotspotGroup.classList.remove('liquid-hotspot');liquidHotspotGroup=null}
    const el = pressed
    pressed = null
    if (el)
      setTimeout(() => {
        if (pressed !== el) el.classList.remove('pressed')
      }, 55)
  }
  for (const name of ['pointerup', 'pointercancel', 'blur']) window.addEventListener(name, release)

  // The row itself declares that it opens a More dialog. No stale action
  // allowlist (or date suffix) can leave its chevron behind.
  const clearMoreChevron=()=>app.querySelectorAll('.more-opening').forEach(el=>el.classList.remove('more-opening'))
  document.addEventListener('click',event=>{
    const row=event.target.closest('#app .panel > .more-chevron[data-do]')
    if(!row)return
    clearMoreChevron();row.classList.add('more-opening')
  },true)
  document.addEventListener('close',event=>{
    if(!event.target.matches?.('#sheet,#theme-dialog'))return
    // A close event from an older surface may arrive during a reentry.
    // Only clear when both actual More surfaces have truly closed.
    if(!document.querySelector('#sheet[open],#theme-dialog[open]'))clearMoreChevron()
  },true)

  // Match vertices at both sets of x coordinates, including interrupted transitions.
  function plot(root, prior) {
    const line = root.querySelector('polyline')
    if (!line || !prior || isReduced('list')) return refresh(root)
    const area = root.querySelector('polygon')
    const dot = root.querySelector('circle')
    const axis = root.querySelector('path')
    const final = line.getAttribute('points')
    const polygon = area.getAttribute('points'),finalAxis=axis.getAttribute('d')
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
    const config=preference('list')
    const duration=Math.max(50,Math.min(700,245*(Number(config.durationScale)||1)))
    const curve=boundedCurve(config.easing)
    const time = performance.now()
    let finished = false
    function frame(now) {
      if (finished || !line.isConnected) return
      // A scrubbed point describes the real data, never a morph interpolation.
      // Finish the chart geometry without moving the user's selected marker.
      if(root.querySelector('.chart.pulse-active')){
        line.setAttribute('points',final);area.setAttribute('points',polygon);axis.setAttribute('d',finalAxis);finished=true;return
      }
      const t=isReduced('list')?1:curveProgress(curve,(now-time)/duration)
      const ys = start.map((y,i) => y + (end[i]-y)*t)
      const points = xs.map((x,i) => x + ',' + ys[i]).join(' ')
      line.setAttribute('points', t === 1 ? final : points)
      area.setAttribute('points', t === 1 ? polygon : '0,' + ys[0] + ' ' + points + ' 320,' + ys[0])
      axis.setAttribute('d', 'M0 ' + ys[0] + ' H320')
      dot.setAttribute('cy', ys.at(-1))
      if (t < 1) requestAnimationFrame(frame)
      else finished = true
    }
    root.querySelector('input')?.addEventListener('input', () => frame(time + duration), { once: true })
    frame(time)
  }

  // Keep the entire editable value painted only by the native control.
  // Animating a second glyph over it caused duplicates with narrow fonts,
  // formatted amounts and rapid edits. Ordinary text gets a restrained
  // focus-ring response instead, with no changed text, caret or layout.
  const fieldAnimations = new WeakMap()
  function typed(field, inserted) {
    if(!inserted || inserted.length>2 || !field || !field.isConnected || document.activeElement!==field) return
    // The theme sample reflects the unsaved draft; all actual fields retain saved motion.
    const config=field.hasAttribute('data-theme-preview-input') ? (window.theme?.previewMotion?.('text') || preference('text')) : preference('text')
    if(reduced.matches || config.preset==='instant') return
    if(field.dataset.moneyBound || field.matches('[inputmode=numeric],[inputmode=decimal],[inputmode=tel],[name=amount],[name=advance],[name=phone]'))return
    if(!field.matches('input:not([type]),input[type=text],input[type=search],textarea'))return
    const prior=fieldAnimations.get(field)
    const from=getComputedStyle(field).boxShadow
    prior?.cancel()
    const base=getComputedStyle(field).boxShadow
    const ring='0 0 0 4px color-mix(in srgb,var(--accent) 18%,transparent)'
    const duration=Math.max(100,Math.min(220,160*(Number(config.durationScale)||1)))
    const fx=field.animate([{boxShadow:from},{boxShadow:ring,offset:.35},{boxShadow:base}],{duration,easing:'ease-out'})
    fieldAnimations.set(field,fx)
    fx.onfinish=()=>{if(fieldAnimations.get(field)===fx)fieldAnimations.delete(field)}
  }
  document.addEventListener('input',e=>{if(e.inputType==='insertText'&&!e.isComposing)typed(e.target,e.data)})
  document.addEventListener('focusout',e=>fieldAnimations.get(e.target)?.cancel())
  // Blink in place. State/accessibility changes immediately; every click can
  // interrupt a running transition, with no replaced button or stale callback.
  const blinkAnimations = new WeakMap()
  function blinkEye(button,hidden) {
    if(!button)return
    button.setAttribute('aria-pressed',String(hidden));button.setAttribute('aria-label',hidden?'Показать суммы':'Скрыть суммы')
    const caption=button.querySelector('.privacy-label')
    if(caption)caption.textContent=hidden?'Показать суммы':'Скрыть суммы'
    const body=button.querySelector('.eye-body'), slash=button.querySelector('.eye-slash')
    if(!body||!slash)return
    const previous=blinkAnimations.get(button)
    const active=previous?.body.playState==='running'
    const interrupted=active || (previous&&performance.now()-previous.at<430)
    const from=active?getComputedStyle(body).transform:'scaleY(1)'
    previous?.body.cancel();previous?.slash?.cancel()
    slash.style.transition=interrupted?'none':''
    slash.style.opacity=hidden?'1':'0'
    const fx=animate(body,[{transform:from},{transform:'scaleY(.08)',offset:.44},{transform:'scaleY(1)'}],205,0,undefined,'icon')
    if(fx){
      const entry={body:fx,slash:null,at:performance.now()};blinkAnimations.set(button,entry)
      // During rapid input the slash must reflect the latest privacy state,
      // not replay a superseded transition while already revealing money.
      if(!interrupted){
        const slashFx=animate(slash,[{opacity:hidden?0:1},{opacity:hidden?0:1,offset:.42},{opacity:hidden?1:0}],205,0,undefined,'icon')
        entry.slash=slashFx
      }
    }
  }
  const rolling = new WeakMap()
  // One painted glyph per slot, never a pair of simultaneously visible tracks.
  // Complete the outgoing stagger before mounting incoming text; this also
  // prevents a half-masked value followed by leftover currency glyphs.
  const moneyFrames = new WeakMap()
  function rollMoney(el,value,privacy=false) {
    if(!el)return
    const pending=moneyFrames.get(el)
    const before=pending?.painted ?? el.dataset.value ?? el.textContent
    if(pending)cancelAnimationFrame(pending.frame)
    moneyFrames.delete(el)
    el.dataset.value=value
    el.setAttribute('aria-label',value)
    const finish=()=>{el.textContent=value;moneyFrames.delete(el)}
    if(isReduced('text')||(!pending&&before===value)){finish();return}
    const wrapper=pending?.wrapper||document.createElement('span')
    if(!pending){
      wrapper.className='digit-reel';wrapper.setAttribute('aria-hidden','true')
      el.replaceChildren(wrapper)
    }
    const state={painted:before,frame:0,wrapper,slots:pending?.slots||[]}
    moneyFrames.set(el,state)
    const direction=privacy&&value==='•••'?1:-1
    const scale=Number(preference('text').durationScale)||1
    const leg=Math.max(65,Math.min(150,105*scale))
    const fastLeg=Math.max(65,Math.min(115,85*scale))
    const stageDelay=(i,n,fast=false)=>n>1?i*Math.min(fast?8:15,(fast?35:80)/(n-1)):0
    const duration=(n,fast=false)=>(fast?fastLeg:leg)+stageDelay(Math.max(0,n-1),n,fast)
    function paint(slot,alpha,y){
      slot.alpha=alpha;slot.y=y
      slot.glyph.style.opacity=String(alpha)
      slot.glyph.style.transform='translateY('+y+'em)'
    }
    function mount(text,alpha,y){
      state.painted=text
      wrapper.replaceChildren()
      state.slots=[...text].map(char=>{
        const slot=document.createElement('span'), glyph=document.createElement('span')
        slot.className='digit-frame';glyph.className='digit-glyph';glyph.textContent=char
        slot.append(glyph);wrapper.append(slot)
        const entry={glyph,alpha,y};paint(entry,alpha,y);return entry
      })
    }
    if(!pending)mount(before,1,0)
    // Keep the *actual* painted slots/opacity/position on interruption.
    // If the latest request targets that same group, reverse it from here;
    // otherwise fade it out continuously, then mount only the new group.
    const reverse=before===value
    let phase=reverse?'in':'out'
    let initial=state.slots.map(({alpha,y})=>({alpha,y}))
    let phaseStart=performance.now(),fast=!!pending
    function step(now){
      if(moneyFrames.get(el)!==state)return
      if(!el.isConnected||isReduced('text')){finish();return}
      const elapsed=now-phaseStart,n=state.slots.length
      const endAlpha=phase==='in'?1:0,endY=phase==='in'?0:direction*.32
      state.slots.forEach((slot,i)=>{
        const t=Math.max(0,Math.min(1,(elapsed-stageDelay(i,n,fast))/(fast?fastLeg:leg)))
        const p=t*t*(3-2*t),start=initial[i]
        paint(slot,start.alpha+(endAlpha-start.alpha)*p,start.y+(endY-start.y)*p)
      })
      if(elapsed>=duration(n,fast)){
        if(phase==='in'){finish();return}
        phase='in';phaseStart=now;fast=false
        mount(value,0,-direction*.32)
        initial=state.slots.map(({alpha,y})=>({alpha,y}))
      }
      state.frame=requestAnimationFrame(step)
    }
    state.frame=requestAnimationFrame(step)
  }
  function rollTime(el,value,initial=false) {
    if(!el)return
    const before=el.dataset.time??el.textContent
    const pending=rolling.get(el)
    const parse=v=>/^\d{1,2}:\d{2}$/.test(String(v))?String(v).split(':').map(Number).reduce((h,m)=>h*60+m):NaN
    const end=parse(value)
    const stop=state=>{
      if(!state)return
      state.animation.onfinish=state.animation.oncancel=null
      state.animation.cancel()
      reduced.removeEventListener?.('change',state.onReduction)
      if(rolling.get(el)===state)rolling.delete(el)
    }
    const finish=()=>{stop(rolling.get(el));el.textContent=value}
    el.dataset.time=value
    if(initial||isReduced('text')||!Number.isFinite(end)){finish();return}
    if(before===value && (el.textContent===value||pending))return
    // Snapshot the currently painted one/two lines and their fractional
    // translation BEFORE cancelling. Retarget from pixels, not the previous
    // requested value; a rapid sequence must never jump to an unseen time.
    let wrap=pending?.wrap, retained=[], fraction=0, start=parse(before)
    if(wrap?.parentNode===el && wrap.children.length){
      const lines=[...wrap.children], row=lines[0].getBoundingClientRect().height
      if(row>0){
        let translate=0
        try{translate=new DOMMatrixReadOnly(getComputedStyle(wrap).transform).m42}catch{}
        const pos=Math.max(0,Math.min(lines.length-1,-translate/row))
        const index=Math.floor(pos)
        fraction=pos-index
        retained=[lines[index]]
        if(fraction>0.0001 && lines[index+1])retained.push(lines[index+1])
        else fraction=0
        const first=parse(retained[0].textContent),second=parse(retained.at(-1).textContent)
        start=first+(second-first)*fraction
      }
    }
    stop(pending)
    if(!Number.isFinite(start)){el.textContent=value;return}
    if(!retained.length){
      if(before===value){el.textContent=value;return}
      wrap=document.createElement('span');wrap.className='time-reel';wrap.setAttribute('aria-hidden','true')
      const row=document.createElement('span');row.textContent=before
      retained=[row];el.replaceChildren(wrap)
    }
    const rowText=retained.map(line=>line.textContent)
    let targetIndex=rowText.indexOf(value), lines=[...retained]
    const diff=Math.abs(start-end)
    if(targetIndex<0){
      const from=parse(rowText.at(-1))
      if(!Number.isFinite(from)){el.textContent=value;return}
      const count=Math.max(2,Math.min(8,Math.ceil(Math.abs(from-end)/60)))
      for(let i=1;i<=count;i++){
        const text=i===count?value:time(Math.round(from+(end-from)*i/count))
        if(lines.at(-1)?.textContent===text)continue
        const line=document.createElement('span');line.textContent=text;lines.push(line)
      }
      targetIndex=lines.length-1
    }
    // Reuse both visible nodes where possible; set the new percentage for
    // their unchanged relative pixel position synchronously with the DOM.
    wrap.replaceChildren(...lines)
    const translation=position=>`translateY(${-position*100/lines.length}%)`
    wrap.style.transform=translation(fraction)
    const rows=Math.abs(targetIndex-fraction)
    if(rows<.0001){el.textContent=value;return}
    const config=preference('text'),curve=boundedCurve(config.easing)
    const easing=curve?'cubic-bezier('+curve.join(',')+')':config.easing==='linear'?'linear':ease
    const duration=Math.max(65,Math.min(700,Math.max(90,Math.max(180,380-diff*.20)*Math.min(rows,1))*(Number(config.durationScale)||1)))
    // Direct bounded easing: generic bounce/blur can overshoot an exact
    // clipped reel endpoint, temporarily erasing part of the final glyph.
    let animation
    try{animation=wrap.animate([{transform:translation(fraction)},{transform:translation(targetIndex)}],{duration,easing,fill:'both'})}catch{el.textContent=value;return}
    const state={animation,wrap,onReduction:null}
    const settle=()=>{if(rolling.get(el)===state){stop(state);if(el.firstElementChild===wrap)el.textContent=value}}
    state.onReduction=()=>{if(reduced.matches)settle()}
    rolling.set(el,state)
    animation.onfinish=animation.oncancel=settle
    reduced.addEventListener?.('change',state.onReduction)
  }
  // A measured disclosure body stays in layout during transition. Native
  // details semantics remain, including keyboard activation and validation.
  const disclosureAnimations=new WeakMap(),disclosureChildren=new WeakMap()
  function setupDetails(root) {
    for(const details of root.querySelectorAll('details')){
      if(details.querySelector(':scope > .disclosure-body'))continue
      const summary=details.querySelector(':scope > summary');if(!summary)continue
      const body=document.createElement('div');body.className='disclosure-body'
      while(summary.nextSibling)body.append(summary.nextSibling)
      details.append(body)
      summary.onclick=e=>{
        e.preventDefault()
        const current=disclosureAnimations.get(details)
        const closing=current?.opening===true || (details.open && !current)
        const height=details.open?body.getBoundingClientRect().height:0
        const opacity=details.open?Number(getComputedStyle(body).opacity):0
        current?.animation.cancel();disclosureChildren.get(details)?.forEach(a=>a?.cancel());disclosureChildren.delete(details)
        details.open=true
        body.style.height='auto'
        const target=closing?0:body.getBoundingClientRect().height
        if(isReduced('list')){details.open=!closing;details.classList.remove('folding');body.classList.remove('animating');disclosureAnimations.delete(details);return}
        const frames=closing?[{height:height+'px',opacity},{height:height+'px',opacity:0,offset:.3},{height:'0px',opacity:0}]:[{height:height+'px',opacity:0},{height:target+'px',opacity:0,offset:.62},{height:target+'px',opacity:1}]
        const animation=staged(body,frames,245,'list')
        if(!animation){details.open=!closing;details.classList.remove('folding');body.style.height='';body.classList.remove('animating');disclosureAnimations.delete(details);return}
        const state={animation,opening:!closing,children:[]};disclosureAnimations.set(details,state)
        details.classList.toggle('folding',closing); body.classList.add('animating')
        if(!closing && details.classList.contains('analytics')){
          const labels=body.querySelectorAll('.metric-label,h3'), numbers=body.querySelectorAll('.metric-value')
          const delay=Number(animation.effect.getTiming().duration)*.62
          labels.forEach((v,i)=>state.children.push(animate(v,[{opacity:0,translate:'0 -4px',filter:'blur(3px)'},{opacity:1,translate:'0 0',filter:'blur(0px)'}],115,delay+Math.min(i*16,70),undefined,'text')))
          numbers.forEach((v,i)=>state.children.push(animate(v,[{opacity:0,translate:'0 -5px'},{opacity:1,translate:'0 0'}],135,delay+Math.min(125+i*12,185),undefined,'text')))
          disclosureChildren.set(details,state.children)
        }
        const settle=()=>{if(disclosureAnimations.get(details)===state){details.open=!closing;details.classList.remove('folding');body.style.height='';body.classList.remove('animating');disclosureAnimations.delete(details);animation.onfinish=animation.oncancel=null;animation.cancel()}}
        animation.onfinish=animation.oncancel=settle
      }
    }
  }
  function bindChips(row){
    if(!row||row.dataset.snapBound)return
    row.dataset.snapBound='1'
    let timer
    const held=new Set()
    function scheduleSnap(){
      clearTimeout(timer)
      if(held.size||!row.isConnected)return
      timer=setTimeout(()=>{
        if(held.size||!row.isConnected||!row.children.length)return
        const first=row.children[0],step=(row.children[1]?.offsetLeft||first.offsetLeft+first.offsetWidth)-first.offsetLeft
        if(!step)return
        const max=Math.max(0,row.scrollWidth-row.clientWidth)
        const desired=Math.max(0,Math.min(max,Math.round(row.scrollLeft/step)*step))
        if(Math.abs(row.scrollLeft-desired)>2) row.scrollTo({left:desired,behavior:isReduced('list')?'instant':'smooth'})
      },90)
    }
    // A held finger owns the carousel even when it is momentarily still.
    // Debounce only after release; native inertial scrolling re-arms it.
    row.addEventListener('touchstart',event=>{
      for(const touch of event.changedTouches)held.add(touch.identifier)
      clearTimeout(timer)
    },{passive:true})
    for(const type of ['touchend','touchcancel'])row.addEventListener(type,event=>{
      for(const touch of event.changedTouches)held.delete(touch.identifier)
      if(!event.touches.length)held.clear()
      if(!held.size)scheduleSnap()
    },{passive:true})
    row.addEventListener('scroll',scheduleSnap,{passive:true})
  }
  let swipeGesture, ignoreSwipeUntil=0, ignoreSwipeRow, deletingRow, deletionWaitUntil=0
  // A blocked gesture deliberately retains the native tap target. Capture
  // terminal events globally only for cleanup, including mouse release
  // outside its row, and never capture the pointer to a different element.
  let blockedClickUntil=0, syntheticTapUntil=0
  // A verified neighbour tap may open its sheet before the browser emits
  // the delayed native click. Consume only that trusted pointer click,
  // anywhere it lands, never keyboard or programmatic activation.
  function suppressRetargetedTouchClick(){syntheticTapUntil=performance.now()+120}
  function activateVerifiedTouch(target){
    if(!target?.isConnected)return
    suppressRetargetedTouchClick()
    target.click()
  }
  document.addEventListener('pointerdown',e=>{
    if(e.isTrusted&&e.isPrimary&&e.button===0)syntheticTapUntil=0
  },{capture:true,passive:true})
  document.addEventListener('click',e=>{
    if(e.isTrusted&&e.detail>0&&performance.now()<syntheticTapUntil){
      syntheticTapUntil=0;e.preventDefault();e.stopImmediatePropagation()
    }
  },true)
  function releaseBlockedSwipe(g,consume){
    if(swipeGesture!==g)return
    swipeGesture=null
    deletionWaitUntil=performance.now()+80
    if(consume){blockedClickUntil=performance.now()+400;ignoreSwipeUntil=blockedClickUntil;ignoreSwipeRow=g.row}
  }
  document.addEventListener('pointermove',e=>{
    const g=swipeGesture
    if(g?.blocked&&g.id===e.pointerId&&Math.hypot(e.clientX-g.x,e.clientY-g.y)>9)g.moved=true
  },{capture:true,passive:true})
  for(const type of ['pointerup','pointercancel'])document.addEventListener(type,e=>{
    const g=swipeGesture
    if(g?.blocked&&g.id===e.pointerId&&!g.row.contains(e.target))releaseBlockedSwipe(g,true)
  },{capture:true,passive:true})
  window.addEventListener('blur',()=>{
    const g=swipeGesture
    if(g?.blocked)releaseBlockedSwipe(g,true)
  })
  function swipeBusy(){return !!deletingRow?.isConnected}
  function consumedSwipe(e){return performance.now()<ignoreSwipeUntil && e.target.closest('.swipe-row')===ignoreSwipeRow && !e.target.closest('.swipe-access')}
  // The committed row may still be collapsing while a neighbour is tapped.
  // Read the action from that exact record; its payment index can have shifted
  // if the outgoing row is another receipt of the same visit.
  function swipeClickAction(e,target){
    const row=e.target.closest('.swipe-row')
    const action=target?.dataset.do
    if(!row)return action
    if(row===deletingRow||consumedSwipe(e)||(e.detail>0&&performance.now()<blockedClickUntil))return null
    if(!swipeBusy())return action
    if(!target?.classList.contains('record'))return null
    const [kind,uid,index]=action.split(':')
    const [removedKind,removedUid,removedIndex]=deletingRow.querySelector('.swipe-delete').dataset.do.split(':')
    if(kind==='adjust'&&removedKind==='deletepayment'&&uid===removedUid){
      if(Number(index)===Number(removedIndex))return null
      if(Number(index)>Number(removedIndex))return kind+':'+uid+':'+(Number(index)-1)
    }
    return action
  }
  function bindSwipe(root){
    for(const row of root.querySelectorAll('.operations .swipe-row')){
      if(row.dataset.swipeBound)continue;row.dataset.swipeBound='1'
      const record=row.querySelector('.record')
      const actions=[row.querySelector('.swipe-edit'),row.querySelector('.swipe-delete')]
      let x=0,frame=0,rowHeight=0,amountWidth=0,armed=false
      let iconCurrent=0,iconTarget=0,iconLimit=0,iconFrame=0,iconLast=0
      const amount=record.querySelector('b')
      function measure(){
        rowHeight=record.getBoundingClientRect().height
        if(amount){
          const probe=document.createRange();probe.selectNodeContents(amount)
          amountWidth=Math.ceil(probe.getBoundingClientRect().width)
        }
      }
      // Interpolate the icon independently of pointer event frequency, but
      // clamp every painted frame to the *current* rail. A CSS transition
      // alone lags behind a shrinking rail and clips the outer-edge glyph.
      function setIconShift(v,armed){
        iconLimit=Math.max(0,Math.abs(v)/2-31.5)
        iconTarget=armed?(v>0?-iconLimit:iconLimit):0
        const write=()=>{
          iconCurrent=Math.max(-iconLimit,Math.min(iconLimit,iconCurrent))
          row.style.setProperty('--swipe-icon-shift',iconCurrent+'px')
        }
        if(isReduced('list')){cancelAnimationFrame(iconFrame);iconFrame=0;iconCurrent=iconTarget;write();return}
        write()
        if(iconFrame||Math.abs(iconCurrent-iconTarget)<.1)return
        iconLast=performance.now()
        function tick(now){
          if(!row.isConnected){iconFrame=0;return}
          const dt=Math.max(1,Math.min(50,now-iconLast));iconLast=now
          iconCurrent+=(iconTarget-iconCurrent)*(1-Math.exp(-dt/22))
          if(Math.abs(iconTarget-iconCurrent)<.18)iconCurrent=iconTarget
          write()
          iconFrame=Math.abs(iconCurrent-iconTarget)>.1?requestAnimationFrame(tick):0
        }
        iconFrame=requestAnimationFrame(tick)
      }
      function position(v,nextArmed=false){
        x=v;armed=nextArmed
        const abs=Math.abs(v),edgeGap=Math.min(8,abs),available=row.clientWidth-abs-edgeGap
        row.style.setProperty('--swipe-start-gap',(v>0?edgeGap:0)+'px')
        row.style.setProperty('--swipe-end-gap',(v<0?edgeGap:0)+'px')
        row.style.setProperty('--swipe-x',abs+'px')
        row.style.setProperty('--swipe-offset',Math.max(0,v)+'px')
        row.classList.toggle('swiping-edit',v>1)
        row.classList.toggle('swiping-delete',v< -1)
        row.classList.toggle('swipe-open',abs>1)
        row.classList.toggle('swipe-armed',armed)
        // The icon moves to its own outer edge only while armed. Keep a
        // 20px clear inset before the icon, even as the rail width changes.
        setIconShift(v,armed)
        record.style.height=abs>1?rowHeight+'px':''
        const reserve=record.classList.contains('stacked')?8:60
        const gap=available-amountWidth-reserve
        if(amount){
          amount.style.opacity=String(Math.max(0,Math.min(1,gap/22)))
          record.classList.toggle('swipe-tight',gap<=0&&abs>1)
          if(abs<=1){amount.style.opacity='';record.classList.remove('swipe-tight')}
        }
        row.style.setProperty('--swipe-icon-opacity',String(Math.max(0,Math.min(1,(abs-24)/24))))
      }
      function settle(){
        cancelAnimationFrame(frame);const from=x;armed=false
        if(!from||isReduced('list')){position(0);return}
        const started=performance.now(),duration=220*(Number(preference('list').durationScale)||1)
        function tick(now){
          if(!row.isConnected)return
          const t=Math.min(1,(now-started)/duration)
          position(from*Math.pow(1-t,3))
          if(t<1)frame=requestAnimationFrame(tick)
        }
        frame=requestAnimationFrame(tick)
      }
      function deleteGesture(){
        if(swipeBusy()||!deleteFinanceSwipe(actions[1].dataset.do)){settle();return}
        deletingRow=row;row.inert=true
        const from=x,w=row.clientWidth,h=row.getBoundingClientRect().height
        const finish=()=>{
          if(deletingRow===row)deletingRow=null
          if(row.isConnected)finishFinanceSwipe()
        }
        if(isReduced('list')){finish();return}
        row.classList.add('swipe-removing')
        row.style.height=h+'px';row.style.boxSizing='border-box'
        const started=performance.now(),speed=Number(preference('list').durationScale)||1
        const slide=145*speed,fade=70*speed,collapse=170*speed
        function tick(now){
          if(!row.isConnected){if(deletingRow===row)deletingRow=null;return}
          const elapsed=now-started
          if(elapsed<slide){
            const t=1-Math.pow(1-elapsed/slide,3)
            position(from+(-w-from)*t,true)
          }else{
            position(-w,true)
            if(elapsed<slide+fade)row.style.setProperty('--swipe-icon-opacity',String(1-(elapsed-slide)/fade))
            else{
              row.style.setProperty('--swipe-icon-opacity','0')
              const t=Math.min(1,(elapsed-slide-fade)/collapse)
              row.style.height=(h*Math.pow(1-t,2))+'px'
              if(t===1){
                // Keep the intended neighbour mounted until native click
                // dispatch following its active pointer sequence.
                if((swipeGesture?.blocked&&swipeGesture.row.isConnected)||performance.now()<deletionWaitUntil){
                  frame=requestAnimationFrame(tick);return
                }
                finish();return
              }
            }
          }
          frame=requestAnimationFrame(tick)
        }
        frame=requestAnimationFrame(tick)
      }
      row.addEventListener('pointerdown',e=>{
        if(!e.isPrimary||e.button!==0||e.target.closest('.swipe-access')||row===deletingRow)return
        blockedClickUntil=0
        if(ignoreSwipeRow===row)ignoreSwipeUntil=0
        if(swipeBusy()){
          swipeGesture={row,id:e.pointerId,x:e.clientX,y:e.clientY,blocked:true,moved:false,target:e.target.closest('.record')}
          return
        }
        cancelAnimationFrame(frame);if(Math.abs(x)<1)measure()
        swipeGesture={row,id:e.pointerId,x:e.clientX,y:e.clientY,start:x,accepted:false,raw:0}
      })
      row.addEventListener('pointermove',e=>{
        const g=swipeGesture;if(!g||g.row!==row||g.id!==e.pointerId)return
        const dx=e.clientX-g.x,dy=e.clientY-g.y
        if(g.blocked){
          if(Math.hypot(dx,dy)>9)g.moved=true
          return
        }
        if(!g.accepted){if(Math.abs(dy)>10&&Math.abs(dy)>Math.abs(dx)){swipeGesture=null;settle();return}if(Math.abs(dx)<9||Math.abs(dx)<Math.abs(dy)*1.2)return;g.accepted=true;row.setPointerCapture(e.pointerId)}
        g.raw=dx
        const max=row.offsetWidth*.85, raw=g.start+dx, value=Math.sign(raw)*Math.min(max,Math.abs(raw)>max*.65?max*.65+(Math.abs(raw)-max*.65)*.34:Math.abs(raw))
        position(value,Math.abs(dx)>row.clientWidth*.5 && Math.sign(dx)===Math.sign(value))
      })
      function end(e){
        if(e.type==='lostpointercapture'&&e.target!==row)return
        const g=swipeGesture;if(!g||g.row!==row||g.id!==e.pointerId)return
        if(g.blocked){
          const tap=e.type==='pointerup'&&!g.moved&&Math.hypot(e.clientX-g.x,e.clientY-g.y)<=9
            &&g.target?.isConnected&&g.target===e.target.closest('.record')
          releaseBlockedSwipe(g,!tap)
          if(tap&&e.pointerType==='touch'){
            // After a handled swipe some touch engines suppress the next
            // native click entirely. Dispatch this independently verified
            // stationary tap to the exact record, once, before reconciliation.
            activateVerifiedTouch(g.target)
          }
          return
        }
        swipeGesture=null
        if(!g.accepted){settle();return}
        ignoreSwipeUntil=performance.now()+400;ignoreSwipeRow=row
        const raw=e.type==='pointerup'?e.clientX-g.x:g.raw
        if(e.type==='pointerup'&&Math.abs(raw)>row.clientWidth*.5){
          if(raw<0)deleteGesture()
          else {settle();actions[0].click()}
        }else settle()
      }
      for(const type of ['pointerup','pointercancel','lostpointercapture'])row.addEventListener(type,end)
      actions.forEach(a=>a.addEventListener('click',()=>settle()))
    }
  }
  return { fit, plot, render, openSheet, closeSheet, refresh, track, selectTab, animate, staged, isReduced, typed, blinkEye, rollMoney, rollTime, setupDetails, bindChips, liquidChips, bindSwipe, consumedSwipe, swipeBusy, swipeClickAction, activateVerifiedTouch, suppressRetargetedTouchClick }
})()
