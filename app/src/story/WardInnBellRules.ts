import {Vector3} from 'three'
/** Original Ch.120 following Sun's assent, not the later 千魂铃.
 * Scene timing, surfaces, handing gesture and feet targets are player staging.
 * The court's plan isn't carried out by this controller. */
export const wardInnBellSource='https://www.webnovel.com/book/22305390000123802/95801075208960123'
export type WardInnBellReceipt={knockedForQuHun:true;bellGivenToSun:true}
type Actor={position:Vector3;mode:string}
type Sample={hero:Actor;sun:Actor;quhun:Actor;focused:boolean}
type Site={partition:Vector3;meet:Vector3;quhunSide:Vector3;knuckle:Vector3;handOff:Vector3}
type Phase='locked'|'ready'|'knock'|'waitQuHun'|'present'|'receive'|'given'
const sane=(p:Vector3)=>Number.isFinite(p.x+p.y+p.z)
const close=(a:Vector3,b:Vector3,r:number)=>sane(a)&&sane(b)&&a.distanceToSquared(b)<=r*r
export class WardInnBellRules{
 phase:Phase='locked'
 private taps=0
 private tickAge=0
 private lastTap=-9
 private released=true
 private walked=0
 private previous?:Vector3
 private handAge=0
 private given=false
 constructor(readonly site:Site,prior:{beat:number;heardMeetingUncertain?:true;sunAgreed?:true;knockedForQuHun?:true;bellGivenToSun?:true}){
  if(!Object.values(site).every(sane)||site.quhunSide.distanceTo(site.meet)<1.0)throw RangeError('Separate adjoining room and actor footprints required')
  if(prior.beat===90&&prior.heardMeetingUncertain&&prior.sunAgreed)this.phase='ready'
  if(prior.beat===91&&prior.heardMeetingUncertain&&prior.sunAgreed&&prior.knockedForQuHun&&prior.bellGivenToSun){this.phase='given';this.taps=3;this.given=true}
 }
 get tapsSeen(){return this.taps}
 get quhunDistance(){return this.walked}
 get owner(){return this.given?'孙二狗':'韩立'}
 get receipt():WardInnBellReceipt|null{return this.phase==='given'&&this.given?{knockedForQuHun:true,bellGivenToSun:true}:null}
 private live(s:Sample){return s.focused&&s.hero.mode==='ground'&&s.sun.mode==='ground'&&s.quhun.mode==='ground'&&[s.hero,s.sun,s.quhun].every(a=>sane(a.position))}
 prepare(s:Sample){
  if(this.phase!=='ready'||!this.live(s)||!close(s.hero.position,this.site.partition,.83)||!close(s.quhun.position,this.site.quhunSide,.34))return false
  this.taps=0;this.tickAge=0;this.lastTap=-9;this.released=true;this.phase='knock';return true
 }
 tick(dt:number,s:Sample,hand?:Vector3,receiver?:Vector3,bell?:Vector3){
  if(!Number.isFinite(dt)||dt<=0||dt>.18||!this.live(s)){this.handAge=0;return}
  if(this.phase==='knock'){
   if(!close(s.hero.position,this.site.partition,.83)){this.phase='ready';return}
   this.tickAge+=dt
   if(this.taps&&this.tickAge-this.lastTap>1.2){this.taps=0;}
   if(hand&&!close(hand,this.site.knuckle,.099))this.released=true
   if(hand&&this.released&&close(hand,this.site.knuckle,.048)&&this.tickAge-this.lastTap>=.16){
    this.taps++;this.lastTap=this.tickAge;this.released=false
    if(this.taps===3){this.phase='waitQuHun';this.previous=s.quhun.position.clone();this.walked=0}
   }
   return
  }
  if(this.phase==='waitQuHun'){
   const q=s.quhun.position
   if(this.previous){
    const d=q.distanceTo(this.previous)
    if(d<=5.0*dt+.038)this.walked+=d
    else this.walked=0
    this.previous.copy(q)
   }else this.previous=q.clone()
   if(this.walked>1.0&&close(q,this.site.meet,.72))this.phase='present'
   return
  }
  if(this.phase==='receive'){
   if(hand&&receiver&&bell&&close(hand,bell,.15)&&close(receiver,bell,.15)&&close(bell,this.site.handOff,.36))this.handAge+=dt
   else this.handAge=0
   if(this.handAge>=.19){this.phase='given';this.given=true}
  }
 }
 offer(s:Sample){
  if(this.phase!=='present'||!this.live(s)||!close(s.hero.position,s.sun.position,1.42)||!close(s.quhun.position,this.site.meet,.80))return false;
  this.phase='receive';this.handAge=0;return true;
 }
 cancel(){
  if(this.phase==='knock'){this.phase='ready';this.taps=0;return true}
  if(this.phase==='receive'){this.phase='present';this.handAge=0;return true}
  return false
 }
}
