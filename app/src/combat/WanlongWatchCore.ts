import {Vector3} from 'three';

type ReadonlyPoint={x:number;y:number;z:number};
type State='idle'|'placing'|'set'|'watching'|'verified';
const dist=(a:ReadonlyPoint,b:ReadonlyPoint)=>Math.hypot(a.x-b.x,a.y-b.y,a.z-b.z);
const smooth=(t:number)=>t*t*(3-2*t);

export class WanlongWatchCore {
 readonly sites:Vector3[];
 readonly aim:Vector3[];
 readonly anomaly=new Vector3();
 readonly monitored=[false,false];
 readonly stationed=[false,false];
 readonly events:string[]=[];
 state:State='idle';
 enabled=false;
 pulse=false;
 visibleInChannel=-1;
 selected=0;
 poweredSamples=0;
 inactiveSamples=0;
 private age=0;
 private cooldown=0;
 private readonly delta=new Vector3();
 constructor(readonly desk:Vector3){
  this.sites=[desk.clone().add(new Vector3(-2.85,0,-4.3)),desk.clone().add(new Vector3(3.35,0,-3.95))];
  this.aim=[new Vector3(-.60,0,-.8),new Vector3(.40,0,-.915)].map(d=>d.normalize());
  this.anomaly.copy(desk).add(new Vector3(-7.2,1.0,-9.3));
 }

 prepare(actor:ReadonlyPoint){
  if((this.state!=='idle'&&this.state!=='verified')||dist(actor,this.desk)>2.18)return false;
  this.state='placing';this.stationed.fill(false);this.monitored.fill(false);
  this.enabled=false;this.pulse=false;this.cooldown=0;this.age=0;
  this.poweredSamples=0;this.inactiveSamples=0;this.selected=0;this.visibleInChannel=-1;
  this.events.length=0;this.events.push('practice-framework-ready');
  return true;
 }
 place(actor:ReadonlyPoint){
  if(this.state!=='placing')return false;
  const i=this.sites.findIndex((p,i)=>!this.stationed[i]&&dist(actor,p)<1.33);
  if(i<0)return false;
  this.stationed[i]=true;this.events.push('bead-'+i+'-placed');
  if(this.stationed.every(Boolean)){this.state='set';this.events.push('beads-connected-to-array')}
  return true;
 }
 switchPower(actor:ReadonlyPoint){
  if(!['set','watching','verified'].includes(this.state)||dist(actor,this.desk)>2.36)return false;
  this.enabled=!this.enabled;
  this.events.push(this.enabled?'array-watching':'array-suspended');
  if(!this.enabled){this.visibleInChannel=-1;this.monitored.fill(false);}
  if(this.state!=='verified')this.state=this.enabled?'watching':'set';
  return true;
 }
 swapFeed(actor:ReadonlyPoint){
  if(!this.enabled||dist(actor,this.desk)>2.36)return false;
  this.selected=1-this.selected;
  this.events.push('feed-'+this.selected);return true;
 }
 confirm(actor:ReadonlyPoint){
  if(this.state!=='watching'||!this.enabled||this.visibleInChannel!==this.selected||!this.stationed.every(Boolean)||dist(actor,this.desk)>2.36||!this.pulse)return false;
  this.state='verified';this.events.push('live-anomaly-confirmed');return true;
 }
 tick(seconds:number){
  if(!Number.isFinite(seconds)||seconds<=0||this.state==='idle')return;
  const dt=Math.min(.12,seconds);this.age+=dt;this.cooldown+=dt;
  const loop=this.age%6.45,pass=easePath(loop);
  const lane=Math.floor(this.age/6.45)%2;
  this.anomaly.copy(this.desk).add(new Vector3(lane===0?-7.1+pass*1.78:7.34-pass*2.42,
    .84+.39*pass,lane===0?-9.21-pass*1.14:-9.95+pass*.73));
  this.pulse=loop>.72&&loop<4.8;
  if(this.cooldown>=.16){
   this.cooldown=0;
   this.visibleInChannel=-1;
   if(this.enabled){
     this.poweredSamples++;
     for(let i=0;i<2;i++){
      if(!this.stationed[i]||!this.pulse){this.monitored[i]=false;continue;}
      const offset=this.delta.copy(this.anomaly).sub(this.sites[i]);
      const spread=offset.length();
      this.monitored[i]=spread<9.1&&offset.normalize().dot(this.aim[i])>.79;
      if(i===this.selected&&this.monitored[i])this.visibleInChannel=i;
     }
   }else{
    this.inactiveSamples++;this.monitored.fill(false);
   }
  }
 }
}
function easePath(t:number){return smooth(Math.max(0,Math.min(1,(t-.25)/5.15)))}
