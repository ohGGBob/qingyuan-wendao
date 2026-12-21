import * as T from 'three';
import {StoneBatch,type Point} from './HuanglongGeometry';
import type {BeastRushPoint,HuanglongBeastRush} from './HuanglongBeastRush';

const {clamp,smoothstep:s,smootherstep:ss,lerp}=T.MathUtils;
const {sin,cos,PI}=Math;
const v=(x=0,y=0,z=0)=>new T.Vector3(x,y,z);
const axis=v(0,1,0);
type Archetype='fire'|'ice'|'storm'|'earth';
type Contact=Readonly<{kind:Archetype;anchor:BeastRushPoint;p:number;inSpan:number;outSpan:number;from:readonly [number,number,number]}>;
const contacts:readonly Contact[]=[
 {kind:'fire',anchor:'leftFlank',p:.504,inSpan:.064,outSpan:.063,from:[-4.25,1.72,1.10]},
 {kind:'ice',anchor:'rightFlank',p:.61,inSpan:.074,outSpan:.077,from:[3.52,1.98,-.22]},
 {kind:'storm',anchor:'leftFlank',p:.706,inSpan:.056,outSpan:.054,from:[-1.78,4.26,1.47]},
 {kind:'earth',anchor:'chest',p:.802,inSpan:.066,outSpan:.054,from:[-.31,-2.2,1.56]},
];
const SEALS=[-39.95,-34.8] as const;
const names:Record<Archetype,string>={fire:'残禁 · 火丸',ice:'残禁 · 冰锥',storm:'残禁 · 雷火',earth:'残禁 · 土脊'};

// Fixed editors' cues only. The plane is a light sheet, not a blocker or
// another part of the fog; the existing six breaches stay exactly as they are.
function veil(parent:T.Group,compact:boolean,idx:number){
 const g=new T.PlaneGeometry(1,1,compact?9:17,compact?7:12);
 const p=g.getAttribute('position');
 for(let i=0;i<p.count;i++){
  const x=p.getX(i),y=p.getY(i);
  p.setZ(i,.07*sin(x*5.3)*cos(y*5.1)+.1*x*x);
 }
 const hue=idx===0?new T.Color('#8a9951'):new T.Color('#b89953');
 const m=new T.ShaderMaterial({transparent:true,depthWrite:false,depthTest:true,side:T.DoubleSide,
  uniforms:{age:{value:0},weight:{value:0},breakup:{value:0},gold:{value:hue}},
  vertexShader:`
    varying vec2 xy;void main(){xy=uv*2.-1.;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}
  `,
  fragmentShader:`
   varying vec2 xy;uniform float age,weight,breakup;uniform vec3 gold;
   void main(){
    vec2 p=vec2(xy.x,xy.y*.91+.12*xy.x);
    float r=length(p),a=atan(p.y,p.x);
    float edge=1.-smoothstep(.68,1.05,r+.068*sin(23.*a)+.037*sin(16.*r+10.*a));
    float cell=.5+.5*sin(19.*r-3.*a+6.4*p.x+age*.86);
    float torn=smoothstep(.14,.46,abs(p.x-.13*sin(p.y*12.+age)))*(1.-smoothstep(.48,.76,breakup));
    float retained=max(1.-smoothstep(0.,.34,breakup),torn);
    float thread=pow(cell,6.)*(.64+.36*sin(a*17.+r*20.));
    float alpha=weight*retained*edge*(.079+.24*thread);
    if(alpha<.009)discard;
    vec3 c=mix(gold,vec3(.54,.74,.30),min(1.,.27+thread*.38));
    gl_FragColor=vec4(c,alpha);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
   }
  `});
 const mesh=new T.Mesh(g,m);
 mesh.name=idx===0?'破阵 · 绿禁残膜':'破阵 · 黄禁残膜';
 mesh.raycast=()=>{};mesh.visible=false;mesh.renderOrder=7;parent.add(mesh);
 return mesh;
}

function shotShape(parent:T.Group,kind:Archetype,compact:boolean){
 const group=new T.Group();group.visible=false;group.name=names[kind];parent.add(group);
 if(kind==='storm')return group;
 const pigments={
  fire:[0xff7425,0xf88137,0x962d15],
  ice:[0xbbf3fb,0x71afbe,0x517e94],
  earth:[0x8c6849,0xb69a68,0x4f4937],
 }[kind];
 const m=new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide,emissive:kind==='fire'?0xe0571a:kind==='ice'?0x203449:0x282222,
   emissiveIntensity:kind==='fire'?1.3:kind==='ice'?.54:.25});
 const b=new StoneBatch(),n=compact?5:8;
 const rim=(i:number,y:number,w:number):Point=>[w*cos(2*PI*i/n),y,w*sin(2*PI*i/n)];
 const sizes=kind==='fire'?[[-.40,.11],[-.18,.253],[.141,.298],[.265,.184]]:
  kind==='ice'?[[-.73,.095],[-.44,.24],[-.08,.171]]:[[-.99,.165],[-.68,.292],[-.26,.214]];
 for(let i=0;i<n;i++){
  for(let j=0;j<sizes.length-1;j++){
   const [a,r]=sizes[j],[e,t]=sizes[j+1];
   const col=pigments[(i+j)%3];
   b.quad(rim(i,a,r),rim(i+1,a,r),rim(i+1,e,t),rim(i,e,t),col,.62,1.15);
  }
  const [end,r]=sizes[sizes.length-1];
  b.tri(rim(i,end,r),rim(i+1,end,r),[0,kind==='fire'?.37:kind==='ice'?.64:.89,0],
   pigments[i%3],.71,1.0,1.28);
  if(kind==='fire'){
   const mid=(i+.5)*2*PI/n,a:Point=[.18*cos(mid),-.17,.18*sin(mid)];
   const t:Point=[.21*cos(mid+.25),-.62-.12*(i%3),.21*sin(mid+.25)];
   b.beam(a,t,.069,pigments[i%2],.003,compact?4:5);
  }else if(kind==='earth'&&i%2===0){
   const mid=(i+.5)*2*PI/n,f=(i+1)*2*PI/n;
   b.tri(rim(i,-.61,.235),rim(i+1,-.60,.22),[.38*cos(mid),-.21,.38*sin(f)],pigments[2],.85,.66,1.03);
  }
 }
 const m0=b.finish(group,names[kind]+' · 本体',m);
 m0.castShadow=false;m0.receiveShadow=false;m0.raycast=()=>{};
 return group;
}
function arc(parent:T.Group,compact:boolean){
 const n=compact?9:17,p=new Float32Array((n+1)*6),ix=[],uv=[];
 for(let i=0;i<=n;i++){
  uv.push(0,i/n,1,i/n);
  if(i){const k=i*2;ix.push(k-2,k-1,k,k,k-1,k+1);}
 }
 const g=new T.BufferGeometry().setAttribute('position',new T.BufferAttribute(p,3));
 g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));g.setIndex(ix);
 const m=new T.ShaderMaterial({transparent:true,depthWrite:false,depthTest:true,side:T.DoubleSide,blending:T.AdditiveBlending,
  uniforms:{life:{value:0}},vertexShader:`
  varying vec2 st;void main(){st=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}
  `,fragmentShader:`
   varying vec2 st;uniform float life;void main(){
    float d=abs(st.x*2.-1.),core=1.-smoothstep(.07,.39,d),edge=1.-smoothstep(.1,1.,d);
    gl_FragColor=vec4(mix(vec3(.38,.47,.97),vec3(.88,.84,1.),core),life*(.28*edge+.72*core));
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
   }
  `});
 const obj=new T.Mesh(g,m);obj.name='残禁 · 雷火弧';
 obj.frustumCulled=false;obj.visible=false;obj.raycast=()=>{};obj.renderOrder=10;parent.add(obj);
 return {obj,n,paint(a:T.Vector3,b:T.Vector3,clock:number,alpha:number){
  const at=v(),dir=b.clone().sub(a).normalize(),side=dir.clone().cross(axis);
  if(side.lengthSq()<.02)side.crossVectors(dir,v(1,0,0));
  side.normalize();const up=dir.clone().cross(side);
  const p=g.getAttribute('position');
  for(let i=0;i<=n;i++){
   const u=i/n,w=sin(PI*u)**.72;
   at.copy(a).lerp(b,u).addScaledVector(side,.23*w*sin(clock*15.9+i*8.2)).addScaledVector(up,.17*w*cos(clock*14.2-i*3.2));
   const k=.083*(.79+.41*w);
   p.setXYZ(i*2,at.x-side.x*k,at.y-side.y*k,at.z-side.z*k);
   p.setXYZ(i*2+1,at.x+side.x*k,at.y+side.y*k,at.z+side.z*k);
  }
  p.needsUpdate=true;m.uniforms.life.value=alpha;
 }};
}

/** Only drive:1 passes active=true. Contacts/crossings are visual samples of
 * the fixed route, never health, hit logic, party movement, or array flags. */
export class HuanglongBreachObstructions{
 readonly root=new T.Group();
 private readonly shields;
 private readonly objects;
 private readonly bolt;
 private receivers?:{front:{progress:number;y:number;x:number;z:number}[];points:T.Vector3[];origin:T.Vector3[]};
 private readonly probe=v();
 private readonly aim=v();
 private readonly tip=v();
 private readonly inAxis=new T.Quaternion();
 private readonly outAxis=new T.Quaternion();
 private readonly tipDir=v();
 private owner?:HuanglongBeastRush;
 private readonly seen=new Set<Archetype>();
 private broken=0;
 private dead=false;

 constructor(parent:T.Object3D,private terrain:(x:number,z:number)=>number,private reduced:boolean,compact:boolean){
  this.root.name='破阵 · 残禁反扑';this.root.visible=false;parent.add(this.root);
  this.shields=SEALS.map((_,i)=>veil(this.root,compact,i));
  this.objects=contacts.map(c=>shotShape(this.root,c.kind,compact));
  this.bolt=arc(this.root,compact);
 }
 /** Counter values describe frames in this sequence, not permanent game events. */
 get seenContacts(){return this.root.visible?this.seen.size:0}
 get passedFilms(){return this.root.visible?this.broken:0}

 private receiverReset(){this.receivers=undefined;}

 private anchors(beast:HuanglongBeastRush){
  const points=contacts.map(c=>beast.routePoint(c.anchor,c.p,v()));
  if(points.some(p=>!Number.isFinite(p.x+p.y+p.z)))return;
  const origin=contacts.map((c,i)=>{
   const u=points[i].clone().add(v(...c.from));
   if(c.kind==='earth')u.y=this.terrain(u.x,u.z)+.044;
   return u;
  });
  const front=SEALS.map(z=>{
   let lo=0,hi=1;for(let k=0;k<27;k++){
    const t=(lo+hi)*.5;
    if(beast.routePoint('muzzle',t,this.probe).z<z)lo=t;else hi=t;
   }
   const progress=(lo+hi)*.5,{y,x}=beast.routePoint('muzzle',progress,this.probe);
   return {progress,y,x,z};
  });
  return {front,points,origin};
 }

 update(active:boolean,progress:number,clock:number,beast:HuanglongBeastRush){
  if(this.dead)return;
  this.seen.clear();this.broken=0;
  if(!active||!Number.isFinite(progress+clock)||!Number.isFinite(beast.point('origin',this.probe).y)){
   this.root.visible=false;return;
  }
  if(this.owner!==beast){this.receiverReset();this.owner=beast;}
  this.receivers??=this.anchors(beast);
  const frame=this.receivers;
  if(!frame){this.root.visible=false;return}
  this.root.visible=true;
  const p=clamp(progress,0,1);
  for(const [i,hit] of frame.front.entries()){
   const m=this.shields[i],t=p-hit.progress;
   if(t>=0)this.broken++;
   const life=s(t,-.10,-.052)*(1-ss(t,.024,.13));
   m.visible=life>.008;
   m.scale.set(i===0?8.13:5.42,i===0?5.9:3.75,1);
   m.position.set(hit.x,hit.y,hit.z);
   m.material.uniforms.weight.value=life*.75;
   m.material.uniforms.breakup.value=s(t,-.003,.11);
   m.material.uniforms.age.value=this.reduced?.2:clock;
  }
  this.bolt.obj.visible=false;
  for(const [i,c] of contacts.entries()){
   const t=p-c.p,m=this.objects[i];
   const [start,hit]=[frame.origin[i],frame.points[i]];
   const live=t>=-c.inSpan&&t<c.outSpan;
   if(t>=0)this.seen.add(c.kind);
   m.visible=live&&c.kind!=='storm';
   if(!live)continue;
   const f=t<0?s(t,-c.inSpan,0):s(t,0,c.outSpan);
   const toward=this.aim.copy(hit).sub(start).normalize();
   const scaleFactor=c.kind==='fire'?.37:c.kind==='ice'?.64:.89;
   const rebound=this.tip.copy(toward).multiplyScalar(-1);
   rebound.y+=c.kind==='earth'?.81:.42;
   rebound.normalize();
   if(c.kind==='storm'){
    this.bolt.obj.visible=true;
    const end=this.probe.copy(start).lerp(hit,t<0?f:1).addScaledVector(rebound,t<0?0:.83*f);
    this.bolt.paint(start,end,(this.reduced?.25:clock),t<0?s(t,-c.inSpan,-.008):1-f);
   }else{
    // Turn visibly around the physical tip instead of snapping to the
    // reflected quaternion as soon as it touches the armor.
    m.position.copy(start).lerp(hit,t<0?f:1);
    if(t<0)m.position.y+=c.kind==='earth'?0:.52*sin(PI*f);
    else m.position.addScaledVector(rebound,(c.kind==='earth'?.82:1.52)*f);
    this.inAxis.setFromUnitVectors(axis,toward);
    this.outAxis.setFromUnitVectors(axis,rebound);
    m.quaternion.copy(this.inAxis).slerp(this.outAxis,t<0?0:ss(t,0,c.outSpan*.52));
    const shrink=t<0?s(t,-c.inSpan,-c.inSpan+.016):1-.94*f;
    m.scale.setScalar(shrink);
    this.tipDir.copy(axis).applyQuaternion(m.quaternion);
    m.position.addScaledVector(this.tipDir,-scaleFactor*shrink);
   }
  }
  this.root.updateMatrixWorld(true);
 }

 // Read actual geometry tips for QA, not phase timestamps.
 visualTip(kind:Archetype,out:T.Vector3){
  const idx=contacts.findIndex(c=>c.kind===kind);
  if(!this.root.visible||idx<0)return out.set(NaN,NaN,NaN);
  if(kind==='storm'){
   if(!this.bolt.obj.visible)return out.set(NaN,NaN,NaN);
   const p=this.bolt.obj.geometry.getAttribute('position');
   return out.fromBufferAttribute(p,p.count-1).lerp(this.probe.fromBufferAttribute(p,p.count-2),.5);
  }
  const m=this.objects[idx];
  if(!m.visible)return out.set(NaN,NaN,NaN);
  return m.localToWorld(out.set(0,kind==='fire'?.37:kind==='ice'?.64:.89,0));
 }
 dispose(){
  if(this.dead)return;this.dead=true;this.root.visible=false;
  this.root.traverse(o=>{if(o instanceof T.Mesh){o.geometry.dispose();o.material.dispose();}});
  this.root.removeFromParent();this.root.clear();
 }
}
