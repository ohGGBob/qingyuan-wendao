import * as T from 'three';

// Same summit floor and centre line as assemblyHall. The flat part of the
// front spans x = +/-3.5 at every height; use it for both glancing contacts.
export const SILVER_HALL={half:4.45,front:14.22,back:23.78,floor:24,top:29.32} as const;
export const SILVER_CLOSED=1.4;
const {front,back,floor,top,half}=SILVER_HALL;
const mid=(front+back)/2;
type Pt=[number,number,number];

// Eight leaves. Cut the corners clear of the six old lanterns; the skirt
// tucks inside the stone feet and the shoulders fold below the braces.
// They share exact vertices all the way up, including the two fan caps.
function envelope(){
 const positions:number[]=[],panel:number[]=[];
 const ring=(y:number,x:number):Pt[]=>{
  const lo=front+x-3.5,hi=back-x+3.5;
  return [[-3.5,y,front],[3.5,y,front],[x,y,lo],[x,y,hi],
   [3.5,y,back],[-3.5,y,back],[-x,y,hi],[-x,y,lo]];
 };
 const rings=[ring(floor,4.31),ring(floor+.36,half),ring(28.72,half),ring(top,3.62)];
 const vertex=(p:Pt,u:number,a:number)=>{
  positions.push(...p);panel.push(u,a);
 };
 for(let k=0;k<8;k++){
  const j=(k+1)%8;
  for(let r=1;r<rings.length;r++){
   const lo=rings[r-1],hi=rings[r],span=k%2?1.34:k%4?7.66:7;
   vertex(lo[k],0,span);vertex(hi[k],0,span);vertex(hi[j],span,span);
   vertex(lo[k],0,span);vertex(hi[j],span,span);vertex(lo[j],span,span);
  }
  const crown=rings[rings.length-1],foot=rings[0];
  vertex([0,top,mid],0,0);vertex(crown[j],0,0);vertex(crown[k],0,0);
  vertex([0,floor,mid],0,-1);vertex(foot[k],0,-1);vertex(foot[j],0,-1);
 }
 const geometry=new T.BufferGeometry();
 geometry.setAttribute('position',new T.Float32BufferAttribute(positions,3));
 geometry.setAttribute('panel',new T.Float32BufferAttribute(panel,2));
 geometry.computeVertexNormals();geometry.computeBoundingSphere();
 return geometry;
}

// A front of silver runs up the sides, then folds in from the edges of
// the ceiling. Only opacity changes. The closed veil does not deform,
// even for one frame, and its faces never push the camera or the player.
const vertexShader=/* glsl */`
 attribute vec2 panel;
 varying vec2 cloth;
 varying vec3 local;
 varying float grazing;
 void main(){
  vec4 eye=modelViewMatrix*vec4(position,1.);
  local=position;
  cloth=panel;
  grazing=1.-abs(dot(normalize(normalMatrix*normal),normalize(-eye.xyz)));
  gl_Position=projectionMatrix*eye;
 }
`;

const fragmentShader=/* glsl */`
 varying vec2 cloth;
 varying vec3 local;
 varying float grazing;
 uniform float age;
 uniform float phase;
 uniform vec3 hall,exitTear;
 float thread(float d,float thickness){
  float aa=max(.002,.64*fwidth(d));
  return 1.-smoothstep(max(0.,thickness-aa),thickness+aa,abs(d));
 }
 void main(){
  vec2 p=local.xz-vec2(0.,hall.z);
  float y=local.y-hall.x;
  float height=hall.y-hall.x;
  bool wall=cloth.y>.5;
  bool floorPane=cloth.y<-.5;
  float u=cloth.x;
  float side=min(u,cloth.y-u);
  float edge=wall?min(side,min(y,height-y)):min(3.62-abs(p.x),4.78-abs(p.y));
  float radius=max(abs(p.x)/3.62,abs(p.y)/4.78);
  float boundary=sin(3.14159265*u/max(1.,cloth.y));
  float ready=wall ? .016+.642*y/height+.072*boundary*(1.-y/height) : .658+.692*(1.-radius);
  if(floorPane)ready=.28*(1.-radius);
  float elapsed=age-ready;
  float filled=smoothstep(-.035,.048,elapsed);
  float shine=(1.-smoothstep(.0,.112,abs(elapsed)))*(1.-smoothstep(1.22,1.40,age));
  #ifdef QUIET
   shine*=.33;
  #endif
  float hem=thread(edge-.065,.012)+.48*thread(edge-.153,.006);
  float sill=1.-smoothstep(.0,.35,abs(edge));
  float ripple=0.,curl=0.,binding=0.,seam=0.;
  // Material-space silver thread. Keep the mouths of both contacts
  // clear; the closed carrier never reacts to a strike. The separate
  // nap from HuanglongQuiver belongs solely to the later green claw.
  if(wall){
   // Horizontal cloud scrolls below the shin and along the eaves.
   float a=u*6.2831853*floor(cloth.y*1.26+.5)/cloth.y;
   float beam=min(y,height-y);
   float way=beam-.34-.058*sin(a)-.023*sin(2.*a);
   curl=.39*thread(way,.012)+.20*thread(way-.064,.006);
   #ifndef SMALL
    curl+=.37*thread(length(vec2(sin(a*.5)*.29,beam-.34))-.074,.009);
   #endif
   float frame=1.-smoothstep(.28,1.04,side);
   float reach=1.-smoothstep(.13,.86,beam);
   float longPanel=step(2.,cloth.y);
   float border=max(reach,frame);
   float bead=abs(fract((y-.31)/.69+.5)-.5)*.69;
   float tuck=abs(side-.283)+bead*.58;
   float gate=thread(tuck-.081,.009)+.38*thread(tuck-.143,.006);
   float stem=thread(side-.283,.006)*smoothstep(.20,.27,bead);
   binding=longPanel*(gate+.65*stem)*smoothstep(.32,.76,beam);
   // A few lifted warp threads pick out the stationary plane. Scaled
   // for the width of each leaf so the last repeat ends at a selvage.
   float loops=floor(cloth.y*1.06+.5);
   float warp=6.2831853*loops*u/cloth.y;
   float bow=.42*sin(y*1.18)+.21*sin(y*2.36);
   float silk=sin(.5*(warp+bow));
   seam=thread(silk,.036)*(.073+.17*border);
   #ifndef SMALL
    seam+=.057*thread(sin(.5*(warp+bow-.195)),.021);
   #endif
   float weft=5.3*u+.92*sin(.97*y+2.08*u);
   ripple=pow(.5+.5*sin(weft+phase),6.)*(.17+.83*sill);
   #ifndef SMALL
    ripple+=.16*pow(.5+.5*sin(3.8*weft+.84*y),12.);
   #endif
  }else{
   float r=length(p);
   float petal=.12*cos(8.*atan(p.y,p.x+.00001));
   curl=.45*thread(r-1.21-petal,.026)+.16*thread(r-1.31-petal,.014);
  }
  // A transparent sightline across the mouth of the hall is deliberate:
  // both stopped contacts and the speaker beyond must still read.
  float silver=.13+.24*sill+.34*grazing+.21*ripple;
  float threadLight=hem+.85*curl+.69*binding+seam;
  vec3 c=mix(vec3(.19,.35,.48),vec3(.82,.96,1.),clamp(silver,0.,1.));
  // A thin cold ridge with a darker lining reads as a closed edge,
  // without filling the central sightline or whitening the speaker.
  float channel=thread(edge-.108,.023);
  c=mix(c,vec3(.007,.049,.097),.74*channel);
  c+=vec3(.62,.76,.92)*(threadLight+.98*shine);
  float opacity=.113+.132*grazing+.20*sill+.089*ripple+.55*threadLight+.16*channel;
  if(!wall)opacity*=floorPane ? .23 : .69;
  // The chapter 734 breach is local to the front leaf, never the
  // two much earlier tests of the unbroken 733 wall.
  if(exitTear.z>.001 && abs(local.z-14.22)<.003){
   vec2 d=(local.xy-exitTear.xy)*vec2(1.,.67);
   float a=atan(d.y,d.x);
   float r=length(d)-exitTear.z*(1.+.088*cos(7.*a)+.041*sin(17.*a));
   opacity*=smoothstep(-.024,.036,r);
   float cut=1.-smoothstep(.017,.083,abs(r));
   c=mix(c,vec3(.77,.92,1.04),.83*cut);
   opacity+=.53*cut*step(-.021,r)*smoothstep(.06,.31,exitTear.z);
  }
  gl_FragColor=vec4(c,clamp(opacity*filled+.71*shine,0.,.92));
 }
`;

export function makeHuanglongSilver(parent:T.Object3D,reduced:boolean,compact:boolean){
 const root=new T.Group();
 root.name='警钟厅 · 银幕';
 const uniforms={
  age:{value:0},phase:{value:0},hall:{value:new T.Vector3(floor,top,mid)},exitTear:{value:new T.Vector3()},
 };
 const material=new T.ShaderMaterial({
  name:'四壁 · 银光合拢',uniforms,vertexShader,fragmentShader,
  defines:{...(reduced?{QUIET:1}:{}),...(compact?{SMALL:1}:{})},
  transparent:true,depthWrite:false,depthTest:true,side:T.DoubleSide,
  forceSinglePass:true,toneMapped:false,
  polygonOffset:true,polygonOffsetFactor:1,polygonOffsetUnits:1,
 });
 const shell=new T.Mesh(envelope(),material);
 shell.renderOrder=12;
 shell.name='四壁 · 银幕内沿';
 root.add(shell);root.visible=false;parent.add(root);
 let closed=false,disposed=false;
 return {
  root,
  get sealed(){return !disposed&&root.visible&&closed},
  exitTear(x:number,y:number,radius:number){
   if(disposed)return;
   uniforms.exitTear.value.set(x,y,Number.isFinite(radius)?Math.max(0,Math.min(1.25,radius)):0);
  },
  update(elapsed:number,clock:number){
   if(disposed)return;
   const live=Number.isFinite(elapsed)&&elapsed>=0;
   root.visible=live;
   closed=live&&elapsed>=SILVER_CLOSED;
   uniforms.age.value=live?Math.min(elapsed,SILVER_CLOSED):0;
   // A frozen shield samples exactly the same material state throughout
   // the dialogue and both impacts, independent of variable frame steps.
   uniforms.phase.value=live&&!closed&&!reduced&&Number.isFinite(clock)
    ? .28*(1-elapsed/SILVER_CLOSED)*Math.sin(clock*.83):0;
  },
  dispose(){
   if(disposed)return;
   disposed=true;closed=false;root.visible=false;
   root.removeFromParent();root.clear();shell.geometry.dispose();material.dispose();
  },
 };
}
