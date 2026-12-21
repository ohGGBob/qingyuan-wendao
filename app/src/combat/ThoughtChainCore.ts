import {Vector3} from 'three';
type Phase='idle'|'confrontation'|'silver-held'|'black-melt'|'finished'|'escaped';
type Point={x:number;y:number;z:number};
const clamp=(v:number)=>Math.max(0,Math.min(1,v));
const length=(a:Point,b:Point)=>Math.hypot(a.x-b.x,a.y-b.y,a.z-b.z);

/** Part of the Ch.2242 encounter. The player cannot release the adjudicating bolt. */
export class ThoughtChainCore{
 readonly body=new Vector3();
 readonly heads=[0,0,0];
 readonly boltPoint=new Vector3();
 readonly events:string[]=[];
 phase:Phase='idle';
 tension=0;
 black=0;
 cast=false;
 contact=false;
 tightened=false;
 caught=false;
 bolt=0;
 hostility=0;
 clock=0;
 private boundAt=0;
 private travel=0;
 constructor(readonly mark:Vector3,readonly opponent:Vector3){this.body.copy(opponent);this.resetBolt()}
 begin(actor:Point){
  if(length(actor,this.mark)>2.15||!['idle','finished','escaped'].includes(this.phase))return false;
  this.phase='confrontation';this.clock=0;this.black=0;this.cast=false;this.contact=false;this.tightened=false;this.caught=false;this.bolt=0;this.hostility=0;this.tension=0;this.boundAt=0;this.travel=0;
  this.body.copy(this.opponent);this.resetBolt();this.heads.fill(0);this.heads[0]=1;this.events.length=0;this.events.push('he-kang-preparing-independent-thunder');return true;
 }
 bind(actor:Point,yaw:number){
  const dx=this.body.x-actor.x,dz=this.body.z-actor.z,len=Math.hypot(dx,dz);
  if(this.phase!=='confrontation'||this.cast||this.clock<.25||this.clock>1.8||len<2.4||len>11||
     (Math.sin(yaw)*dx-Math.cos(yaw)*dz)<len*.74||length(this.mark,actor)>2.4)return false;
  this.cast=true;this.travel=0;this.events.push('immaterial-chain-extended');return true;
 }
 tighten(actor:Point){
  if(!this.contact||this.phase!=='silver-held'||this.tightened||length(actor,this.mark)>1.9)return false;
  this.tightened=true;this.tension=Math.min(.95,this.tension+.44);this.events.push('six-hands-cinch-immaterial-links');return true;
 }
 tick(dt:number,actor:Point){
  if(!Number.isFinite(dt)||dt<=0)return;
  let left=Math.min(dt,.12);
  while(left>1e-8){const h=Math.min(left,1/120);left-=h;this.step(h,actor)}
 }
 private step(h:number,actor:Point){
  if(this.phase==='idle'||this.phase==='escaped'||this.phase==='finished')return;
  this.clock+=h;
  const d=length(actor,this.mark);
  if(this.phase==='confrontation'&&this.cast){
   this.travel+=h;
   if(this.travel>.31){
    if(d>2.65){this.escape('bind-fails-outside-practice-range');return}
    this.phase='silver-held';this.tension=.60;this.contact=true;this.boundAt=this.clock;this.events.push('silver-links-really-tight-around-body');
   }
  }
  if(this.phase==='silver-held'){
   const duration=this.clock-this.boundAt;
   this.hostility=clamp((duration-.38)/.53);
   this.heads[1]=clamp((duration-.47)/.55);this.heads[2]=clamp((duration-.54)/.55);
   this.tension-=h*(.12+.33*this.hostility+Math.max(0,d-1.18)*.38);
   if(this.hostility>.86){
    this.phase='black-melt';this.events.push('black-flame-melts-silver-chain');
   }
  }else if(this.phase==='black-melt'){
   this.black=Math.min(1,this.black+h*1.63);
   this.tension-=h*(.27+.83*this.black+Math.max(0,d-1.0)*.39);
  }
  if(this.contact){this.body.x=this.opponent.x+.26*(1-this.tension)*Math.sin(this.clock*20);this.body.z=this.opponent.z+.16*Math.sin(this.clock*16)}
  if(this.contact&&this.tension<=0){this.escape('chain-fails-before-celestial-strike');return}
  if(!this.contact&&this.clock>2.16){this.escape('no-binding-at-ally-window');return}
  if(this.clock>1.98){
   if(this.bolt===0)this.events.push('he-kang-not-player-starts-five-color-thunder');
   this.bolt=clamp((this.clock-1.98)/.26);
   this.boltPoint.y=this.opponent.y+2.12+28*(1-this.bolt);
   if(this.bolt>=1&&this.contact){
    // A practice target on its bind point intersects the falling partner effect,
    // not damage from the chain; story after contact isn't simulated.
    const xz=Math.hypot(this.body.x-this.opponent.x,this.body.z-this.opponent.z);
    if(xz>.75||Math.abs((this.body.y+2.12)-this.boltPoint.y)>.15){this.escape('bolt-misses-displaced-target');return}
    this.phase='finished';this.caught=true;this.events.push('partner-bolt-real-intersection-stop-excerpt');
   }
  }
 }
 private resetBolt(){this.boltPoint.copy(this.opponent);this.boltPoint.y+=30.12}
 private escape(e:string){this.phase='escaped';this.tension=0;this.contact=false;this.events.push(e);this.body.x+=1.43}
}
