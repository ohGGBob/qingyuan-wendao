import {Vector3} from 'three';

type State='waiting'|'ready'|'taking-form'|'phoenix'|'wingbeat'|'space'|'returning'|'safe'|'struck'|'walked-out';
type P={x:number;y:number;z:number};
export type RiftGround=(x:number,z:number,guess:number)=>number;
export type RiftClear=(point:Readonly<Vector3>)=>boolean;
const sat=(n:number)=>Math.min(1,Math.max(0,n));
const ease=(a:number)=>a*a*(3-2*a);
const distance=(a:P,b:P)=>Math.hypot(a.x-b.x,a.y-b.y,a.z-b.z);
export class PhoenixRiftCore {
 readonly launch=new Vector3();
 readonly land=new Vector3();
 readonly birdAt=new Vector3();
 readonly strikePoint=new Vector3();
 readonly leftPalm=new Vector3();
 readonly rightPalm=new Vector3();
 readonly exits:Vector3[];
 readonly events:string[]=[];
 state:State='waiting';
 essence=76;
 changed=0;
 airborneRift=0;
 hidden=false;
 assault=false;
 impact=false;
 avoidedByRift=false;
 damageContact=0;
 pathDistance=0;
 protectedHop=false;
 private phaseAge=0;
 private attackAge=0;
 private readonly markV=new Vector3();
 private grounding:RiftGround;
 private clear:RiftClear;
 constructor(readonly mark:Vector3,ground:RiftGround=(_x,_z,y)=>y,clear:RiftClear=()=>true){
  this.grounding=ground;this.clear=clear;
  const exits=[[-2.25,-7.5],[2.25,-7.5]];
  this.exits=exits.map(([a,b])=>this.floor(mark.clone().add(new Vector3(a,0,b))));
  this.strikePoint.copy(mark);
 }
 begin(actor:P){
  if(!['waiting','safe','struck','walked-out'].includes(this.state)||distance(actor,this.mark)>2.55)return false;
  this.state='ready';this.phaseAge=0;this.attackAge=0;
  this.essence=76;this.changed=0;this.airborneRift=0;this.hidden=false;this.assault=false;this.impact=false;
  this.avoidedByRift=false;this.protectedHop=false;this.damageContact=0;this.pathDistance=0;this.events.length=0;
  this.events.push('rift-drill-ready');return true;
 }
 transform(actor:P,grounded:boolean){
  if(this.state!=='ready'||!grounded||distance(actor,this.mark)>2.3||this.essence<28)return false;
  this.state='taking-form';this.phaseAge=0;this.markV.set(actor.x,actor.y,actor.z);this.events.push('roll-into-phoenix');return true;
 }
 threat(){
  if(this.assault||this.state!=='phoenix'&&this.state!=='ready')return false;
  this.assault=true;this.attackAge=0;this.events.push('phantom-palms-approach');return true;
 }
 wingbeat(actor:P,yaw:number){
  if(this.state!=='phoenix'||!this.assault||this.impact||this.essence<17||!Number.isFinite(yaw))return false;
  const forward=new Vector3(Math.sin(yaw),0,-Math.cos(yaw));
  this.launch.set(actor.x,actor.y,actor.z);
  let best=-1,chosen:Vector3|undefined;
  for(const p of this.exits){
   const dir=p.clone().sub(this.launch).setY(0).normalize(),score=dir.dot(forward);
   if(score>best&&this.clear(p)){best=score;chosen=p;}
  }
  if(!chosen||best<.75)return false;
  this.land.copy(chosen);
  this.pathDistance=distance(this.land,this.launch);
  this.state='wingbeat';this.phaseAge=0;this.essence-=17;this.events.push('wings-fold-space');return true;
 }
 tick(dt:number,actor:P,grounded:boolean,speed:number,commit:(dest:Vector3)=>boolean){
  if(!Number.isFinite(dt)||dt<=0)return;
  dt=Math.min(.104,dt);this.phaseAge+=dt;
  if(this.assault&&!this.impact){
   this.attackAge+=dt;
   const a=ease(sat(this.attackAge/1.19));
   this.leftPalm.copy(this.strikePoint).add(new Vector3(-3.7*(1-a)-.38,2.28*(1-a)+.79,1.5*(1-a)));
   this.rightPalm.copy(this.strikePoint).add(new Vector3(3.7*(1-a)+.38,2.28*(1-a)+.79,1.5*(1-a)));
   if(this.attackAge>=1.19){
    this.impact=true;this.events.push('palms-strike-old-place');
    const close=distance(actor,this.strikePoint)<1.64;
    if(this.hidden||this.state==='returning'||this.state==='safe'){
      this.avoidedByRift=true;this.events.push('old-place-empty-from-rift');
    }else if(close){
      this.damageContact++;this.state='struck';this.changed=0;
      this.events.push('palm-touched-before-rift');
    }else{
      this.state='walked-out';this.changed=0;this.events.push('walked-out-not-rift');
    }
   }
  }
  if(this.state==='taking-form'){
    if(speed>2.45||!grounded||distance(actor,this.markV)>.59){
      this.state='ready';this.changed=0;this.events.push('roll-cancelled');return;
    }
    this.changed=ease(sat(this.phaseAge/.62));
    if(this.changed===1){this.state='phoenix';this.phaseAge=0;this.essence-=28;this.events.push('five-color-phoenix');}
  }else if(this.state==='wingbeat'){
    this.airborneRift=ease(sat(this.phaseAge/.23));
    if(this.airborneRift===1){this.state='space';this.hidden=true;this.phaseAge=0;this.events.push('vanished-after-flap')}
  }else if(this.state==='space'){
    if(this.phaseAge>=.31){
      if(!this.clear(this.land)||!commit(this.land)){
        this.hidden=false;this.changed=0;this.state='struck';
        this.avoidedByRift=false;this.events.push('landing-no-longer-clear');return;
      }
      this.hidden=false;this.changed=1;this.state='returning';this.phaseAge=0;
      this.protectedHop=true;
      this.events.push('emerged-at-clear-exit');
    }
  }else if(this.state==='returning'){
    this.changed=1-ease(sat(this.phaseAge/.47));
    if(this.changed===0){this.state='safe';this.events.push('human-restored-further-weakened')}
  }
  this.birdAt.set(actor.x,actor.y+.82+this.airborneRift*.45,actor.z);
 }
 private floor(v:Vector3){
  const y=this.grounding(v.x,v.z,v.y+3.2);
  if(Number.isFinite(y))v.y=y;
  return v;
 }
}
