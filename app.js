const $=s=>document.querySelector(s), view=$('#view'), modal=$('#modal'), modes=['Área técnica','Fines de semana','Personalizado'], months='Enero Febrero Marzo Abril Mayo Junio Julio Agosto Septiembre Octubre Noviembre Diciembre'.split(' ')
let db,x,page='clock',focusDay=today(),level=0,mode,audio,busy=false,lastAlert='',timer,reviewed='',pendingDay='' 
const channel=typeof BroadcastChannel==='function'?new BroadcastChannel('tr-pwa-v1'):null
function notice(s){clearTimeout(timer);$('#toast').textContent=s;$('#toast').hidden=false;timer=setTimeout(()=>$('#toast').hidden=true,6500)}
const open=indexedDB.open('FichajesTR-web',1)
open.onupgradeneeded=()=>open.result.createObjectStore('data')
open.onerror=()=>view.textContent='No hay acceso al almacenamiento. Comprueba los permisos y sal del modo privado.'
open.onsuccess=()=>{db=open.result;load()}
function load(){let q=db.transaction('data').objectStore('data').get('current');q.onsuccess=()=>{x=q.result??{v:1,logs:[],plans:[],free:[],rev:0};mode=x.plans.at(-1)?.mode??0;render()
 if(!x.welcomed&&!x.plans.length&&!modal.open){
 modal.innerHTML='<h2>Bienvenido a Fichajes TR</h2><p>Introduce tu turno de libranza para que podamos identificar los días libres que trabajes (DDT). Podrás cambiarlo cuando quieras sin perder tus fichajes.</p>'+btn('welcome','Aceptar','primary wide')
 modal.showModal()
 }
}}
if(channel)channel.onmessage=()=>{modal.close();load()}
function save(y,done){
 if(busy)return
 y.welcomed=true
 if(y.plans.length&&!y.since)y.since=x.plans.length?shift(today(),-1):today()

 try{validate(y);recalc(y);validate(y)}catch(e){alert(e.message);return}
 busy=true
 let tx=db.transaction('data','readwrite'),st=tx.objectStore('data'),q=st.get('current')
 q.onsuccess=()=>{if((q.result?.rev??0)!==x.rev){tx.abort();return}
 y.rev=x.rev+1
 if(x.rev)st.put(x,'undo')
 st.put(y,'current');st.put(y,'day-'+today())
 let k=st.getAllKeys();k.onsuccess=()=>k.result.filter(a=>a.startsWith('day-')).slice(0,-30).forEach(a=>st.delete(a))}
 tx.onabort=()=>{busy=false;alert('No se guardó el cambio. Revisa el espacio disponible o si hay otra pestaña abierta.');load()}
 tx.oncomplete=()=>{busy=false;x=y;modal.close();channel?.postMessage(1);render();done?.()}
}
function tone(up){try{audio??=new AudioContext();audio.resume();let o=audio.createOscillator(),g=audio.createGain(),t=audio.currentTime;o.connect(g).connect(audio.destination);o.frequency.value=up?450:900;o.frequency.linearRampToValueAtTime(up?900:450,t+.19);g.gain.value=.16;g.gain.exponentialRampToValueAtTime(.001,t+.22);o.start();o.stop(t+.23)}catch{}}
const btn=(op,text,c='')=>'<button class="'+c+'" data-op="'+op+'">'+text+'</button>',row=(a,b)=>'<div class="row"><span>'+a+'</span><b>'+b+'</b></div>'
const active=()=>x.logs.at(-1)?.[1]===null, heading=d=>months[+d.slice(5,7)-1]+' '+d.slice(0,4)
function updateHeading(){
 const d=today()
 const label=!curtain.inert?'Ajustes':page==='history'?'Histórico':page==='turn'?'Turno de libranza':['Lunes','Martes','Miércoles','Jueves','Viernes','Sábado','Domingo'][week(d)]+', '+ +d.slice(-2)+' de '+heading(d).split(' ')[0].toLowerCase()
 if($('#pageTitle').textContent!==label)$('#pageTitle').textContent=label
}
function render(){
 updateHeading()
 document.querySelectorAll('nav button').forEach(b=>b.setAttribute('aria-current',b.dataset.op===page))
 document.body.classList.toggle('clock',page==='clock')
 document.body.classList.toggle('history',page==='history')
 if(page==='clock'){
 view.innerHTML='<div class="center"><div class="hero"><small>ACUMULADO DE HOY</small><strong id="total"></strong><div class="track"><i id="bar"></i><i id="extra"></i></div><small id="left"></small></div><button id="punch" data-op="punch" aria-pressed="'+!!active()+'" class="'+(active()?'on':'')+'">'+punchIcon(active())+'<b>'+(active()?'Currando':'Descansando')+'</b></button><b id="flags"></b></div><section id="journal"><b>Entradas y Salidas</b><div id="moves" tabindex="0"></div></section>'
 }
 else calendar()
 tick()
 layout()
}
function tick(){
 if(!x||document.hidden)return
 let t=now(),d=date(t),r=records(x,t,true)[d],s=r?.sec??0,last=x.logs.at(-1)
 if(s>goal&&lastAlert!==d&&active()){
 lastAlert=d
 let message='¡Has realizado las horas de tu jornada de hoy, vete a tu puta casa!'
 notice(message);tone(true)
 if(window.Notification?.permission==='granted')navigator.serviceWorker?.ready.then(reg=>reg.showNotification('Fichajes TR',{body:message,tag:d})).catch(()=>{})
 }
 if(credits.inert&&!modal.open&&x.plans.length&&reviewed!==d&&!busy){
  reviewed=d
  const prev=shift(d,-1)
  if(missing(prev)&&(!x.since||prev>=x.since))ask(prev,true)
 }
 if(page==='history'&&view.dataset.asOf!==d){render();return}
 if(page==='history'&&active()&&!view.querySelector('.slideStage')){
  if(level===2&&focusDay===d){
   $('#dayTime').textContent=dur(s)
   const live=$('#dayRunning');if(live)live.textContent=dur(Math.max(0,t-last[0]))
  }else if(level<2&&d.startsWith(focusDay.slice(0,level?7:4))){
   const sum=$('#workedTime')
   if(sum)sum.textContent=dur(+sum.dataset.base+s)
   const extra=$('#sumExtra')
   if(extra)extra.textContent=dur(+extra.dataset.base+overtimeFor(r))
   const cell=view.querySelector('[data-date="'+d+'"]')
   if(cell)cell.className=dayColor(d,r)+' today'
  }
 }
 if(page!=='clock')return
 updateHeading()
 $('#total').textContent=dur(s);$('#total').className=s>goal?'red':''
 const extra=$('#extra')
 const overtime=Math.max(0,s-goal)
 extra.hidden=!overtime
 extra.style.width=(100*overtime/Math.max(goal,s))+'%'
 extra.classList.toggle('blinking',overtime>0&&active())
 $('#bar').style.width=(100*Math.min(s,goal)/Math.max(goal,s))+'%'
 $('#left').textContent=s>goal?'Objetivo superado · +'+dur(s-goal):'Objetivo 7 h 30 min · Faltan '+dur(goal-s)
 $('#flags').innerHTML=((r?r.off:rest(d,x))?r?'<span class="red">DDT</span> ':'Día de libranza ':'')+(r?.night?'<span class="blue">JORNADA NOCTURNA</span>':'')
 const moves=$('#moves'), key=d+'-'+x.rev
 if(moves.dataset.key!==key){
  const events=[]
  for(const a of r?.parts??[]){
   const line=(inward,time,title,value)=>'<div class="movement"><b class="'+(inward?'good':'red')+'">'+(inward?'→':'←')+'</b><span>'+title+'</span><time>'+time+'</time><strong>'+value+'</strong></div>'
   const carry=date(a.a)!==d
   events.push(line(true,stamp(a.a).slice(11),carry?'Entrada '+nice(date(a.a)).slice(0,5):'Entrada',a.b===null?'<span id="running"></span>':dur(a.b-a.a)))
   if(a.b!==null)events.push(line(false,stamp(a.b).slice(11),'Salida',dur(a.b-a.a)))
  }
  moves.previousElementSibling?.classList.contains("pager")&&moves.previousElementSibling.remove();moves.innerHTML=events.reverse().join('')||'<p>Aún no hay fichajes hoy.</p>'
  moves.dataset.key=key;paginate(moves,5,0);layout()
 }
 if($('#running'))$('#running').textContent=dur(Math.max(0,t-last[0]))
}
setInterval(tick,1000);document.addEventListener('visibilitychange',()=>{if(!document.hidden&&db&&!modal.open)load()})
function grid(m,rows,mini=false){
 let d=m+'-01',html='<div class="grid">'+[...'LMXJVSD'].map(v=>'<span>'+v+'</span>').join('')+'<i></i>'.repeat(week(d))
 for(;d.startsWith(m);d=shift(d,1)){
 let r=rows[d],c=page==='history'?dayColor(d,r)+(d===today()?' today':''):(rest(d,x)?'free ':'')+(d===today()?'today ':'')+(r?'worked '+(r.off?'ddt ':'')+(r.night?'night ':''):'')
 let n=+d.slice(-2)
 html+=mini?'<div data-date="'+d+'" class="'+c+'">'+n+'</div>':'<button data-date="'+d+'" aria-label="'+nice(d)+'" class="'+c+'" data-op="day:'+d+'" '+(page==='turn'&&(mode===1||mode===0&&![2,5].includes(week(d)))?'disabled':'')+'>'+n+'</button>'
 }
 return html+'</div>'
}
function calendar(){
 let turn=page==='turn',d=focusDay,m=d.slice(0,7),y=m.slice(0,4),rs=turn?{}:records(x),p=x.plans.at(-1)
 let html=''
 if(turn)html+='<section><select aria-label="Tipo de turno" id="mode">'+modes.map((v,i)=>'<option '+(i===mode?'selected':'')+'>'+v+'</option>').join('')+'</select>'+['Marca el primer miércoles o sábado de tu próxima libranza.','Libras sábados y domingos.','Toca cada fecha para marcar o quitar la libranza.'][mode]+'</section>'
 html+='<div class="period row">'+(!turn&&level?btn('back',level===1?'‹ Año':'‹ Mes','back'):'')+btn('prev','‹')+'<h2>'+(turn||level===1?heading(d):level===0?y:nice(d))+'</h2>'+btn('next','›')+'</div>'
 if(!turn&&!level)html+='<div class="year">'+months.map((v,i)=>{let a=y+'-'+pad(i+1);return btn('month:'+a,v+grid(a,rs,true),today().startsWith(a)?'today':'')}).join('')+'</div>'
 else if(turn||level===1)html+=(turn?'<section class="turnMonth">':'<section>')+grid(m,rs)+'</section>'
 else {
 html+=daily(d,rs[d])
 }
 if(!turn&&level<2)html+=summary(rs,level?m:y)
 view.dataset.asOf=today()
 view.innerHTML=html
 
 
 
 view.querySelectorAll('.period,.year,.grid,.intervals').forEach(el=>el.classList.add('calendarArea'))

}
const infoButton=$('#infoButton'),credits=$('#credits'),shade=$('#shade')
function positionCredits(){
 const top=$('header').getBoundingClientRect().bottom
 credits.style.top=shade.style.top=top+'px'
}
function info(show){
 positionCredits()
 infoButton.setAttribute('aria-expanded',String(show))
 credits.inert=!show
 credits.classList.toggle('visible',show)
 shade.hidden=!show
 if(show)$('#closeInfo').focus({preventScroll:true})
 else infoButton.focus({preventScroll:true})
}
infoButton.onclick=()=>info(credits.inert)
$('#closeInfo').onclick=shade.onclick=()=>info(false)
document.addEventListener('keydown',e=>{if(e.key==='Escape'&&!credits.inert)info(false)})
window.addEventListener('resize',positionCredits)
const gear=$('[data-op="settings"]')
const curtain=document.createElement('aside'),panel=document.createElement('div')
curtain.id='preferences'
curtain.setAttribute('aria-label','Ajustes')
curtain.inert=true
curtain.append(panel)
view.after(curtain)
gear.setAttribute('aria-controls',curtain.id)
gear.setAttribute('aria-expanded','false')
function sizePanel(){
 const h=$('header').getBoundingClientRect().bottom
 curtain.style.top=h+'px'
 const space=$('nav').getBoundingClientRect().top-h
 curtain.style.height=space+'px'
 panel.style.zoom=1
 if(panel.scrollHeight>space&&space>5)panel.style.zoom=(space-4)/panel.scrollHeight
}
window.addEventListener('resize',sizePanel)
let panelMotion=null
function togglePanel(show){
 if(!show&&curtain.inert)return
 const from=panelMotion?getComputedStyle(curtain).transform:show?'translateY(-100%)':'translateY(0)'
 panelMotion?.cancel()
 panelMotion=null
 if(show){settings(panel);sizePanel()}
 curtain.inert=!show
 updateHeading()
 view.inert=show
 gear.setAttribute('aria-expanded',String(show))
 curtain.classList.add('shown')
 function finish(){
  curtain.classList.toggle('shown',show)
  panelMotion=null
 }
 if(matchMedia('(prefers-reduced-motion: reduce)').matches){finish();return}
 panelMotion=curtain.animate([{transform:from},{transform:show?'translateY(0)':'translateY(-100%)'}],
  {duration:400,easing:'cubic-bezier(.42,0,.58,1)',fill:'forwards'})
 const running=panelMotion
 running.onfinish=()=>{if(panelMotion===running){finish();running.cancel()}}
}
function settings(view){
 view.innerHTML='<section><h2>Datos de este dispositivo</h2><p>Guarda una copia en Archivos antes de borrar la app, cambiar de navegador o de teléfono. Los datos no se sincronizan con GitHub.</p>'+btn('backup','Guardar copia JSON','wide primary')+'<label class="file">Importar copia JSON<input type="file" id="import" accept=".json" hidden style="display:none"></label>'+btn('restore','Copias locales','wide')+'<small>Hasta 30 días con cambios. Si borras los datos de la app, se perderán también estas copias.</small></section><section><h2>Aviso de jornada</h2>La app revisa la ausencia de ayer al abrirla o volver a ella. Los motivos se guardan solo en este dispositivo. El mensaje de jornada y el sonido se activan al superar 7 h 30 min con la aplicación visible. Con el teléfono bloqueado o la app cerrada el aviso puede esperar hasta que vuelvas.'+btn('alert','Permitir notificaciones','wide')+'</section><details><summary>Instalación y privacidad</summary><p>En Safari pulsa Compartir → Añadir a pantalla de inicio → Abrir como app web. Abre desde el icono antes de fichar. Deja que termine la primera carga con conexión.</p>Registro personal independiente. No comunica fichajes al empleador ni recoge la ubicación.</details>'
 view.insertAdjacentHTML('beforeend','<section><h2>Exportar informe</h2><label>Periodo<select id="scope"><option>Año</option><option>Mes</option><option>Día</option></select></label><label>Fecha de referencia<input id="refDay" type="date" min="2000-01-01" max="2099-12-31" value="'+(page==='history'?focusDay:today())+'"></label><p>Se incluirá el periodo al que pertenece esta fecha.</p>'+btn('csv','Exportar CSV','wide primary')+btn('pdf','Imprimir / PDF','wide')+'</section>')
 view.querySelector('#scope').selectedIndex=page==='history'?level:0
 const sections=[...view.querySelectorAll('section,details')]
 const tabs=document.createElement('div')
 tabs.className='settingTabs'
 sections[0].before(tabs)
 function select(j){
  sections.forEach((v,i)=>{v.hidden=i!==j;if(v.tagName==='DETAILS')v.open=true;tabs.children[i].classList.toggle('primary',i===j)})
  sizePanel()
 }
 ;['Datos','Avisos','Ayuda','Exportar'].forEach((label,i)=>{
  const b=document.createElement('button');b.textContent=label;b.onclick=()=>select(i);tabs.append(b)
 })
 select(0)
}
function download(body,ext){
 let a=document.createElement('a');a.download='FichajesTR-'+today()+'.'+ext
 a.href=URL.createObjectURL(new Blob([body],{type:ext==='csv'?'text/csv;charset=utf-8':'application/json'}));document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(a.href),60000)
}
function restore(y){try{validate(y);if(confirm('¿Sustituir el registro actual por esta copia de '+y.logs.length+' intervalos?')){mode=y.plans.at(-1)?.mode??0;save(y,()=>notice('Copia restaurada'))}}catch{alert('Copia no válida')}}
function plan(y,m,a){
 y.plans=[{from:'2000-01-01',mode:m,a}];save(y,()=>notice('Turno guardado'))
}
document.onchange=async e=>{
 if(e.target.id==='category'){
  const y=structuredClone(x),code=+e.target.value,d=focusDay
  y.kinds??={};y.absences??={}
  delete y.kinds[d];delete y.absences[d]
  if(code>=7)y.kinds[d]=code
  else if(code)y.absences[d]=code
  return save(y)
 }
 if(e.target.id==='mode'){mode=e.target.selectedIndex;if(mode)plan(structuredClone(x),mode);else render()}
 if(e.target.id==='import'&&e.target.files.length)try{restore(JSON.parse(await e.target.files[0].text()))}catch{alert('No se pudo leer el archivo')}
}
const reasons=['Me olvidé de fichar, voy a introducir los datos manualmente.','Ayer fue un día de recuperación de festivos.','Baja médica.','Ausencia justificada.','Asunto propio.','Vacaciones.','Otros.']
function missing(d){return !rest(d,x)&&!x.absences?.[d]&&!x.partial?.[d]&&!records(x)[d]}
function ask(d,auto){
 pendingDay=d
 const question=auto?'Ayer no fuiste a trabajar, ¿a qué se debió?':'Motivo de ausencia'
 modal.innerHTML='<h2>'+question+'</h2><p>'+nice(d)+'</p>'+reasons.map((r,j)=>btn('reason:'+j,(j+1)+' · '+(auto?r:r.replace('Ayer fue un día de recuperación de festivos.','Recuperación de festivos.')),'wide choice')).join('')+btn('cancel','Más tarde','wide')
 modal.showModal()
 if(auto&&window.Notification?.permission==='granted'&&navigator.serviceWorker){
 const key='tr-review-'+d
 try{if(!localStorage.getItem(key)){
 localStorage.setItem(key,'1')
 navigator.serviceWorker.ready.then(reg=>reg.showNotification('Fichajes TR',{body:question,tag:key})).catch(()=>{})
 }}catch{}
 }
}
modal.oncancel=e=>{if(modal.querySelector('[data-op="welcome"]'))e.preventDefault()}
let finger=null,ignoreUntil=0
view.addEventListener('touchstart',e=>{
 finger=(page==='history'||page==='turn')&&e.touches.length===1&&e.target.closest('.calendarArea')?e.touches[0]:null
},{passive:true})
view.addEventListener('touchcancel',()=>finger=null)
view.addEventListener('touchend',e=>{
 if(!finger||!['turn','history'].includes(page))return
 const t=e.changedTouches[0],dx=t.clientX-finger.clientX,dy=t.clientY-finger.clientY
 finger=null
 if(Math.abs(dx)<45||Math.abs(dx)<1.5*Math.abs(dy)){if(Math.hypot(dx,dy)>10&&e.cancelable)e.preventDefault();return}
 if(e.cancelable)e.preventDefault()
 ignoreUntil=performance.now()+360
 view.querySelector(dx<0?'[data-op="next"]':'[data-op="prev"]').click()
},{passive:false})
document.onclick=async e=>{
 let b=e.target.closest('[data-op]');if(e.isTrusted&&performance.now()<ignoreUntil&&page==='history')return;if(!b||busy||!x)return
 let [op,arg]=b.dataset.op.split(':'),y=structuredClone(x),i=+arg
 if(op==='fold'){fold=fold===arg?'':arg;return render()}
 if(op==='timeRow'||op==='noteRow')return rowDialog(arg,op==='noteRow')
 if(op==='applyRow'||op==='trash')return updateRow(y,arg,op==='trash')
 if(op==='welcome'){page='turn';focusDay=today();return save(y)}
 if(op==='review')return ask(arg,false)
 if(op==='reason'){

 if(!i){modal.close();page='history';level=2;focusDay=pendingDay;render();scrollTo(0,0);return rowDialog('a-1')}
 y.absences??={};if(y.kinds)delete y.kinds[pendingDay];y.absences[pendingDay]=i
 return save(y,()=>notice('Motivo registrado · '+nice(pendingDay)))
 }
 if(op==='settings'){if(!credits.inert)info(false);return togglePanel(curtain.inert)}
 if(['clock','history','turn'].includes(op)){fold='';togglePanel(false);page=op;focusDay=today();level=0;mode=x.plans.at(-1)?.mode??0;scrollTo(0,0)}
 if(op==='punch'){
 let entering=!active();tone(entering)
 if(entering){y.kayak=!y.kayak;y.logs.push([now(),null])}else y.logs.at(-1)[1]=now()
 navigator.storage?.persist?.().catch(()=>{})
 return save(y)
 }
 if(op==='prev'||op==='next'){
 let n=op==='prev'?-1:1
 let z=page==='history'&&level===2?shift(focusDay,n):new Date(Date.UTC(+focusDay.slice(0,4),+focusDay.slice(5,7)-1+n*(page==='history'&&!level?12:1),1)).toISOString().slice(0,10)
 if(z.startsWith('20')){
  if(page==='turn'){
   focusDay=z
   view.querySelector('.period h2').textContent=heading(z)
   const host=view.querySelector('.turnMonth')
   const previous=host.querySelector('.grid:last-child')
   host.innerHTML=grid(z.slice(0,7),{})
   const current=host.firstElementChild
   current.classList.add('calendarArea')
   if(!matchMedia('(prefers-reduced-motion: reduce)').matches){
    previous.inert=true
    previous.setAttribute('aria-hidden','true')
    host.prepend(previous)
    const timing={duration:310,easing:'cubic-bezier(.22,.7,.25,1)'}
    previous.animate([{transform:'translateX(0)'},{transform:'translateX('+(-n*110)+'%)',opacity:0}],timing).onfinish=()=>previous.remove()
    current.animate([{transform:'translateX('+(n*110)+'%)'},{transform:'translateX(0)'}],timing)
   }
   return
  }
  const old=view.cloneNode(true),w=view.clientWidth;old.style.zoom=1;old.querySelectorAll('.slideStage > :first-child').forEach(n=>n.remove())
  focusDay=z;render()
  if(!matchMedia('(prefers-reduced-motion: reduce)').matches){
   old.removeAttribute('id');old.inert=true;old.setAttribute('aria-hidden','true')
   const stage=document.createElement('div')
   stage.className='slideStage'
   const incoming=document.createElement('div')
   incoming.append(...view.childNodes)
   stage.append(old,incoming);view.append(stage)
   const opts={duration:310,easing:'cubic-bezier(.22,.7,.25,1)'}
   old.animate([{transform:'translateX(0)'},{transform:'translateX('+(-n*w)+'px)',opacity:.25}],opts)
   const a=incoming.animate([{transform:'translateX('+(n*w)+'px)'},{transform:'translateX(0)'}],opts)
   a.onfinish=()=>{if(stage.isConnected)stage.replaceWith(...incoming.childNodes);layout()}
  }
 }
 return
 }
 if(op==='back')level--
 if(op==='month'){focusDay=arg+'-01';level=1;scrollTo(0,0)}

 if(op==='day'){
 if(performance.now()<ignoreUntil)return
 if(page==='turn'){
 if(mode===0)return plan(y,0,arg)
 y.free=y.free.includes(arg)?y.free.filter(k=>k!==arg):[...y.free,arg];return save(y)
 }
 focusDay=arg;level=2
 }

 if(op==='cancel')return modal.close()
 if(op==='backup')return download(JSON.stringify(x),'json')
 if(op==='restore'){
 let q=db.transaction('data').objectStore('data').getAllKeys()
 q.onsuccess=()=>{modal.innerHTML='<h2>Copias locales</h2>'+btn('cancel','Cerrar','wide')+'<div id="copies">'+q.result.filter(k=>k!=='current').reverse().map(k=>btn('copy:'+k,k==='undo'?'Antes del último cambio':nice(k.slice(4)),'wide')).join('')+'</div>';paginate($('#copies'),5,0);modal.showModal()};return
 }
 if(op==='copy'){let q=db.transaction('data').objectStore('data').get(arg);q.onsuccess=()=>restore(q.result);return}
 if(op==='alert'){try{notice(await Notification.requestPermission()==='granted'?'Permiso concedido':'Permiso no concedido')}catch{notice('Prueba desde el icono instalado en la pantalla de inicio.')};return}
 if(op==='pdf'||op==='csv')return report(op)
 render()
}

// La actualización solo sustituye los recursos de la app. IndexedDB se conserva.
if('serviceWorker' in navigator){
 const sw=navigator.serviceWorker
 let registration,offered,applying=false
 const box=document.createElement('dialog')
 box.id='updateNotice'
 document.body.append(box)
 box.innerHTML='<h2>Nueva versión disponible</h2><p>¿Quieres actualizar Fichajes TR? Se conservarán el turno, el histórico y cualquier fichaje en curso.</p><div class="updateActions"><button class="primary">Actualizar ahora</button><button>Más tarde</button></div>'
 const [accept,later]=box.querySelectorAll('button')
 const offer=()=>{
  const worker=registration?.waiting
  if(!worker||!sw.controller||worker===offered||!x||busy||document.hidden||modal.open||!credits.inert||box.open)return
  offered=worker
  box.showModal()
 }
 later.onclick=()=>box.close()
 accept.onclick=()=>{
  const worker=registration.waiting
  if(!worker){box.close();location.reload();return}
  if(busy)return
  applying=true
  accept.disabled=later.disabled=true
  accept.textContent='Actualizando…'
  worker.postMessage('apply-update')
  setTimeout(()=>{
   if(!applying)return
   applying=false;offered=null;box.close()
   accept.disabled=later.disabled=false;accept.textContent='Actualizar ahora'
   notice('No se pudo completar la actualización. Vuelve a abrir la app.')
  },15000)
 }
 box.oncancel=e=>{if(applying)e.preventDefault()}
 sw.addEventListener('controllerchange',()=>{
  if(applying||box.open){applying=false;location.reload()}
 })
 function check(){
  if(!registration||document.hidden)return
  offer()
  registration.update().catch(()=>{})
 }
 sw.register('./sw.js',{updateViaCache:'none'}).then(reg=>{
  registration=reg
  function watch(){
   const w=reg.installing
   w?.addEventListener('statechange',()=>{if(w.state==='installed')setTimeout(offer,50)})
  }
  watch();reg.addEventListener('updatefound',watch)
  offer()
  setInterval(check,30*60*1000)
  setInterval(offer,2500)
  window.addEventListener('online',check)
  document.addEventListener('visibilitychange',check)
 }).catch(()=>{if(!sw.controller)notice('Sin caché offline. Comprueba la red.')})
}

function paginate(container,size,start){
 container.swipeController?.abort()
 const items=[...container.children]
 if(items.length<=size)return
 let index=start
 const pager=document.createElement('div')
 pager.className='pager'
 pager.innerHTML='<button aria-label="Página anterior">‹</button><span></span><button aria-label="Página siguiente">›</button>'
 const [prev,label,next]=pager.children
 function show(){
  items.forEach((el,k)=>el.hidden=Math.floor(k/size)!==index)
  prev.disabled=index===0;next.disabled=(index+1)*size>=items.length
  label.textContent=(index+1)+' / '+Math.ceil(items.length/size)
  layout()
 }
 function change(step){
  if(index+step<0||(index+step)*size>=items.length)return
  index+=step
  show()
  if(container.id==='moves'&&!matchMedia('(prefers-reduced-motion: reduce)').matches){
   for(const item of items)if(!item.hidden)item.animate([{transform:'translateX('+step*100+'%)',opacity:.25},{transform:'translateX(0)',opacity:1}],{duration:270,easing:'ease-out'})
  }
 }
 prev.onclick=()=>change(-1)
 next.onclick=()=>change(1)
 if(container.id==='moves'){
  let start
  container.swipeController=new AbortController()
  const signal=container.swipeController.signal
  container.addEventListener('touchstart',e=>{start=e.touches.length===1?e.touches[0]:null},{signal})
  container.addEventListener('touchcancel',()=>{start=null},{signal})
  container.addEventListener('touchend',e=>{
   if(!start)return
   const end=e.changedTouches[0],dx=end.clientX-start.clientX,dy=end.clientY-start.clientY
   start=null
   if(Math.abs(dx)<40||Math.abs(dx)<1.5*Math.abs(dy))return
   if(e.cancelable)e.preventDefault()
   change(dx<0?1:-1)
  },{signal,passive:false})
 }
 container.before(pager)
 show()
}
function layout(){
 if(!curtain.inert)sizePanel()
 if(view.querySelector('.slideStage')||!view.clientWidth)return
 view.style.zoom=1
 const available=$('nav').getBoundingClientRect().top-$('header').getBoundingClientRect().bottom-5
 const rows=$('#dayRows')
 if(rows){
  rows.style.height='0px'
  rows.style.height=Math.max(80,available-view.scrollHeight-4)+'px'
 }
 if(available>0&&view.scrollHeight>available)view.style.zoom=available/view.scrollHeight
}
window.addEventListener('resize',layout)
window.addEventListener('pageshow',layout)
function fitDialog(el){
 if(!el.open)return
 el.style.zoom=1
 if(el.scrollHeight>innerHeight*.9)el.style.zoom=innerHeight*.88/el.scrollHeight
}
document.querySelectorAll('dialog').forEach(el=>{
 new MutationObserver(()=>fitDialog(el)).observe(el,{attributes:true,attributeFilter:['open'],childList:true})
 window.addEventListener('resize',()=>fitDialog(el))
})
for(const type of ['gesturestart','gesturechange','gestureend','dblclick','wheel','touchmove']){
 document.addEventListener(type,e=>{
  if(e.target.closest?.('#dayRows')&&(type==='touchmove'&&e.touches.length===1||type==='wheel'&&!e.ctrlKey))return
  if(type==='touchmove'&&e.touches.length>1)finger=null
  if(e.cancelable)e.preventDefault()
 },{passive:false,capture:true})
}
document.addEventListener('keydown',e=>{
 if((e.metaKey||e.ctrlKey)&&['+','-','=','0'].includes(e.key))e.preventDefault()
})


let fold=''
const types=['Automático según turno y fichajes','Recuperación de Festivo','Baja Médica','Ausencia Justificada','Asuntos Propios','Vacaciones','Otros','Jornada Normal','Jornada Nocturna','DDT']
function overtimeFor(r){return !r||r.off?0:Math.max(0,r.sec-goal)}
function dayColor(d,r){
 const ab=x.absences?.[d],extra=r&&(r.off||r.night||overtimeFor(r))
 if(ab===5)return 'vacation'
 if(ab||x.partial?.[d])return x.partial?.[d]&&r?(extra?'mixedExtra':'mixedWork'):'absence'
 if(extra)return 'extras'
 return r?'ordinary':x.kinds?.[d]?(x.kinds[d]===7?'ordinary':'extras'):rest(d,x)?'free':''
}
function dayType(d,r){
 const manual=x.absences?.[d]??x.kinds?.[d]
 if(manual)return types[manual]
 if(!r&&x.partial?.[d])return types[3]+' · parcial'
 if(!r&&rest(d,x))return 'Libranza'
 return [r?.off?'DDT':'',r?.night?'Jornada Nocturna':''].filter(Boolean).join(' · ')||types[7]
}
function totals(rs,prefix){
 const match=k=>k.startsWith(prefix),days=Object.keys(rs).filter(match)
 const past=k=>match(k)&&k<=today()
 const abs=Object.keys(x.absences??{}).filter(past)
 const count=i=>abs.filter(k=>x.absences[k]===i).length
 const partial=Object.keys(x.partial??{}).filter(past).reduce((a,d)=>a+Math.round(x.partial[d]*60),0)
 const sum=days.reduce((a,d)=>a+rs[d].sec,0)
 const extra=days.reduce((a,d)=>a+overtimeFor(rs[d]),0)
 const current=match(today())?rs[today()]:null
 const quota=(i,n)=>count(i)+(prefix.length===4?' / '+n:'')
 return {days:days.length,sum,extra,base:sum-(current?.sec??0),extraBase:extra-overtimeFor(current),groups:[
  ['extras','Extras',[['Nocturnas',days.filter(k=>rs[k].night).length],['Horas extra',dur(extra)],['DDT',days.filter(k=>rs[k].off).length]]],
  ['absence','Ausencias justificadas',[['Asuntos propios',quota(4,4)],['Baja médica · días',count(2)],['Horas justificadas',dur(partial)],['Días justificados',count(3)],['Recup. festivos',quota(1,14)],['Otros · días',count(6)]]],
  ['vacation','Vacaciones',[['Días disfrutados',quota(5,30)]]]
 ]}
}
function annualTarget(year,state){
 const plan={...state,holidays:[]}
 let days=0
 for(let d=year+'-01-01';d.startsWith(year);d=shift(d,1)){
  if(!rest(d,plan))days++
 }
 return Math.max(0,days-4-30-14)*goal
}
function summary(rs,prefix){
 const t=totals(rs,prefix)
 return '<div class="summary"><div class="ordinary baseStats">'+row('Días',t.days)+row('Horas','<span id="workedTime" data-base="'+t.base+'">'+dur(t.sum)+'</span>')+(prefix.length===4?row('Objetivo',dur(annualTarget(prefix,x)).slice(0,-3)+' h'):'')+'</div>'+
 t.groups.map(([k,label,values])=>'<button class="group '+k+'" data-op="fold:'+k+'" aria-expanded="'+(fold===k)+'">'+label+'<span>'+(fold===k?'−':'+')+'</span></button>'+(fold===k?'<div class="metrics">'+values.map(([a,b])=>row(a,a==='Horas extra'?'<span id="sumExtra" data-base="'+t.extraBase+'">'+b+'</span>':b)).join('')+'</div>':'')).join('')+'</div>'
}
function report(op){
 const ref=$('#refDay'),scope=$('#scope').selectedIndex
 if(!ref.value||!ref.checkValidity())return alert('Selecciona una fecha válida.')
 const prefix=ref.value.slice(0,[4,7,10][scope]),rs=records(x)
 const keys=[...new Set([...Object.keys(rs),...Object.keys(x.absences??{}),...Object.keys(x.partial??{})])].filter(k=>k.startsWith(prefix)).sort()
 if(op==='csv'){
  const csv=['Fecha;Entrada Madrid;Salida Madrid;Duración diaria del tramo;DDT;Nocturna;Tipo de día;Ausencia parcial diaria']
  for(const d of keys){
   const r=rs[d]
   for(const [i,p] of (r?.parts??[null]).entries())csv.push([nice(d),p?stamp(p.a):'',p?p.b===null?'Activo':stamp(p.b):'',dur(p?.seconds??0),+(!!r?.off),+(!!r?.night),dayType(d,r),!i&&x.partial?.[d]?dur(Math.round(x.partial[d]*60)):''].join(';'))
  }
  return download('\ufeff'+csv.join('\r\n'),'csv')
 }
 const t=totals(rs,prefix)
 let paper=$('#printReport')??document.createElement('article')
 paper.id='printReport';document.body.append(paper)
 paper.innerHTML='<h1>Fichajes TR · '+[prefix,heading(ref.value),nice(ref.value)][scope]+'</h1>'+row('Días',t.days)+row('Horas',dur(t.sum))+t.groups.map(([k,label,values])=>'<h2>'+label+'</h2>'+values.map(v=>row(...v)).join('')).join('')+'<hr>'+keys.map(d=>row(nice(d)+' · '+dayType(d,rs[d]),dur(rs[d]?.sec??0))).join('')
 window.print()
}

function safe(value){
 const el=document.createElement('span')
 el.textContent=value??''
 return el.innerHTML.replaceAll('"','&quot;')
}
function absenceRows(data,d){
 return data.reasonsByDay?.[d]??(data.partial?.[d]?[{minutes:data.partial[d],note:''}]:[])
}
function field(id,label,value){
 return '<label>'+label+'<input id="'+id+'" maxlength="500" placeholder="Nota opcional" value="'+safe(value)+'"></label>'
}
function daily(d,r){
 const parts=r?.parts??[],entries=[]
 let outside=0
 function line(t,side,key,amount,note){
  const label=['Entrada','Salida','Ausencia'][side],icon=['→','←','◷'][side]
  const at=t==null?'Inicio':stamp(t).slice(11)
  const suffix=t!=null&&date(t)!==d?' '+nice(date(t)).slice(0,5):''
  const trash='<svg width="18" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><path d="M3 6h18M9 6V3h6v3M5 6l1 15h12l1-15M10 10v7m4-7v7"/></svg>'
  entries.push([t??Infinity,'<div class="eventLine"><b class="'+['good','red','blue'][side]+'">'+icon+'</b>'+
   btn((side===2?'timeRow:':'noteRow:')+key,label+suffix+' ✎','eventLabel')+btn('timeRow:'+key,at,'eventHour')+
   '<strong>'+amount+'</strong><button class="red" aria-label="Borrar '+label+' '+at+'" data-op="trash:'+key+'">'+trash+'</button>'+
   (note?btn((side===2?'timeRow:':'noteRow:')+key,safe(note),'rowNote'):'')+'</div>'])
 }
 for(const [j,p] of parts.entries()){
  const notes=x.notes?.[p.a]??[],next=parts[j+1]
  line(p.a,0,'a'+p.i,p.b===null?'<span id="dayRunning">'+dur(now()-p.a)+'</span>':dur(p.b-p.a),notes[0])
  if(p.b!==null){
   const gap=next?next.a-p.b:0
   outside+=gap
   line(p.b,1,'b'+p.i,next?dur(gap):'—',notes[1])
  }
 }
 x.loose?.forEach((a,i)=>{if(date(a.at)===d)line(a.at,a.side,'l'+i,'Pendiente',a.note)})
 absenceRows(x,d).forEach((a,i)=>line(a.at,2,'j'+i,a.minutes?dur(Math.round(a.minutes*60)):parts.length?'00:00:00':'Pendiente',a.note))
 const rows=entries.sort((a,b)=>a[0]-b[0]).map(e=>e[1])
 return '<div class="daily"><section class="dayTotals calendarArea"><div>Trabajado<strong id="dayTime">'+dur(r?.sec??0)+'</strong></div><div>Tiempo de salida<strong id="outside">'+dur(outside)+'</strong></div></section>'+
 typeMenu(d,r)+
 '<section class="entries"><h2>Entradas y Salidas</h2><div id="dayRows" tabindex="0">'+(rows.join('')||'<p>Sin fichajes</p>')+'</div></section><div class="dailyActions">'+(d<=today()?btn('timeRow:a-1','<b class="good">→</b> Fichaje entrada')+btn('timeRow:b-1','<b class="red">←</b> Fichaje salida')+btn('timeRow:j-1','Ausencia Justificada'):'')+'</div></div>'
}
function recalc(y){
 if(!y.reasonsByDay)return
 const rs=records(y)
 for(const [d,list] of Object.entries(y.reasonsByDay)){
  const r=rs[d],parts=r?.parts??[]
  let used=list.filter(a=>a.at==null).reduce((n,a)=>n+Math.round(a.minutes*60),0)
  const timed=list.filter(a=>a.at!=null).sort((a,b)=>a.at-b.at)
  for(const [i,a] of timed.entries()){
   const next=parts.find(p=>p.a>a.at)
   const inside=parts.some(p=>p.a<=a.at&&(p.b==null||p.b>a.at))
   const remaining=Math.max(0,goal-(r?.sec??0)-used)
   const end=Math.min(next?.a??(a.at+remaining),timed[i+1]?.at??Infinity,midnight(shift(d,1)))
   const seconds=inside||!parts.length?0:Math.max(0,end-a.at)
   a.minutes=seconds/60
   used+=seconds
  }
  y.partial??={}
  if(used)y.partial[d]=used/60
  else delete y.partial[d]
 }
}
function item(y,key){
 const k=key[0],i=+key.slice(1),log=y.logs[i]
 if(k==='j')return absenceRows(y,focusDay)[i]??{}
 if(k==='l')return y.loose[i]
 const side=+(k==='b')
 return {side,at:log?.[side],note:y.notes?.[log?.[0]]?.[side]??''}
}
function rowDialog(key,onlyNote=false){
 const a=item(x,key),just=key[0]==='j'
 const title=just?'Ausencia justificada':a.side?'Fichaje salida':'Fichaje entrada'
 modal.innerHTML='<h2>'+title+'</h2>'+(onlyNote?'':'<label>Hora de inicio<input type="time" step="1" id="rowHour" value="'+(a.at!=null?stamp(a.at).slice(11):'')+'"></label>')+
 (onlyNote||just?field('rowNote','Nota opcional',a.note):'')+
 '<div class="rowActions">'+btn('cancel','Cancelar')+btn('applyRow:'+key,'OK','primary')+'</div>'
 modal.dataset.revision=x.rev
 modal.showModal()
}
function removeEvent(y,key){
 const i=+key.slice(1),k=key[0]
 if(k==='l')return y.loose.splice(i,1)
 const [a,b]=y.logs[i],notes=y.notes[a]??['','']
 if(k==='b'&&y.logs[i+1]&&date(y.logs[i+1][0])===date(b)){
  const [c,end]=y.logs.splice(i+1,1)[0],other=y.notes[c]??['','']
  y.logs[i][1]=end
  delete y.notes[c]
  y.notes[a]=[notes[0],other[1]]
  return
 }
 delete y.notes[a]
 y.logs.splice(i,1)
 if(k==='a'&&i&&date(y.logs[i-1][1])===date(a)&&b!==null){
  // The preceding exit now runs through to the next surviving entry.
  return
 }
 if(k==='b'||b!==null)y.loose.push({at:k==='b'?a:b,side:k==='b'?0:1,note:notes[k==='b'?0:1]})
}
function insertEvent(y,event){
 const {at,side,note}=event,d=date(at)
 const inside=y.logs.findIndex(([a,b])=>a<at&&(b==null||at<b))
 const mate=y.loose.filter(l=>l.side!==side&&date(l.at)===d&&((inside>=0?!side:side)?l.at<at:l.at>at))
  .sort((a,b)=>Math.abs(a.at-at)-Math.abs(b.at-at)).find(l=>!y.logs.some(log=>log.some(t=>t>Math.min(l.at,at)&&t<Math.max(l.at,at))))
 if(mate){
  const [first,last]=mate.at<at?[mate,event]:[event,mate]
  if(inside>=0&&first.side===1){
   const [start,end]=y.logs[inside],old=y.notes[start]??['','']
   y.logs[inside][1]=first.at
   y.logs.splice(inside+1,0,[last.at,end])
   y.notes[start]=[old[0],first.note]
   y.notes[last.at]=[last.note,old[1]]
  }else if(inside<0&&first.side===0){
   y.logs.push([first.at,last.at])
   y.notes[first.at]=[first.note,last.note]
   y.logs.sort((a,b)=>a[0]-b[0])
  }else throw Error('Las horas se solapan con otro intervalo.')
  y.loose.splice(y.loose.indexOf(mate),1)
 }else if(inside>=0&&side&&y.logs[inside][1]===null){
  const row=y.logs[inside]
  row[1]=at
  y.notes[row[0]]=[y.notes[row[0]]?.[0]??'',note]
 }else if(!side&&d===today()&&at>(y.logs.at(-1)?.[1]??0)&&!active()){
  y.logs.push([at,null]);y.notes[at]=[note,'']
 }else y.loose.push(event)
}
function updateRow(y,key,remove){
 const d=focusDay,k=key[0],i=+key.slice(1),a=item(y,key)
 if(!remove&&+modal.dataset.revision!==x.rev)return modal.close()
 y.notes??={};y.loose??=[]
 const joins=i>=0&&k==='b'&&y.logs[i+1]&&date(y.logs[i+1][0])===date(a.at)||k==='a'&&i>0&&y.logs[i][1]!=null&&date(y.logs[i-1][1])===date(a.at)
 if(remove&&!confirm(joins?'¿Unir los tramos? Se eliminarán las dos marcas intermedias y sus notas.':'¿Borrar esta fila y su nota?'))return
 try{
  let at=a.at,note=$('#rowNote')?.value.trim()??a.note??''
  if(!remove&&$('#rowHour')){
   let v=$('#rowHour').value
   if(!v)throw Error('Selecciona una hora.')
   if(v.length===5)v+=':00'
   if(at==null||stamp(at).slice(11)!==v)at=local((at==null?d:date(at))+'T'+v)
   if(at>now())throw Error('La hora no puede ser futura.')
  }
  if(k==='j'){
   const list=absenceRows(y,d)
   if(remove)list.splice(i,1)
   else{
    if(y.logs.some(([s,e])=>s<=at&&(e==null||at<e)))throw Error('El inicio debe estar fuera de un tramo trabajado.')
    if(list.some((v,j)=>j!==i&&v.at===at))throw Error('Ya hay una ausencia a esa hora.')
    list.splice(i<0?list.length:i,i<0?0:1,{at,note,minutes:0})
   }
   y.reasonsByDay??={};y.reasonsByDay[d]=list;recalc(y)
  }else if(remove)removeEvent(y,key)
  else{
   if(at!==a.at&&(y.logs.some(l=>l.includes(at))||y.loose.some(l=>l.at===at)))throw Error('Ya existe una marca a esa hora.')
   if(i<0||k==='l'){
    if(k==='l')y.loose.splice(i,1)
    insertEvent(y,{at,note,side:a.side})
   }else{
    const log=y.logs[i],notes=y.notes[log[0]]??['','']
    delete y.notes[log[0]]
    log[a.side]=at;notes[a.side]=note;y.notes[log[0]]=notes
    if(log[1]!=null&&log[1]<=log[0]&&at!==a.at)throw Error('La salida debe ser posterior a la entrada.')
   }
  }
  const pos=$('#dayRows').scrollTop
  save(y,()=>{const el=$('#dayRows');if(el)el.scrollTop=i<0?el.scrollHeight:pos})
 }catch(err){alert(err.message)}
}
function typeMenu(d,r){
 const code=x.absences?.[d]??x.kinds?.[d]??0
 return '<select id="category" aria-label="Tipo de jornada" class="typeButton '+dayColor(d,r)+'">'+[0,7,8,5,4,2,3,1,9,6].map(i=>'<option value="'+i+'" '+(code===i?'selected':'')+'>'+safe(i?types[i]:code?'Automático':dayType(d,r)+' · Automático')+'</option>').join('')+'</select>'
}

function punchIcon(working){
 const still=matchMedia('(prefers-reduced-motion: reduce)').matches
 const rowing=working&&x.kayak===true
 const duration=rowing?'1.9s':working?'1.65s':'7.2s'
 const times=rowing?Array.from({length:9},(_,i)=>i/8):working?[0,.14,.23,.29,.34,.39,.45,.53,.64,.76,.88,1]:[0,.09,.15,.2,.28,.34,.41,.48,.54,.62,.68,.74,.78,.82,.86,.90,.95,1]
 function motion(attr,values){
  if(still)return ''
  const tag=attr==='rotate'?'animateTransform':'animate'
  return '<'+tag+' attributeName="'+(attr==='rotate'?'transform" type="rotate':attr)+'" dur="'+duration+'" repeatCount="indefinite" keyTimes="'+times.join(';')+'" values="'+values.join(';')+'"/>'
 }
 function limb(points,width){
  const paths=points.map(p=>'M'+p.join(' '))
  return '<path fill="none" stroke="currentColor" stroke-width="'+width+'" d="'+paths[0]+'">'+motion('d',paths)+'</path>'
 }
 function rotate(angles,cx,cy,body){
  const values=angles.map(a=>[a,cx,cy].join(' '))
  return '<g transform="rotate('+values[0]+')">'+motion('rotate',values)+body+'</g>'
 }
 function head(points,r){
  return '<circle cx="'+points[0][0]+'" cy="'+points[0][1]+'" r="'+r+'">'+motion('cx',points.map(p=>p[0]))+motion('cy',points.map(p=>p[1]))+'</circle>'
 }
function kayaker(){
 const angles=[34,24,0,-24,-34,-24,0,24,34]
 const lean=[4,3,0,-3,-4,-3,0,3,4]
 const arm=side=>limb(angles.map((a,i)=>{
  const rad=a*Math.PI/180
  return [50+lean[i]+side*11,37,50+side*22,46+side*11*Math.sin(rad),50+side*18*Math.cos(rad),51+side*18*Math.sin(rad)]
 }),7)
 const blade='<path d="M75 51C84 49 98 39 99 50S85 55 75 51Z"/>'
 const paddle='<g stroke="white" stroke-width="1.5" paint-order="stroke"><path d="M8 49.5H92V52.5H8Z"/>'+blade+'<g transform="rotate(180 50 51)">'+blade+'</g></g>'
 const splash=side=>'<g opacity="0">'+motion('opacity',angles.map(a=>a*side>30?1:0))+'<path d="M'+(50+side*31)+' 77l'+side*2+' -8 2 7z"/><circle cx="'+(50+side*35)+'" cy="68" r="1.7"/></g>'
 return '<g class="kayak" color="black" fill="black">'+
  limb(lean.map(v=>[50,62,50+v,40]),24)+arm(-1)+arm(1)+
  '<g stroke="white" stroke-width="1.4">'+head(lean.map(v=>[50+v,23]),9)+
  limb(lean.map(v=>[42+v,21,58+v,21]),2).replace('currentColor','white')+
  '<path d="M24 70Q46 51 77 65Q52 78 24 70Z"/><path d="M16 58Q22 86 79 66Q30 100 16 58Z"/><path d="M28 86Q48 87 76 72Q46 96 28 86Z"/></g>'+
  rotate(angles,50,51,paddle)+splash(-1)+splash(1)+'</g>'
}
 function miner(){
  const swing=[-130,-140,-121,-86,-42,-4,-11,-7,-24,-66,-107,-130]
  const lean=[0,-2,0,3,7,10,9,10,7,4,1,0]
  const grip=(a,r)=>[49+r*Math.cos(a*Math.PI/180),47+r*Math.sin(a*Math.PI/180)].map(Math.round)
  const arm=(r,elbows)=>limb(swing.map((a,i)=>[29+lean[i],43+lean[i]/2,...elbows[i],...grip(a,r)]),7)
  const chips=[[65,48],[76,43],[57,57]].map(([x,y])=>'<circle r="2.4" cx="80" cy="61" opacity="0">'+motion('opacity',[0,0,0,0,0,1,1,1,0,0,0,0])+motion('cx',[80,80,80,80,80,80,(80+x)/2,x,x-5,x,x,80])+motion('cy',[61,61,61,61,61,61,y+3,y,y+9,y,y,61])+'</circle>').join('')
  return '<path d="M56 94L63 79 72 76 78 61 89 58 97 70V94Z"/>'+chips+
   limb(lean.map(v=>[23,62,24-v/3,77,14,90]),10)+limb(lean.map(v=>[23,62,39+v/3,74,45,90]),10)+
   limb(lean.map(v=>[23,62,26+v/3,51,30+v,43+v/2]),15)+
   head(lean.map(v=>[33+v,30+v*.6]),8)+
   limb(lean.map(v=>[24+v,29+v*.6,44+v,29+v*.6]),3)+
   arm(-7,[[37,54],[36,54],[38,54],[44,56],[47,55],[42,56],[43,56],[42,56],[44,55],[42,56],[38,54],[37,54]])+
   rotate(swing,49,47,'<path d="M33 45H86V49H33Z M80 29Q94 47 80 65Q86 47 80 29Z"/><circle cx="85" cy="47" r="3.5"/>')+
   arm(12,[[40,44],[39,46],[41,43],[42,34],[49,33],[51,39],[50,37],[51,39],[49,35],[44,32],[41,39],[40,44]])
 }
 function dancer(){
  // Head, shoulder, hip, elbows and hands, knees and feet in local body coordinates.
  const flip=[[50,19],[49,34],[42,58],[32,31,34,14],[61,40,74,26],[28,71,12,74],[57,73,53,91]]
  const tuck=[[51,24],[50,39],[47,58],[34,47,38,61],[65,46,62,60],[27,59,32,76],[67,59,61,77]]
  const cheer=[[43,18],[49,35],[56,56],[25,28,30,14],[64,29,69,14],[33,71,29,91],[54,72,54,91]]
  const hat=[[51,19],[49,35],[48,58],[29,43,35,55],[69,32,64,16],[45,73,44,91],[65,71,68,91]]
  const groove=[[53,18],[52,36],[51,58],[34,41,12,42],[69,45,83,34],[43,74,48,91],[56,76,68,90]]
  const strum=down=>[[down?43:48,17],[46,34],[49,59],[23,43,down?42:36,down?62:46],[66,49,76,34],[33,73,19,90],[66,72,76,91]]
  const poses=[flip,flip,tuck,cheer,cheer,hat,hat,hat,groove,groove,groove,strum(false),strum(true),strum(false),strum(true),strum(false),tuck,flip]
  const arms=[3,4,5,6].map(k=>limb(poses.map(p=>[...p[k<5?1:2],...p[k]]),k<5?9:10)).join('')
  const accessory=(opacity,body)=>'<g opacity="0">'+motion('opacity',opacity)+body+'</g>'
  return rotate([180,188,270,360,354,360,367,358,360,350,365,356,363,356,363,356,450,540],50,50,
   arms+limb(poses.map(p=>[...p[1],...p[2]]),18)+head(poses.map(p=>p[0]),10)+
   accessory([0,0,0,0,0,1,1,1,0,0,0,0,0,0,0,0,0,0],'<path transform="rotate(-25 51 14)" d="M36 13H41V3H60V13H66V16H36Z"/>')+
   accessory([0,0,0,0,0,0,0,0,1,1,1,0,0,0,0,0,0,0],'<circle cx="81" cy="66" r="5"/><path d="M83 66V47L94 44V49L86 52V66Z"/>')+
   accessory(poses.map((_,i)=>+(i>=11&&i<=15)),
    '<g transform="rotate(-27 40 54)" stroke="#07684f" stroke-width="2.4"><path d="M37 41C47 46 49 37 56 41Q63 44 62 50H87L91 47H99V61H91L87 58H62Q63 65 56 67C49 71 47 62 37 67C12 79 11 29 37 41Z"/><circle cx="46" cy="54" r="4" fill="#07684f"/></g>'+
    limb(poses.map(p=>p[3]),10).replace('currentColor','#07684f')+limb(poses.map(p=>p[3]),6)))

 }
 return '<svg class="punchIcon" viewBox="0 0 100 100" fill="currentColor" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'+(rowing?kayaker():working?miner():dancer())+'</svg>'
}
