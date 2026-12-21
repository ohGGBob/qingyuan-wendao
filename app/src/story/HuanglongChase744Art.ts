import * as T from 'three';
import {ChaseZhongCast} from './HuanglongChaseZhongCast';
import {ThunderWingsVisual} from '../combat/ThunderWingsVisual';
import {poseMoonRescueHands,resetLotusDuelHands} from '../character/HuanglongLotusHands';
import {sealHand} from '../character/HanHand';
import type {CharacterSculptor} from '../character/CharacterSculptor';
import type {Chase744Rules,ChaseFrame} from './HuanglongChase744Rules';
const V=(x=0,y=0,z=0)=>new T.Vector3(x,y,z),lerp=T.MathUtils.lerp,s=T.MathUtils.smootherstep,PI=Math.PI;
const grid=(n:number)=>{const a=Math.sin((n+.94)*12.9898)*43758.545;return a-Math.floor(a);};
function mistCloud(n:number,color:number,base:number){
 const g=new T.BufferGeometry(),a=new Float32Array(n*3),sizes=new Float32Array(n);
 for(let i=0;i<n;i++){const theta=2*PI*grid(4*i),z=2*grid(4*i+1)-1,r=Math.cbrt(grid(4*i+2)),d=Math.sqrt(1-z*z);
  a.set([d*Math.cos(theta)*r,z*r,d*Math.sin(theta)*r],3*i);sizes[i]=.32+.68*grid(4*i+3);}
 g.setAttribute('position',new T.BufferAttribute(a,3));g.setAttribute('weight',new T.BufferAttribute(sizes,1));
 const mat=new T.ShaderMaterial({transparent:true,depthWrite:false,uniforms:{tint:{value:new T.Color(color)},opacity:{value:0},size:{value:base},h:{value:600}},
 vertexShader:'uniform float size,h; attribute float weight; varying float w; void main(){vec4 p=modelViewMatrix*vec4(position,1.0);gl_Position=projectionMatrix*p;gl_PointSize=clamp(h*size*weight/max(.35,-p.z),1.2,42.);w=weight;}',
 fragmentShader:'uniform vec3 tint; uniform float opacity; varying float w; void main(){vec2 p=gl_PointCoord-.5;float d=length(p)*2.;if(d>1.)discard;float v=(1.-smoothstep(.13,1.,d));gl_FragColor=vec4(tint,opacity*v*(.45+.55*w));\n#include <colorspace_fragment>\n}'});
 const o=new T.Points(g,mat);o.renderOrder=10;return o;
}
export const breathStarts=[.04,.76,1.16] as const;
export function chaseShot(q:Chase744Rules,a:number,c:T.Vector3){
 const portrait=a<.8,three=q.stage==='mist'?s(q.age,1.5,2.2):q.stage==='vanish'||q.stage==='quiet'?1:0;
 const eyeLook=V(lerp(-3.30,.60,s(q.pan,.02,.9)),1.76,lerp(-1.7,-3.05,q.pan));
 const look=V(lerp(-1.25,0,q.pan),lerp(1.34,1.72,q.pan),lerp(-.50,3.20,q.pan));
 const cast=V(.94,1.51,-2.78),face=V(.0,1.33,0);
 const origin=q.stage==='look'?eyeLook:cast,focus=q.stage==='look'?look:face;
 // Fit both the wings on the foreground actor and each distinct silhouette
 // behind him before allowing the key; a landscape assumption clips the third
 // pursuer in portrait and would deadlock that true-visibility receipt.
 const fit=[V(0,.75,0),V(-.53,1.36,0),V(.53,1.36,0),V(-1.62,2.55,4.92),V(1.62,2.65,4.92),V(0,1.15,5.56),V(0,2.68,5.56)];
 const side=V(.23,.052,-1).normalize(),right=V(0,1,0).cross(side).normalize(),up=side.clone().cross(right).normalize();
 const mid=(axis:T.Vector3)=>{const nums=fit.map(v=>v.dot(axis));return .5*(Math.min(...nums)+Math.max(...nums));};
 const wide=V().addScaledVector(side,mid(side)).addScaledVector(right,mid(right)).addScaledVector(up,mid(up));
 const d=7.4;let tan=.20;
 for(const v of fit){const b=v.clone().sub(wide),z=d-b.dot(side);tan=Math.max(tan,Math.abs(b.dot(right))/(z*Math.max(.32,a)*.78),Math.abs(b.dot(up))/(z*.68));}
 const eye=origin.clone().lerp(wide.clone().addScaledVector(side,d),three),target=focus.clone().lerp(wide,three);
 if(q.stage==='quiet'){eye.set(portrait?1.6:2.20,1.91,-2.1);target.set(.15,2.29,5.7);}
 return {eye:eye.add(c),focus:target.add(c),fov:q.stage==='quiet'?(portrait?42:35):lerp(portrait?43:36,T.MathUtils.radToDeg(2*Math.atan(tan*1.05)),three)};
}
const inView=(cam:T.Camera,world:T.Vector3,edge=.99)=>{const a=world.clone().project(cam);return Number.isFinite(a.x+a.y+a.z)&&a.z>-1&&a.z<1&&Math.abs(a.x)<edge&&Math.abs(a.y)<edge;};
export class Chase744Art{
 readonly cast:ChaseZhongCast;readonly green=mistCloud(68,0x8de6c7,.112);readonly red=breathStarts.map((_,i)=>mistCloud(45,0xca6560-i*0x040200,.14));
 readonly rings:T.Mesh<T.RingGeometry,T.MeshBasicMaterial>[]=[];
 readonly silver:T.Mesh<T.BufferGeometry,T.MeshBasicMaterial>[]=[];readonly wings:ThunderWingsVisual;
 private stage='';private wingStart=-1;
 constructor(private field:T.Scene,private hero:CharacterSculptor,private c:T.Vector3,private reduced=false,low=false){
  this.cast=new ChaseZhongCast(field,low);
  for(let i=0;i<3;i++){const ring=new T.Mesh(new T.RingGeometry(.79,.803,64),new T.MeshBasicMaterial({color:0xb5cdde,transparent:true,opacity:.48,depthWrite:false,side:T.DoubleSide,toneMapped:false}));
   ring.name='银光';ring.renderOrder=7;field.add(ring);this.rings.push(ring);
   // Two soft ribbons trail each apparition. Wider at the near shoulder and
   // narrowing in the slipstream, not a ring pretending to be the person.
   const ribbon=new T.BufferGeometry(),verts:number[]=[],colors:number[]=[];let indices:number[]=[];
   const steps=15;
   for(const sign of [-1,1]){
    const first=verts.length/3;
    for(let k=0;k<=steps;k++){const t=k/steps,u=1-t,y=1.03+.4*t+.17*Math.sin(t*Math.PI),x=sign*(.31+.26*t),z=.08+2.35*t,w=(.075*u+.012)*u;
     verts.push(x-w,y,z,x+w,y+.018*u,z); const brightness=.90*u*u+.065;for(let j=0;j<2;j++)colors.push(brightness*.75,brightness*.87,brightness);
     if(k){const h=first+k*2;indices.push(h-2,h-1,h,h,h-1,h+1);}
    }
   }
   ribbon.setAttribute('position',new T.Float32BufferAttribute(verts,3));ribbon.setAttribute('color',new T.Float32BufferAttribute(colors,3));ribbon.setIndex(indices);
   const tail=new T.Mesh(ribbon,new T.MeshBasicMaterial({vertexColors:true,transparent:true,opacity:.65,blending:T.AdditiveBlending,depthWrite:false,side:T.DoubleSide,toneMapped:false}));
   tail.name='来者身后的银色遁光';tail.renderOrder=6;field.add(tail);this.silver.push(tail);}
  this.green.name='青色护身灵光';field.add(this.green,...this.red);this.red.forEach((o,i)=>o.name='第'+(i+1)+'团血雾');
  this.wings=new ThunderWingsVisual(field,hero.root);
 }
 draw(q:Chase744Rules,camera:T.PerspectiveCamera,bufferHeight:number):ChaseFrame{
  const actual=(x:number,y:number,z:number)=>this.c.clone().add(V(x,y,z)),cl=q.stage,age=q.age;
  const isRed=cl==='mist'||cl==='vanish',disappeared=cl==='quiet'||cl==='vanish'&&age>=.58;
  const holding=cl==='seal'?q.charge:cl==='mist'?1:0;
  if(cl!==this.stage){if(cl==='vanish'){this.wingStart=q.clock;this.wings.unfold(0,this.c,0);}this.stage=cl;}
  this.hero.root.visible=!disappeared;
  resetLotusDuelHands(this.hero);
  if(holding>.005){
   // Converge the actual palms just below the collar; two raised sword hands
   // read as a surrender pose. Local shoulder geometry supplies handedness,
   // so the seal also survives an imported head or a mirrored viewing angle.
   const [la,ra]=this.hero.parts.arms,pa=la.arm.getWorldPosition(V()),pb=ra.arm.getWorldPosition(V());
   const side=pa.clone().sub(pb).setY(0).normalize(),mid=pa.clone().lerp(pb,.5);
   const lift=this.reduced?0:.008*Math.sin(q.clock*2.8);
   mid.add(V(0,-.18+lift,-.253));
   const left=mid.clone().addScaledVector(side,.070).add(V(0,.035,0));
   const right=mid.clone().addScaledVector(side,-.070).add(V(0,-.038,-.028));
   poseMoonRescueHands(this.hero,left,right,holding,q.clock);
   for(const {hand,fingers} of this.hero.parts.arms)sealHand(hand,fingers,holding);
  }
  this.hero.root.updateMatrixWorld(true);
  const arms=this.hero.parts.arms,l=arms[0].hand.localToWorld(V(.035,-.06,0)),r=arms[1].hand.localToWorld(V(-.035,-.06,0));
  const mouth=this.hero.parts.head.localToWorld(this.hero.portrait?.model.visible?V(0,-.075366,-.09575):V(0,-.06062,-.09252));
  const cup=l.clone().lerp(r,.5);
  const fade=disappeared?0:cl==='vanish'?1-s(age,.33,.57):1,green=this.green;
  // Keep bright particles out of Han's eye and hand line. Red mist envelops
  // him afterward as described; the first green cue should show the seal.
  green.position.copy(cup).lerp(actual(0,.86,0),.73);green.scale.set(.36,.39,.30);
  green.rotation.y=this.reduced?0:q.clock*.35;green.material.uniforms.h.value=bufferHeight;
  green.material.uniforms.opacity.value=.53*(cl==='seal'?q.charge:isRed?1:0)*fade;green.visible=green.material.uniforms.opacity.value>.025;
  let puffCount=0;
  this.red.forEach((cloud,i)=>{
   const life=cl==='mist'?age-breathStarts[i]:cl==='vanish'?3+i*.2:-1,extent=s(life,0,.58),wide=.045+(.36+.052*i)*extent;
   cloud.position.copy(mouth).add(V((i-1)*.17*extent,.085-.18*extent,-(.069+.18*extent)));
   cloud.scale.set(wide,.055+(.32+.16*i)*extent,wide*.80);
   cloud.rotation.y=i*2+(this.reduced?0:.28*q.clock);cloud.material.uniforms.h.value=bufferHeight;
   cloud.material.uniforms.opacity.value=life<0?0:(.49-.18*extent)*fade;cloud.visible=life>=0&&fade>.04;
   if(cloud.visible&&life>=.12&&inView(camera,cloud.position))puffCount++;
  });
  const incoming=cl==='mist'?s(age,1.78,2.82):cl==='vanish'||cl==='quiet'?1:0;
  const merge=cl==='quiet'?1:cl==='vanish'?s(age,.85,1.56):0;
  let figures=0;
  this.cast.figures.forEach((a,i)=>{
   const side=i===1?-1:i===2?1:0;
   const visible=incoming>.035&&(!side||merge<.985);
   const pos=actual((side*(1.70-.20*incoming))*(1-merge),.69+incoming*.06+side*.09,
     lerp(10.2,5.10,incoming)+(i?-.17:.45)*(1-merge));
   this.cast.place(i,pos,visible,q.clock,this.reduced);
   const head=a.head.getWorldPosition(V()),hem=a.root.localToWorld(V(0,.67,0)),ring=this.rings[i];
   ring.visible=a.root.visible;ring.position.copy(pos).add(V(0,1.11,0));ring.quaternion.copy(camera.quaternion);
   const tail=this.silver[i];tail.visible=a.root.visible&&(!side||merge<.97);tail.position.copy(pos);tail.scale.set(1,1,.45+.66*(1-merge));tail.material.opacity=(.60+.14*incoming)*(1-.75*merge);
   ring.material.opacity=.18+.18*incoming;ring.scale.setScalar(.65+.28*incoming);
   if(a.root.visible&&inView(camera,head)&&inView(camera,hem))figures++;
  });
  this.cast.sync();
  // Keep the established wing asset. Stretch the original unfolding animation over our
  // close shot so the feathers exist before the disappearance rather than after it.
  if(cl==='vanish'&&!disappeared)this.wings.draw(.20*s(q.clock-this.wingStart,0,.58),this.c);
  if(disappeared)this.wings.clear();
  const mark=actual(0,2.75,5.75);
  return {stage:cl,clock:q.clock,rear:inView(camera,mark,.70),hands:this.hero.root.visible&&inView(camera,l)&&inView(camera,r)&&l.distanceTo(r)<.31,
   green:green.visible&&inView(camera,green.position),red:puffCount,figures,wings:this.wings.wings.visible&&inView(camera,actual(0,1.35,0)),hero:this.hero.root.visible};
 }
}
