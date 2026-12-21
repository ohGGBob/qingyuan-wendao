import * as T from 'three';
import {makeHuanglongLe} from './HuanglongLeArt';
import type {HuanglongField} from '../world/HuanglongField';
import type {SiegeMistCue} from '../world/HuanglongSiegeVista';
import {BREACH_X,BREACH_Z,BREACH_RADIUS} from '../world/HuanglongBreach';
import {breachView} from './HuanglongBreachView';
import {emptyBreach,isBreachStage,type BreachProof} from './HuanglongBreachRules';
import {HuanglongFormationProps,VOLLEY_CASTER} from './HuanglongFormationProps';
import {HuanglongVolleyFx,type HuanglongVolleyMode} from './HuanglongVolleyFx';
import {HuanglongBreachMuster} from './HuanglongBreachMuster';
import {poseSiegeFlameSeal} from './HuanglongFlameSeal';
import {makeSupportingRole,poseSupportingRole} from './NascentWitnesses';
import type {HuanglongFrame} from './HuanglongRules';

const v=(x=0,y=0,z=0)=>new T.Vector3(x,y,z);
const {smootherstep:s}=T.MathUtils;
const finite=(p:T.Vector3)=>Number.isFinite(p.x+p.y+p.z);
// These supporting rigs face local +Z.
const who=(from:T.Vector3,to:T.Vector3)=>Math.atan2(to.x-from.x,to.z-from.z);
type Counter={stage:string;page:number;elapsed:number;clock:number};
function pattern(q:Counter):HuanglongVolleyMode{
 if(q.stage==='siegeOmen')return 'horizon';
 if(q.stage!=='siegeVolley')return 'off';
 return q.page===0?'formation':q.page===1?'link':q.page===2?'launch':'aftermath';
}
const prefix=(length:number)=>Number.isSafeInteger(length)&&length>=0&&length<=6?(1<<length)-1:0;
const ZERO=Object.freeze(emptyBreach());

export class HuanglongBreach {
 readonly root=new T.Group();
 private readonly form:HuanglongFormationProps;
 private readonly fx:HuanglongVolleyFx;
 private readonly muster:HuanglongBreachMuster;
 private readonly ku:ReturnType<typeof makeSupportingRole>;
 private readonly le:ReturnType<typeof makeSupportingRole>;
 private readonly wen:ReturnType<typeof makeSupportingRole>;
 private readonly material=new T.MeshStandardMaterial({vertexColors:true,roughness:.78,
  emissive:0x291118,emissiveIntensity:.41});
 private readonly from=v();
 private readonly projection=v();
 private readonly rearLu=v(NaN,NaN,NaN);
 private readonly rearMa=v(NaN,NaN,NaN);
 private readonly sample=v();
 private readonly targets:T.Vector3[];
 private readonly radii=Array(6).fill(0) as [number,number,number,number,number,number];
 private readonly reachedAt=[-1,-1,-1,-1,-1,-1];
 private readonly frame:HuanglongFrame={caught:false,struck:false,sealed:false,breach:ZERO};
 private visible={stage:'',page:-1,clock:-9,ball:0,holes:0,people:0};
 private reached=0;
 private pillars=0;
 private dead=false;
 constructor(private readonly field:HuanglongField,private readonly reduced:boolean,private readonly compact:boolean){
  this.root.name='火灵术大阵 · 第一轮六击';
  field.root.add(this.root);this.root.visible=false;
  this.fx=new HuanglongVolleyFx(this.root,reduced,compact);
  this.form=new HuanglongFormationProps(this.root,reduced,compact);
  this.muster=new HuanglongBreachMuster(this.root,reduced,compact);
  this.targets=BREACH_Z.map(z=>v(BREACH_X,field.terrain(BREACH_X,z)+.028,z));
  const actor=(n:string,coat:number,cloth:number,trim:number,hair:number,skin:number,isLong=false,old=false)=>{
   const a=makeSupportingRole(n,{coat,cloth,trim,hair,skin},this.material,isLong,old,this.compact?20:30);
   this.root.add(a.root);a.root.visible=false;return a;
  };
  this.ku=actor('窟耀 · 火灵阵',0xa84323,0x742c22,0xdda248,0x352926,0xb98768);
  this.le=makeHuanglongLe('乐上师 · 绿衫女子',this.material,compact);
  this.root.add(this.le.root);this.le.root.visible=false;
  this.wen=actor('温上师 · 高瘦法士',0x555168,0x302c45,0xd6a77a,0x5b382d,0x9f7c6e,false,true);
  this.wen.root.scale.set(.80,1.17,.91);
 }
 private stand(q:Counter,lighting:boolean){
  for(const who of [this.ku,this.le,this.wen])who.root.visible=lighting;
  if(!lighting)return;
  const t=q.elapsed,w=pattern(q)==='link'?.84+.16*s(t,0,1.10):pattern(q)==='launch'?1-.16*s(t,0,1.60):.72;
  this.ku.root.position.copy(VOLLEY_CASTER);
  this.le.root.position.set(4.73,48.11,-62.85);
  this.wen.root.position.set(5.49,48.12,-63.52);
  const gaze=who(this.ku.root.position,v(-7,52,-54));
  poseSupportingRole(this.ku,gaze,-.16,.27*w,.89,.04,q.clock);
  poseSiegeFlameSeal(this.ku,w,q.clock);
  poseSupportingRole(this.le,who(this.le.root.position,VOLLEY_CASTER),-.12,.13,0,.042,q.clock);
  poseSupportingRole(this.wen,who(this.wen.root.position,VOLLEY_CASTER),-.23,.05,0,.11,q.clock+.173);
 }
 update(q:Counter,holdMist:(cue:SiegeMistCue)=>boolean,rear:boolean,eyes?:readonly [T.Vector3,T.Vector3]){
  this.frame.breach=ZERO;this.frame.sealed=false;
  const mode=pattern(q);
  if(this.dead||mode==='off'||!Number.isFinite(q.clock+q.elapsed)||q.elapsed<0){
   this.hide(q.clock);return this.frame;
  }
  if(mode==='horizon'||mode==='formation'){this.reached=this.pillars=0;this.reachedAt.fill(-1)}
  this.root.visible=true;
  this.rearLu.copy(eyes?.[0]??this.sample.set(NaN,NaN,NaN));
  this.rearMa.copy(eyes?.[1]??this.sample.set(NaN,NaN,NaN));
  const inside=mode==='formation'||mode==='link'||mode==='launch';
  const rearAge=q.stage==='siegeOmen'&&q.page?2.20+q.elapsed:q.elapsed;
  const fxAge=mode==='horizon'?rearAge:q.elapsed;
  this.stand(q,inside);
  this.muster.update(inside,q.elapsed+(mode==='launch'?2.5:0),q.clock);
  this.form.update(mode==='formation'?'prepare':mode==='link'?'feed':mode==='launch'?'release':'off',q.elapsed,q.clock);
  const counts=this.fx.update({mode,age:fxAge,clock:q.clock,banners:this.form.anchors});
  let holes=0, flags=0;
  for(let i=0;i<6;i++){
   const m=1<<i;
   if(this.form.root.visible&&finite(this.form.anchors[i]))flags|=m;
   const hit=this.fx.impact(i,this.sample);
   // All six use the actual authored x/z and actual terrain. The size of
   // a visual cutout is never proof that a sphere struck.
   if((mode==='launch'||mode==='aftermath')&&finite(hit)&&hit.distanceToSquared(this.targets[i])<.0018){
    if(!(this.reached&m))this.reachedAt[i]=q.clock;
    this.reached|=m;
    this.trackPillar(i);
   }
   const wait=this.reachedAt[i]>=0?q.clock-this.reachedAt[i]:-1;
   this.radii[i]=(this.reached&m)?BREACH_RADIUS*s(wait,.055,.60):0;
   if(mode==='aftermath'&&this.radii[i]>=BREACH_RADIUS-.007)holes|=m;
  }
  const sealed=holdMist(mode==='horizon'?{view:'rear',age:q.elapsed,subject:v(.10,43.19,22.04),subjectRadius:2.52}:
   {view:'breach',age:q.elapsed,breaches:this.radii});
  if(!sealed){this.hide(q.clock);return this.frame}
  const visible=this.visible.stage===q.stage&&this.visible.page===q.page&&q.clock-this.visible.clock<.081;
  const p:BreachProof={stage:q.stage,page:q.page,clock:q.clock,elapsed:q.elapsed,sealed,rear,rearSeen:visible&&this.visible.people===2,
   omen:mode==='horizon'&&visible&&this.visible.ball>=6,formed:counts.formed,casters:this.muster.visibleSquads,
   sixFlags:flags,python:this.form.root.visible,linked:prefix(counts.lit),departed:prefix(counts.launched),
   reached:this.reached,pillars:this.pillars,holes,overhead:visible?this.visible.holes:0};
  this.frame.breach=p;this.frame.sealed=sealed;
  return this.frame;
 }
 private trackPillar(i:number){
  // Ignore the absent first frame and every culled/faded pillar.
  const pillar=this.fx.pillar(i,this.from);
  if(pillar&&finite(pillar)&&pillar.y>this.targets[i].y+1.7&&
   Math.hypot(pillar.x-this.targets[i].x,pillar.z-this.targets[i].z)<.22)this.pillars|=1<<i;
 }
 sampleCamera(q:Counter,camera:T.Camera){
  if(this.dead||!this.root.visible||!isBreachStage(q.stage))return;
  const F=this.visible;
  camera.updateMatrixWorld();
  F.stage=q.stage;F.page=q.page;F.clock=q.clock;F.ball=0;F.holes=0;F.people=0;
  const point=(at:T.Vector3,maxX:number,maxY:number)=>{
   if(!finite(at))return false;
   this.projection.copy(at).project(camera);
   return Math.abs(this.projection.x)<maxX&&Math.abs(this.projection.y)<maxY&&Math.abs(this.projection.z)<1;
  };
  if(q.stage==='siegeOmen'){
   if(!q.page){
    for(let i=0;i<24;i++)if(point(this.fx.center(i,this.sample),.985,.985))F.ball++;
   }else{
    if(point(this.rearLu,.91,.86))F.people++;
    if(point(this.rearMa,.91,.86))F.people++;
   }
  }else if(q.page===3){
   for(let i=0;i<6;i++){
    const centre=this.targets[i],r=this.radii[i];
    if(r<BREACH_RADIUS-.007||!point(centre,.95,.90))continue;
    let ends=true;
    for(let j=0;j<8;j++){
     const x=centre.x+r*Math.cos(j*Math.PI/4),z=centre.z+r*Math.sin(j*Math.PI/4);
     ends&&=point(this.sample.set(x,this.field.terrain(x,z)+.035,z),.985,.965);
    }
    if(ends)F.holes|=1<<i;
   }
  }
 }
 view(q:Counter,aspect:number){return breachView(q,aspect,this.reduced)}
 hide(clock:number){
  if(this.dead)return;
  this.root.visible=false;this.fx.update({mode:'off',age:-1,clock});this.form.update('off',-1,clock);
  this.muster.update(false,-1,clock);this.visible.stage='';this.radii.fill(0);
  this.frame.breach=ZERO;this.frame.sealed=false;
 }
 dispose(){
  if(this.dead)return;
  this.fx.dispose();this.form.dispose();this.muster.dispose();
  const ds=new Set<T.BufferGeometry>();
  for(const a of [this.ku,this.le,this.wen])a.root.traverse(node=>{if(node instanceof T.Mesh)ds.add(node.geometry)});
  ds.forEach(x=>x.dispose());this.material.dispose();
  this.root.removeFromParent();this.dead=true;
 }
}
