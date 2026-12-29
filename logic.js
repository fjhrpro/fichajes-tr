const pad=n=>String(n).padStart(2,'0'), now=()=>Math.floor(Date.now()/1000), goal=27000
const Madrid=new Intl.DateTimeFormat('sv-SE',{timeZone:'Europe/Madrid',year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',second:'2-digit',hourCycle:'h23'})
const stamp=t=>Madrid.format(t*1000).replace(',','').replace(' ','T'),date=t=>stamp(t).slice(0,10),today=()=>date(now())
const daynum=d=>Date.parse(d+'T00:00:00Z')/86400000, shift=(d,n)=>new Date((daynum(d)+n)*86400000).toISOString().slice(0,10)
const week=d=>(daynum(d)+3)%7, nice=d=>d.split('-').reverse().join('/'), dur=s=>[Math.floor(s/3600),Math.floor(s/60)%60,s%60].map(pad).join(':')
function local(s){
 if(s.length===16)s+=':00'
 for(let h of [2,1]){
 let t=Date.parse(s+'Z')/1000-h*3600
 if(Number.isFinite(t)&&stamp(t)===s)return t
 }
 throw Error('Fecha u hora de Madrid no válida.')
}
const midnight=d=>local(d+'T00:00')
function rest(d,x){
 if(x.holidays?.includes(d))return true
 const p=x.plans.at(-1)
 if(!p)return false
 if(p.mode===1)return week(d)>=5
 if(p.mode===2)return x.free.includes(d)
 let i=((daynum(d)-daynum(p.a)+(week(p.a)===5?10:0))%21+21)%21
 return i<3||i>=10&&i<14
}
function records(x,t=now(),only=false){
 let r={}
 for(let [i,[a,b]] of x.logs.entries()){
 let end=b??t
 if(only&&end<midnightCached(t))continue
 for(let d=only?date(t):date(a);;d=shift(d,1)){
 let next=midnight(shift(d,1)),s=Math.max(a,midnight(d)),e=Math.min(end,next)
 let v=r[d]??={sec:0,parts:[],off:rest(d,x),night:false}
 v.sec+=Math.max(0,e-s);v.night ||=s<local(d+'T07:00')&&(e>s||b===null)
 v.parts.push({i,a,b,seconds:Math.max(0,e-s)})
 if(end<next||end===next&&b!==null)break
 }
 }
 for(const [d,row] of Object.entries(r)){
  const kind=x.kinds?.[d]
  if(kind){row.off=kind===9;row.night=kind===8}
 }
 return r
}
let cachedDay,cut
function midnightCached(t){let d=date(t);if(cachedDay!==d){cachedDay=d;cut=midnight(d)}return cut}
function validate(x){
 const fail=()=>{throw Error('Datos inválidos, intervalos solapados o fechas futuras.')}
 const valid=d=>typeof d==='string'&&/^20\d\d-\d\d-\d\d$/.test(d)&&shift(d,0)===d
 if(x?.v!==1||!Array.isArray(x.holidays??[])||!(x.holidays??[]).every(valid)||![x.logs,x.free,x.plans].every(Array.isArray)||!x.free.every(valid))fail()
 if(x.since!==undefined&&!valid(x.since))fail()
 if(x.absences!==undefined&&(!x.absences||typeof x.absences!=='object'||Array.isArray(x.absences)||Object.entries(x.absences).some(([d,v])=>!valid(d)||![1,2,3,4,5,6].includes(v))))fail()
 for(let p of x.plans)if(!valid(p.from)||![0,1,2].includes(p.mode)||p.mode===0&&(!valid(p.a)||![2,5].includes(week(p.a))))fail()
 if(x.partial!==undefined&&(!x.partial||typeof x.partial!=='object'||Array.isArray(x.partial)||Object.entries(x.partial).some(([d,v])=>!valid(d)||!Number.isFinite(v)||v<=0||v>1500)))fail()
 const short=s=>typeof s==='string'&&s.length<=500
 const pairs=(obj,test)=>{if(obj!==undefined&&(!obj||typeof obj!=='object'||Array.isArray(obj)||Object.entries(obj).some(([k,v])=>!test(k,v))))fail()}
 pairs(x.kinds,(d,c)=>valid(d)&&[7,8,9].includes(c))
 pairs(x.notes,(k,v)=>/^\d+$/.test(k)&&Array.isArray(v)&&v.length===2&&v.every(short))
 pairs(x.reasonsByDay,(d,list)=>valid(d)&&Array.isArray(list)&&list.every(a=>a&&Number.isFinite(a.minutes)&&a.minutes>=0&&(a.at==null?Number.isInteger(a.minutes)&&a.minutes>0:Number.isSafeInteger(a.at)&&date(a.at)===d)&&short(a.note))&&list.reduce((n,a)=>n+Math.round(a.minutes*60),0)===Math.round((x.partial?.[d]??0)*60))
 if(x.loose!==undefined&&(!Array.isArray(x.loose)||x.loose.some(a=>!a||![0,1].includes(a.side)||!Number.isSafeInteger(a.at)||a.at<946684800||a.at>now()||!short(a.note))))fail()
 let end=0
 for(let row of x.logs){
 if(!Array.isArray(row)||row.length!==2)fail()
 let [a,b]=row
 if(!Number.isSafeInteger(a)||a<946684800||a<end||a>now()||b!==null&&(!Number.isSafeInteger(b)||b<a||b>now()))fail()
 end=b??Infinity
 }
 return x
}
