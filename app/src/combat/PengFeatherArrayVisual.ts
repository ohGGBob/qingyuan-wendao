import * as T from 'three'
import type {PengFeatherArrayRules} from './PengFeatherArrayRules'
const V=(x=0,y=0,z=0)=>new T.Vector3(x,y,z)
const hues=[0x83c8e6,0x91d18a,0xffd084,0xde937d,0xab8be0,0x81d6d1,0xe7af8d,0x92c7f4]
const gloss=(c:number,metalness=.26)=>new T.MeshStandardMaterial({color:c,metalness,roughness:.42,flatShading:true})
const aura=(c:number,opacity=.70)=>new T.MeshBasicMaterial({color:c,opacity,transparent:true,depthWrite:false,toneMapped:false,side:T.DoubleSide,blending:T.AdditiveBlending})
const sphere=new T.SphereGeometry(1,12,8),cone=new T.ConeGeometry(1,1,9),box=new T.BoxGeometry(1,1,1)
const cyl=new T.CylinderGeometry(1,1,1,8),ring=new T.RingGeometry(.90,1,44)
function make(g:T.Object3D,m:T.Material,x:number,y:number,z:number,w:number,h:number,d:number,geom:T.BufferGeometry=sphere){
 const a=new T.Mesh(geom,m);a.position.set(x,y,z);a.scale.set(w,h,d);g.add(a);return a;
}
function featherWing(side:number,width:number,spectral:boolean){
 const pos:number[]=[],color:number[]=[];
 const base=new T.Color(spectral?0x82bacc:0xb7ccd8),edge=new T.Color(spectral?0x3d729f:0x425c62)
 for(let i=0;i<12;i++){
  const u=i/11,a=V(side*(.16+u*.92)*width,.12+.30*Math.sin(u*1.22),.20+u*.43),b=V(side*(.52+1.76*u)*width,-.06+.18*u,.15-.68*(1-u)+.93*u);
  const sideways=b.clone().sub(a).normalize().cross(V(0,.99,.14)).normalize();
  const rows=[0,.24,.55,.82,1].map((t,j)=>{
   const c=a.clone().lerp(b,t);c.y+=.14*Math.sin(t*Math.PI);
   const w=[.026,.085,.109,.094,.005][j]*(1.22+u*.16);
   return [c.clone().addScaledVector(sideways,w),c.clone().addScaledVector(sideways,-w)]
  });
  for(let j=0;j<4;j++){
   const l=rows[j][0],r=rows[j][1],L=rows[j+1][0],R=rows[j+1][1];
   for(const [k,p] of [l,r,L,r,R,L].entries()){
    pos.push(p.x,p.y,p.z);
    const c=base.clone().lerp(edge,.11+j*.18+(k%3===0?.09:0));color.push(c.r,c.g,c.b);
   }
  }
 }
 const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(pos,3));g.setAttribute('color',new T.Float32BufferAttribute(color,3));g.computeVertexNormals();
 return new T.Mesh(g,new T.MeshStandardMaterial({vertexColors:true,metalness:spectral?.38:.19,roughness:.44,side:T.DoubleSide,transparent:spectral,opacity:spectral?.80:1,depthWrite:!spectral}));
}
export class PengFeatherArrayVisual{
 readonly root=new T.Group();readonly bird=new T.Group();readonly skiff=new T.Group();
 readonly pinions:T.Group[]=[];readonly crystals:T.Group[]=[];readonly emission:T.Object3D[]=[];
 readonly flakes:T.Group[]=[];readonly flags:T.Group[]=[];readonly columns:T.Mesh[]=[];
 readonly seal:T.Mesh;readonly cauldron=new T.Group();readonly smoke:T.Mesh[]=[];
 private readonly sample=[V(),V(),V(),V()];private readonly wake:T.LineSegments;
 constructor(scene:T.Object3D){
  scene.add(this.root);this.root.name='四翅鹏 · 真实临时阵';this.root.add(this.bird,this.skiff,this.cauldron);
  const trail=new T.BufferGeometry();trail.setAttribute('position',new T.Float32BufferAttribute(new Float32Array(24),3));
  this.wake=new T.LineSegments(trail,new T.LineBasicMaterial({color:0x9ac6dd,transparent:true,opacity:.41,depthWrite:false,blending:T.AdditiveBlending}));
  this.wake.frustumCulled=false;this.root.add(this.wake);
  this.bird.name='韩立 · 两对飞翅';this.skiff.name='血色追舟 · 两对晶翅';
  const ash=gloss(0x849cb3),head=gloss(0xbbcfdb),gold=gloss(0xb99b52,.48),black=gloss(0x1c272b),iron=gloss(0x733e43),silk=gloss(0x9c605a);
  make(this.bird,ash,0,.39,-.12,.48,.42,.98);
  make(this.bird,head,0,.55,-.77,.30,.32,.57);
  make(this.bird,gold,0,.56,-1.21,.145,.44,.12,cone).rotation.x=-Math.PI/2;
  for(const sign of [-1,1])make(this.bird,black,sign*.203,.65,-.97,.062,.057,.058);
  for(let i=-2;i<=2;i++){
   const tail=make(this.bird,head,i*.14,.30,.80,.089,.055,.71);tail.rotation.y=-i*.145;
  }
  for(let i=0;i<4;i++){
   const side=i%2===0?-1:1,rear=i>=2;
   const bone=new T.Group(),emitter=new T.Object3D();bone.name=(rear?'后翼':'前翼')+(side<0?'左':'右');
   bone.position.set(side*.39,rear?.25:.55,rear?.95:-.42);
   bone.add(featherWing(side,rear?.77:1,false));emitter.position.set(side*(rear?1.46:2.14),.16,.59);bone.add(emitter);
   this.bird.add(bone);this.pinions.push(bone);this.emission.push(emitter);
   const crystal=new T.Group();crystal.position.set(side*.49,.11,rear?.58:-.54);crystal.add(featherWing(side,rear?.58:.72,true));
   this.crystals.push(crystal);this.skiff.add(crystal);
  }
  make(this.skiff,iron,0,-.19,0,.77,.36,1.91);
  make(this.skiff,silk,0,.04,-.02,.64,.14,1.60);
  make(this.skiff,gold,0,.02,-1.62,.15,.15,.56);
  make(this.skiff,gold,0,.22,.20,.22,.09,.54);
  for(const i of [-.64,.08,.70]){
   make(this.skiff,iron,0,.33,i,.168,.28,.144);
   make(this.skiff,ash,0,.61,i-.032,.112,.139,.098);
   make(this.skiff,black,0,.685,i-.021,.116,.074,.107);
  }
  for(let i=0;i<8;i++){
   const f=new T.Group(),flag=new T.Group(),ink=gloss(0x587179),m=aura(hues[i],.48);
   make(f,head,0,0,0,.065,.38,.032);make(f,ash,0,.21,0,.021,.44,.019,cyl);
   make(flag,iron,0,.44,0,.036,.88,.036,cyl);
   make(flag,ink,.15,.73,0,.31,.28,.025,box);
   make(flag,gold,.15,.63,-.018,.27,.021,.023,box);
   const col=make(this.root,m,0,0,0,.053,1,.053,cyl);this.columns.push(col);
   this.root.add(f,flag);this.flakes.push(f);this.flags.push(flag);
  }
  this.seal=make(this.root,aura(0x8ebdaa,.68),0,0,0,1,1,1,ring);this.seal.rotation.x=-Math.PI/2;
  const violet=gloss(0x5b386b,.51);
  make(this.cauldron,violet,0,.20,0,.62,.45,.54);
  make(this.cauldron,gold,0,.39,0,.55,.08,.47);
  for(let i=0;i<7;i++){
   const curl=make(this.cauldron,aura(i%2?0x9781be:0x564478,.54),0,.53,0,1,1,1,ring);this.smoke.push(curl);
  }
 }
 emitters(){this.bird.updateWorldMatrix(true,true);return this.emission.map((e,i)=>e.getWorldPosition(this.sample[i]));}
 apply(r:PengFeatherArrayRules,p:T.Vector3,pitch:number,time:number){
  this.bird.visible=r.active;this.skiff.visible=r.boatActive;
  this.bird.position.copy(p);this.bird.rotation.set(0,-pitch,.042*pitch);
  this.skiff.position.copy(r.ship);this.skiff.rotation.set(0,0,Math.sin(time*2.7)*.036);
  for(let i=0;i<4;i++){
   const s=i%2===0?-1:1,rear=i>=2;
   this.pinions[i].rotation.z=s*(.10+Math.sin(time*(r.active&&!r.done?13:4)-(rear?1.45:0))*.44);
   this.crystals[i].rotation.z=s*(.15+Math.sin(time*(r.phase==='thick'?5.1:11.7)-(rear?.73:0))*.36);
  }
  this.wake.visible=r.active&&!r.done&&r.ownSpeed>2.4;
  if(this.wake.visible){
   const buf=this.wake.geometry.getAttribute('position'),ends=this.emitters();
   for(let i=0;i<4;i++){const v=ends[i];buf.setXYZ(i*2,v.x,v.y,v.z);buf.setXYZ(i*2+1,v.x+(i%2?.13:-.13),v.y-.15,v.z+(i>=2?1.29:1.76));}
   buf.needsUpdate=true;
  }
  const light=r.phase==='thick'||r.phase==='resists'&&r.counterAge<2.35;
  const opacity=r.phase==='resists'?Math.max(0,1-r.counterAge*.24):1;
  this.seal.visible=light;this.seal.position.copy(r.flagCenter);this.seal.scale.set(3.15,2.54,1);
  (this.seal.material as T.MeshBasicMaterial).opacity=.48*opacity;
  for(let i=0;i<8;i++){
   const f=r.feathers[i],flake=this.flakes[i],flag=this.flags[i],col=this.columns[i];
   flake.visible=!!f&&!f.landed;flag.visible=!!f&&f.landed;col.visible=light&&flag.visible;
   if(!f)continue;
   flake.position.copy(f.point);flake.rotation.set(time*5,.77*i,time*(4+i*.4));
   flag.position.copy(f.target);flag.rotation.y=i*.63;
   const height=5.9+.36*Math.sin(time*8+i*1.31);
   col.position.copy(f.target);col.position.y+=height*.5;col.scale.set(.14,height,.14);
   (col.material as T.MeshBasicMaterial).opacity=.66*opacity*(.84+.13*Math.sin(time*8+i));
  }
  this.cauldron.visible=r.phase==='resists';
  this.cauldron.position.copy(r.ship).add(V(0,.83,-.58));
  this.cauldron.rotation.y=time*.61;
  for(let i=0;i<7;i++){
   const w=this.smoke[i],age=r.counterAge;
   w.visible=this.cauldron.visible&&age>i*.037;
   w.position.y=.6+i*.10+Math.min(1.8,age)*.19;
   w.rotation.set(1.21+.21*i,age*2.34+i*.71,age*.8);
   w.scale.setScalar(.36+i*.15+Math.min(2.2,age)*.24);
  }
 }
}
