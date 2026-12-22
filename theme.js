/* Independent appearance preferences. Never mutates the appointment/finance database. */
window.theme = (() => {
  'use strict';
  const key = 'atelier-theme-v1:' + new URL('./', location.href).pathname;
  const root = document.documentElement;
  const reduce = matchMedia('(prefers-reduced-motion: reduce)');
  const presets = {
    glass: { label: 'Glass', desc: 'Молочное стекло', background: '#fbfafc', surface: '#fcfbfd', accent: '#a74115', button: '#a74115', text: '#1d1b20', muted: '#595962', transparency: 24, blur: 19, decoration: false },
    minimal: { label: 'Minimal', desc: 'Строго и лаконично', background: '#edf2f5', surface: '#fbfcfd', accent: '#28546a', button: '#28546a', text: '#18252e', muted: '#485c68', transparency: 0, blur: 0, decoration: false },
    cute: { label: 'Cute', desc: 'Пастель и сердечки', background: '#fff1f7', surface: '#fffafd', accent: '#ad4576', button: '#ad4576', text: '#412840', muted: '#765166', transparency: 16, blur: 16, decoration: true },
  };
  const kinds = { text: 'Текст и цифры', icon: 'Иконки', window: 'Окна', list: 'Списки и карточки' };
  const effects = { smooth: 'Плавная', spring: 'Пружина', bounce: 'Прыжок', blur: 'Из тумана', instant: 'Мгновенная' };
  const colorNames = { background: 'Фон', surface: 'Карточки и окна', button: 'Кнопки', accent: 'Акцент', text: 'Основной текст', muted: 'Вторичный текст' };
  const defaultMotion = () => Object.fromEntries(Object.keys(kinds).map(k => [k, 'smooth']));
  const defaults = () => ({ version: 1, preset: 'glass', base: 'glass', customBase:'glass', custom: null, motion: defaultMotion(), speed: 1, semantic: false, matchIcon: true });
  const clone = obj => JSON.parse(JSON.stringify(obj));
  const clamp = (n, a, b, fallback) => Number.isFinite(+n) ? Math.min(b, Math.max(a, +n)) : fallback;
  const validColor = (v, fallback) => /^#[0-9a-f]{6}$/i.test(v || '') ? v.toLowerCase() : fallback;
  const normalize = raw => {
    const d = defaults();
    if (!raw || typeof raw !== 'object') return d;
    if (['glass','minimal','cute','custom'].includes(raw.preset)) d.preset = raw.preset;
    d.base = presets[raw.base] ? raw.base : d.preset === 'custom' ? 'glass' : d.preset;
    d.customBase=presets[raw.customBase]?raw.customBase:d.base;
    if(d.preset==='custom') d.base=d.customBase;
    if (raw.custom && typeof raw.custom === 'object') {
      const p = presets[d.customBase];
      d.custom = { ...p };
      Object.keys(colorNames).forEach(k => d.custom[k] = validColor(raw.custom[k], p[k]));
      d.custom.transparency = clamp(raw.custom.transparency, 0, 60, p.transparency);
      d.custom.blur = clamp(raw.custom.blur, 0, 32, p.blur);
      d.custom.decoration = Boolean(raw.custom.decoration);
    }
    if (d.preset === 'custom' && !d.custom) d.custom = { ...presets[d.base] };
    for (const kind of Object.keys(kinds)) if (effects[raw.motion?.[kind]]) d.motion[kind] = raw.motion[kind];
    d.speed = clamp(raw.speed, 0.6, 1.5, 1);
    d.semantic = raw.semantic === true;
    d.matchIcon = raw.matchIcon !== false;
    return d;
  };
  let saved;
  try { saved = normalize(JSON.parse(localStorage.getItem(key) || 'null')); } catch { saved = defaults(); }
  let draft = null, dialog = null, currentTab = 'appearance', previousFocus = null, opening = null, openingFallback = 0, closing = null, closeFallback = 0, originalIcon = null;
  const actual = s => s.preset === 'custom' ? s.custom : presets[s.preset] || presets.glass;
  const rgb = h => [parseInt(h.slice(1,3),16),parseInt(h.slice(3,5),16),parseInt(h.slice(5,7),16)];
  const hex = a => '#' + a.map(n=>Math.round(n).toString(16).padStart(2,'0')).join('');
  const mix = (a,b,t) => hex(rgb(a).map((v,i)=>v+(rgb(b)[i]-v)*t));
  const lum = h => rgb(h).map(n=>n/255).map(v=>v<=0.04045?v/12.92:((v+0.055)/1.055)**2.4).reduce((s,v,i)=>s+v*[.2126,.7152,.0722][i],0);
  const contrast = (a,b) => (Math.max(lum(a),lum(b))+.05)/(Math.min(lum(a),lum(b))+.05);
  const legibility = (color, bg, second = bg) => {
    const score = c => Math.min(contrast(c,bg),contrast(c,second));
    if (score(color)>=4.5) return color;
    const black = '#000000', white = '#ffffff', towards = score(black)>=score(white) ? black : white;
    let t = .02;
    while(t<1 && score(mix(color,towards,t))<4.5) t += .02;
    return mix(color,towards,Math.min(1,t));
  };
  function palette(s) {
    const p = actual(s);
    const {background, surface} = p;
    // Avoid mixing extreme contrast surfaces into every card and form: protect their text.
    const card = mix(surface,background,p.transparency/100);
    return { ...p,
      textEffective: legibility(p.text,background),
      mutedEffective: legibility(p.muted,background),
      accentEffective: legibility(p.accent,background),
      surfaceText:legibility(p.text,surface),surfaceMuted:legibility(p.muted,surface),surfaceAccent:legibility(p.accent,surface),
      cardText:legibility(p.text,card),cardMuted:legibility(p.muted,card),cardAccent:legibility(p.accent,card),
      buttonText: contrast(p.button,'#ffffff')>=4.5 ? '#ffffff' : '#000000',
      soft: mix(surface,p.accent,.09), event: mix(surface,p.accent,.12), line: mix(surface,p.text,.16),
      card, green: legibility('#226431',background,card), red: legibility('#ba4428',background,card),
      semanticPositive: legibility('#27684b',background,card), semanticNegative: legibility('#b4484a',background,card),
    };
  }
  const easing = { smooth:'cubic-bezier(.2,.8,.2,1)', spring:'cubic-bezier(.22,1.35,.35,1)', bounce:'cubic-bezier(.22,1.1,.38,1)', blur:'cubic-bezier(.2,.75,.2,1)', instant:'linear' };
  function motion(kind='window', state=saved) {
    const preset = reduce.matches ? 'instant' : state.motion[kind] || 'smooth';
    const durationScale = preset === 'instant' ? 0 : 1 / state.speed;
    return { preset, durationScale, easing:easing[preset], duration: ms => Math.round(ms*durationScale) };
  }
  function vars(p,s) {
    return {
      '--theme-bg':p.background,'--theme-surface':p.surface,'--theme-card':p.card,
      '--theme-button':p.button,'--theme-button-text':p.buttonText,'--theme-accent':p.accentEffective,
      '--theme-field':mix(p.surface,p.background,.35),'--theme-soft':p.soft,'--theme-event':p.event,'--theme-line':p.line,
      '--theme-ink':p.textEffective,'--theme-muted':p.mutedEffective,'--theme-chart':p.accentEffective,
      '--theme-surface-ink':p.surfaceText,'--theme-surface-muted':p.surfaceMuted,'--theme-surface-accent':p.surfaceAccent,
      '--theme-card-ink':p.cardText,'--theme-card-muted':p.cardMuted,'--theme-card-accent':p.cardAccent,
      '--theme-positive':s.semantic?p.semanticPositive:p.green,'--theme-negative':s.semantic?p.semanticNegative:p.red,
      '--theme-blur':p.blur+'px','--theme-alpha':(1-p.transparency/100).toFixed(2),
      '--theme-motion-scale':(reduce.matches?0:1/s.speed).toFixed(3),'--theme-motion-ease':easing[s.motion.window],
      ...Object.fromEntries(Object.keys(kinds).map(k=>['--theme-motion-'+k,s.motion[k]])),
      ...Object.fromEntries(Object.keys(kinds).map(k=>['--theme-motion-'+k+'-ease',motion(k,s).easing])),
      ...Object.fromEntries(Object.keys(kinds).map(k=>['--theme-motion-'+k+'-scale',String(motion(k,s).durationScale)])),
    };
  }
  function assignVars(el,v) { Object.entries(v).forEach(([k,value])=>el.style.setProperty(k,value)); }
  function svgIcon(name) {
    const paths = { close:'M7 7l10 10M17 7 7 17', check:'M5 12l4 4L19 6', calendar:'M5 6h14a2 2 0 0 1 2 2v12H3V8a2 2 0 0 1 2-2zm2-3v6m10-6v6M3 11h18', sparkle:'M12 2l2.4 7.6L22 12l-7.6 2.4L12 22l-2.4-7.6L2 12l7.6-2.4Z', heart:'M12 20S3 14.8 3 8.8C3 4.1 9.2 2.6 12 7c2.8-4.4 9-2.9 9 1.8C21 14.8 12 20 12 20Z', replay:'M20 11a8 8 0 1 0-2 6M20 5v6h-6', sun:'M12 7a5 5 0 1 1 0 10 5 5 0 0 1 0-10m0-4v2m0 14v2M3 12h2m14 0h2M5.6 5.6 7 7m10 10 1.4 1.4M18.4 5.6 17 7M7 17l-1.4 1.4' };
    return `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${paths[name]}"/></svg>`;
  }
  const themeIcon = s => ({glass:'sun',minimal:'calendar',cute:'heart'}[s.preset==='custom'?s.base:s.preset] || 'sun');
  function updateIcon(s,p) {
    const link = document.querySelector('link[rel="icon"]');
    if (!link) return;
    if (originalIcon===null) originalIcon = link.getAttribute('href') || 'sun180.png';
    if (!s.matchIcon || s.preset==='glass') { if (link.getAttribute('href')!==originalIcon) link.setAttribute('href',originalIcon); return; }
    // The favicon is safe to change. The installed web app's Home Screen icon is managed by iOS.
    const path = svgIcon(themeIcon(s)).match(/<path d="([^"]+)/)?.[1];
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="192" height="192" viewBox="0 0 24 24"><rect width="24" height="24" rx="5" fill="${p.button}"/><path d="${path}" fill="none" stroke="${p.buttonText}" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" transform="translate(3 3) scale(.75)"/></svg>`;
    link.href = 'data:image/svg+xml,' + encodeURIComponent(svg);
  }
  function apply(s, favicon = false) {
    const p=palette(s);
    assignVars(root,vars(p,s));
    root.dataset.themeBase=s.preset==='custom'?s.base:s.preset;
    root.dataset.themeSemantic=s.semantic?'on':'off';
    root.dataset.themePreset=s.preset;
    root.dataset.themeDecoration=p.decoration?'on':'off';
    if(s.preset==='glass') delete root.dataset.themeActive;
    else root.dataset.themeActive='true';
    root.dataset.themeMotionWindow=s.motion.window;
    root.dataset.themeMotionIcon=s.motion.icon;
    root.dataset.themeMotionList=s.motion.list;
    root.dataset.themeMotionText=s.motion.text;
    if(favicon) updateIcon(s,p);
    const meta=document.querySelector('meta[name=theme-color]');
    if (meta) meta.content=s.preset==='glass'?'#f7f7fc':p.background;
  }
  function mount() { apply(draft || saved, !draft); }
  const themeCard=(name,p,desc,icon)=>`<button class="theme-option theme-option-${name}" type="button" data-preset="${name}" aria-pressed="false" style="--sample-bg:${p.background};--sample-surface:${p.surface};--sample-accent:${p.accent};--sample-ink:${p.text};--sample-text:${p.muted}"><span class="theme-swatch" aria-hidden="true"><span class="theme-swatch-top"><i></i><i></i></span><span class="theme-swatch-item"><b></b><small></small></span><span class="theme-swatch-bottom"><i></i><i></i><i></i></span><span class="theme-swatch-icon">${svgIcon(icon)}</span></span><span class="theme-option-check" aria-hidden="true">${svgIcon('check')}</span><span class="theme-option-label">${name==='custom'?'Своя тема':p.label}</span><small>${desc}</small></button>`;
  function createDialog() {
    if (dialog) return;
    dialog=document.createElement('dialog');
    dialog.id='theme-dialog'; dialog.className='theme-dialog'; dialog.setAttribute('aria-labelledby','theme-title');
    dialog.innerHTML=`
      <header class="theme-head"><div><small>ПЕРСОНАЛИЗАЦИЯ</small><h2 id="theme-title">Тема</h2></div><button type="button" class="theme-x" data-theme-action="close" aria-label="Закрыть">${svgIcon('close')}</button></header>
      <nav class="theme-tabs" aria-label="Настройки темы"><button type="button" data-theme-tab="appearance" aria-pressed="true">Внешний вид</button><button type="button" data-theme-tab="animation" aria-pressed="false">Анимации</button></nav>
      <div class="theme-scroll">
        <section class="theme-presets" data-theme-section="appearance"><div class="theme-section-title"><h3>Стиль приложения</h3><span>3 готовых + свой</span></div><div class="theme-grid">
          ${themeCard('glass',presets.glass,presets.glass.desc,'sun')}${themeCard('minimal',presets.minimal,presets.minimal.desc,'calendar')}${themeCard('cute',presets.cute,presets.cute.desc,'heart')}${themeCard('custom',presets.glass,'Все детали под себя','sparkle')}
        </div></section>
        <section class="theme-preview-zone" aria-labelledby="theme-preview-label"><div class="theme-section-title"><h3 id="theme-preview-label">Предпросмотр</h3><button type="button" class="theme-inline-action" data-theme-action="replay">${svgIcon('replay')} <span>Повторить</span></button></div>
          <div class="theme-preview" id="theme-preview"><div class="theme-preview-header"><div><span class="theme-preview-eyebrow">ПРИМЕР</span><strong>Добрый день</strong></div><span class="theme-preview-icon" data-demo="icon">${svgIcon('calendar')}</span></div>
            <div class="theme-preview-card" data-demo="window"><div class="theme-preview-record" data-demo="list"><div><strong>Запись на 15:00</strong><small>Маникюр · 60 мин</small></div><b data-demo="text">2 500 ₽</b></div><label class="theme-preview-input"><span>Клиент</span><input type="text" autocomplete="off" placeholder="Попробуйте написать" maxlength="32" data-theme-preview-input></label><button type="button" class="theme-preview-button" data-theme-action="demo">Сохранить</button></div>
          </div><p class="theme-caption">Пример не изменяет настоящие записи.</p></section>
        <section data-theme-section="appearance" class="theme-custom"><div class="theme-section-title"><h3>Свои цвета</h3><span>В реальном времени</span></div><div class="theme-settings-group">${Object.entries(colorNames).map(([k,label])=>`<label class="theme-color-row"><span>${label}</span><code data-color-value="${k}"></code><input type="color" data-color="${k}" aria-label="${label}"></label>`).join('')}</div><p class="theme-contrast-note" aria-live="polite" hidden>Оттенок текста или акцента скорректирован для читаемости.</p>
          <div class="theme-section-title theme-subtitle"><h3>Стекло</h3></div><div class="theme-settings-group">${slider('transparency','Прозрачность',0,60,1,'%')}${slider('blur','Размытие',0,32,1,' px')}<label class="theme-toggle-row"><span><b>Декор</b><small>Мягкие сердечки и звёзды</small></span><input type="checkbox" data-theme-toggle="decoration" role="switch"></label></div>
          <div class="theme-section-title theme-subtitle"><h3>Цвет и значок</h3></div><div class="theme-settings-group"><label class="theme-toggle-row"><span><b>Цветовые статусы</b><small>Согласованные цвета доходов и расходов</small></span><input type="checkbox" data-theme-toggle="semantic" role="switch"></label><label class="theme-toggle-row"><span><b>Значок в стиле темы</b><small>Значок вкладки · не экран Домой</small></span><input type="checkbox" data-theme-toggle="matchIcon" role="switch"></label><div class="theme-icon-row"><span>Предпросмотр значка</span><span class="theme-icon-preview">${svgIcon('sun')}</span></div></div><p class="theme-caption">iOS управляет значком уже добавленного веб-приложения. Его автоматическая смена не гарантируется.</p>
          <button type="button" class="theme-reset" data-theme-action="reset">Вернуть исходную тему</button>
        </section>
        <section data-theme-section="animation" hidden class="theme-animations"><div class="theme-section-title"><h3>Эффекты движения</h3></div><p class="theme-caption">Выберите характер движения отдельно для каждого типа элементов.</p><div class="theme-settings-group">${Object.entries(kinds).map(([k,v])=>`<label class="theme-motion-row"><span>${v}</span><select data-motion="${k}" aria-label="${v}">${Object.entries(effects).map(([effect,name])=>`<option value="${effect}">${name}</option>`).join('')}</select></label>`).join('')}${slider('speed','Скорость',.6,1.5,.1,'×')}</div><p class="theme-caption">Системное уменьшение движения имеет приоритет. Нажатия не блокируются.</p><button type="button" class="theme-reset" data-theme-action="reset-motion">Стандартные анимации</button></section>
      </div>
      <footer class="theme-footer"><p class="theme-status" role="status" hidden></p><button type="button" class="theme-save" data-theme-action="save">Применить тему</button></footer>`;
    document.body.append(dialog);
    // Settle any in-flight visual effect on first input; the controls remain fully actionable.
    dialog.addEventListener('pointerdown',()=>finishOpen(),{capture:true,passive:true});
    dialog.addEventListener('touchstart',()=>finishOpen(),{capture:true,passive:true});
    dialog.addEventListener('keydown',()=>finishOpen(),{capture:true});
    dialog.addEventListener('click',click);
    dialog.addEventListener('input',input);
    dialog.addEventListener('change',change);
    dialog.addEventListener('cancel',e=>{ e.preventDefault(); close(false); });
    dialog.addEventListener('close',()=>{ if (!dialog.open && draft) { draft=null; apply(saved,true); } });
  }
  function slider(name,label,min,max,step,unit) {
    return `<label class="theme-range"><span><b>${label}</b><output data-range-value="${name}"></output></span><input type="range" data-theme-range="${name}" min="${min}" max="${max}" step="${step}" aria-label="${label}"><small class="theme-range-scale"><span>${min}${unit}</span><span>${max}${unit}</span></small></label>`;
  }
  function selectCustom() {
    if (draft.preset !== 'custom') { draft.base=draft.preset; draft.customBase=draft.base; draft.custom={...actual(draft)}; draft.preset='custom'; }
    if (!draft.custom) draft.custom={...presets[draft.base]};
  }
  function selectPreset(name) {
    if(name==='custom') { if(draft.custom){draft.base=draft.customBase;draft.preset='custom';}else selectCustom(); }
    else if(presets[name]) { draft.preset=name; draft.base=name; }
  }
  function sync() {
    if(!draft || !dialog) return;
    const p=palette(draft);
    apply(draft,false);
    const preview=dialog.querySelector('.theme-preview');
    preview.dataset.base=draft.preset==='custom'?draft.base:draft.preset;
    preview.dataset.decoration=p.decoration?'on':'off';
    assignVars(preview,vars(p,draft));
    dialog.querySelectorAll('[data-preset]').forEach(btn=>btn.setAttribute('aria-pressed', String(btn.dataset.preset===draft.preset)));
    const custom=dialog.querySelector('[data-preset=custom]');
    const customPalette=draft.custom||actual(draft);
    for(const [k,v] of Object.entries({'--sample-bg':customPalette.background,'--sample-surface':customPalette.surface,'--sample-accent':customPalette.accent,'--sample-ink':customPalette.text,'--sample-text':customPalette.muted})) custom.style.setProperty(k,v);
    Object.keys(colorNames).forEach(k=>{
      const control=dialog.querySelector(`[data-color="${k}"]`); if(control.value!==p[k]) control.value=p[k];
      dialog.querySelector(`[data-color-value="${k}"]`).textContent=p[k].toUpperCase();
    });
    for(const [k,v] of Object.entries({transparency:p.transparency,blur:p.blur,speed:draft.speed})) {
      const control=dialog.querySelector(`[data-theme-range="${k}"]`); if(+control.value!==v) control.value=v;
      dialog.querySelector(`[data-range-value="${k}"]`).textContent=k==='speed'?v.toFixed(1).replace('.',',')+'×':v+(k==='blur'?' px':'%');
      control.style.setProperty('--range-progress',((v-Number(control.min))/(Number(control.max)-Number(control.min))*100)+'%');
    }
    for(const [k,v] of Object.entries({decoration:p.decoration,semantic:draft.semantic,matchIcon:draft.matchIcon})) dialog.querySelector(`[data-theme-toggle="${k}"]`).checked=v;
    for (const kind of Object.keys(kinds)) dialog.querySelector(`[data-motion="${kind}"]`).value=draft.motion[kind];
    dialog.querySelector('.theme-contrast-note').hidden=p.text===p.textEffective && p.muted===p.mutedEffective && p.accent===p.accentEffective && p.text===p.surfaceText && p.muted===p.surfaceMuted && p.accent===p.surfaceAccent && p.text===p.cardText && p.muted===p.cardMuted && p.accent===p.cardAccent;
    const icon=dialog.querySelector('.theme-icon-preview'); icon.innerHTML=svgIcon(themeIcon(draft));
    dialog.dataset.base=draft.preset==='custom'?draft.base:draft.preset;
    dialog.querySelectorAll('[data-theme-tab]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.themeTab===currentTab)));
    dialog.querySelectorAll('[data-theme-section]').forEach(el=>{el.hidden=el.dataset.themeSection!==currentTab;});
  }
  function finishOpen(animation=opening) {
    if(!animation || opening!==animation)return;
    clearTimeout(openingFallback);openingFallback=0;
    opening=null;animation.cancel();
  }
  function finishClose() {
    clearTimeout(closeFallback);closeFallback=0;
    const finished=closing;closing=null;finished?.cancel();
    finishOpen();
    if(dialog?.open)dialog.close();
    dialog?.classList.remove('theme-closing');
    if(previousFocus?.isConnected)previousFocus.focus({preventScroll:true});
  }
  function open() {
    createDialog();
    if(closing) finishClose();
    if(dialog.open) return;
    draft=clone(saved); currentTab='appearance'; previousFocus=document.activeElement;
    dialog.querySelector('.theme-status').hidden=true;
    dialog.querySelector('[data-theme-preview-input]').value='';
    sync(); dialog.showModal(); dialog.querySelector('.theme-scroll').scrollTop=0;
    dialog.querySelector('.theme-x').focus({preventScroll:true});
    // Snapshot motion once. Editing speed/window style must not restart this sheet's opening or move its Save button.
    const config=motion('window',draft);
    if(!config.durationScale)return;
    // Fade in at the final hit-test geometry. Starting off-screen or transparent can leave the entire
    // settings sheet visually stuck if the compositor delays its first animation frame.
    const frames=[{transform:'translateY(12px)'},{transform:'translateY(0)'}];
    if(config.preset==='blur'){frames[0].filter='blur(2px)';frames[1].filter='blur(0px)';}
    if(config.preset==='bounce'||config.preset==='spring'){frames[0].transform='translateY(3px)';frames[1].transform='translateY(0)';}
    const duration=Math.min(300,config.duration(200));
    const animation=dialog.animate(frames,{duration,easing:config.easing});
    opening=animation;
    animation.onfinish=()=>finishOpen(animation);
    openingFallback=setTimeout(()=>finishOpen(animation),duration+80);
  }
  function close(shouldSave) {
    if(!dialog?.open || closing) return;
    if(shouldSave) {
      try { localStorage.setItem(key,JSON.stringify(draft)); }
      catch {
        const status=dialog.querySelector('.theme-status');status.textContent='Не удалось сохранить тему. Проверьте доступ к хранилищу.';status.hidden=false;return;
      }
      saved=clone(draft);
    }
    draft=null; apply(saved,true);
    finishOpen();
    const m=motion('window');
    if(m.durationScale===0){finishClose();return;}
    const duration=m.duration(160);
    dialog.classList.add('theme-closing');
    const distance=Math.max(24,innerHeight-dialog.getBoundingClientRect().top+12);
    const animation=dialog.animate([{transform:'translateY(0)'},{transform:'translateY('+distance+'px)'}],{duration,easing:'ease-in',fill:'forwards'});
    closing=animation;
    const finish=()=>{if(closing===animation)finishClose();};
    animation.onfinish=finish;closeFallback=setTimeout(finish,duration+100);
  }
  function preview(kind) {
    const target=dialog.querySelector(`[data-demo="${kind}"]`);
    if(!target) return;
    target.getAnimations().forEach(a=>a.cancel());
    const m=motion(kind,draft);
    if(!m.durationScale) return;
    const frames = {
      smooth:[{opacity:.55,transform:'translateY(6px)'},{opacity:1,transform:'translateY(0)'}],
      spring:[{opacity:.35,transform:'translateY(13px) scale(.96)'},{opacity:1,transform:'translateY(-3px) scale(1.015)',offset:.74},{opacity:1,transform:'translateY(0) scale(1)'}],
      bounce:[{opacity:0,transform:'translateY(12px)'},{opacity:1,transform:'translateY(-5px)',offset:.56},{transform:'translateY(1px)',offset:.82},{transform:'translateY(0)'}],
      blur:[{opacity:0,filter:'blur(6px)',transform:'translateY(5px)'},{opacity:1,filter:'blur(0px)',transform:'translateY(0)'}],
    }[m.preset];
    target.animate(frames,{duration:m.duration(m.preset==='spring'||m.preset==='bounce'?340:230),easing:m.easing});
  }
  function click(e) {
    const btn=e.target.closest('button'); if(!btn) { if(e.target===dialog)close(false); return; }
    const preset=btn.dataset.preset, tab=btn.dataset.themeTab, action=btn.dataset.themeAction;
    if(preset) { selectPreset(preset); sync(); return; }
    if(tab) { currentTab=tab; sync();dialog.querySelector('.theme-scroll').scrollTop=0;return; }
    if(action==='close') close(false);
    else if(action==='save') close(true);
    else if(action==='reset') { draft=defaults(); sync(); }
    else if(action==='reset-motion') { draft.motion=defaultMotion();draft.speed=1;sync(); }
    else if(action==='replay'||action==='demo') Object.keys(kinds).forEach(preview);
  }
  function input(e) {
    if(!draft) return;
    const t=e.target,field=t.dataset.color, range=t.dataset.themeRange;
    if(field) { selectCustom();draft.custom[field]=validColor(t.value,draft.custom[field]);sync(); }
    else if(range) { if(range==='speed')draft.speed=Number(t.value);else{selectCustom();draft.custom[range]=Number(t.value);}sync(); }
    else if(t.hasAttribute('data-theme-preview-input')) preview('text');
  }
  function change(e) {
    if(!draft) return;
    const t=e.target, toggle=t.dataset.themeToggle, kind=t.dataset.motion;
    if(toggle) { if(toggle==='decoration'){selectCustom();draft.custom.decoration=t.checked;}else draft[toggle]=t.checked; sync(); }
    if(kind && effects[t.value]) {draft.motion[kind]=t.value;sync();preview(kind);}
    if(t.dataset.themeRange==='speed') Object.keys(kinds).forEach(preview);
  }
  // Refresh preference if another app window changes only the independent appearance key.
  addEventListener('storage',e=>{if(e.key!==key || draft)return;try{saved=normalize(JSON.parse(e.newValue||'null'));apply(saved,true);}catch{}});
  reduce.addEventListener?.('change',()=>mount());
  mount();
  return Object.freeze({mount,open,show:open,motion,get preferences(){return clone(saved);},get colors(){return palette(saved);}});
})();
