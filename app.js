const app = document.querySelector('#app')
const sheet = document.querySelector('#sheet')
const notice = document.querySelector('#notice')
const storageKey = 'atelier-v1:' + new URL('./', location.href).pathname
const pad = n => String(n).padStart(2,'0')
const dateKey = d => [d.getFullYear(),pad(d.getMonth()+1),pad(d.getDate())].join('-')
const today = () => dateKey(new Date())
const asDate = day => new Date(day+'T12:00:00')
function shift(day,n) {
  const d = asDate(day)
  d.setDate(d.getDate()+n)
  return dateKey(d)
}
const monday = day => shift(day,-((asDate(day).getDay()+6)%7))
const pretty = (day,options={day:'numeric',month:'short'}) => asDate(day).toLocaleDateString('ru-RU',options)
const rub = amount => (amount/100).toLocaleString('ru-RU',{maximumFractionDigits:2})+' ₽'
const escapeHTML = value => String(value ?? '').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;')
const time = minutes => pad(Math.floor(minutes/60))+':'+pad(minutes%60)
const minutes = t => Number(t.slice(0,2))*60+Number(t.slice(3))
const wallets = {cash:'Наличные',card:'Карта'}
const days = ['Пн','Вт','Ср','Чт','Пт','Сб','Вс']
const periods = {day:'День',week:'Неделя',month:'Месяц',year:'Год'}
const paths = {
 calendar:'M3 6Q3 4 5 4H19Q21 4 21 6V19Q21 21 19 21H5Q3 21 3 19Z M7 2V6 M17 2V6 M3 9H21 M8 13H10 M14 13H16 M8 17H10',
 money:'M20 7V5Q20 3 18 3L5 5Q3 5 3 8V18Q3 20 5 20H20Q21 20 21 19V8H4 M21 12H16A2 2 0 0 0 16 16H21',
 plus:'M12 5V19M5 12H19',
 people:'M15 7A4 4 0 1 1 7 7A4 4 0 1 1 15 7M3 21V19Q3 14 11 14T19 19V21M18 4Q23 7 18 10M20 14Q23 15 23 20',
 more:'M4 6H20M4 12H20M4 18H20', left:'M15 5L8 12L15 19',right:'M9 5L16 12L9 19',down:'M6 9L12 15L18 9',close:'M6 6L18 18M18 6L6 18',
 expense:'M4 12H20',search:'M17 10A7 7 0 1 1 3 10A7 7 0 1 1 17 10M15 15L21 21'
}
const icon = name => `<svg aria-hidden="true" width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="${paths[name]}"/></svg>`
const button = (action,label,cls='row') => `<button type="button" class="${cls}" data-do="${action}">${label}</button>`
const iconBtn = (name,label,action=name) => `<button type="button" class="icon" aria-label="${label}" data-do="${action}">${icon(name)}</button>`
let day=today(), page='calendar', period='month', picker=day
let snapshot=localStorage.getItem(storageKey)
let db=JSON.parse(snapshot || '{"clients":[],"items":[]}')
let toastTimer
function toast(message) {
  notice.textContent=message
  clearTimeout(toastTimer)
  toastTimer=setTimeout(()=>notice.textContent='',3500)
}
function commit(next) {
  try {
    if(localStorage.getItem(storageKey)!==snapshot) {
      alert('Данные изменились в другом окне. Обновите страницу перед сохранением.')
      return false
    }
    const data=JSON.stringify(next)
    localStorage.setItem(storageKey,data)
    snapshot=data
    db=next
    motion.closeSheet()
    return true
  } catch {
    alert('Сохранение не удалось. Проверьте свободное место и доступ к хранилищу.')
    return false
  }
}
const clientName = id => db.clients.find(c=>c.id===id)?.name || ''
function totals(items) {
  const result={income:0,expense:0,cash:0,card:0}
  for(const item of items) {
    if(!item.pay) continue
    const expense=item.type==='expense'
    result[expense?'expense':'income']+=item.amount
    result[item.pay]+=expense?-item.amount:item.amount
  }
  return result
}
function summary(items) {
  const t=totals(items)
  const values = {'Доходы':t.income,'Расходы':t.expense,'Прибыль':t.income-t.expense}
  const cells = Object.entries(values).map(([label,amount]) =>
    `<div><small>${label}</small><strong data-amount="${amount}">${rub(amount)}</strong></div>`)
  return `<div class="summary">${cells.join('')}</div>`
}
const arrows = (prefix='') => `<div class="arrows">${iconBtn('left','Назад',prefix+'left')}${iconBtn('right','Вперёд',prefix+'right')}</div>`
function calendar() {
  const items=db.items.filter(x=>x.day===day)
  const events=items.filter(x=>x.type==='visit').sort((a,b)=>a.start-b.start)
  const week=days.map((label,i)=>{
    const key=shift(monday(day),i)
    const busy=db.items.some(x=>x.type==='visit' && x.day===key)
    return button('date:'+key,`<span>${label}</span><b>${Number(key.slice(-2))}</b>`,(key===day?'selected ':'')+(busy?'busy':''))
  }).join('')
  const hours=Array.from({length:24},(_,h)=>`<div class="hour" style="top:${h*108+14}px"><span>${pad(h)}:00</span></div>`).join('')
  const blocks=events.map(x=>{
    const h=x.duration*1.8-3
    const status=x.pay?'<span class="status">✓ Оплачено</span>':''
    const head=`<div class="eventhead"><b>${escapeHTML(clientName(x.client))}</b><strong>${rub(x.amount)}</strong></div>`
    const detail=`<div class="detail">${time(x.start)}–${time(x.start+x.duration)} · ${escapeHTML(x.title)}</div>`
    return `<button data-do="edit:${x.id}" class="event ${x.pay?'paid':''} ${h<45?'tiny':h<74?'short':''}" style="left:56px;width:calc(100% - 67px);top:${14+x.start*1.8}px;height:${h}px">${head}${detail}${status}</button>`
  }).join('')
  return `<div class="monthbar">${button('picker',pretty(day,{month:'long',year:'numeric'}).replace(' г.','')+icon('down'),'month')}${arrows()}</div><div class="week">${week}</div>${summary(items)}
  <section class="scroller"><div class="schedule" style="height:2606px">${hours}${blocks}${events.length?'':button('visit','＋ Создать первую запись на этот день','first-visit')}<div id="now"></div></div></section>`
}
function updateNow(){
  const line=document.querySelector('#now')
  if(line) line.style.top=day===today()?14+minutes(new Date().toTimeString().slice(0,5))*1.8+'px':'-50px'
}
function row(x) {
  const spend=x.type==='expense'
  const title=x.type==='visit'?clientName(x.client)+' · '+x.title:x.title
  return button('edit:'+x.id,`<span>${escapeHTML(title)}<small>${pretty(x.day)} ${x.type==='visit'?time(x.start):''} · ${wallets[x.pay]||'Ожидает оплаты'}</small></span><b class="${spend?'out':x.pay?'in':''}">${spend?'−':x.pay?'+':''}${rub(x.amount)}</b>`)
}
function rows(items) {
  return items.sort((a,b)=>b.day.localeCompare(a.day)||(b.start||0)-(a.start||0)).map(row).join('')||'<p class="empty">Пока нет операций</p>'
}
function finance() {
  const start=period==='week'?monday(day):day
  const end=shift(start,6)
  const length={year:4,month:7,day:10}[period]
  const items=db.items.filter(x=>x.pay && (period==='week'?x.day>=start&&x.day<=end:x.day.slice(0,length)===day.slice(0,length)))
  const t=totals(items)
  const caption=period==='week'?pretty(start)+' – '+pretty(end)+' '+end.slice(0,4):pretty(day,{year:'numeric',month:period==='year'?undefined:'long',day:period==='day'?'numeric':undefined})
  return `<section class="panel"><h1>Финансы</h1><div class="segment">${Object.entries(periods).map(([k,v])=>button('period:'+k,v,k===period?'chosen':'')).join('')}</div>
  <div class="monthbar">${button('picker',caption,'month')}${arrows()}</div>${summary(items)}
  <div class="balance">Прибыль по способу оплаты<br>Наличные <b>${rub(t.cash)}</b> · Карта <b>${rub(t.card)}</b></div>
  <div class="pair">${button('expense','− Расход','primary')}${button('income','+ Доход','secondary')}</div><h2>Операции</h2>${rows(items)}</section>`
}
function clients() {
  return `<section class="panel"><h1>Клиенты</h1><input id="filter" placeholder="Имя или телефон" type="search">${button('client','+ Новый клиент','secondary')}
  ${[...db.clients].sort((a,b)=>a.name.localeCompare(b.name,'ru')).map(c=>button('profile:'+c.id,`<span>${escapeHTML(c.name)}<small>${escapeHTML(c.phone)}</small></span>${icon('right')}`,'row person')).join('')}</section>`
}
function more(){
  return `<section class="panel"><h1>Мой день</h1><h2>Данные</h2><p>Записи хранятся на этом устройстве. Сохраните копию в «Файлы» перед очисткой данных или сменой телефона.</p>
  ${button('export','Сохранить резервную копию','primary')}${button('import','Восстановить из файла','secondary')}<input hidden type="file" id="file" accept=".json,application/json">
  <h2>Установка на iPhone</h2><p>В Safari нажмите «Поделиться» → «На экран Домой» → «Открыть как веб-приложение». Начните вести записи после запуска с иконки.</p>
  <p id="offline">Проверяем доступ без интернета…</p></section>`
}
function render(position,changed) {
  app.classList.remove("launch")
  const tabs={calendar:'Календарь',money:'Финансы',plus:'Добавить',people:'Клиенты',more:'Ещё'}
  app.innerHTML=`<header class="top"><div class="brand"><span class="logo"></span>Мой день</div>${button('today','Сегодня','today')}${iconBtn('search','Поиск')}</header>
  <main>${({calendar,money:finance,people:clients,more})[page]()}</main>
  <nav class="tabs">${Object.entries(tabs).map(([k,v])=>`<button data-do="${k}" aria-label="${v}" class="${k===page?'active':k==='plus'?'plus':''}">${icon(k)}${k==='plus'?'':v}</button>`).join('')}</nav>`
  const scroll=document.querySelector('.scroller')
  if(scroll){
    const first=db.items.filter(x=>x.type==='visit'&&x.day===day).map(x=>x.start)
    scroll.scrollTop=position??Math.max(0,(first.length?Math.min(...first):480)*1.8-8)
    updateNow()
  }
  motion.render(changed)
  if(page==='more' && navigator.serviceWorker) navigator.serviceWorker.ready.then(()=>{
    const info=document.querySelector('#offline')
    if(info) info.textContent='✓ Приложение доступно без интернета'
  })
}
function show(title,body) {
  sheet.innerHTML=`<div class="sheethead"><h2>${escapeHTML(title)}</h2>${iconBtn('close','Закрыть')}</div>${body}`
  motion.openSheet()
}
function monthGrid() {
  const first=monday(picker.slice(0,7)+'-01')
  const cells=Array.from({length:42},(_,i)=>{
    const key=shift(first,i)
    const busy=db.items.some(x=>x.day===key)
    return button('date:'+key,Number(key.slice(-2)),(key===day?'selected ':'')+(busy?'busy ':'')+(key.slice(0,7)!==picker.slice(0,7)?'dim':''))
  })
  show('Выберите дату',`<div class="monthbar"><b class="month">${pretty(picker,{month:'long',year:'numeric'})}</b>${arrows('pick')}</div><div class="grid">${days.map(d=>'<span>'+d+'</span>').join('')}${cells.join('')}</div>`)
}
const field=(label,name,value='',options='')=>`<label>${label}<input name="${name}" value="${escapeHTML(value)}" ${options}></label>`
const select=(label,name,value,options)=>`<label>${label}<select name="${name}">${Object.entries(options).map(([k,v])=>`<option value="${k}" ${k===value?'selected':''}>${escapeHTML(v)}</option>`).join('')}</select></label>`
const pair=(left,right)=>`<div class="pair">${left}${right}</div>`
const submit='<button class="primary">Сохранить</button>'
function profile(id) {
  const c=db.clients.find(x=>x.id===id)
  const history=db.items.filter(x=>x.client===id)
  show(c.name,`<p>${escapeHTML(c.phone)}<br>${escapeHTML(c.note)}</p>${button('book:'+id,'+ Записать','primary')}${button('client:'+id,'Изменить данные','secondary')}<h2>Визиты · ${rub(totals(history).income)}</h2>${rows(history)}`)
}
function clientForm(id) {
  const c=db.clients.find(x=>x.id===id)
  show(c?'Данные клиента':'Новый клиент',`<form>${field('Имя','name',c?.name,'required maxlength="80"')}${field('Телефон','phone',c?.phone,'type="tel"')}${field('Заметка','note',c?.note)}${submit}</form>${c&&!db.items.some(x=>x.client===id)?button('removeClient:'+id,'Удалить клиента','danger'):''}`)
  sheet.querySelector('form').onsubmit=e=>{
    e.preventDefault()
    const data=Object.fromEntries(new FormData(e.target))
    data.name=data.name.trim()
    if(!data.name) return alert('Введите имя')
    const next={...data,id:id||crypto.randomUUID()}
    if(commit({...db,clients:[...db.clients.filter(c=>c.id!==id),next]})) render()
  }
}
function itemForm(type,item,slot,client) {
  const visit=type==='visit'
  const title=visit?'Запись':type==='expense'?'Расход':'Доход'
  const clients=Object.fromEntries(db.clients.map(c=>[c.id,c.name+(c.phone?' · '+c.phone:'')]))
  const clientField=visit?select('Клиент','client',item?.client||client,{'':'+ Новый клиент',...clients})+
    '<div id="newClient">'+field('Имя клиента','name','','maxlength="80"')+field('Телефон','phone','','type="tel"')+'</div>':''
  const dateField=field('Дата','day',item?.day||day,'type="date" required min="1900-01-01" max="9999-12-31"')
  const schedule=visit?pair(field('Начало','start',time(item?.start??slot??600),'type="time" required'),field('Минут','duration',item?.duration??60,'type="number" inputmode="numeric" min="15" max="1440" required')):''
  const pay=select(visit?'Оплата':'Способ оплаты','pay',item?.pay,visit?{'':'Не оплачено',...wallets}:wallets)
  const amount=field('Сумма, ₽','amount',item?String(item.amount/100).replace('.',','):'','required inputmode="decimal" placeholder="0"')
  const label=field(visit?'Услуга':'Категория','title',item?.title,'required maxlength="100" list="categories"')
  const suggestions=new Set([...db.items.filter(x=>x.type===type).map(x=>x.title),...(visit?['Маникюр','Педикюр','Брови']:type==='expense'?['Материалы','Аренда','Реклама','Транспорт']:['Продажа','Чаевые'])])
  show(title,`<form>${visit?dateField+schedule+clientField+label+amount+pay:amount+label+pay+dateField}
    <datalist id="categories">${[...suggestions].map(x=>`<option value="${escapeHTML(x)}"></option>`).join('')}</datalist>
    ${field('Комментарий','note',item?.note)}${submit}
    ${!item&&type==='expense'?'<button class="secondary" value="again">Сохранить и добавить ещё</button>':''}</form>
    ${item?button('remove:'+item.id,'Удалить','danger'):''}`)
  const form=sheet.querySelector('form')
  if(visit) {
    const update=()=>{
      const existing=!!form.elements.client.value
      form.querySelector('#newClient').hidden=existing
      form.elements.name.required=!existing
    }
    form.elements.client.onchange=update
    form.elements.start.onchange=()=>{
      const remaining=1440-minutes(form.elements.start.value)
      if(remaining>=15 && Number(form.elements.duration.value)>remaining) form.elements.duration.value=remaining
    }
    if(slot>1380) form.elements.duration.value=1440-slot
    update()
  } else if(!item) form.elements.amount.focus()
  form.onsubmit=e=>{
    e.preventDefault()
    const data=Object.fromEntries(new FormData(form))
    const amount=data.amount.trim().replace(',','.')
    if(!/^\d{1,9}(\.\d{1,2})?$/.test(amount)||Number(amount)<=0) return alert('Введите сумму больше нуля, например 350,50')
    const entry={id:item?.id||crypto.randomUUID(),type,day:data.day,title:data.title.trim(),amount:Math.round(Number(amount)*100),pay:data.pay,note:data.note}
    if(!entry.title) return alert('Укажите услугу или категорию')
    const items=db.items.filter(x=>x.id!==entry.id)
    const clients=[...db.clients]
    if(visit){
      entry.start=minutes(data.start)
      entry.duration=Number(data.duration)
      const end=entry.start+entry.duration
      if(end>1440) return alert('Выберите время окончания до полуночи')
      if(items.some(x=>x.day===entry.day && x.type==='visit' && x.start<end && entry.start<x.start+x.duration)) return alert('На это время уже есть запись')
      entry.client=data.client
      if(!entry.client) {
        if(!data.name.trim()) return alert('Введите имя клиента')
        entry.client=crypto.randomUUID()
        clients.push({id:entry.client,name:data.name.trim(),phone:data.phone,note:''})
      }
    }
    if(!commit({clients,items:[...items,entry]})) return
    day=entry.day
    if(visit) page='calendar'
    render(visit?Math.max(0,entry.start*1.8-55):undefined,{id:entry.id,payment:!!item?.pay!==!!entry.pay})
    if(e.submitter?.value==='again') itemForm(type)
    else toast(visit&&entry.pay?'✓ Оплачено':'Сохранено')
  }
}
function moveMonth(key,n) {
  const d=asDate(key)
  d.setDate(1)
  d.setMonth(d.getMonth()+n)
  return dateKey(d)
}
function search() {
  show('Поиск записей','<input type="search" placeholder="Клиент, услуга или расход"><div id="results"></div>')
  const input=sheet.querySelector('input')
  input.oninput=()=>{
    const term=input.value.toLowerCase().trim()
    sheet.querySelector('#results').innerHTML=rows(db.items.filter(x=>(clientName(x.client)+' '+x.title+' '+x.note).toLowerCase().includes(term)))
  }
  input.oninput()
  input.focus()
}
document.addEventListener('click',e=>{
  const target=e.target.closest('[data-do]')
  if(!target) {
    const schedule=e.target.closest('.schedule')
    if(schedule) itemForm('visit',null,Math.max(0,Math.min(1425,Math.floor((e.clientY-schedule.getBoundingClientRect().top-14)/27)*15)))
    if(e.target===sheet && e.clientY<sheet.getBoundingClientRect().top) motion.closeSheet()
    return
  }
  const [action,id]=target.dataset.do.split(':')
  switch(action){
    case 'calendar':case 'money':case 'people':case 'more':page=action;break
    case 'today':day=today();if(page!=='money') page='calendar';break
    case 'date':day=id;motion.closeSheet();break
    case 'period':period=id;break
    case 'left':case 'right':{
      const n=action==='left'?-1:1
      if(page==='calendar'||period==='week') day=shift(day,7*n)
      else if(period==='day') day=shift(day,n)
      else day=moveMonth(day,period==='year'?12*n:n)
      break
    }
    case 'close':return motion.closeSheet()
    case 'picker':picker=day;return monthGrid()
    case 'pickleft':case 'pickright':picker=moveMonth(picker,action==='pickleft'?-1:1);return monthGrid()
    case 'plus':return show('Добавить · '+pretty(day),button('visit','Запись клиента','primary')+button('expense','Расход','secondary')+button('income','Доход','secondary'))
    case 'visit':case 'expense':case 'income':return itemForm(action)
    case 'book':return itemForm('visit',null,null,id)
    case 'client':return clientForm(id)
    case 'profile':return profile(id)
    case 'search':return search()
    case 'edit':{
      const item=db.items.find(x=>x.id===id)
      return itemForm(item.type,item)
    }
    case 'removeClient':case 'remove':{
      const key=action==='remove'?'items':'clients'
      if(!confirm('Удалить эту запись?')||!commit({...db,[key]:db[key].filter(x=>x.id!==id)})) return
      break
    }
    case 'export':return backup()
    case 'import':return document.querySelector('#file').click()
    default:return
  }
  render()
})
document.addEventListener('input',e=>{
  if(e.target.id==='filter') for(const el of document.querySelectorAll('.person')) el.hidden=!el.textContent.toLowerCase().includes(e.target.value.toLowerCase().trim())
})
function backup(){
  const link=document.createElement('a')
  link.href=URL.createObjectURL(new Blob([JSON.stringify(db)],{type:'application/json'}))
  link.download='Мой-день-'+today()+'.json'
  link.click()
  setTimeout(()=>URL.revokeObjectURL(link.href),60000)
}
function validBackup(data) {
  if(!Array.isArray(data?.clients)||!Array.isArray(data.items)) return false
  const ids=new Set()
  for(const x of [...data.clients,...data.items]){
    if(typeof x?.id!=='string'||!/^[-a-f0-9]{36}$/.test(x.id)||ids.has(x.id)||typeof x.note!=='string') return false
    ids.add(x.id)
  }
  if(!data.clients.every(c=>typeof c.name==='string'&&c.name.trim()&&typeof c.phone==='string')) return false
  const clients=new Set(data.clients.map(c=>c.id))
  return data.items.every(x=>{
    if(typeof x.title!=='string'||!x.title.trim()||!Number.isSafeInteger(x.amount)||x.amount<=0||x.amount>=1e11) return false
    if(typeof x.day!=='string'||!/^\d{4}-\d\d-\d\d$/.test(x.day)||dateKey(asDate(x.day))!==x.day) return false
    if(!['cash','card'].includes(x.pay)&&!(x.type==='visit'&&x.pay==='')) return false
    if(x.type==='visit') return clients.has(x.client)&&Number.isInteger(x.start)&&x.start>=0&&Number.isInteger(x.duration)&&x.duration>=15&&x.start+x.duration<=1440
    return ['income','expense'].includes(x.type)
  })
}
document.addEventListener('change',async e=>{
  if(e.target.id!=='file'||!e.target.files.length) return
  const file=e.target.files[0]
  e.target.value=''
  try{
    const data=JSON.parse(await file.text())
    if(!validBackup(data)) throw Error()
    if(confirm(`Заменить текущие данные копией? Клиентов: ${data.clients.length}, записей и операций: ${data.items.length}.`) && commit(data)){
      render()
      toast('Данные восстановлены')
    }
  } catch {alert('Не удалось прочитать резервную копию')}
})
let swipe
app.addEventListener('touchstart',event=>{
  swipe=event.touches.length===1 && event.target.closest('.scroller,.week') ? event.touches[0] : null
},{passive:true})
app.addEventListener('touchend',event=>{
  if(!swipe) return
  const touch=event.changedTouches[0]
  const dx=touch.clientX-swipe.clientX
  const dy=touch.clientY-swipe.clientY
  swipe=null
  if(Math.abs(dx)>65 && Math.abs(dx)>2*Math.abs(dy)){
    day=shift(day,dx<0?1:-1)
    render()
  }
},{passive:true})
if('serviceWorker' in navigator) navigator.serviceWorker.register('./sw.js').catch(()=>toast('Офлайн-режим недоступен'))
setInterval(updateNow,30000)
render()
