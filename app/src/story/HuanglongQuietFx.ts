import * as T from 'three';
import {HL_ROOM} from '../world/HuanglongLodge';
import {blankQuiet,quietScene,sealPose,inhaleStart,inhaleEnd,noteIn,noteAway,standSeconds} from './HuanglongQuietRules';

type Clock={stage:string;page:number;clock:number;elapsed:number};
const {smootherstep:s,lerp}=T.MathUtils;
const v=(x=0,y=0,z=0)=>new T.Vector3(x,y,z);
const {outside,window:casement,note}=HL_ROOM;
const point=({x,y,z}:typeof note)=>v(x,y,z);
const from=point(outside),through=point(casement),to=point(note);
const anchor=T.MathUtils.clamp;
function glimmer(size:number,transmission:boolean){
 const mat=new T.ShaderMaterial({
  transparent:true,depthWrite:false,blending:T.AdditiveBlending,toneMapped:false,
  uniforms:{age:{value:0},weight:{value:0}},
  vertexShader:`
    varying vec2 at;
    void main(){
      at=uv*2.-1.;
      vec4 q=modelViewMatrix*vec4(0.,0.,0.,1.);
      q.xy+=position.xy;
      gl_Position=projectionMatrix*q;
    }`,
  fragmentShader:`
    varying vec2 at;
    uniform float age, weight;
    void main(){
      vec2 p=at;
      float r=length(p), soft=exp(-5.1*r*r);
      ${transmission?`
        float streak=exp(-abs(p.y)*69.-abs(p.x)*3.9)+.35*exp(-abs(p.x)*90.-abs(p.y)*6.);
        vec3 cold=vec3(.43,.71,1.)*(.43*soft+streak)+vec3(1.)*(.85*exp(-14.*r));
      `:`
        float top=smoothstep(-.12,.58,p.y);
        float a=sin(p.y*10.-age*5.)+.42*cos(age*8.-p.y*14.);
        p.x+=top*(.11*a+.023);
        p.y+=.045;
        float body=length(p*vec2(3.9+top*3.,2.38));
        float fork=length(vec2((p.x-.095+top*.25)*9.,p.y*2.84));
        float flame=1.-smoothstep(.24,1.1,body-.15*a*top);
        float edge=(1.-smoothstep(.16,.98,fork))*top;
        vec3 cold=vec3(.42,.09,.98)*soft*.55
          +vec3(.69,.21,.95)*flame+vec3(.30,.57,1.)*edge
          +vec3(.84,.90,1.)*exp(-body*body*4.4);
      `}
      gl_FragColor=vec4(cold,weight*(1.-smoothstep(.81,1.,r)));
    }`
 });
 const mesh=new T.Mesh(new T.PlaneGeometry(size,size),mat);
 mesh.frustumCulled=false;
 return mesh;
}

// A ribbon of violet fire, not an attack beam. Its first and last points
// come from the current rig; the mouth does not remain at standing height.
function filament(){
 const chain=new T.InstancedMesh(new T.IcosahedronGeometry(1,0),
  new T.MeshBasicMaterial({color:0xd1a0ff,toneMapped:false,transparent:true,
   blending:T.AdditiveBlending,depthWrite:false}),36);
 chain.frustumCulled=false;
 return chain;
}
function frost(){
 const material=new T.ShaderMaterial({transparent:true,depthWrite:false,
  toneMapped:false,blending:T.AdditiveBlending,
  uniforms:{strength:{value:0}},
  vertexShader:`
   varying vec2 st;
   void main(){
    st=uv*2.-1.;
    vec4 c=modelViewMatrix*instanceMatrix*vec4(0.,0.,0.,1.);
    c.xy+=position.xy*length(instanceMatrix[0].xyz);
    gl_Position=projectionMatrix*c;
   }`,
  fragmentShader:`
    varying vec2 st;
    uniform float strength;
    void main(){
     float r=dot(st,st);
     gl_FragColor=vec4(.18,.90,.84,exp(-r*4.)*(1.-smoothstep(.6,1.,r))*strength);
    }`
 });
 const dust=new T.InstancedMesh(new T.PlaneGeometry(.074,.092),material,39);
 dust.frustumCulled=false;
 return dust;
}

export function notePosition(out:T.Vector3,page:number,t:number,reduced=false){
 // Travel through the open window. Moving through the wall would be
 // particularly noticeable when the user pauses during the entrance.
 const cross=(u:number)=>u<.26?
   out.copy(from).lerp(through,u/.26):
   out.copy(through).lerp(to,(u-.26)/.74);
 if(!page)return cross(s(t,0,noteIn));
 const turn=.94;
 if(t<=turn){
  const w=2*Math.PI*s(t,0,turn);
  return out.copy(to).add(v(.28*Math.sin(w),.089*(1-Math.cos(w)),(reduced?.12:.31)*(Math.cos(w)-1)));
 }
 return cross(1-s(t,turn,noteAway));
}

export class HuanglongQuietFx {
 readonly root=new T.Group();
 readonly proof=blankQuiet();
 readonly flame=glimmer(.196,false);
 readonly white=glimmer(.51,true);
 readonly line=filament();
 readonly aura=frost();
 private readonly grain=new T.Object3D();
 private readonly start=v();
 private readonly end=v();
 private readonly head=v();
 private readonly tail=v();
 private readonly last=v();
 private readonly up=v(0,1,0);
 private readonly curve=v();
 private readonly axis=v();
 private readonly lampBase:T.Color;
 private inbound=false;
 private outbound=false;
 private atMouth=false;
 private previous='';
 private shownFire=false;
 constructor(parent:T.Object3D,private lamp:T.PointLight,private reduced=false){
  this.lampBase=lamp.color.clone();
  this.root.name='静室 · 寒焰与传音';
  this.flame.name='掌间 · 紫罗极火';
  this.white.name='东窗 · 白光';
  this.line.name='收焰 · 如丝';
  this.aura.name='入定 · 青光';
  this.root.add(this.flame,this.white,this.line,this.aura);
  parent.add(this.root);
  this.root.visible=false;
 }
 private glow(light:typeof this.flame,strength:number,t:number){
  light.visible=strength>.001;
  light.material.uniforms.weight.value=strength;
  light.material.uniforms.age.value=this.reduced?1.6:t;
 }
 private strand(t:number,time:number,white=false){
  const obj=this.grain;
  const u=anchor((t-inhaleStart)/(inhaleEnd-inhaleStart),0,1);
  const lo=s(u,.51,1),hi=s(u,0,.50);
  this.line.visible=white?t>0:hi-lo>.002;
  if(!this.line.visible)return;
  this.line.material.color.setHex(white?0xeafaff:0xc5a3ff);
  const at=(n:number,out:T.Vector3)=>{
   if(white)return notePosition(out,this.proof.page,Math.max(.001,t-.18*n),this.reduced);
   const f=lerp(lo,hi,n);
   out.copy(this.start).lerp(this.end,f);
   const curl=Math.sin(f*Math.PI);
   out.y+=.059*curl;
   out.x+=.018*curl*Math.sin(f*6-time*3.4);
   out.z-=.023*curl;
   return out;
  };
  at(0,this.tail);
  for(let i=0;i<this.line.count;i++){
   const n=(i+1)/this.line.count;
   at(n,this.head);
   const diff=this.axis.copy(this.head).sub(this.tail);
   const length=diff.length(),width=white?.010*(1-n):.0018+.0018*Math.sin(n*Math.PI);
   obj.quaternion.setFromUnitVectors(this.up,diff.normalize());
   obj.position.copy(this.head).lerp(this.tail,.5);
   obj.scale.set(width,length>.00002?length*.76+.0008:0,width);
   obj.updateMatrix();this.line.setMatrixAt(i,obj.matrix);
   this.tail.copy(this.head);
  }
  this.line.instanceMatrix.needsUpdate=true;
  if(!white&&this.head.distanceToSquared(this.end)<.000015)this.atMouth=true;
 }
 private vapour(position:T.Vector3,time:number,strength:number){
  this.aura.visible=strength>.003;
  if(!this.aura.visible)return;
  this.aura.material.uniforms.strength.value=.39*strength;
  for(let j=0;j<this.aura.count;j++){
   const u=(.754877666*j+(this.reduced?0:time*.29))%1;
   const theta=j*1.286+u*1.9;
   const scale=.16+.57*Math.sin(u*Math.PI);
   const rad=.39-.157*u+.025*Math.cos(j*4.9);
   const o=this.grain;
   o.position.set(rad*Math.sin(theta),.115+u*.89,rad*Math.cos(theta)).add(position);
   o.scale.setScalar(scale);o.updateMatrix();this.aura.setMatrixAt(j,o.matrix);
  }
  this.aura.instanceMatrix.needsUpdate=true;
 }
 update(q:Clock,feet:T.Vector3,palm:T.Vector3,mouth:T.Vector3){
  const {stage:id,page,elapsed:t,clock}=q;
  const key=id+':'+page;
  const changed=this.previous!==key;
  const live=quietScene(id),proof=this.proof;
  if(!live&&this.root.visible)this.lamp.color.copy(this.lampBase);
  this.root.visible=live;
  this.previous=key;
  if(!live){Object.assign(proof,blankQuiet());return}
  if(changed){
   if(id==='attune'){this.inbound=this.outbound=this.atMouth=this.shownFire=false}
   if(id==='message')this.last.copy(page?to:from);
  }
  proof.stage=id;proof.page=page;
  const {pose,release}=sealPose(id,t,page);
  this.start.copy(palm);this.end.copy(mouth);
  const pointsAreReal=Number.isFinite(palm.x+palm.y+palm.z+mouth.x+mouth.y+mouth.z)&&
    palm.distanceTo(feet)<1.72&&mouth.distanceTo(feet)<1.9&&palm.distanceTo(mouth)>.035;
  this.vapour(feet,clock,pose*(1-release));
  proof.settled=pose>.996&&pointsAreReal&&this.aura.visible;
  const fire=id==='fire',recall=id==='recall'&&!page,report=id==='message';
  const power=fire?(page?1:s(t,0,.62)):recall?1-s(t,inhaleStart,inhaleEnd-.19):0;
  const tremor=this.reduced?0:.005*Math.cos(clock*4);
  this.flame.position.copy(palm);this.flame.position.y+=tremor;
  this.glow(this.flame,power,clock);
  this.line.visible=false;
  if(recall||report)this.strand(t,clock,report);
  proof.between=fire&&pointsAreReal&&power>.94&&this.flame.visible&&this.flame.position.distanceTo(palm)<.013;
  if(proof.between)this.shownFire=true;
  proof.absorbed=this.shownFire&&this.atMouth&&recall&&t>inhaleEnd&&power===0&&!this.line.visible;
  if(report){
   notePosition(this.white.position,page,t,this.reduced);
   const a=this.last,b=this.white.position;
   if((a.x-casement.x)*(b.x-casement.x)<=0&&a.x!==b.x){
    const k=(casement.x-a.x)/(b.x-a.x);
    this.curve.copy(a).lerp(b,k);
    if(Math.abs(this.curve.y-casement.y)<.48&&Math.abs(this.curve.z-casement.z)<.5){
     if(!page&&a.x>b.x)this.inbound=true;
     if(page&&this.inbound&&a.x<b.x)this.outbound=true;
    }
   }
   this.last.copy(b);
  }
  const intensity=report?(page?1-s(t,noteAway-.14,noteAway):s(t,0,.11)):0;
  this.glow(this.white,intensity,clock);
  proof.through=report&&!page&&this.inbound&&this.white.visible&&this.white.position.distanceTo(to)<.04;
  proof.outside=report&&!!page&&this.outbound&&!this.white.visible&&this.white.position.distanceTo(from)<.04;
  // Reuse the opening's (now idle) carrier instead of adding another
  // point-light permutation to every material in the mountain.
  this.lamp.position.copy(report?this.white.position:palm);
  this.lamp.color.setHex(report?0xccecff:0x9974ff);
  this.lamp.intensity=report?.19*intensity:.042*power;
 }
 view(q:Clock,p:T.Vector3,aspect:number){
  const compact=1-s(aspect,.56,1.24);
  const shot=(name:string,eye:T.Vector3,focus:T.Vector3,fov:number)=>
    ({eye,focus,fov,shot:'huanglong-quiet-'+name,allowReduced:true,blend:1});
  if(q.stage==='attune'||q.stage==='return'&&q.elapsed<standSeconds){
   return shot('room',point(HL_ROOM.eye),p.clone().add(v(0,.87,0)),36+13*compact);
  }
  if(q.stage==='message'){
   // The east window, player and message share one depth axis on mobile.
   return shot('window',v(-18.51,29.03,29.36),v(-14.49,28.27,31.94-.44*compact),39+32*compact);
  }
  if(q.stage==='recall'&&q.page===1){
   return shot('response',v(-16.29,28.53,30.13),p.clone().add(v(0,.84,-.04)),31+12*compact);
  }
  if(q.stage==='fire'||q.stage==='recall'){
   const focus=this.start.clone().lerp(this.end,.418);
   // Stop the lens following the fingers down to the knees.
   if(q.stage==='recall')focus.lerp(p.clone().add(v(0,.79,-.15)),s(q.elapsed,inhaleEnd,1.82));
   return shot('palm',focus.clone().add(v(-.57,.21,-1.132)),focus,41+13*compact);
  }
  return null;
 }
 dispose(){
  for(const mesh of [this.flame,this.white,this.aura,this.line]){
   mesh.geometry.dispose();mesh.material.dispose();
   if(mesh instanceof T.InstancedMesh)mesh.dispose();
  }
  this.lamp.color.copy(this.lampBase);
  this.root.removeFromParent();
 }
}
