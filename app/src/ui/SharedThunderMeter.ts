import type {ThunderRecovery} from '../combat/ThunderGear'

/** Show only committed stock. A wind-up, an obstructed path, or combat cooldown
 * should never be mistaken for a charge spent or earned. No local timer. */
export function thunderCue(pool:ThunderRecovery|undefined,onGround:boolean){
 if(!pool)return
 const {charges,capacity,resting,seconds}=pool
 if(!Number.isInteger(charges)||!Number.isInteger(capacity)||capacity<=0||capacity>16||charges<0||charges>capacity)return
 const full=charges===capacity
 const ticking=!full&&resting&&Number.isFinite(seconds)&&seconds>0
 const secs=ticking?Math.max(1,Math.ceil(seconds-1e-8)):0
 const status=full?'雷力已满':ticking?secs+'秒 +1':!onGround?'落地静息':'离敌静息'
 return {charges,capacity,status,seconds:secs,low:charges<=1,detail:full?'已满':ticking?secs+' 秒后恢复一格':'落地、离敌后静息回雷'}
}

export class SharedThunderMeter{
 private readonly root=document.createElement('span')
 private readonly count=document.createElement('span')
 private readonly gauge=document.createElement('span')
 private readonly hint=document.createElement('span')
 private previous=''
 constructor(label:HTMLElement){
  this.root.className='qy-arsenal-thunder'
  this.root.hidden=true
  this.root.setAttribute('role','meter')
  this.root.setAttribute('aria-label','辟邪神雷和风雷翅共用雷力')
  this.root.setAttribute('aria-valuemin','0')
  this.gauge.className='qy-thunder-cells'
  this.hint.className='qy-thunder-rest'
  this.root.append(this.count,this.gauge,this.hint)
  label.removeAttribute('aria-hidden')
  label.append(this.root)
 }
 update(pool:ThunderRecovery|undefined,onGround:boolean){
  const cue=thunderCue(pool,onGround)
  if(!cue){this.root.hidden=true;this.previous='';return}
  const {capacity,charges,status,low,detail}=cue
  const count=charges+'/'+capacity
  if(this.previous===count+status)return
  this.previous=count+status
  this.count.textContent='Q/T '+count
  this.hint.textContent=status
  if(this.gauge.childElementCount!==capacity){
   this.gauge.replaceChildren(...Array.from({length:capacity},()=>document.createElement('i')))
  }
  for(let i=0;i<capacity;i++)this.gauge.children[i].classList.toggle('ready',i<charges)
  this.root.classList.toggle('qy-thunder-low',low)
  this.root.setAttribute('aria-valuenow',String(charges))
  this.root.setAttribute('aria-valuemax',String(capacity))
  this.root.setAttribute('aria-valuetext',count+'，'+detail)
  this.root.hidden=false
 }
}
