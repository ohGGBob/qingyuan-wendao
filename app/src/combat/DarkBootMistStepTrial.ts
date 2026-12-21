import {
 AdditiveBlending,BoxGeometry,BufferGeometry,CylinderGeometry,DoubleSide,Float32BufferAttribute,Group,
 LineBasicMaterial,LineSegments,Mesh,MeshBasicMaterial,MeshStandardMaterial,RingGeometry,SphereGeometry,Vector3,
} from 'three';
import type {Collider,Player} from '../types';
import {DarkBootMistStepCore} from './DarkBootMistStepCore';
const V=(x=0,y=0,z=0)=>new Vector3(x,y,z);
type Field={ground(x:number,z:number,y:number):number;colliders:Collider[];waterLevel?:number};
const gl=(c:number,n:number)=>new MeshBasicMaterial({color:c,opacity:n,transparent:true,depthWrite:false,side:DoubleSide,blending:AdditiveBlending});
const shadowHead=new SphereGeometry(1,9,7);
const shadowCloth=new CylinderGeometry(.28,.38,.74,8);
const shadowLimb=new CylinderGeometry(.071,.088,.50,7);
type Residue=Group&{shade:MeshBasicMaterial;arms:Group[];legs:Group[]};
function afterimage(i:number):Residue{
 const root=Object.assign(new Group(),{shade:gl(0x8df7de,.24-.035*i),arms:[] as Group[],legs:[] as Group[]});
 const make=(parent:Group,g:SphereGeometry|CylinderGeometry,x:number,y:number,z:number)=>{
  const m=new Mesh(g,root.shade);m.position.set(x,y,z);parent.add(m);return m;
 };
 const chest=make(root,shadowCloth,0,1.01,-.18);chest.scale.set(1.04,.82,.67);chest.rotation.x=.49;
 const head=make(root,shadowHead,0,1.46,-.36);head.scale.set(.132,.174,.146);
 const bun=make(root,shadowHead,0,1.60,-.273);bun.scale.set(.096,.102,.087);
 const coat=make(root,shadowCloth,0,.61,.072);coat.scale.set(.81,1.08,.28);coat.rotation.x=.73;
 for(const side of [-1,1]){
  const arm=new Group();root.add(arm);root.arms.push(arm);
  arm.position.set(side*.225,1.25,-.245);make(arm,shadowLimb,side*.023,-.22,0).scale.set(.80,.82,.80);
  const leg=new Group();root.add(leg);root.legs.push(leg);
  leg.position.set(side*.119,.78,-.02);make(leg,shadowLimb,side*.012,-.23,.015).scale.set(.92,1.08,.89);
  const shin=make(leg,shadowLimb,side*.016,-.52,.16);shin.rotation.x=-.59;shin.scale.set(.70,.70,.73);
 }
 return root;
}
export class DarkBootMistStepTrial {
 readonly root=new Group();
 readonly rules:DarkBootMistStepCore;
 readonly boots=new Group();
 readonly wind:LineSegments<BufferGeometry,LineBasicMaterial>;
 readonly residue:Residue[]=[];
 private readonly trailpoints=Array.from({length:9},()=>new Vector3());
 private readonly pathpoint=V();
 private readonly eye=V();
 private readonly focus=V();
 private viewUntil=0;
 private t=0;
 private stepSample=0;
 private read=0;
 private frameMode='ready';
 constructor(scene:{add:(g:Group)=>unknown},readonly field:Field,readonly mark:Vector3,private notify:(x:string)=>void,private sound:(x:string,v:number)=>void){
   this.rules=new DarkBootMistStepCore(field,mark);
   scene.add(this.root);this.root.add(this.boots);
   const pad=new Mesh(new RingGeometry(1.13,1.19,45),gl(0xd5bc85,.61));
   pad.position.copy(mark).add(V(0,.069,0));pad.rotation.x=-Math.PI/2;this.root.add(pad);
   this.boots.position.copy(mark).add(V(-1.16,.17,-.56));
   const leather=new MeshStandardMaterial({color:0x30252c,roughness:.81});
   const hide=new MeshStandardMaterial({color:0x65514a,roughness:.68});
   for(const s of [-1,1]){
    const foot=new Mesh(new BoxGeometry(.225,.12,.41),leather);
    const ankle=new Mesh(new CylinderGeometry(.101,.102,.30,8),hide);
    foot.position.set(s*.14,-.01,.07);ankle.position.set(s*.14,.135,.11);
    this.boots.add(foot,ankle);
   }
   const base=new Mesh(new BoxGeometry(.52,.13,.62),leather);base.position.y=-.16;this.boots.add(base);
   const geom=new BufferGeometry();geom.setAttribute('position',new Float32BufferAttribute(new Float32Array(4*15*6),3));
   this.wind=new LineSegments(geom,new LineBasicMaterial({color:0x93dcca,transparent:true,opacity:.71,depthWrite:false,blending:AdditiveBlending}));this.wind.visible=false;this.wind.frustumCulled=false;this.root.add(this.wind);
   for(let i=0;i<5;i++){
    const echo=afterimage(i);this.residue.push(echo);this.root.add(echo);echo.visible=false;
   }
 }
 get promptKey(){const r=this.rules;return r.phase==='idle'?'F':r.phase==='step'?null:r.phase==='finish'?'F':!r.boots?'X':!r.wind?'K':'Q';}
 get cue(){
  const r=this.rules;
  if(r.phase==='idle')return '乌靴 · F 备身法试演，不拿靴子当自身学会的遁法';
  if(r.phase==='set')return r.boots&&r.wind?'罗烟步、乌靴、御风诀已全配 · Q 沿地行步':'X 穿卸乌靴，K 启停御风诀；Q 可用未全配状态对照';
  if(r.phase==='step')return '真实贴地掠步计程 · 前方障碍仍会拦住';
  if(!r.blocked&&r.comparison.every(n=>n>0))return '未全配 '+r.comparison[0].toFixed(2)+'m ／ 全配 '+r.comparison[1].toFixed(2)+'m · 回原圈重试';
  return r.blocked?'实际撞到障碍而停，不算穿墙 · 回原圈 F 重试':'实移 '+r.travel.toFixed(2)+'m · 练习体力 '+r.stamina+'。回原圈可换配装对照';
 }
 get ownsMovement(){return this.rules.phase==='step';}
 operate(key:string,p:Player,yaw:number){
  const r=this.rules;
  if(key==='F'&&r.prepare(p)){
   this.read=0;this.trailpoints.forEach(q=>q.copy(p.position));this.sound('kindle',.25);return true;
  }
  if(key==='X'&&r.wear(p)){this.sound('land',.42);return true}
  if(key==='K'&&r.invokeWind(p)){this.sound('soar',.39);return true}
  if(key==='Q'&&r.move(p,yaw)){
   this.viewUntil=this.t+1.53;this.frameMode='dash';this.sound('soar',.60);return true;
  }
  return false;
 }
 tick(dt:number,p:Player){
  this.t+=dt;const moved=this.rules.tick(dt,p),r=this.rules;
  this.boots.visible=!r.boots;
  if(r.phase==='step'&&this.t>=this.stepSample){
   this.stepSample=this.t+.036;
   for(let i=this.trailpoints.length-1;i>0;i--)this.trailpoints[i].copy(this.trailpoints[i-1]);
   this.trailpoints[0].copy(p.position);
  }
  this.wind.visible=r.phase==='step'&&(r.wind||r.vivid);
  if(this.wind.visible){
   const attr=this.wind.geometry.getAttribute('position');
   for(let b=0;b<4;b++)for(let j=0;j<15;j++)for(let k=0;k<2;k++){
    const s=(j+k)/15,p0=Math.floor(s*7),u=s*7-p0;
    this.pathpoint.copy(this.trailpoints[p0]).lerp(this.trailpoints[Math.min(p0+1,8)],u);
    const lift=.22+b*.19;
    this.pathpoint.x+=.29*Math.sin(this.t*22+s*13+b*.9)*Math.sin(s*Math.PI);
    this.pathpoint.y+=lift+.18*Math.sin(this.t*10+s*7+b);
    attr.setXYZ((b*15+j)*2+k,this.pathpoint.x,this.pathpoint.y,this.pathpoint.z);
   }
   attr.needsUpdate=true;
  }
  for(let i=0;i<this.residue.length;i++){
   const m=this.residue[i],sample=this.trailpoints[i+2];m.visible=r.vivid;
   m.position.copy(sample).add(V(0,.03,0));
   m.rotation.y=-p.yaw;m.scale.setScalar(.95-.045*i);
   const phase=this.t*22-i*.87;
   for(let j=0;j<2;j++){const s=j===0?-1:1;m.arms[j].rotation.x=.22+s*.83*Math.sin(phase);m.legs[j].rotation.x=.15-s*.81*Math.sin(phase);}
   m.shade.opacity=Math.max(.04,.19-.029*i);
  }
  for(;this.read<r.events.length;this.read++){
   const e=r.events[this.read];
   if(e==='real-volume-stopped-step')this.notify('靴步虽快，仍真的被路面障碍拦住。');
   if(e==='travel-length-measured')this.notify('当前配法的实际距离已记录；残影不是移形或真正隐身。');
  }
  return moved;
 }
 view(aspect:number,p:Player,interrupt:boolean){
  if(interrupt&&!this.ownsMovement)this.viewUntil=0;
  const left=this.viewUntil-this.t;if(left<=0)return null;
  const n=aspect<.84;
  this.focus.copy(this.mark).lerp(p.position,.63);this.focus.y+=.91;
  this.eye.copy(this.focus).add(V(n?7.64:6.65,n?4.81:3.55,3.59));
  return {eye:this.eye,focus:this.focus,blend:Math.min(1,left/.31),fov:n?77:61,shot:'dark-boots-'+this.frameMode};
 }
}
