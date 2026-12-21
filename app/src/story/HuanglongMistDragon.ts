import * as T from 'three';
import {Inlay,v,type Glyphs} from './HuanglongPursuitArt';

const {PI,sin,cos}=Math,TAU=PI*2;
const {smootherstep:s,lerp}=T.MathUtils;
const UP=v(0,1,0),Z=v(0,0,1);
const nudge=(p:T.Vector3,x:number,y:number,z:number)=>p.clone().add(v(x,y,z));

function wyrmHead(){
 const b=new Inlay(),deep=0x125964,scale=0x2cb391,mist=0x72f6cd;
 b.oval(v(0,0,.08),v(.244,.20,.29),deep);
 b.oval(v(0,-.052,.271),v(.203,.131,.254),scale);
 b.oval(v(0,.005,.412),v(.175,.067,.128),mist);
 b.oval(v(0,-.103,.362),v(.16,.074,.178),0x063347);
 b.oval(v(0,-.17,.302),v(.142,.045,.215),mist);
 for(const side of [-1,1]){
  const q=(x:number,y:number,z:number)=>v(x*side,y,z);
  b.oval(q(.177,.058,.18),v(.096,.045,.112),0xffef9a,side*.23);
  b.oval(q(.213,.061,.213),v(.026,.042,.05),0x173f39);
  b.stroke(q(.061,.07,.264),q(.29,.163,.026),.044,0x9cffd5,.13);
  b.stroke(q(.139,.14,-.04),q(.214,.342,-.39),.047,mist,.51);
  b.stroke(q(.207,.327,-.346),q(.272,.517,-.61),.027,0xfce4a0,.065);
  b.stroke(q(.181,.237,-.21),q(.17,.417,-.27),.023,0xffdc90,.055);
  b.stroke(q(.102,-.012,.48),q(.107,-.103,.515),.018,0xe4fff2,.1);
  b.ridge([q(.138,-.028,.417),q(.41,-.182,.49),q(.62,-.036,.35),
    q(.51,.08,.27),q(.45,.019,.246)],.009,0xa2f6cd);
  for(let j=0;j<5;j++){
   b.stroke(q(.11,.12-j*.059,-.03),q(.42+.033*j,.24-j*.104,-.46),.081-j*.006,j%2?scale:mist,.034);
  }
 }
 return b.mesh('雾蛟 · 分须双角');
}

/** Airborne serpentine body and frayed fin. The existing mist map is not
 * opened; all geometry is a short-lived layer on the western stage. */
export class BellWyrm{
 readonly head=wyrmHead();
 private readonly path:T.Vector3[];
 private readonly across=v();
 private readonly above=v();
 private readonly axis=v();
 private readonly local=v();
 private readonly body;
 private readonly radial:number;
 private readonly pos:T.BufferAttribute;
 private readonly haze=v();
 constructor(parent:T.Group,compact:boolean){
  const n=compact?34:50,m=this.radial=compact?7:10;
  this.path=Array.from({length:n+1},()=>v());
  this.pos=new T.BufferAttribute(new Float32Array((n+1)*(m+1)*3),3).setUsage(T.DynamicDrawUsage);
  const uv=[],idx=[];
  for(let i=0;i<=n;i++)for(let j=0;j<=m;j++){
   const k=i*(m+1)+j;
   uv.push(i/n,j/m);
   if(i&&j)idx.push(k-m-2,k-1,k,k-m-2,k,k-m-1);
  }
  const geo=new T.BufferGeometry().setAttribute('uv',new T.Float32BufferAttribute(uv,2))
   .setAttribute('position',this.pos).setIndex(idx);
  this.body=new T.Mesh(geo,new T.ShaderMaterial({
   uniforms:{drift:{value:0},density:{value:0}},
   transparent:true,side:T.DoubleSide,forceSinglePass:true,depthWrite:false,
   vertexShader:`varying vec2 band;
    void main(){band=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
   fragmentShader:`varying vec2 band;uniform float drift,density;
    void main(){
     float x=band.x,a=band.y*6.283185;
     float spine=(1.+sin(a))*.5;
     float crest=pow(spine,12.);
     float scales=pow(.5+.5*cos(147.*x+sin(6.*a-22.*x)+drift),4.);
     float wisp=.53+.21*cos(22.*x+sin(3.*a)+drift)+.25*sin(12.*a+2.*drift+43.*x);
     vec3 col=mix(vec3(.008,.099,.132),vec3(.052,.56,.34),spine);
     col+=vec3(.43,.58,.21)*crest+vec3(.07,.27,.19)*scales+.064*wisp;
     gl_FragColor=vec4(col,(.45+.31*wisp+.24*crest)*density*(1.-smoothstep(.74,1.,x)));
     #include <colorspace_fragment>
    }`
  }));this.body.frustumCulled=false;this.body.renderOrder=3;this.body.name='雾蛟 · 青鳞';
  parent.add(this.head,this.body);this.hide();
 }
 hide(){this.body.visible=this.head.visible=false}
 draw(fx:Glyphs,h:T.Vector3,w:T.Vector3,t:number,birth:number,rush:number,coil:number,cut:number){
  if(birth<.01||cut>.997){this.hide();return false}
  const n=this.path.length-1,m=this.radial,k=birth*(1-cut),bob=sin(t*1.2)*.16;
  const high=nudge(h,1.7,3.78+bob,-.44);
  const near=nudge(w,-1.66,2.38,-.64);
  const from=high.lerp(near,rush);from.y+=.42*sin(rush*PI);
  const length=lerp(6.74,9.58,rush)*birth;
  for(let i=0;i<=n;i++){
   const u=i/n,curve=u*TAU*1.36+t*.71;
   const p=this.path[i].copy(from),wave=s(u,0,.25);
   p.x-=length*u;
   p.y+=sin(u*1.22*PI)*(.79+1.15*rush)+wave*.56*sin(curve);
   p.z+=-.56*u+.92*wave*cos(curve+.7);
   if(coil>0){
    const angle=3.78-u*TAU*1.1+coil*.42;
    this.local.set(w.x+1.78*sin(angle),w.y+2.17-u*1.94,w.z+1.72*cos(angle));
    p.lerp(this.local,coil);
   }
   p.y+=.44*cut*cos(i*3.69);p.z+=.87*cut*sin(i*2.85);
  }
  const head=this.head;head.position.copy(this.path[0]);
  head.scale.setScalar(k*(1.12-.25*coil));
  this.axis.subVectors(w,head.position);this.axis.y+=1.07;
  if(rush<.9)this.axis.lerp(this.local.set(.99,-.32,.22),.83*(1-rush));
  head.quaternion.setFromUnitVectors(Z,this.axis.normalize());
  head.visible=this.body.visible=true;
  for(let i=0;i<=n;i++){
   const u=i/n,p=this.path[i];
   const d=this.axis.subVectors(this.path[Math.max(0,i-1)],this.path[Math.min(n,i+1)]).normalize();
   const right=this.across.crossVectors(d,UP).normalize(),up=this.above.crossVectors(right,d).normalize();
   const width=(.159+.10*sin(u*PI))*(1-.89*u**2)*(1+.11*sin(t+u*72))*k;
   for(let j=0;j<=m;j++){
    const a=TAU*j/m;
    this.local.copy(p).addScaledVector(right,cos(a)*width).addScaledVector(up,sin(a)*width);
    this.pos.setXYZ(i*(m+1)+j,this.local.x,this.local.y,this.local.z);
   }
   if(i%2===0){
    this.haze.copy(p).addScaledVector(up,width*1.44).addScaledVector(d,-width);
    fx.ray(p,this.haze,width*.59,0x91e8b6);
    fx.point(p,.13+width*2.08,0x8aefaa,1,.75*t+i,'fog');
    this.haze.copy(p).addScaledVector(right,width*sin(3.4*i+t));
    fx.point(this.haze,width*1.43,0x0cac90,1.06,.34*i,'glow');
   }
  }
  this.body.material.uniforms.drift.value=t;this.body.material.uniforms.density.value=k;
  this.pos.needsUpdate=true;return true;
 }
}
