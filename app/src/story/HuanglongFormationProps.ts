import * as T from 'three';

const {smootherstep:s,clamp}=T.MathUtils;
const V=(x=0,y=0,z=0)=>new T.Vector3(x,y,z);
export const VOLLEY_CASTER=V(0,48,-61);
const N=6,R=2.8,TAU=Math.PI*2;
const finite=(x:number)=>Number.isFinite(x);
type Cue='off'|'prepare'|'feed'|'release';

/** Six red streamers and a wingless fire serpent above the seated caster.
 * This is set dressing only. It cannot author impacts or consume essence. */
export class HuanglongFormationProps{
 readonly root=new T.Group();
 readonly anchors=Array.from({length:N},()=>V(NaN,NaN,NaN));
 private readonly cloth;
 private readonly poles;
 private readonly heads;
 private readonly serpent;
 private readonly crown;
 private readonly sparks;
 private readonly p0=V();
 private readonly p1=V();
 private readonly tangent=V();
 private readonly up=V();
 private readonly side=V();
 private readonly tmp=new T.Object3D();
 private dead=false;
 readonly length:number;
 readonly sides:number;

 constructor(parent:T.Object3D,reduced:boolean,compact:boolean){
  this.reduced=reduced;
  this.length=compact?25:40;this.sides=compact?6:9;
  this.root.name='慕兰火阵 · 六幡旋列';
  parent.add(this.root);this.root.visible=false;
  const verts:number[]=[],index:number[]=[],h=compact?9:14,w=compact?6:9;
  for(let i=0;i<N;i++){
   const offset=verts.length/3;
   for(let j=0;j<=h;j++)for(let k=0;k<=w;k++){
    verts.push(k/w,j/h,i);
    if(j===h||k===w)continue;
    const a=offset+j*(w+1)+k,b=a+1,c=a+w+1,d=c+1;index.push(a,c,b,b,c,d);
   }
  }
  const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(verts,3));g.setIndex(index);
  this.cloth=new T.Mesh(g,new T.ShaderMaterial({
   name:'六面红幡 · 暗红丝纹金缘',side:T.DoubleSide,forceSinglePass:true,alphaTest:.05,
   uniforms:{c:{value:VOLLEY_CASTER.clone()},theta:{value:0},t:{value:0},feed:{value:0},r:{value:R}},
   vertexShader:`
    uniform vec3 c;uniform float theta,t,r,feed;
    varying vec2 uv2;varying float shade;
    void main(){
     float a=theta+position.z*1.04719755;
     vec3 radial=vec3(cos(a),0.,sin(a)),tangent=vec3(-sin(a),0.,cos(a));
     float u=position.x,v=position.y;
     float sway=(.043+.16*u*u)*sin(4.*v-2.8*u+2.2*t+1.9*a)+.14*u*sin(3.3*u+1.9*v-.84*t);
     float taper=1.04-.31*v+.07*u*u;
     vec3 place=c+radial*(r+sway*u)+tangent*(u*taper)+vec3(0.,2.58-1.56*v+.083*sin(a*2.+.74*t)+.06*u*sin(2.*v+t),0.);
     shade=.44+.44*cos(sway*5.+a*.71+2.*u)*.5+(.11+.16*feed)*v;
     uv2=vec2(u,v);gl_Position=projectionMatrix*modelViewMatrix*vec4(place,1.);
    }`,
   fragmentShader:`
    varying vec2 uv2;varying float shade;
    uniform float feed;
    void main(){
     float x=uv2.x,y=uv2.y;
     float tip=1.-.154*x*sin(3.14159*x);
     if(y>tip)discard;
     float edge=min(min(x,1.-x),min(y,tip-y));
     float hem=1.-smoothstep(.035,.064,abs(edge-.027));
     float thread=.026*sin(147.*x+.62*sin(81.*y));
     float swirl=abs(sin(10.*y+8.*x*x-.95*sin(x*9.)));
     float sigil=(1.-smoothstep(.026,.11,swirl))*smoothstep(.2,.33,x)*(1.-smoothstep(.69,.76,x))*smoothstep(.15,.31,y)*(1.-smoothstep(.64,.82,y));
     vec3 velvet=vec3(.40,.035,.042)*(.43+shade+thread)+vec3(.24,.032,.012)*feed;
     vec3 trim=vec3(.95,.45,.17)*(.57+.53*shade);
     gl_FragColor=vec4(mix(velvet,trim,clamp(.64*hem+.41*sigil,0.,1.)),1.);
     #include <tonemapping_fragment>
     #include <colorspace_fragment>
    }`
  }));
  this.cloth.frustumCulled=false;this.root.add(this.cloth);
  const metal=new T.MeshStandardMaterial({color:0x9b5d46,roughness:.55,metalness:.34});
  this.poles=new T.InstancedMesh(new T.CylinderGeometry(.026,.044,2.89,10),metal,N);
  this.heads=new T.InstancedMesh(new T.ConeGeometry(.068,.224,10),metal,N);
  this.poles.frustumCulled=this.heads.frustumCulled=false;
  this.root.add(this.poles,this.heads);

  const segments=this.length,steps=this.sides;
  const skin=new T.BufferGeometry(),pos=new Float32Array((segments+1)*(steps+1)*3),tint=pos.slice(),ids=[];
  const fire=new T.Color(0xca3a17),hot=new T.Color(0xf9b752),ember=new T.Color(0xe6621a);
  for(let i=0;i<=segments;i++)for(let j=0;j<=steps;j++){
   const id=i*(steps+1)+j,weight=Math.sin(TAU*j/steps)**4*.66;
   const c=fire.clone().lerp(ember,weight).lerp(hot,.82*(1-s(i,0,segments*.36))*weight);
   tint.set([c.r,c.g,c.b],3*id);
   if(i<segments&&j<steps)ids.push(id,id+steps+1,id+1,id+1,id+steps+1,id+steps+2);
  }
  skin.setAttribute('position',new T.BufferAttribute(pos,3));
  skin.setAttribute('color',new T.BufferAttribute(tint,3));skin.setIndex(ids);
  const bodyMat=new T.MeshStandardMaterial({vertexColors:true,roughness:.57,emissive:0x602114,emissiveIntensity:.53});
  this.serpent=new T.Mesh(skin,bodyMat);this.serpent.name='幡上 · 火蟒（无角）';
  this.serpent.frustumCulled=false;
  const warm=new T.MeshStandardMaterial({color:0xaf391d,roughness:.58,emissive:0x522415});
  this.crown=new T.Mesh(new T.SphereGeometry(.21,compact?12:18,10),warm);
  this.crown.name='火蟒 · 首';this.crown.scale.set(.76,.56,1.40);this.crown.frustumCulled=false;
  const gleam=new T.MeshBasicMaterial({color:0xf8d594});
  this.sparks=new T.InstancedMesh(new T.SphereGeometry(.019,7,5),gleam,2);
  this.sparks.frustumCulled=false;
  for(let i=0;i<2;i++){
   this.tmp.position.set((i-.5)*.282,.032,.111);this.tmp.updateMatrix();this.sparks.setMatrixAt(i,this.tmp.matrix);
  }
  this.crown.add(this.sparks);this.root.add(this.serpent,this.crown);
 }
 private readonly reduced:boolean;
 private bend(out:T.Vector3,u:number,t:number){
  const a=(.75+4.91*u)+t*.51,r=1.17+.60*Math.sin(u*Math.PI);
  return out.set(VOLLEY_CASTER.x+Math.cos(a)*r,52.11+.35*Math.sin(a*1.6)+.18*Math.cos(t+a*.9),
   VOLLEY_CASTER.z+1.07*Math.sin(a)*r);
 }
 update(mode:Cue,age:number,clock:number){
  if(this.dead)return;
  this.root.visible=mode!=='off'&&finite(age)&&finite(clock)&&age>=0;
  if(!this.root.visible){for(const p of this.anchors)p.set(NaN,NaN,NaN);return}
  const t=this.reduced?0:clock;
  const turn=(this.reduced?0:t*.18)+.19,light=mode==='feed'||mode==='release'?s(age,.26,.96):0;
  // Edges and the attachment points on the same poles are not time integrated.
  const sh=this.cloth.material.uniforms;sh.theta.value=turn;sh.t.value=t;sh.feed.value=light;
  for(let i=0;i<N;i++){
   const a=turn+i*TAU/N,d=.083*Math.sin(a*2+.74*t);
   const p=this.anchors[i].set(VOLLEY_CASTER.x+R*Math.cos(a),VOLLEY_CASTER.y+2.89+d,VOLLEY_CASTER.z+R*Math.sin(a));
   this.tmp.position.copy(p);this.tmp.position.y-=1.445;this.tmp.updateMatrix();this.poles.setMatrixAt(i,this.tmp.matrix);
   this.tmp.position.copy(p);this.tmp.position.y+=.088;this.tmp.updateMatrix();this.heads.setMatrixAt(i,this.tmp.matrix);
  }
  this.poles.instanceMatrix.needsUpdate=true;this.heads.instanceMatrix.needsUpdate=true;
  const data=this.serpent.geometry.getAttribute('position');
  for(let i=0;i<=this.length;i++){
   const u=i/this.length,p=this.bend(this.p0,u,t);
   const d=this.tangent.copy(this.bend(this.p1,clamp(u+.001,0,1.001),t)).sub(p).normalize();
   this.side.crossVectors(d,T.Object3D.DEFAULT_UP).normalize();this.up.crossVectors(this.side,d).normalize();
   const rad=.027+.139*(1-s(u,.08,1));
   for(let j=0;j<=this.sides;j++){
    const a=j*TAU/this.sides,k=i*(this.sides+1)+j;
    const b=Math.cos(a)*rad,c=Math.sin(a)*rad;
    data.setXYZ(k,p.x+this.side.x*b+this.up.x*c,p.y+this.side.y*b+this.up.y*c,p.z+this.side.z*b+this.up.z*c);
   }
  }
  const head=this.bend(this.p0,0,t);
  this.crown.position.copy(head);
  const direction=this.bend(this.p1,.01,t).sub(head).normalize().negate();
  this.crown.rotation.y=Math.atan2(direction.x,direction.z);
  this.crown.rotation.x=-Math.asin(direction.y);
  data.needsUpdate=true;this.serpent.geometry.computeVertexNormals();
 }
 dispose(){
  if(this.dead)return;
  this.dead=true;this.root.removeFromParent();
  const mats=new Set<T.Material>();
  this.root.traverse(o=>{if(o instanceof T.Mesh){o.geometry.dispose();mats.add(o.material as T.Material)}});
  for(const m of mats)m.dispose();this.root.clear();
 }
}
