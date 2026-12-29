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

 try{validate(y)}catch(e){alert(e.message);return}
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
 view.innerHTML='<div class="center"><div class="hero"><small>ACUMULADO DE HOY</small><strong id="total"></strong><div class="track"><i id="bar"></i><i id="extra"></i></div><small id="left"></small></div><button id="punch" data-op="punch" class="'+(active()?'on':'')+'">'+(active()?'■':'▶')+'<b>Fichar</b>'+(active()?'Marcar salida':'Marcar entrada')+'</button><b id="flags"></b></div><section id="journal"><b>Movimientos de hoy</b><div id="moves" tabindex="0"></div></section>'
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
 
 
 if($('#dayRows'))paginate($('#dayRows'),6,0)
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
 if(op==='startRow'||op==='endRow')return edit(i,op==='endRow'?1:0)
 if(op==='loose')return edit(-1,x.loose[i].side,i)
 if(op==='justified')return absenceEditor(i)
 if(op==='storeAbs'||op==='dropAbs')return changeAbsence(y,i,op==='dropAbs')
 if(op==='removeRow'||op==='delete'||op==='save')return changeInterval(y,op)
 if(op==='welcome'){page='turn';focusDay=today();return save(y)}
 if(op==='review')return ask(arg,false)
 if(op==='classify')return classify(focusDay)
 if(op==='category'){
  const code=Number($('#category').value)
  y.kinds??={};y.absences??={}
  delete y.kinds[pendingDay];delete y.absences[pendingDay]
  if(code>=7)y.kinds[pendingDay]=code
  else if(code)y.absences[pendingDay]=code
  return save(y)
 }
 if(op==='reason'){
 if(i===3){modal.close();page='history';level=2;focusDay=pendingDay;render();return classify(pendingDay,3)}
 if(!i){modal.close();page='history';level=2;focusDay=pendingDay;render();scrollTo(0,0);return edit(-1)}
 y.absences??={};if(y.kinds)delete y.kinds[pendingDay];y.absences[pendingDay]=i
 return save(y,()=>notice('Motivo registrado · '+nice(pendingDay)))
 }
 if(op==='settings'){if(!credits.inert)info(false);return togglePanel(curtain.inert)}
 if(['clock','history','turn'].includes(op)){fold='';togglePanel(false);page=op;focusDay=today();level=0;mode=x.plans.at(-1)?.mode??0;scrollTo(0,0)}
 if(op==='punch'){
 let entering=!active();tone(entering)
 if(entering)y.logs.push([now(),null]);else y.logs.at(-1)[1]=now()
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
 if(op==='edit'){modal.close();return edit(i)}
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
function classify(d,initial){
 pendingDay=d
 const type=initial??x.absences?.[d]??x.kinds?.[d]??0
 modal.innerHTML='<h2>Tipo de día · '+nice(d)+'</h2><select aria-label="Tipo de día" id="category">'+[0,7,8,5,4,2,3,1,9,6].map(i=>'<option value="'+i+'" '+(type===i?'selected':'')+'>'+types[i]+'</option>').join('')+'</select><small>La clasificación manual se conserva al cambiar de turno. Para justificar solo unas horas, añade una fila de ausencia.</small>'+btn('category','Guardar','wide primary')+btn('cancel','Cancelar','wide')
 if(!modal.open)modal.showModal()
}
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
 const partial=Object.keys(x.partial??{}).filter(past).reduce((a,d)=>a+x.partial[d]*60,0)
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
   for(const [i,p] of (r?.parts??[null]).entries())csv.push([nice(d),p?stamp(p.a):'',p?p.b===null?'Activo':stamp(p.b):'',dur(p?.seconds??0),+(!!r?.off),+(!!r?.night),dayType(d,r),!i&&x.partial?.[d]?dur(x.partial[d]*60):''].join(';'))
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
function daily(d,r){
 const parts=r?.parts??[],entries=[]
 let outside=0
 function line(t,side,op,amount,note){
  const icon=['→','←','◷'][side],label=['Entrada','Salida','Justificada'][side]
  const at=t===null?'':stamp(t).slice(11)
  const suffix=t!==null&&date(t)!==d?' · '+nice(date(t)).slice(0,5):''
  return btn(op,'<span class="eventLine"><b class="'+['good','red','blue'][side]+'">'+icon+'</b><span>'+label+suffix+'</span><time>'+at+'</time><strong>'+amount+'</strong><span>›</span></span>'+(note?'<small>'+safe(note)+'</small>':''),'eventButton')
 }
 for(const [j,p] of parts.entries()){
  if(j>0)outside+=Math.max(0,p.a-parts[j-1].b)
  const notes=x.notes?.[p.a]??[]
  entries.push([p.a,line(p.a,0,'startRow:'+p.i,p.b===null?'<span id="dayRunning">'+dur(now()-p.a)+'</span>':dur(p.b-p.a),notes[0])])
  if(p.b!==null)entries.push([p.b,line(p.b,1,'endRow:'+p.i,dur(p.b-p.a),notes[1])])
 }
 x.loose?.forEach((a,i)=>{if(date(a.at)===d)entries.push([a.at,line(a.at,a.side,'loose:'+i,'Pendiente',a.note)])})
 const rows=entries.sort((a,b)=>a[0]-b[0]).map(e=>e[1])
 absenceRows(x,d).forEach((a,i)=>rows.push(line(null,2,'justified:'+i,dur(a.minutes*60),a.note)))
 return '<div class="daily"><section class="dayTotals calendarArea"><div>Trabajado<strong id="dayTime">'+dur(r?.sec??0)+'</strong></div><div>Tiempo de salida<strong id="outside">'+dur(outside)+'</strong></div></section>'+
 btn('classify','<span>'+dayType(d,r)+'</span><span>Editar ›</span>','typeButton '+dayColor(d,r))+
 '<section class="entries"><h2>Movimientos</h2><div id="dayRows">'+(rows.join('')||'<p>Sin movimientos</p>')+'</div></section><div class="dailyActions">'+(d<=today()?btn('edit:-1','+ Fichaje','primary'):'')+btn('justified:-1','+ Ausencia justificada')+'</div></div>'
}
let editing=null
function field(id,label,value){
 return '<label>'+label+'<input id="'+id+'" maxlength="500" placeholder="Nota opcional" value="'+safe(value)+'"></label>'
}
function edit(i,side=0,loose=-1){
 const orphan=x.loose?.[loose],log=x.logs[i],d=focusDay+'T'
 const times=log?[...log]:['','']
 const notes=log?[...(x.notes?.[log[0]]??['',''])]:['','']
 if(orphan){times[orphan.side]=orphan.at;notes[orphan.side]=orphan.note}
 const values=times.map((t,k)=>t?stamp(t):log||orphan?'':d+(k?'15:30:00':'08:00:00'))
 editing={i,side,loose,rev:x.rev,values,times}
 modal.innerHTML='<h2>'+(log||orphan?'Editar '+(side?'salida':'entrada'):'Nuevo fichaje')+'</h2>'+
 '<label class="good">→ Entrada<input id="start" type="datetime-local" step="1" value="'+values[0]+'"></label>'+field('inNote','Nota de entrada',notes[0])+
 '<label class="red">← Salida<input id="end" type="datetime-local" step="1" value="'+values[1]+'"></label>'+field('outNote','Nota de salida',notes[1])+
 '<small>Hora de Madrid. Deja la salida vacía para mantener un fichaje activo.</small>'+btn('save','Guardar','wide primary')+
 (log&&log[1]!==null?btn('removeRow','Borrar solo la '+(side?'salida':'entrada'),'wide red'):'')+
 (log||orphan?btn('delete',orphan||log?.[1]===null?'Borrar fila':'Borrar intervalo completo','wide red'):'')+btn('cancel','Cancelar','wide')
 modal.showModal()
}
function changeInterval(y,op){
 const {i,side,loose,rev,values,times}=editing
 if(rev!==x.rev)return modal.close()
 const log=y.logs[i]
 y.notes??={};y.loose??=[]
 if(op==='removeRow'){
  if(!confirm('¿Borrar solo esta fila? La otra quedará pendiente y no sumará horas hasta completarla.'))return
  const k=1-side
  y.loose.push({side:k,at:log[k],note:y.notes[log[0]]?.[k]??''})
 }
 if(op==='delete'&&!confirm(log&&log[1]!==null?'¿Borrar la entrada y la salida con sus notas?':'¿Borrar esta fila y su nota?'))return
 if(log){y.logs.splice(i,1);delete y.notes[log[0]]}
 if(loose>=0)y.loose.splice(loose,1)
 if(op==='save'){
  try{
   const read=(id,k)=>{
    const val=$(id).value
    if(!val)return null
    if(times[k]&&(val===values[k]||val+':00'===values[k]))return times[k]
    return local(val)
   }
   const a=read('#start',0),b=read('#end',1),notes=[$('#inNote').value.trim(),$('#outNote').value.trim()]
   if(a===null&&b===null)throw Error('Indica una entrada o una salida.')
   if(a===null||loose>=0&&b===null){
    const k=a===null?1:0
    if(notes[1-k])throw Error('Completa ambas horas para guardar las dos notas.')
    y.loose.push({side:k,at:a??b,note:notes[k]})
   }else{
    if(y.logs.some(l=>l[0]===a))throw Error('Ya hay una entrada a esa hora.')
    y.logs.push([a,b]);y.logs.sort((u,v)=>u[0]-v[0])
    if(notes.some(Boolean))y.notes[a]=notes
   }
  }catch(err){alert(err.message);return}
 }
 save(y)
}
function absenceEditor(i){
 const a=absenceRows(x,focusDay)[i]
 modal.innerHTML='<h2>Ausencia justificada</h2><p>'+nice(focusDay)+'</p><label>Duración (horas y minutos)<input type="time" id="absenceTime" value="'+dur((a?.minutes??60)*60).slice(0,5)+'"></label>'+field('absenceNote','Nota',a?.note)+'<small>Se suma a las horas justificadas por separado del tiempo trabajado y las pausas.</small>'+btn('storeAbs:'+i,'Guardar','wide primary')+(a?btn('dropAbs:'+i,'Borrar fila','wide red'):'')+btn('cancel','Cancelar','wide')
 modal.showModal()
}
function changeAbsence(y,i,remove){
 const d=focusDay,list=absenceRows(y,d)
 if(remove){
  if(!confirm('¿Borrar esta ausencia y su nota?'))return
  list.splice(i,1)
 }else{
  const [h,m]=$('#absenceTime').value.split(':').map(Number),minutes=h*60+m
  if(!Number.isInteger(minutes)||minutes<=0)return alert('Introduce una duración válida.')
  list.splice(i<0?list.length:i,i<0?0:1,{minutes,note:$('#absenceNote').value.trim()})
 }
 const total=list.reduce((n,a)=>n+a.minutes,0)
 if(total>=1440)return alert('Las horas parciales deben sumar menos de 24 horas.')
 y.partial??={};y.reasonsByDay??={}
 if(total){y.partial[d]=total;y.reasonsByDay[d]=list}
 else{delete y.partial[d];delete y.reasonsByDay[d]}
 save(y)
}
