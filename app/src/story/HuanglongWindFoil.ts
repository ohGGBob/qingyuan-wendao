import * as T from 'three';
import {fireFront,smooth,throatX,type WindCounter} from './HuanglongWindCounter';

// One draw, no timers or particle emitters. A tongue rises from the rim of
// the existing inferno. On a catch its ember threads climb the *moving*
// wind column; when missed they fold back down into the fire at the elder.
const {sin,cos,PI,max,min,sqrt}=Math;
const strands=7,segments=46,sparks=16;
const vertices=2*(strands*(segments+1)+sparks*3);
export class WindFoil {
 private readonly geo=new T.BufferGeometry();
 private readonly xyz=new T.BufferAttribute(new Float32Array(vertices*3),3).setUsage(T.DynamicDrawUsage);
 private readonly ink=new T.BufferAttribute(new Float32Array(vertices*4),4).setUsage(T.DynamicDrawUsage);
 private readonly mat=new T.ShaderMaterial({
  side:T.DoubleSide,transparent:true,forceSinglePass:true,depthWrite:false,toneMapped:false,
  uniforms:{age:{value:0}},
  vertexShader:`
   attribute vec4 ink;
   varying vec4 line;
   void main(){
    line=ink;
    gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
   }`,
  fragmentShader:`
   varying vec4 line;
   uniform float age;
   void main(){
    float u=line.x,h=abs(line.y);
    float flare=.032*sin(31.*u-age*12.)+.054*sin(17.*u+4.*line.y-age*8.);
    float hot=1.-smoothstep(.04,.31,h+flare);
    float body=1.-smoothstep(.24,.68,h+flare);
    float edge=1.-smoothstep(.5,.995,h+flare);
    float ember=1.-smoothstep(.008,.05,abs(h-.48+flare));
    float v=line.z;
    vec3 colour=mix(vec3(.59,.024,.009),vec3(.047,.34,.54),v);
    colour+=body*mix(vec3(.78,.21,.025),vec3(.4,.47,.49),v);
    colour+=hot*mix(vec3(.62,.82,.23),vec3(.92,.94,1.),v);
    colour+=ember*mix(vec3(.81,.42,.13),vec3(.57,.77,.86),v);
    gl_FragColor=vec4(colour,edge*(.64+.33*body)*line.w);
   }`
 });
 private readonly mesh=new T.Mesh(this.geo,this.mat);
 private readonly path=Array.from({length:segments+1},()=>new T.Vector3());
 private cursor=0;
 constructor(parent:T.Object3D,private reduced:boolean){
  const indices:number[]=[];
  let at=0;
  for(let k=0;k<strands+sparks;k++){
   for(let i=0;i<(k<strands?segments:2);i++,at+=2)indices.push(at,at+1,at+2,at+2,at+1,at+3);
   at+=2;
  }
  this.geo.setIndex(indices);
  this.geo.setAttribute('position',this.xyz);
  this.geo.setAttribute('ink',this.ink);
  this.mesh.name='太玄八卦图 · 风卷余烬';
  this.mesh.visible=false;
  this.mesh.frustumCulled=false;
  this.mesh.renderOrder=4;
  parent.add(this.mesh);
 }
 private brush(p:T.Vector3,u:number,dx:number,dy:number,width:number,white:number,alpha:number){
  const j=this.cursor,f=width/max(.0001,sqrt(dx*dx+dy*dy));
  this.xyz.setXYZ(j,p.x-f*dy,p.y+f*dx,p.z);
  this.xyz.setXYZ(j+1,p.x+f*dy,p.y-f*dx,p.z);
  this.ink.setXYZW(j,u,-1,white,alpha);this.ink.setXYZW(j+1,u,1,white,alpha);
  this.cursor+=2;
 }
 update(c:WindCounter|undefined,origin:T.Vector3,clock:number){
  this.mesh.visible=!!c&&c.travel>0;
  if(!c||!this.mesh.visible)return;
  this.mesh.position.copy(origin);
  const t=clock*(this.reduced?.12:1);
  this.mat.uniforms.age.value=t;
  const caught=c.phase==='caught',post=c.recoil,side=c.side;
  const strength=smooth(c.travel/.19)*(1-smooth((post-.64)/.36));
  const white=caught?smooth(post*2):0;
  this.cursor=0;
  for(let k=0;k<strands;k++){
   for(let j=0;j<=segments;j++){
    const u=j/segments,p=this.path[j];
    const along=c.travel*u+post*.91*(1-u);
    fireFront(p,along,side);
    const w=smooth((post-(1-u)*.44)/.56);
    if(w>0){
     if(caught){
      const a=PI*w*2.13;
      p.x+=(throatX*c.tilt-p.x)*w+.54*side*sin(a);
      p.y+=w*2.15;
      p.z+=.57*sin(a*.76);
     }else{
      p.x-=side*w*1.66;
      p.y-=w*3.03;
      p.z+=.54*sin(w*PI);
     }
    }
    // Satellites are split at the trailing end; they converge exactly
    // on the simulated tip rather than indicating multiple attack lanes.
    const a=k*2.47+t*2.65+u*6.23;
    const split=(1-u)*(.90+.13*sin(12*u+k));
    if(k){
     p.x+=cos(a)*split;
     p.y+=sin(a)*split*.68;
     p.z+=sin(a)*split*.82;
    }else{
     p.x+=sin(a*3)*split*.05;
     p.z+=.022;
    }
   }
   for(let j=0;j<=segments;j++){
    const u=j/segments,p=this.path[j],a=this.path[max(0,j-1)],b=this.path[min(segments,j+1)];
    const shape=sqrt(max(0,sin(PI*u)))*(.45+.61*u);
    const width=(k===0?.52:k<3?.148:.069)*(.04+shape+.32*smooth((u-.89)/.11))*(1-.53*post);
    const opacity=strength*(k?.66:1)*smooth(u*6)*(1-smooth((u-.985)/.015)*.27);
    this.brush(p,u,b.x-a.x,b.y-a.y,width,white,opacity);
   }
  }
  const p=this.path[0],tip=this.path[segments];
  for(let k=0;k<sparks;k++){
   const a=PI*2*k/sparks+.43*cos(2.7*k);
   const r=post*(1.1+.44*sin(5*k))+.14+.09*cos(t*5+k);
   const alt=sin(a),straight=cos(a);
   const alpha=strength*(this.reduced?.42:.88);
   for(let j=0;j<3;j++){
    const step=r+(j-1)*(.07+.21*post);
    p.set(tip.x+straight*step,tip.y+alt*step,tip.z+.028);
    this.brush(p,j*.5,straight,alt,j===1?.046:0,white,j===1?alpha:0);
   }
  }
  this.xyz.needsUpdate=this.ink.needsUpdate=true;
 }
 dispose(){this.mesh.removeFromParent();this.geo.dispose();this.mat.dispose()}
}
