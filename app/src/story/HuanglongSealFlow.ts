import {Vector3,MathUtils} from 'three';

const {max,min,abs,sign,PI,sin}=Math;
const {smootherstep:s}=MathUtils;
export const openSeal=2.32,firstRush=3.26,reverseRush=5.10,finalRush=6.94;
const period=reverseRush-firstRush;
function place(o:Vector3,u:number){
 // One curved front edge for the defender, the attack and the hit test.
 return o.set(5+3.64*u,56.31-.86*u*u,-26.72-.91*u*u);
}

// A thumb at rest must reach the actual end of each stroke before
// the prompt says to hold. The final .06 of the contact window is
// spent exactly at this rim, even on a frame capped at 80 ms.
const start=.61,end=.95,reach2=.83*.83;
const left=place(new Vector3(),-end),right=place(new Vector3(),end);

// Original control, not a claimed play-by-play of the missing exchange.
// Ma can turn the diagram against pressure on its rim. A successful ward
// knocks the fire back, delaying the breach. Ku still escapes by expending
// the fire spirit's vitality and both fighters leave the field exhausted.
export class SealFlow {
 readonly guard=place(new Vector3(),0);
 readonly front=new Vector3();
 readonly tip=new Vector3();
 readonly flash=new Vector3();
 private last=-1;
 private shift=0;
 private bit=0;
 private struck=-1;
 private strikeSide=0;
 time=0;
 pulse=0;
 get hits(){return (this.bit&1)+(this.bit>>1)}
 get active(){return this.time>=openSeal&&this.time<finalRush}
 get side(){return this.time>=finalRush?0:this.time<reverseRush?1:-1}
 get lane(){return this.guard.distanceToSquared(right)<reach2?'right':this.guard.distanceToSquared(left)<reach2?'left':'center'}
 get target(){return !this.active?'off':this.side>0?'right':'left'}
 get burstAt(){return 7.28+.19*this.hits}
 get sinceBurst(){return this.time-this.burstAt}
 get recoil(){return this.struck<0?0:1-s(this.time-this.struck,.04,.56)}
 get struckSide(){return this.strikeSide}
 get closed(){return this.time>=firstRush&&this.sinceBurst<0}
 get broken(){return this.sinceBurst>=0&&this.sinceBurst<.4}
 get cleared(){return this.sinceBurst>1.02}
 get phase(){
  return this.time<openSeal?'cast':this.time<firstRush?'close':this.time<finalRush?'ward':
   this.sinceBurst<0?'force':this.cleared?'spent':'torn';
 }
 reset(){
  this.time=this.shift=this.bit=this.strikeSide=this.pulse=0;
  this.last=this.struck=-1;
  place(this.guard,0);this.flash.set(0,0,0);this.front.set(0,0,0);this.tip.set(0,0,0);
 }
 update(t:number,axis:number,mouth:Vector3){
  if(!(t>=0)||!Number.isFinite(t)){this.reset();return}
  if(t===this.last)return;
  if(t<this.time)this.reset();
  const dt=this.last<0?0:min(.08,t-this.last);
  this.time=this.last=t;
  if(t<openSeal)return;
  const aim=Number.isFinite(axis)&&this.active?sign(axis)*min(1,max(0,(abs(axis)-.075)/.47)):0;
  const step=dt*2.83;
  this.shift+=max(-step,min(step,aim-this.shift));
  place(this.guard,this.shift);
  const side=this.side,now=side>0?firstRush:side<0?reverseRush:finalRush;
  const p=side?(t-now)/period:(t-now)/(this.burstAt-now);
  const goal=side*(start+(end-start)*s(p,0,.80));
  place(this.front,goal);
  const hit=side>0?1:2;
  const bounce=side!==0&&(this.bit&hit)!==0;
  const course=side?bounce?1-s(t-this.struck,0,.42):s(p,0,.65):s(p,0,.95);
  this.tip.copy(mouth).lerp(bounce?this.flash:this.front,course);
  // The luminous tip itself meets the gate. The same frame, if drawn
  // twice during a camera change, must not apply another hit.
  this.tip.x-=1.15*sin(PI*course);this.tip.z+=.67*sin(PI*course);
  this.pulse=side?bounce?this.recoil:s(p,0,.112)*(1-s(p,.86,1)):1-s(this.sinceBurst,0,.33);
  const contact=side!==0&&!bounce&&p>.48&&p<.86&&aim*side>.42&&
   this.tip.distanceToSquared(this.guard)<reach2;
  if(contact&&dt>0){
   this.bit|=hit;this.struck=t;this.strikeSide=side;
   this.flash.copy(this.tip);
  }
 }
}

