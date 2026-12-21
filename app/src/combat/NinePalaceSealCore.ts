import { Vector3 } from 'three';

export const NINE_PALACE_PAPERS=108;
type State='idle'|'orbit'|'flying'|'array'|'hall'|'descent'|'confining'|'escaped';
type Point={x:number;y:number;z:number};
const sat=(n:number)=>Math.min(1,Math.max(n,0));
const smooth=(t:number)=>t*t*(3-2*t);
const dist=(a:Point,b:Point)=>Math.hypot(a.x-b.x,a.y-b.y,a.z-b.z);

export class NinePalaceSealCore {
 readonly papers=Array.from({length:NINE_PALACE_PAPERS},()=>new Vector3());
 readonly departures=Array.from({length:NINE_PALACE_PAPERS},()=>new Vector3());
 readonly positions:Vector3[];
 readonly beast=new Vector3();
 readonly palace=new Vector3();
 readonly actorMark=new Vector3();
 readonly events:string[]=[];
 state:State='idle';
 settled=0;
 cloud=0;
 silverArc=0;
 spent=false;
 timeGained=false;
 untouched=true;
 private step=0;
 private clock=0;

 constructor(readonly focus:Vector3,readonly mark:Vector3){
  this.positions=this.papers.map((_,i)=>{
    const group=Math.floor(i/12), k=i%12, ang=k/12*Math.PI*2+group*.29;
    const x=(group%3-1)*1.69,z=(Math.floor(group/3)-1)*1.69;
    return new Vector3(focus.x+x+.57*Math.cos(ang),focus.y+5.9+.18*Math.sin(ang*2),focus.z+z+.57*Math.sin(ang))
  });
  this.palace.copy(focus);this.palace.y+=5.74;
  this.beast.copy(focus);this.beast.y+=1.24;
 }

 release(actor:Point){
  if((this.state!=='idle'&&this.state!=='escaped')||dist(actor,this.mark)>3.15)return false;
  this.actorMark.set(actor.x,actor.y,actor.z);
  this.spent=false;this.settled=0;this.cloud=1;this.silverArc=0;this.timeGained=false;this.untouched=true;
  this.step=0;this.clock=0;this.state='orbit';this.events.length=0;this.events.push('108-released');
  this.arrangeNearSleeves();
  this.palace.copy(this.focus);this.palace.y+=5.74;
  this.beast.copy(this.focus);this.beast.y+=1.24;
  return true;
 }

 dispatch(actor:Point,yaw:number){
  if(this.state!=='orbit'||this.step<.42||dist(actor,this.mark)>3.9||!Number.isFinite(yaw))return false;
  const dx=this.focus.x-actor.x,dz=this.focus.z-actor.z,d=Math.hypot(dx,dz);
  if(d>11.8||d<.9||(dx*Math.sin(yaw)-dz*Math.cos(yaw))/d<.70)return false;
  this.departures.forEach((p,i)=>p.copy(this.papers[i]));
  this.state='flying';this.step=0;this.events.push('through-silver-light');return true;
 }

 activate(actor:Point){
  if(this.state!=='array'||this.settled!==NINE_PALACE_PAPERS||this.spent||dist(actor,this.mark)>3.9)return false;
  this.state='hall';this.spent=true;this.step=0;this.events.push('papers-consumed-palace-projected');return true;
 }

 lower(actor:Point){
  if(this.state!=='hall'||this.step<.36||dist(actor,this.mark)>4.1)return false;
  this.state='descent';this.step=0;this.events.push('lowering');return true;
 }

 tick(dt:number,actor:Point){
  if(!Number.isFinite(dt)||dt<=0)return;
  dt=Math.min(.12,dt);this.step+=dt;this.clock+=dt;
  if(this.state==='orbit')this.arrangeNearSleeves();
  if(this.state==='flying'){
    this.settled=0;
    for(let i=0;i<NINE_PALACE_PAPERS;i++){
      const u=sat((this.step-(i%12)*.027-Math.floor(i/12)*.025)/.78);
      const p=this.papers[i].lerpVectors(this.departures[i],this.positions[i],smooth(u));
      p.y+=1.7*Math.sin(Math.PI*u);p.x+=.45*Math.sin(Math.PI*u)*(i%2===0?1:-1);
      if(p.distanceTo(this.positions[i])<.044)this.settled++;
    }
    if(this.settled===NINE_PALACE_PAPERS){this.state='array';this.step=0;this.events.push('108-over-cloud')}
  }else if(this.state==='descent'){
    this.palace.y=this.focus.y+5.74-4.82*smooth(sat(this.step/1.34));
    if(this.step>.30){
      this.silverArc=sat((this.step-.30)/.37);
      this.cloud=1-smooth(sat((this.step-.32)/.51));
      if(this.cloud===0&&!this.events.includes('beast-cleared-thundercloud'))this.events.push('beast-cleared-thundercloud');
    }
    const offset=Math.min(1.77,.8*this.step);
    this.beast.set(this.focus.x+offset,this.focus.y+1.24,this.focus.z+.3*Math.sin(this.clock*3));
    const lateral=Math.hypot(this.beast.x-this.palace.x,this.beast.z-this.palace.z);
    // Confinement starts at the actual descending base, not merely when lower is called.
    if(this.palace.y<=this.beast.y+.27&&lateral<3.9){
      this.state='confining';this.step=0;this.events.push('hall-reached-beast');
      this.palace.y=this.focus.y+.94;
    }
  }else if(this.state==='confining'){
    const lateral=2.30+.47*Math.sin(this.clock*6.5);
    this.beast.set(this.focus.x+lateral,this.focus.y+1.21+.05*Math.cos(this.clock*8),this.focus.z+1.07*Math.sin(this.clock*3.31));
    this.silverArc=.55+.29*Math.sin(this.clock*11);
    if(!this.timeGained && dist(actor,this.focus)>=10.6 && dist(actor,this.mark)>3.0){
      this.timeGained=true;this.events.push('stepped-away-during-confinement');
    }
    if(this.step>=4.4){
      this.state='escaped';this.step=0;this.events.push('beast-got-free');this.silverArc=1;
    }
  }else if(this.state==='escaped'){
    this.beast.x+=dt*3.13;this.beast.y+=dt*.39;this.silverArc=sat(1-this.step*.65);
  }
 }
 private arrangeNearSleeves(){
  for(let i=0;i<NINE_PALACE_PAPERS;i++){
   const row=Math.floor(i/36),a=i%36*Math.PI/18+this.clock*(row%2?1.1:-1.1);
   const r=.51+row*.33+.16*Math.sin(this.clock*3+i*.51);
   this.papers[i].set(this.actorMark.x+r*Math.cos(a),this.actorMark.y+.88+row*.42+.24*Math.sin(a*2),this.actorMark.z+r*Math.sin(a));
  }
 }
}
