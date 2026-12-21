import * as T from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';

const V=(x=0,y=0,z=0)=>new T.Vector3(x,y,z);
export function jadeCinders(){
 const n=168;const pos=new Float32Array(n*3),salt=new Float32Array(n*3);
 for(let i=0;i<n;i++){
  const a=i*2.39996323,t=i/(n-1);
  const r=1.22+5.63*Math.sin(t*3.14159);
  pos.set([r*Math.sin(a),.8+22*t,r*Math.cos(a)*.51],i*3);
  salt.set([Math.sin(i*3.97),Math.cos(i*5.71),.5+.49*Math.sin(i*11.1)],i*3);
 }
 const g=new T.BufferGeometry();g.setAttribute('position',new T.BufferAttribute(pos,3));g.setAttribute('aSalt',new T.BufferAttribute(salt,3));
 const m=new T.ShaderMaterial({name:'法相衣缘 · 零落玉屑',transparent:true,depthWrite:false,toneMapped:false,uniforms:{uGain:{value:0},uSpread:{value:0}},
  vertexShader:`
   uniform float uGain,uSpread;attribute vec3 aSalt;varying vec3 vFleck;
   void main(){
    vec3 q=position;
    q.x+=uSpread*(5.8*aSalt.x+2.9*sin(q.y*.71));
    q.z+=uSpread*(4.4*aSalt.y-1.1*q.x);
    q.y+=uSpread*(9.1*aSalt.z+1.3*aSalt.x);
    vec4 eye=modelViewMatrix*vec4(q,1.);gl_Position=projectionMatrix*eye;
    gl_PointSize=clamp((2.4+aSalt.z*4.9)*53./max(8.,-eye.z),1.3,9.);
    vFleck=aSalt;
   }`,
  fragmentShader:`
   uniform float uGain;varying vec3 vFleck;
   void main(){
    vec2 p=2.*gl_PointCoord-1.;
    float a=1.-smoothstep(.08,.98,length(p));if(a<.003)discard;
    vec3 col=mix(vec3(.09,1.62,1.20),vec3(2.24,1.56,.37),smoothstep(.3,.98,vFleck.z));
    gl_FragColor=vec4(col,min(1.,uGain*1.35*a));
    #include <colorspace_fragment>
   }`
 });
 const mesh=new T.Points(g,m);mesh.name=m.name;mesh.frustumCulled=false;mesh.renderOrder=24;
 return {mesh,update(visibility:number,spread:number){mesh.visible=visibility>.006;m.uniforms.uGain.value=visibility;m.uniforms.uSpread.value=spread;}};
}
export function makeSmallSoul(){
 const root=new T.Group();root.name='落云宗 · 寸许元婴';
 const mint=(skin:boolean)=>new T.ShaderMaterial({
  transparent:true,depthWrite:false,toneMapped:false,uniforms:{uGain:{value:0}},
  vertexShader:`
   varying vec3 vNormal,vEye,vObj;
   void main(){vec4 p=modelViewMatrix*vec4(position,1.);vNormal=normalMatrix*normal;vEye=-p.xyz;vObj=position;gl_Position=projectionMatrix*p;}
  `,
  fragmentShader:`
   uniform float uGain;varying vec3 vNormal,vEye,vObj;
   void main(){
    vec3 n=normalize(vNormal);float sp=clamp(dot(normalize(vEye),n),0.,1.);
    float wrap=smoothstep(-.38,.70,dot(n,normalize(vec3(-.42,.86,.33))));
    float rim=pow(1.-sp,2.1);
    vec3 col=mix(vec3(.016,.18,.135),vec3(.185,.69,.54),.15+.85*wrap);
    col*=mix(.64,1.,smoothstep(-.06,.061,vObj.y));
    col=mix(col,vec3(.76,.84,.48),.69*rim);
    gl_FragColor=vec4(col*${skin?'1.05':'.89'},uGain*(.71+.28*rim));
    #include <colorspace_fragment>
   }
  `
 });
 const face=mint(true),tint=mint(false);
 const halo=new T.MeshBasicMaterial({color:0xa8db99,transparent:true,depthWrite:false,toneMapped:false});
 const ell=(x:number,y:number,z:number,a:number,b:number,c:number)=>{
  return new T.SphereGeometry(1,10,7).scale(a,b,c).translate(x,y,z);
 };
 const make=(geos:T.BufferGeometry[],material:T.Material)=>{
  const g=mergeGeometries(geos);geos.forEach(a=>a.dispose());
  const mesh=new T.Mesh(g,material);mesh.renderOrder=27;root.add(mesh);return mesh;
 };
 // At this scale the eyes and hands move as separate silhouettes. Carry
 // one closed jade robe through the entire return; no pasted portrait.
 const skull=new T.Group();skull.name='青婴 · 俯首';skull.position.set(0,.033,.005);root.add(skull);
 skull.add(make([ell(0,0,0,.027,.030,.024),ell(0,.026,-.012,.012,.013,.013)],face));
 const lacquer=new T.MeshBasicMaterial({color:0x153f42,transparent:true,depthWrite:false,toneMapped:false});
 const eyelids=make([ell(-.010,0,.022,.0039,.00136,.0014),ell(.010,0,.022,.0039,.00136,.0014)],lacquer);
 eyelids.name='青婴 · 合眼';eyelids.renderOrder=28;skull.add(eyelids);
 const lips=make([ell(0,0,0,.0033,.00108,.00091)],lacquer);
 lips.name='青婴 · 呵欠';lips.position.set(0,-.010,.0235);lips.renderOrder=28;skull.add(lips);
 const sleeves=[-1,1].map(side=>{
  const pivot=new T.Group();pivot.position.set(side*.018,.003,.0003);
  pivot.name=side<0?'青婴 · 左袖':'青婴 · 右袖';root.add(pivot);
  pivot.add(make([ell(side*.004,-.015,.005,.010,.019,.011)],tint));
  pivot.add(make([ell(side*.005,-.034,.008,.0062,.008,.0076)],face));return pivot;
 });
 make([ell(0,-.012,0,.023,.028,.019),ell(-.015,-.029,.015,.017,.012,.018),
  ell(.015,-.027,.016,.017,.012,.018)],tint);
 const ring=new T.Mesh(new T.TorusGeometry(.065,.0029,5,30).rotateX(Math.PI/2),halo);
 ring.renderOrder=26;root.add(ring);
 const delta=V(),ramp=T.MathUtils.smootherstep;
 return {root,update(head:T.Vector3,anchor:T.Vector3,visibility:number,p:number,clock:number,reduced:boolean){
  root.visible=visibility>.006;
  if(!root.visible)return;
  const shift=reduced?0:Math.sin(clock*2.7),play=reduced?0:ramp(p,.265,.31)*(1-ramp(p,.395,.466));
  const yawn=reduced?0:ramp(p,.447,.49)*(1-ramp(p,.505,.555));
  const returnToCrown=ramp(p,.537,.631);
  root.position.copy(delta.copy(head).sub(anchor));
  root.position.y+=.224+.008*shift-.127*returnToCrown;
  root.rotation.set((reduced?0:.55)*returnToCrown,2.91+.17*shift,.04*shift,'YXZ');
  skull.rotation.set(.19*play-.295*yawn,.21*play*shift,.09*yawn);
  eyelids.scale.y=1-.57*yawn;
  lips.scale.set(1+.27*yawn,1+3.82*yawn,1);
  sleeves[0].rotation.set(-.17-.49*play*(1-.7*shift)-1.68*yawn,.08,-.15-.43*yawn);
  sleeves[1].rotation.set(-.19-.48*play*(1+.7*shift)-1.58*yawn,-.08,.15+.41*yawn);
  ring.scale.setScalar(1-.82*returnToCrown);
  face.uniforms.uGain.value=.94*visibility;tint.uniforms.uGain.value=.84*visibility;
  halo.opacity=.36*visibility;lacquer.opacity=.89*visibility;
 }};
}
