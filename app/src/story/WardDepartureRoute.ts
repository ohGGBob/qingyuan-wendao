import {Vector3} from 'three'
/** First arc of Ch.119: time to confer, down the stairs, out the real main
 * gate. No evidence from a portal click, guessed quest flag or camera cut.
 * The outside street/inn transition remains a separate world boundary. */
export const wardDepartureSource='https://www.webnovel.com/book/22305390000123802/95801075208894587'
export const departurePitch=Object.freeze([
 {speaker:'韩立',text:'另一条路，两家对头，你们只可选一家。我只替墨府出手一次，除去那家的首脑。若两家同时出事，太引人注目。两条之外，不会再让。'},
 {speaker:'严氏',text:'此事牵连太大，可否让我们姐妹先商量，再回你的话？'},
 {speaker:'韩立',text:'可以。明早以前给我答复，今日我不留在府里。'},
])
type Feet={position:Vector3;mode:string}
type Phase='locked'|'hall'|'stairs'|'yard'|'gate'|'outside'
type Touch='hallDoor'|'stairTop'|'landing'|'stairFoot'|'yard'|'gateApproach'|'walkedOut'
type Layout={hallDoor:Vector3;stairTop:Vector3;landing:Vector3;stairFoot:Vector3;yard:Vector3;gateCenter:Vector3}
const finite=(v:Vector3)=>v&&Number.isFinite(v.x+v.y+v.z)
const sq=(a:Vector3,b:Vector3)=>a.distanceToSquared(b)
const dist=(p:Vector3,a:Vector3,b:Vector3)=>{
 const x=b.x-a.x,z=b.z-a.z,d=x*x+z*z;
 const u=Math.max(0,Math.min(1,((p.x-a.x)*x+(p.z-a.z)*z)/(d||1)));
 return Math.hypot(p.x-a.x-u*x,p.z-a.z-u*z);
};
export class WardDepartureRoute{
 phase:Phase='locked';
 readonly touches:Touch[]=[];
 private readonly prev=new Vector3();
 private live=false;
 private travel=0;
 private stairMeters=0;
 private gateMeters=0;
 private gateStart:number|null=null;
 private readonly metersPerSecond=11.8;
 constructor(readonly layout:Layout){
  for(const p of Object.values(layout))if(!finite(p))throw new RangeError('Every doorway position must be real');
  const {stairTop,landing,stairFoot,gateCenter,yard}=layout;
  if(stairTop.y-landing.y<.8||landing.y-stairFoot.y<.8||gateCenter.z-yard.z<10)throw new RangeError('Invalid garden route');
 }
 get walked(){return this.travel}
 get actualStairs(){return this.stairMeters}
 get actualGate(){return this.gateMeters}
 get completed(){return this.phase==='outside'}
 get objective(){
  switch(this.touches.at(-1)){
   case 'hallDoor': return this.layout.stairTop;
   case 'stairTop': return this.layout.landing;
   case 'landing': return this.layout.stairFoot;
   case 'stairFoot': return this.layout.yard;
   case 'yard': return this.layout.gateCenter;
   case 'gateApproach': return this.layout.gateCenter.clone().add(new Vector3(0,0,1));
   default:return this.layout.hallDoor;
  }
 }
 begin(p:Feet,receipt:{heardWardTerms?:true;declaredSecondRoute?:true;agreedGiveOneDay?:true}){
  if(this.phase!=='locked'||receipt.heardWardTerms!==true||receipt.declaredSecondRoute!==true||receipt.agreedGiveOneDay!==true||
     !finite(p.position)||p.mode!=='ground'||sq(p.position,this.layout.hallDoor)>4.5**2)return false;
  this.prev.copy(p.position);this.phase='hall';this.live=true;return true;
 }
 private mark(touch:Touch){this.touches.push(touch);}
 /** A fresh sample after a focus loss cannot make the doorway crossing. */
 disarm(){this.live=false;if(this.phase==='gate'){this.gateMeters=0;this.gateStart=null;}}
 advance(dt:number,p:Feet,gates:{doorReady:boolean;noObstruction:boolean;focused:boolean}){
  if(this.phase==='locked'||this.phase==='outside'||!Number.isFinite(dt)||dt<=0||!finite(p.position))return false;
  if(!gates.focused||p.mode!=='ground'||dt>.19){this.disarm();return false;}
  if(!this.live){this.prev.copy(p.position);this.live=true;return false;}
  const old=this.prev;
  const now=p.position;
  const ds=Math.hypot(now.x-old.x,now.z-old.z);
  const dy=Math.abs(now.y-old.y);
  const acceptable=ds<=this.metersPerSecond*dt+.046&&dy<=Math.max(.197,8.4*dt+.051);
  if(!acceptable){this.disarm();return false;}
  this.travel+=ds;
  const last=this.touches.at(-1),l=this.layout;
  let success=false;
  if(!last){
   if(sq(now,l.hallDoor)<=.91**2){this.mark('hallDoor');success=true;}
  }else if(last==='hallDoor'&&sq(now,l.stairTop)<=1.11**2){
   this.mark('stairTop');this.phase='stairs';success=true;
  }else if(this.phase==='stairs'){
   const activeSegment=last==='stairTop'?[l.stairTop,l.landing]:[l.landing,l.stairFoot];
   if(dist(now,activeSegment[0],activeSegment[1])<1.31)this.stairMeters+=ds;
   if(last==='stairTop'&&this.stairMeters>3.0&&sq(now,l.landing)<.91**2){
    this.mark('landing');success=true;
   }else if(last==='landing'&&this.stairMeters>8.2&&sq(now,l.stairFoot)<1.06**2){
    this.mark('stairFoot');this.phase='yard';success=true;
   }
  }else if(last==='stairFoot'&&sq(now,l.yard)<2.05**2){
   this.mark('yard');success=true;
  }else if(last==='yard'&&this.travel>25&&Math.abs(now.x-l.gateCenter.x)<1.15&&now.z>l.gateCenter.z-1.94&&now.z<l.gateCenter.z-.41&&Math.abs(now.y-l.gateCenter.y)<.25){
   this.mark('gateApproach');this.phase='gate';this.gateStart=now.z;success=true;
  }else if(last==='gateApproach'){
   const corridor=Math.abs(now.x-l.gateCenter.x)<1.20&&Math.abs(old.x-l.gateCenter.x)<1.20&&Math.abs(now.y-l.gateCenter.y)<.25;
   if(!corridor||now.z<l.gateCenter.z-2.22){this.gateStart=null;this.gateMeters=0;}
   else{
    if(now.z<=l.gateCenter.z-.63)this.gateStart=this.gateStart===null?now.z:Math.min(now.z,this.gateStart);
    if(!gates.doorReady||!gates.noObstruction){
     this.gateMeters=0;
     if(now.z>l.gateCenter.z-.20)this.gateStart=null;
    }else this.gateMeters=this.gateStart===null?0:Math.max(0,now.z-this.gateStart);
   }
   if(this.gateMeters>1.03&&now.z>=l.gateCenter.z+.38&&old.z<l.gateCenter.z+.45&&ds>1e-5){
    this.mark('walkedOut');this.phase='outside';success=true;
   }
  }
  old.copy(now);
  return success;
 }
}
