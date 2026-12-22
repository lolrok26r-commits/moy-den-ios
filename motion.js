const motion = (() => {
  const reduced = matchMedia('(prefers-reduced-motion: reduce)')
  const ease = 'cubic-bezier(.2,.75,.25,1)'
  let previous
  let closing
  let pressed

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
    const main = app.querySelector('main')
    if (!old) return
    if (page !== old.page) {
      refresh(main, 0, 6)
    } else if (old.day !== day || old.timeline !== timeline) {
      const dx = old.day === day ? 0 : day > old.day ? 12 : -12
      if (!empty || old.empty !== empty) refresh(main.querySelector('.scroller'), dx, 0)
      else if (old.timeline !== timeline) refresh(main.querySelector('.timeline, .gap'))
      if (dx) refresh(main.querySelector('.month'))
      if (monday(day) !== monday(old.day)) refresh(main.querySelector('.week'), dx * 2, 0)
      else if (dx) {
        // Keep every numeral anchored and legible, even on a six-day jump.
        animate(main.querySelector('.week .selected b'), [
          { backgroundColor: 'var(--accent)', translate: -Math.sign(dx) * 3 + 'px' },
          { backgroundColor: 'var(--accent)', translate: '0px' }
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
    const delta = rect.bottom > limit ? Math.ceil(rect.bottom - limit) : Math.min(0, rect.top - top)
    if (delta) sheet.scrollBy({top: delta, behavior: reduced.matches ? 'instant' : 'smooth'})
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
          sizeEffect = animate(sheet, [{ translate: '0 ' + delta + 'px' }, { translate: '0 0' }], 220)
          if (sizeEffect) sizeEffect.onfinish = scheduleFit
        }
      })
    }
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
    if (isReduced('window')) return sheet.close()
    // Release the modal immediately. Only the non-interactive surface fades.
    sizeEffect?.cancel()
    const distance = sheet.getBoundingClientRect().top - sheet.offsetTop
    document.body.style.setProperty('--exit-shade', sheet.style.getPropertyValue('--shade') || '1')
    resetPull()
    sheet.classList.add('leaving')
    sheet.close()
    sheet.inert = true
    closing = animate(
      sheet,
      [
        { transform: 'translateY(' + distance + 'px)' },
        { transform: 'translateY(' + (distance + sheet.offsetHeight + 20) + 'px)' },
      ],
      175, 0, undefined, 'window'
    )
    if(!closing){sheet.classList.remove('leaving');sheet.inert=false;return}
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
    if (!line || !prior || isReduced('list')) return refresh(root)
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

  // Keep the entire editable value painted only by the native control.
  // Animating a second glyph over it caused duplicates with narrow fonts,
  // formatted amounts and rapid edits. Ordinary text gets a restrained
  // focus-ring response instead, with no changed text, caret or layout.
  const fieldAnimations = new WeakMap()
  function typed(field, inserted) {
    if(isReduced('text') || !inserted || inserted.length>2 || !field || !field.isConnected || document.activeElement!==field) return
    if(field.dataset.moneyBound || field.matches('[inputmode=numeric],[inputmode=decimal],[inputmode=tel],[name=amount],[name=advance],[name=phone]'))return
    if(!field.matches('input:not([type]),input[type=text],input[type=search],textarea'))return
    const prior=fieldAnimations.get(field)
    const from=getComputedStyle(field).boxShadow
    prior?.cancel()
    const base=getComputedStyle(field).boxShadow
    const ring='0 0 0 4px color-mix(in srgb,var(--accent) 18%,transparent)'
    const duration=Math.max(100,Math.min(220,160*(Number(preference('text').durationScale)||1)))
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
    const before=el.dataset.time||el.textContent
    if(before===value && (el.textContent===value || rolling.has(el)))return
    el.dataset.time=value
    rolling.get(el)?.forEach(a=>a.cancel())
    el.textContent=value
    if(initial||before===value||isReduced('text'))return
    const parse=v=>{const [h,m]=v.split(':').map(Number);return h*60+m}
    const diff=Math.abs(parse(before)-parse(value))||0
    const count=Math.max(2,Math.min(8,Math.ceil(diff/60)))
    const start=parse(before),end=parse(value)
    if(!Number.isFinite(start)||!Number.isFinite(end))return
    const wrap=document.createElement('span');wrap.className='time-reel';wrap.setAttribute('aria-hidden','true')
    const values=Array.from({length:count+1},(_,i)=>time(Math.round(start+(end-start)*i/count)))
    values.forEach(v=>{const line=document.createElement('span');line.textContent=v;wrap.append(line)})
    el.replaceChildren(wrap)
    const a=animate(wrap,[{transform:'translateY(0)'},{transform:`translateY(-${count*100/(count+1)}%)`}],Math.max(180,380-diff*.20),0,undefined,'text')
    if(a){rolling.set(el,[a]);a.onfinish=()=>{if(el.firstElementChild===wrap){el.textContent=value;rolling.delete(el)}}}else el.textContent=value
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
        const animation=body.animate(frames,{duration:245*(Number(preference('list').durationScale)||1),easing:'linear',fill:'both'})
        const state={animation,opening:!closing,children:[]};disclosureAnimations.set(details,state)
        details.classList.toggle('folding',closing); body.classList.add('animating')
        if(!closing && details.classList.contains('analytics')){
          const labels=body.querySelectorAll('.metric-label,h3'), numbers=body.querySelectorAll('.metric-value')
          const delay=245*(Number(preference('list').durationScale)||1)*.62
          labels.forEach((v,i)=>state.children.push(animate(v,[{opacity:0,translate:'0 -4px',filter:'blur(3px)'},{opacity:1,translate:'0 0',filter:'blur(0px)'}],115,delay+Math.min(i*16,70),undefined,'text')))
          numbers.forEach((v,i)=>state.children.push(animate(v,[{opacity:0,translate:'0 -5px'},{opacity:1,translate:'0 0'}],135,delay+Math.min(125+i*12,185),undefined,'text')))
          disclosureChildren.set(details,state.children)
        }
        if(animation)animation.onfinish=()=>{if(disclosureAnimations.get(details)===state){details.open=!closing;details.classList.remove('folding');body.style.height='';body.classList.remove('animating');animation.cancel();disclosureAnimations.delete(details)}}
        else {details.open=!closing;details.classList.remove('folding');body.classList.remove('animating')}
      }
    }
  }
  function bindChips(row){
    if(!row||row.dataset.snapBound)return
    row.dataset.snapBound='1'
    let timer
    row.addEventListener('scroll',()=>{
      clearTimeout(timer)
      timer=setTimeout(()=>{
        if(!row.children.length)return
        const first=row.children[0],step=(row.children[1]?.offsetLeft||first.offsetLeft+first.offsetWidth)-first.offsetLeft
        if(!step)return
        const max=row.scrollWidth-row.clientWidth
        const desired=Math.max(0,Math.min(max,Math.round(row.scrollLeft/step)*step))
        if(Math.abs(row.scrollLeft-desired)>2) row.scrollTo({left:desired,behavior:isReduced('list')?'instant':'smooth'})
      },90)
    },{passive:true})
  }
  let swipeGesture, ignoreSwipeUntil=0, ignoreSwipeRow, deletingRow
  function swipeBusy(){return !!deletingRow?.isConnected}
  function consumedSwipe(e){return performance.now()<ignoreSwipeUntil && e.target.closest('.swipe-row')===ignoreSwipeRow && !e.target.closest('.swipe-access')}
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
              if(t===1){finish();return}
            }
          }
          frame=requestAnimationFrame(tick)
        }
        frame=requestAnimationFrame(tick)
      }
      row.addEventListener('pointerdown',e=>{
        if(!e.isPrimary||e.button!==0||e.target.closest('.swipe-access')||swipeBusy())return
        cancelAnimationFrame(frame);if(Math.abs(x)<1)measure()
        swipeGesture={row,id:e.pointerId,x:e.clientX,y:e.clientY,start:x,accepted:false,raw:0}
      })
      row.addEventListener('pointermove',e=>{
        const g=swipeGesture;if(!g||g.row!==row||g.id!==e.pointerId)return
        const dx=e.clientX-g.x,dy=e.clientY-g.y
        if(!g.accepted){if(Math.abs(dy)>10&&Math.abs(dy)>Math.abs(dx)){swipeGesture=null;settle();return}if(Math.abs(dx)<9||Math.abs(dx)<Math.abs(dy)*1.2)return;g.accepted=true;row.setPointerCapture(e.pointerId)}
        g.raw=dx
        const max=row.offsetWidth*.85, raw=g.start+dx, value=Math.sign(raw)*Math.min(max,Math.abs(raw)>max*.65?max*.65+(Math.abs(raw)-max*.65)*.34:Math.abs(raw))
        position(value,Math.abs(dx)>row.clientWidth*.5 && Math.sign(dx)===Math.sign(value))
      })
      function end(e){
        if(e.type==='lostpointercapture'&&e.target!==row)return
        const g=swipeGesture;if(!g||g.row!==row||g.id!==e.pointerId)return
        swipeGesture=null;if(!g.accepted){settle();return}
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
  return { fit, plot, render, openSheet, closeSheet, refresh, track, selectTab, animate, isReduced, typed, blinkEye, rollMoney, rollTime, setupDetails, bindChips, bindSwipe, consumedSwipe, swipeBusy }
})()
