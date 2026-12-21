import {AdditiveBlending,BufferGeometry,DoubleSide,Float32BufferAttribute,Group,Mesh,MeshBasicMaterial,
 LineSegments,LineBasicMaterial,RingGeometry,Vector3,Object3D} from 'three';
import type {Collider,Player} from '../types';
import {GaleNineFoldsCore} from './GaleNineFoldsCore';
const V=(x=0,y=0,z=0)=>new Vector3(x,y,z);
const glow=(color:number,opacity:number,add=true)=>new MeshBasicMaterial({color,transparent:true,depthWrite:false,opacity,side:DoubleSide,...(add?{blending:AdditiveBlending}:{})});
type Field={ground(x:number,z:number,y:number):number;colliders:Collider[];waterLevel?:number};
export class GaleNineFoldsTrial{
 readonly rules:GaleNineFoldsCore;
 readonly root=new Group();
 readonly wings=new Group();
 readonly pinions=[new Group(),new Group()];
 readonly thread:LineSegments<BufferGeometry,LineBasicMaterial>;
 readonly wind:LineSegments<BufferGeometry,LineBasicMaterial>;
 readonly exit=new Mesh(new RingGeometry(.44,.054+.44,49),glow(0xd9e6f8,.48));
 readonly amber=new Mesh(new RingGeometry(.67,.72,45),glow(0xe4b48d,.55));
 private readonly plume=new Group();
 private readonly eye=V();
 private readonly focus=V();
 private readonly q=V();
 private time=0;
 private timeSince=0;
 private cool=0;
 private viewed=0;
 private cursor=0;
 constructor(scene:{add:(g:Group)=>unknown},field:Field,readonly mark:Vector3,back:Object3D,private notify:(s:string)=>void,private sound:(s:string,n:number)=>void){
  this.rules=new GaleNineFoldsCore(mark,field);
  scene.add(this.root);this.root.add(this.exit,this.amber,this.plume);
  this.wings.name='风雷翅配疾风九变 · 不是旧雷遁';
  this.wings.position.set(0,1.29,.147);back.add(this.wings);this.wings.add(...this.pinions);
  for(const [j,g] of this.pinions.entries()){
   const side=j===0?-1:1,verts:number[]=[],ribs:number[]=[];
   for(let i=0;i<13;i++){
    const u=i/12,A=V(side*(.14+u*.92),.08+.84*Math.sin(u*1.19),.07+u*.19),
       C=V(side*(.39+1.90*u),-.56+.58*u-.25*Math.sin(u*Math.PI),.22+.79*u);
    const along=C.clone().sub(A).normalize(),sideEdge=along.clone().cross(V(0,.22,1)).normalize();
    const vertices:Vector3[]=[];
    for(const [t,w,camber] of [[.08,.025,.013],[.33,.109,.045],[.61,.124,.052],[.83,.083,.028],[1,0,0]]){
      const mid=A.clone().lerp(C,t);mid.y+=camber;
      vertices.push(mid.clone().addScaledVector(sideEdge,w),mid.clone().addScaledVector(sideEdge,-w));
    }
    for(let j=0;j<4;j++){
      const idx=j*2,L=vertices[idx],R=vertices[idx+1],pL=vertices[idx+2],pR=vertices[idx+3];
      verts.push(...L.toArray(),...R.toArray(),...pL.toArray(),...R.toArray(),...pR.toArray(),...pL.toArray());
    }
    ribs.push(...A.toArray(),...C.toArray());
   }
   const m=new Mesh(new BufferGeometry().setAttribute('position',new Float32BufferAttribute(verts,3)),glow(0xbccddd,.82,false));
   g.add(m,new LineSegments(new BufferGeometry().setAttribute('position',new Float32BufferAttribute(ribs,3)),new LineBasicMaterial({color:0xd1edf9,transparent:true,opacity:.49,depthWrite:false,blending:AdditiveBlending})));
  }
  const beam=(n:number,color:number,o:number)=>{
   const g=new BufferGeometry();g.setAttribute('position',new Float32BufferAttribute(new Float32Array(n*6),3));
   const l=new LineSegments(g,new LineBasicMaterial({color,opacity:o,transparent:true,depthWrite:false,blending:AdditiveBlending}));
   l.frustumCulled=false;return l;
  };
  this.thread=beam(23,0xf0f7fb,.84);this.wind=beam(23*2,0xafc8d8,.34);this.root.add(this.thread,this.wind);
  this.exit.rotation.x=this.amber.rotation.x=-Math.PI/2;
  const markRing=new Mesh(new RingGeometry(1.12,1.17,43),glow(0xc5c9d9,.55));markRing.rotation.x=-Math.PI/2;
  markRing.position.copy(mark).add(V(0,.071,0));this.root.add(markRing);
  this.thread.visible=this.wind.visible=this.wings.visible=this.exit.visible=this.amber.visible=false;
 }
 get ownsMovement(){return this.rules.phase==='stream'}
 get promptKey(){
  const r=this.rules;
  return r.phase==='idle'||r.phase==='limited'?'F':r.phase==='ready'?'K':r.phase==='winged'||r.phase==='resting'?'Q':null;
 }
 get cue(){
  const r=this.rules;
  if(r.phase==='idle')return 'F 进入星宫战前后身法节选 · 明王诀第三层有负担';
  if(r.phase==='ready')return 'K 展风雷翅。本段用疾风九变，非发动辟邪神雷';
  if(r.phase==='stream')return '白丝是实际位移所经轨迹，遇地形或碰挡会停';
  if(r.phase==='limited')return '炼体负担过重，不能继续硬施展。回原圈 F 重练';
  if(r.blocked)return '身法实际被阻 · 练习负担仍为 '+r.strain+'/100';
  return 'Q 短段／X 长段，视线定方向。第三层练习负担 '+r.strain+'/100'+(r.longDistance>0?'，长段实走 '+r.longDistance.toFixed(1)+'m':'');
 }
 operate(key:string,p:Player,yaw:number,strafe=0){
  const r=this.rules;
  if(key==='F'&&r.prepare(p)){this.cursor=0;this.cool=0;this.sound('kindle',.31);return true}
  if(key==='K'&&r.spread(p)){this.sound('soar',.29);return true}
  if((key==='Q'||key==='X')&&r.glide(key==='X'?'long':'short',p,yaw,strafe>=0?1:-1)){
   this.viewed=this.time+1.36;this.timeSince=0;this.cool=.50;this.sound('soar',.64);return true
  }
  return false;
 }
 tick(dt:number,p:Player){
  this.time+=dt;const r=this.rules;r.tick(dt,p);
  this.timeSince+=dt;this.cool=Math.max(0,this.cool-dt);
  this.wings.visible=r.wings;this.wings.rotation.x=r.phase==='stream'?-.14:.05;
  for(const [i,g] of this.pinions.entries()){
   const s=i===0?-1:1,beat=.33*Math.sin(this.time*(this.ownsMovement?19:5.2)+i*.14);
   g.rotation.y=s*(.15+.24*beat);g.rotation.z=s*(.09+.31*beat);
  }
  this.thread.visible=this.wind.visible=r.phase==='stream'||this.timeSince<.86&&r.lastDistance>0;
  this.thread.material.opacity=this.ownsMovement?.84:.53*Math.max(0,(.86-this.timeSince)/.40);
  this.wind.material.opacity=this.ownsMovement?.27:.18*Math.max(0,(.86-this.timeSince)/.40);
  for(const [layer,line] of [this.thread,this.wind].entries()){
   if(!line.visible)continue;
   const a=line.geometry.getAttribute('position');
   for(let i=0;i<(layer===0?1:2);i++)for(let j=0;j<23;j++)for(let k=0;k<2;k++){
    const n=j+k,t=n/23,taper=Math.sin(t*Math.PI);
    this.q.copy(r.trace[n]).addScaledVector(r.lateral,(layer===0?0:i===0?-.20:.20)*taper);
    this.q.y+=.94+i*.047+layer*.31*Math.sin(t*12+this.time*22)*taper;
    a.setXYZ((i*23+j)*2+k,this.q.x,this.q.y,this.q.z);
   }
   a.needsUpdate=true;
  }
  this.exit.visible=r.phase==='resting'&&this.cool>0&&!r.blocked;this.exit.position.copy(p.position).add(V(0,.14,0));this.exit.scale.setScalar(1.8-this.cool);
  this.amber.visible=r.phase==='limited'||r.phase==='resting'&&r.strain>70;this.amber.position.copy(p.position).add(V(0,.083,0));this.amber.scale.setScalar(1+.12*Math.sin(this.time*7));
  for(;this.cursor<r.events.length;this.cursor++){
   const e=r.events[this.cursor];
   if(e==='breathing-hard-after-true-long-arc')this.notify('长距离比室内短试更重。这不是无限位移。');
   if(e==='real-capsule-stops-before-wall')this.notify('急行被真实障碍挡下，未越墙。');
   if(e==='third-layer-refuses-this-load-before-departure')this.notify('第三层明王诀难承下一次，并未起动。');
  }
 }
 view(aspect:number,p:Player,interrupt:boolean){
  if(interrupt&&!this.ownsMovement)this.viewed=0;const t=this.viewed-this.time;if(t<=0)return null;
  const n=aspect<.85;this.focus.copy(this.rules.origin).lerp(p.position,.74);this.focus.y+=1.02;
  this.eye.copy(this.focus).add(V(n?8.6:7.2,n?4.5:3.8,4.29));
  return {eye:this.eye,focus:this.focus,blend:Math.min(1,t/.31),fov:n?80:62,shot:'white-thread-gale-nine-folds'};
 }
}
