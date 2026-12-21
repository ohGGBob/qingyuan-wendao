import {Vector3 as V,MathUtils} from 'three'

// The chamber, blocking and timings are theatrical. The interrupted drink is
// the endpoint, not a trigger for a later incident or an identity reveal.
export const wineBeats=['idle','knock','ask','answer','admit','enter','hurry','reply','approach','serve','reach','lift','halt','done','aborted'] as const
export type WardWineBeat=typeof wineBeats[number]
export type WardWineCue='knock'|'door'|'tray'|'jugs'|'grip'|'halt'
const line=(speaker:string,text:string)=>({speaker,text})
const words={
 ask:line('钱进','门外是谁？'),
 answer:line('门外的年轻人','来给各位送酒。'),
 admit:line('钱进','正嫌酒少，快进来！'),
 hurry:line('钱进','酒拿近些，先给我尝尝。'),
 reply:line('小厮','这就来。'),
 halt:line('沈三','慢着，胖子！')
} as Partial<Record<WardWineBeat,ReturnType<typeof line>>>
const timed={knock:1.33,enter:1.73,approach:1.61,serve:2.37,reach:.51,lift:.57} as Partial<Record<WardWineBeat,number>>
const knocks=[.12,.32,.81,1.01],smooth=MathUtils.smoothstep
export const wineChamber={surface:.8,radius:.85,door:2.695,jugGrip:.249,spout:[.149,.185,0] as const}
const H=wineChamber.surface,G=wineChamber.jugGrip
export class WardWineMotion{
 phase:WardWineBeat='idle'
 age=0
 door=0
 rattle=0
 knockCount=0
 poured=false as const
 trayDown=false
 setDown=false
 held=false
 readonly tray=new V()
 readonly jugs=[new V(),new V()]
 readonly grips=[new V(),new V()]
 readonly palms=[new V(),new V()]
 readonly feet=[new V(),new V()]
 readonly drinkHand=new V()
 readonly lip=new V()
 readonly mouth=new V(.818,1.189,.562)
 walk=0
 bow=0
 lean=0
 tilt=0
 // Unrotated service actor faces -Z; foreground diner faces -X.
 readonly waist=new V()
 private readonly tmp=new V()
 constructor(private emit?:(key:WardWineCue)=>void){this.pose()}
 get active(){return !['idle','done','aborted'].includes(this.phase)}
 get line(){return words[this.phase]??null}
 get canAdvance(){return !!this.line&&this.age>=(this.phase==='halt'?.70:.35)}
 get receipt(){return this.phase==='done'&&this.held&&this.setDown&&this.trayDown&&this.knockCount===4&&this.lip.distanceTo(this.mouth)>.060?
  {halted:true as const,drank:this.poured}:null}
 /** Visual continuity only; does not manufacture a chapter 121 receipt. */
 static heldStill(){
  const m=new WardWineMotion()
  m.phase='halt';m.age=1;m.pose()
  return m
 }
 private transition(p:WardWineBeat){
  this.phase=p;this.age=0
  if(p==='knock'||p==='aborted'){this.knockCount=0;this.trayDown=this.setDown=this.held=false}
  this.pose()
  if(p==='enter')this.emit?.('door')
  if(p==='halt')this.emit?.('halt')
 }
 start(focused=true){
  if(!focused||this.active||this.phase==='done')return false
  this.transition('knock');return true
 }
 cancel(){if(!this.active)return false;this.transition('aborted');return true}
 advance(focused=true){
  if(!focused){this.cancel();return false}
  if(!this.canAdvance)return false
  this.transition(wineBeats[wineBeats.indexOf(this.phase)+1]);return true
 }
 tick(dt:number,focused=true){
  if(!this.active)return
  if(!focused||!Number.isFinite(dt)||dt<0){this.cancel();return}
  const duration=timed[this.phase]
  this.age=Math.min(duration??12,this.age+Math.min(dt,.09))
  this.pose()
  if(this.phase==='knock'&&this.knockCount<4&&this.age>=knocks[this.knockCount]){
   this.knockCount++;this.emit?.('knock')
  }
  if(this.phase==='serve'){
   if(!this.trayDown&&this.age>=.64){
    if(Math.abs(this.tray.y-H)>.001)return void this.cancel()
    this.trayDown=true;this.emit?.('tray')
   }
   if(!this.setDown&&this.age>=1.88){
    if(!this.trayDown||!this.jugs.every((jug,i)=>Math.abs(jug.y-H)<.001&&this.palms[i].distanceTo(this.grips[i])<.002))
     return void this.cancel()
    this.setDown=true;this.emit?.('jugs')
   }
  }
  if(this.phase==='reach'&&!this.held&&this.age>=.45){
   if(!this.setDown||this.drinkHand.distanceTo(this.grips[1])>.001)return void this.cancel()
   this.held=true;this.emit?.('grip')
  }
  if(!duration||this.age<duration||!this.active)return
  if(this.phase==='lift'&&(!this.held||this.lip.distanceTo(this.mouth)<.06||this.jugs[1].y<H+.18))return void this.cancel()
  this.transition(wineBeats[wineBeats.indexOf(this.phase)+1])
 }
 private time(step:WardWineBeat,duration:number){
  if(this.phase==='aborted')return 0
  return this.phase===step?this.age:wineBeats.indexOf(this.phase)>wineBeats.indexOf(step)?duration:0
 }
 private pose(){
  const t=this.time('enter',1.73),a=this.time('approach',1.61),s=this.time('serve',2.37),r=this.time('reach',.51)
  const take=smooth(this.time('lift',.57),0,.57),stop=smooth(this.time('halt',.72),.05,.45)
  this.door=smooth(t,0,.62)
  this.rattle=0
  if(this.phase==='knock')for(const at of knocks){
   const age=this.age-at
   if(age>=0&&age<=.18)this.rattle-=.009*Math.sin(age*42)*Math.exp(-age*17)
  }
  // Actual alternating planted steps through the aperture, then three at table.
  // Keep the load steady while the hips sink and sway over the supporting foot.
  const step=t<1.73?2*MathUtils.clamp((t-.61)/1.12,0,1):2+3*a/1.61
  this.walk=step
  const sway=Math.sin(Math.PI*step),bob=.021*sway*sway
  const marks=[3.35,2.702,2.16,1.678,1.213,.968]
  for(let i=0;i<2;i++){
   const sign=i*2-1,f=this.feet[i].set(.101*sign,0,marks[0])
   for(let j=i;j<5;j+=2){
    const travel=smooth(step,j,j+1)
    f.z=MathUtils.lerp(f.z,marks[j+1],travel)
    f.y+=.064*4*travel*(1-travel)
   }
  }
  const z=(this.feet[0].z+this.feet[1].z)*.5
  this.bow=smooth(s,0,.6)*(1-smooth(s,1.82,2.37))
  this.lean=smooth(s,0,.57)*(1-smooth(s,1.92,2.37))
  const wx=.024*sway
  this.waist.set(wx,.91+bob-.092*this.bow,z)
  const lower=smooth(s,.013,.64),move=smooth(s,1.20,1.88)
  this.tray.set(wx*.55,H+(1-lower)*(.286+bob*.29),z-.368-.170*lower)
  const yLift=Math.sin(Math.PI*move)*.112
  this.tilt=-.228*take+.055*stop
  for(let i=0;i<2;i++){
   const sign=i*2-1,grip=this.grips[i],jug=this.jugs[i],hand=this.palms[i]
   jug.set(this.tray.x+sign*(.133+.281*move),this.tray.y+.025*(1-move)+yLift,this.tray.z-.052+.026*move)
   if(i===1){
    jug.x+=.140*take-.012*stop
    jug.y+=.231*take-.008*stop
    jug.z+=.040*take
   }
   const angle=i?this.tilt:0
   grip.copy(jug);grip.x-=G*Math.sin(angle);grip.y+=G*Math.cos(angle)
   hand.copy(this.tray);hand.x+=.315*sign;hand.y+=.054
   const release=smooth(s,.68,.855),rise=smooth(s,.769,1.04),hover=smooth(s,.88,1.096),hold=smooth(s,1.096,1.2)
   hand.x+=.078*sign*release
   hand.y=MathUtils.lerp(hand.y,1.176,rise)
   hand.lerp(this.tmp.copy(grip).setY(1.176),hover)
   hand.lerp(grip,hold)
   if(s>=1.2){
    hand.set(.414*sign,H+G,this.tray.z-.026)
    if(s<1.88)hand.copy(grip)
    const letGo=smooth(s,1.96,2.123),away=smooth(s,2.037,2.37)
    hand.y+=.104*letGo
    hand.lerp(this.tmp.set(.313*sign,.967,z-.115),away)
   }
  }
  this.drinkHand.set(.692,.932,.367).lerp(this.tmp.copy(this.grips[1]).setY(1.169),smooth(r,.0,.30))
  this.drinkHand.lerp(this.grips[1],smooth(r,.30,.45))
  const [x,y]=wineChamber.spout
  this.lip.copy(this.jugs[1]);this.lip.x+=x*Math.cos(this.tilt)-y*Math.sin(this.tilt)
  this.lip.y+=x*Math.sin(this.tilt)+y*Math.cos(this.tilt)
 }
}
