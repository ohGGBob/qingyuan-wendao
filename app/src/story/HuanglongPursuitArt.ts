import * as T from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';

const {sin,cos,PI}=Math;
const UP=new T.Vector3(0,1,0),Z=new T.Vector3(0,0,1);
export const v=(x=0,y=0,z=0)=>new T.Vector3(x,y,z);
const amber=0xe6b670,azure=0x418897;
export const tint=(color:number,opacity=1)=>new T.MeshBasicMaterial({
 color,transparent:opacity<1,opacity,depthWrite:opacity>=1,toneMapped:false,side:T.DoubleSide,
 forceSinglePass:true,
});
const pigment=()=>new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide,toneMapped:false});

/** Bake thin bands and the underpainting into a single coloured object. */
export class Inlay{
 private pieces:T.BufferGeometry[]=[];
 add(input:T.BufferGeometry,colour:number,contrast=.28){
  const g=input.index?input.toNonIndexed():input;
  if(g!==input)input.dispose();
  if(!g.hasAttribute('normal'))g.computeVertexNormals();
  g.deleteAttribute('uv');
  const pos=g.getAttribute('position'),n=g.getAttribute('normal'),rgb=new T.Color(colour);
  const c=new Float32Array(3*pos.count);
  for(let i=0;i<pos.count;i++){
   const intensity=1+contrast*(n.getX(i)*-.36+n.getY(i)*.83+n.getZ(i)*.34-.49);
   c[3*i]=rgb.r*intensity;c[3*i+1]=rgb.g*intensity;c[3*i+2]=rgb.b*intensity;
  }
  g.setAttribute('color',new T.BufferAttribute(c,3));this.pieces.push(g);
 }
 oval(at:T.Vector3,r:T.Vector3,colour:number,z=0,x=0){
  this.add(new T.SphereGeometry(1,12,8).scale(r.x,r.y,r.z).rotateZ(z).rotateX(x).translate(at.x,at.y,at.z),colour,.47);
 }
 stroke(a:T.Vector3,b:T.Vector3,w:number,color:number,k=1){
  const m=a.clone().lerp(b,.5),d=b.clone().sub(a),q=new T.Quaternion().setFromUnitVectors(UP,d.normalize());
  this.add(new T.CylinderGeometry(w*k,w,a.distanceTo(b),6).applyQuaternion(q).translate(m.x,m.y,m.z),color);
 }
 ridge(p:T.Vector3[],r:number,color:number){
  this.add(new T.TubeGeometry(new T.CatmullRomCurve3(p),16,r,5,false),color,.36);
 }
 done(){
  const g=mergeGeometries(this.pieces)!;for(const p of this.pieces)p.dispose();g.computeBoundingSphere();
  return g;
 }
 mesh(name:string){
  const m=new T.Mesh(this.done(),pigment());m.name=name;return m;
 }
}

function blade(){
 const b=new Inlay();
 const p:number[]=[];
 // Diamond-grind with a bright spine, the hilt faces -Y.
 for(const sign of [-1,1])for(const side of [-1,1]){
  const w=sign*.046,n=side*.015;
  p.push(0,-.29,n, w,-.26,0, 0,.33,n*.57,
    w,-.26,0, .73*w,.31,0, 0,.33,n*.57,
    0,.33,n*.57,.73*w,.31,0, 0,.59,0);
 }
 const g=new T.BufferGeometry().setAttribute('position',new T.Float32BufferAttribute(p,3));
 b.add(g,0xa0ffdb,.49);
 b.stroke(v(0,-.52,0),v(0,-.23,0),.019,0x136c60);
 for(const side of [-1,1]){
  b.stroke(v(0,-.267,0),v(side*.112,-.224,0),.024,amber,.30);
  b.stroke(v(side*.044,-.23,0),v(side*.031,.33,0),.0055,0xffffff,.66);
  b.stroke(v(0,-.24,side*.015),v(0,.38,side*.008),.0065,0x209789,.8);
 }
 for(const y of [-.515,-.38,-.31,-.285])b.add(new T.CylinderGeometry(.024,.026,.017,7).translate(0,y,0),amber);
 b.oval(v(0,-.27,0),v(.062,.049,.033),0x267764);
 b.add(new T.OctahedronGeometry(.03).translate(0,-.52,0),0xb3ffe7);
 return b.done();
}
export function swordFlight(){
 const m=new T.InstancedMesh(blade(),pigment(),24);
 m.name='青竹蜂云剑 · 转锋与回折';m.frustumCulled=false;return m;
}

export function redMoon(){
 const b=new Inlay();
 for(let layer=0;layer<3;layer++){
  const p:number[]=[],index:number[]=[];
  for(let i=0;i<=32;i++){
   const u=i/32,t=(u-.5)*2.71,w=Math.pow(sin(PI*u),.79);
   for(let edge=0;edge<2;edge++){
    const r=1.15-(layer===0?edge*.37:layer===1?edge*.078:.304+edge*.067)*w;
    p.push((r*cos(t)-.52)*.8,r*sin(t),.014*layer);
   }
   const a=i*2;if(i>0)index.push(a-2,a-1,a,a-1,a+1,a);
  }
  b.add(new T.BufferGeometry().setAttribute('position',new T.Float32BufferAttribute(p,3)).setIndex(index),
    [0x311326,0xff8269,0xc42942][layer],0);
 }
 return b.mesh('阴魔斩 · 脱困的黑红月刃');
}

/** Carved bird under the blue ice, also used for its weakened return. */
export function snowHawk(){
 const b=new Inlay();
 b.oval(v(0,.04,.04),v(.21,.22,.53),0xe6f5fb,0,-.11);
 b.oval(v(0,.23,.44),v(.157,.168,.183),0xf5fdff);
 b.oval(v(0,.21,.61),v(.071,.062,.119),0xd49e52,0,.19);
 b.stroke(v(0,.188,.685),v(0,.111,.701),.04,0x473e48,.08);
 for(let j=-3;j<=3;j++)b.oval(v(.052*j,.03,-.58),v(.053,.047,.31),j%2?0x9fbac8:0xd7eef5,.1,0);
 for(const side of [-1,1]){
  b.oval(v(side*.123,.256,.531),v(.031,.029,.031),0x1c293d);
  b.oval(v(side*.137,.267,.545),v(.009,.01,.011),0xfff8c4);
  b.stroke(v(side*.073,.30,.596),v(side*.175,.306,.389),.028,0xbbd5e2,.3);
  b.oval(v(side*.29,.023,.025),v(.357,.137,.288),0xc9e3ec,.13*side);
  b.stroke(v(side*.106,-.078,.01),v(side*.131,-.274,.186),.043,0xbe9152,.64);
  for(let j=-1;j<=1;j++){
   const tip=v(side*.132+j*.043,-.317,.278-Math.abs(j)*.016);
   b.stroke(v(side*.131,-.263,.179),tip,.022,0xa47b45,.62);
   b.stroke(tip,tip.clone().add(v(0,-.057,-.02)),.013,0x334254,.06);
  }
  // Broad primary fan, shorter coverts and arched leading edge.
  for(let tier=0;tier<2;tier++)for(let i=0;i<13;i++){
   const k=i/12,span=tier?.69:1;
   const x=side*(.14+.66*k),end=side*(.23+span*(1.33*k+.12));
   const len=.75+.20*k,y=.02+.42*k*k,depth=-.54+.77*k*k;
   const a=v(x,.05+.36*k*k,.26),tip=v(end,y+.46*k*span,.18+depth*span-.48*len);
   if(tier){a.z+=.04;tip.y+=.061;tip.z+=.22}
   const mid=a.clone().lerp(tip,.52),d=tip.clone().sub(a);
   const wing=new T.SphereGeometry(1,8,6).scale((tier?.077:.090),.042,d.length()*.58);
   wing.applyQuaternion(new T.Quaternion().setFromUnitVectors(Z,d.normalize())).translate(mid.x,mid.y,mid.z);
   b.add(wing,tier?(i%2?0xf2fcff:0xc3e0ee):i%2?0x9fbdcf:0xe5f6fd,.44);
  }
  b.ridge([v(side*.08,.06,.20),v(side*.52,.22,.22),v(side*.81,.47,.23),v(side*1.16,.68,.21)],.056,0xe0f4fd);
 }
 return b.mesh('雪雕 · 白缎器灵');
}

/** A bent thumb against four fingers; the grip and the black streak
 * crossing the field are different states of this same summoned hand. */
export function spectralGrip(){
 const b=new Inlay();
 const link=(a:T.Vector3,c:T.Vector3,r:number,k=1,col=0x432332)=>{
  b.stroke(a,c,r,col,k);
  b.oval(a,v(r,r*.92,r),col);
 };
 b.oval(v(0,0,0),v(.71,.226,.443),0x241c2b,0,.11);
 b.oval(v(0,.107,.13),v(.59,.142,.302),0x402337,.06,-.08);
 link(v(-.08,.17,-.12),v(.08,.26,-.75),.275,.68,0x211927);
 for(let j=0;j<4;j++){
  const x=(j-1.5)*.291,length=[.88,1,.93,.71][j],r=.131-.007*j;
  const a=v(x,.018,.174),m=v(x*1.16,-.23*length,.60),end=v(x*1.28,-.716*length,.636);
  const curl=v(x*1.21,-.956*length,.422);
  link(a,m,r,1.02,0x4a2537);link(m,end,r,.88,0x5d2438);
  link(end,curl,r*.89,.70,0x823142);
  link(curl,v(x*1.08,-1.02*length,.198),.078,.08,0xcb5148);
  b.ridge([v(x*.28,.219,-.23),v(x,.195,.11),
    v(m.x,m.y+.11,m.z+.039),v(end.x,end.y+.18,end.z+.10)],.016,j%2?0x80374d:0xb03c48);
 }
 const l=v(-.55,.01,-.15),m=v(-.79,-.24,-.34),n=v(-.76,-.63,-.41);
 link(l,m,.194,.73,0x452238);link(m,n,.145,.72,0x79283d);
 link(n,v(-.63,-.87,-.27),.101,.28,0xc5574a);
 return b.mesh('黑红巨手 · 放雕化光');
}

export function bronzeLamp(){
 const b=new Inlay();
 const profile=[[0,.003],[.086,.003],[.086,.015],[.068,.028],[.043,.033],
  [.023,.067],[.022,.125],[.042,.14],[.058,.155],[.104,.17],[.139,.218],[.14,.235],
  [.128,.235],[.119,.212],[.081,.192],[.03,.185],[0,.185]];
 b.add(new T.LatheGeometry(profile.map(row=>new T.Vector2(row[0],row[1])),26),0x59766a,.68);
 for(const [r,y] of [[.084,.013],[.039,.041],[.027,.083],[.032,.128],[.055,.153],[.126,.21],[.14,.231]]){
  b.add(new T.TorusGeometry(r,.0047,6,27).rotateX(PI/2).translate(0,y,0),0xab8556);
 }
 // A rim stamped in relief; no screen-space glare on the bronze body.
 for(let i=0;i<16;i++){
  const a=2*PI*i/16;
  const rim=(u:number,y:number,r:number)=>v(r*sin(a+u),y,r*cos(a+u));
  b.stroke(rim(0,.22,.141),rim(.126,.195,.125),.0031,0xc09455,.82);
  b.stroke(rim(.126,.195,.125),rim(.226,.217,.137),.0024,i%3?0x825d3c:0x548375);
  b.stroke(rim(.081,.17,.105),rim(.124,.184,.112),.0039,i%3?0x3a554b:0x577b6c,.46);
 }
 b.add(new T.CylinderGeometry(.103,.099,.006,23).translate(0,.202,0),0x3b332b);
 for(let i=0;i<10;i++){
  const a=2*PI*i/10;
  b.oval(v(.114*sin(a),.193,.114*cos(a)),v(.008,.011,.008),i%3?0x987541:0x417665);
 }
 b.ridge([v(-.101,.193,0),v(-.169,.23,0),v(-.178,.179,0),v(-.052,.145,0)],.0086,0x856546);
 b.stroke(v(0,.205,0),v(.014,.269,0),.012,0x3b281d,.77);
 return b.mesh('乐上师 · 青铜古灯');
}

export function lotusPetal(){
 const p:number[]=[],c:number[]=[],idx:number[]=[];
 for(let i=0;i<=16;i++){
  const t=i/16,r=Math.sin(PI*Math.pow(t,.91))**.75;
  for(let j=0;j<=8;j++){
   const x=j*.25-1,vein=.5+.5*cos(x*16);
   p.push(x*r*.41,t+.055*sin(PI*t),.47*t*t+.077*x*x*r+.008*vein*r);
   const tint=new T.Color(0x9fcccf).lerp(new T.Color(0xfcffff),Math.min(1,t*.94+.085*vein+.12*Math.abs(x)));
   c.push(tint.r,tint.g,tint.b);
   if(i&&j){const a=i*9+j;idx.push(a-10,a-9,a-1,a-9,a,a-1)}
  }
 }
 return new T.BufferGeometry().setAttribute('position',new T.Float32BufferAttribute(p,3))
  .setAttribute('color',new T.Float32BufferAttribute(c,3)).setIndex(idx);
}
export function crown(){
 const m=new T.InstancedMesh(lotusPetal(),new T.MeshBasicMaterial({
  vertexColors:true,side:T.DoubleSide,transparent:true,depthWrite:false,opacity:.87,forceSinglePass:true,
  toneMapped:false}),18);
 m.name='实莲 · 双层莲瓣';m.frustumCulled=false;return m;
}

/** Freeze the feather fan in a carved, irregular piece of ice. Its pale edge
 * is a grazing highlight on front faces, not a wireframe overlay. */
export function hawkIce(){
 const g=new T.IcosahedronGeometry(1,2);
 const points=g.getAttribute('position');
 for(let i=0;i<points.count;i++){
  const x=points.getX(i),y=points.getY(i),z=points.getZ(i),
    r=1+.043*sin(x*7+y*4+z*9)+.034*cos(x*3-y*9-z*4.5);
  // More headroom by the raised primary feathers than by the shanks.
  points.setXYZ(i,x*r,y*r+.39*x*x+.04,z*r);
 }
 g.computeVertexNormals();
 return new T.Mesh(g,new T.ShaderMaterial({
  transparent:true,depthWrite:false,
  vertexShader:`
   varying vec3 obj,surface,nrm;
   void main(){
    obj=position;
    nrm=normalize(normalMatrix*normal);
    vec4 p=modelViewMatrix*vec4(obj,1.0);
    surface=p.xyz;gl_Position=projectionMatrix*p;
   }`,
  fragmentShader:`
   varying vec3 obj,surface,nrm;
   void main(){
    vec3 n=normalize(nrm);
    float angle=clamp(dot(n,normalize(-surface)),0.,1.);
    float edge=pow(1.-angle,1.75);
    float gleam=pow(max(0.,dot(n,normalize(vec3(.31,.79,.69)))),6.);
    vec2 uv=obj.xy+vec2(.23,-.18)*obj.z;
    float line=abs(uv.y-.23-.34*uv.x-.10*abs(uv.x+.09)+.069*sin(uv.x*7.6));
    float split=(1.-smoothstep(.002,.012+fwidth(line),line))*smoothstep(.13,.94,obj.z);
    vec3 col=mix(vec3(.039,.233,.56),vec3(.35,.83,.98),edge+.51*gleam);
    col+=vec3(.49,.72,.81)*split;
    gl_FragColor=vec4(col,.21+.42*edge+.23*gleam+.23*split);
    #include <colorspace_fragment>
   }`
 }));
}

/** Small drifting banks near the bird, distinct from the mountain seal.
 * Depth-tested, softly torn at the rim, disappearing at the near plane. */
function localClouds(){
 return new T.InstancedMesh(new T.PlaneGeometry(2,2),new T.ShaderMaterial({
  transparent:true,depthWrite:false,
  vertexShader:`
   varying vec2 plane;
   varying float density,phase;
   void main(){
    mat4 pose=modelViewMatrix*instanceMatrix;
    vec4 p=pose[3];plane=position.xy;
    float w=length(pose[0].xyz),h=length(pose[1].xyz);
    phase=12.*instanceMatrix[0][0]+14.*instanceMatrix[2][1];
    p.xy+=plane*vec2(1.9*w,1.28*h);
    density=.174*smoothstep(.9,3.,-p.z)*smoothstep(.06,.5,w);
    gl_Position=projectionMatrix*p;
   }`,
  fragmentShader:`
   varying vec2 plane;
   varying float density,phase;
   void main(){
    vec2 p=plane;
    p.y+=.11*sin(4.9*p.x+phase)+.057*cos(13.*p.x-1.72*p.y+phase);
    float body=1.-smoothstep(.025,.98,dot(p,p));
    float wisp=.8+.2*sin(8.*p.y+cos(5.*p.x)+.62*phase);
    gl_FragColor=vec4(vec3(.5,.8,.67),density*body*wisp);
    #include <colorspace_fragment>
   }`
 }),72);
}

/** No texture fetches or per-frame geometry. Beams and shards have separate
 * depth passes. Particle work is capped on both control schemes. */
export class Glyphs{
 private readonly node=new T.Object3D();
 private readonly colour=new T.Color();
 private readonly direction=v();
 readonly glow=new T.InstancedMesh(new T.IcosahedronGeometry(1,0),tint(0xffffff,.36),210);
 readonly parts=new T.InstancedMesh(new T.OctahedronGeometry(1),tint(0xffffff),260);
 readonly lines=new T.InstancedMesh(new T.CylinderGeometry(.10,1,1,5),tint(0xffffff,.78),410);
 readonly hoops=new T.InstancedMesh(new T.TorusGeometry(1,.017,5,54),tint(0xffffff,.69),20);
 readonly fog=localClouds();
 private readonly all=[this.glow,this.parts,this.lines,this.hoops,this.fog];
 constructor(parent:T.Object3D){
  this.glow.material.blending=T.AdditiveBlending;
  for(const [i,m] of this.all.entries()){
   m.frustumCulled=false;m.name='西坳 · '+['余晖','碎片','锋芒','灵环','雾卷'][i];
   m.renderOrder=[8,4,7,9,1][i];parent.add(m);
  }
 }
 begin(){for(const mesh of this.all)mesh.count=0}
 private stamp(m:T.InstancedMesh,color:number){
  if(m.count>=m.instanceMatrix.count)return;
  this.node.updateMatrix();
  m.setMatrixAt(m.count,this.node.matrix);m.setColorAt(m.count,this.colour.setHex(color));m.count++;
 }
 point(at:T.Vector3,size:number,color:number,stretch=1,angle=0,type:'glow'|'parts'|'fog'='parts'){
  if(size<=.00001)return;
  const n=this.node;n.position.copy(at);n.rotation.set(angle*.37,.3*angle,angle);
  n.scale.set(size,size*stretch,size*.84);this.stamp(this[type],color);
 }
 ray(a:T.Vector3,b:T.Vector3,width:number,color:number){
  if(!(width>.00001))return;
  const n=this.node,d=this.direction.subVectors(b,a),length=d.length();if(length<1e-5)return;
  n.position.copy(a).lerp(b,.5);n.quaternion.setFromUnitVectors(UP,d.normalize());
  n.scale.set(width,length,width);this.stamp(this.lines,color);
 }
 ring(at:T.Vector3,normal:T.Vector3,r:number,color:number,weight=1){
  if(r<=.00001)return;
  const n=this.node;n.position.copy(at);n.quaternion.setFromUnitVectors(Z,normal);
  n.scale.set(r,r*weight,r);this.stamp(this.hoops,color);
 }
 end(){
  for(const m of this.all){
   m.visible=m.count>0;if(!m.visible)continue;
   m.instanceMatrix.needsUpdate=true;
   if(m.instanceColor)m.instanceColor.needsUpdate=true;
  }
 }
}
