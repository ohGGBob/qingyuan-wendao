import {HuanglongLightning} from './HuanglongLightning';
import {isLightningStage} from './HuanglongLightningRules';
import {dressHuanglongShade} from './HuanglongVeil';
import {redSeat,blackSeat} from './HuanglongTruce';
import * as T from 'three';
import {HuanglongDuel} from './HuanglongDuel';
import {makeCloudFire} from './HuanglongBlaze';
import {distantRanks} from './HuanglongRanks';
import {isDuelStage} from './HuanglongDuelRules';
import {coiledEmber} from './HuanglongCoiledEmber';
import {airCast,marks,aerialSeat,makeSkyProof,SevenFlights,isSkyStage} from './HuanglongFlight';
import {makeSupportingRole,poseSupportingRole} from './NascentWitnesses';
import type {SummitStory} from './HuanglongRules';
import type {BodyObstacle} from '../engine/BodyContact';

type Actor=ReturnType<typeof makeSupportingRole>;
type Solid=BodyObstacle & {alive:boolean};
const {smootherstep:s,lerp}=T.MathUtils;
const v=(x=0,y=0,z=0)=>new T.Vector3(x,y,z);
const black=blackSeat,high=v(-3.76,56.51,-38.4),red=redSeat;
const flameStop=v(6.8,47.42,-30);

function radiance(tint:number){
 const material=new T.ShaderMaterial({
  transparent:true,blending:T.AdditiveBlending,depthWrite:false,side:T.FrontSide,toneMapped:false,
  uniforms:{age:{value:0},colour:{value:new T.Color(tint)},strength:{value:0}},
  vertexShader:`
    varying vec3 p;varying float edge;
    uniform float age;
    void main(){
      p=position;
      float current=sin(p.y*9.-age*3.+p.x*5.)*.5+sin(p.x*9.+p.z*9.+age*2.8)*.5;
      vec3 d=p*(1.+.108*current);
      d.y+=.21*max(d.y,0.)*sin(7.*p.x-3.*age);
      vec4 eye=modelViewMatrix*vec4(d,1.);
      edge=1.-max(0.,dot(normalize(-eye.xyz),normalize(normalMatrix*normal)));
      gl_Position=projectionMatrix*eye;
    }`,
  fragmentShader:`
    varying vec3 p;varying float edge;
    uniform float age;uniform vec3 colour;uniform float strength;
    void main(){
      float a=atan(p.z,p.x),y=p.y;
      float wave=sin(3.*a+7.*y-age*5.)+.45*sin(12.*a-6.*y+age*3.);
      float wisps=smoothstep(.15,1.2,wave);
      float fresnel=pow(clamp(edge,0.,1.),1.3);
      float f=.04+.39*fresnel+.51*wisps+.06*cross(vec3(p.z,-p.x,p.y),p).x;
      gl_FragColor=vec4(colour*1.62+vec3(.93,.55,.19)*f*f,max(.026,f)*strength);
    }`
 });
 const mesh=new T.Mesh(new T.IcosahedronGeometry(1,3),material);
 mesh.frustumCulled=false;
 return mesh;
}
function skyElders(parent:T.Group,m:T.Material){
 // The raised ranks face away from the sun. A local clay bounce belongs
 // to the three speakers alone, not to the mountain or the player's skin.
 if(m instanceof T.MeshStandardMaterial){
  const bounce=m.clone();
  bounce.emissive.setHex(0x351e14);
  bounce.emissiveIntensity=.47;
  m=bounce;
 }
 const add=(name:string,coat:number,cloth:number,trim:number,skin:number,hair:number,old=false)=>{
  const actor=makeSupportingRole(name,{coat,cloth,trim,skin,hair},m,false,old,32);
  actor.root.name=name;parent.add(actor.root);return actor;
 };
 const shadow=add('黑袍人',0x191821,0x14151a,0x44405b,0x927a75,0x171418);
 const tall=add('高瘦法士',0x43595e,0x30423e,0xb39567,0xaa8367,0xb4a690,true);
 const caster=add('缠蟒法士',0xa84323,0x742c22,0xdda248,0xb98768,0x352926);
 tall.root.scale.set(.80,1.17,.91);
 shadow.root.scale.set(1.14,1.05,1.1);
 dressHuanglongShade(shadow);
 const snake=coiledEmber(caster.upper);
 return {shadow,tall,caster,snake};
}
const facing=(a:T.Vector3,b:T.Vector3)=>Math.atan2(b.x-a.x,b.z-a.z);
export class HuanglongSky {
 readonly root=new T.Group();
 readonly proof=makeSkyProof();
 readonly heroPoint=v();
 duel?:HuanglongDuel;
 battle?:HuanglongLightning;
 heroVisible=false;
 get shadowActor(){return this.adversaries.shadow}
 private readonly ranks;
 private readonly adversaries;
 private readonly flights;
 private readonly jade=radiance(0x55ecd1);
 private readonly fire;
 private readonly torch:T.Object3D;
 private readonly newSeat=v();
 private readonly facingPoint=v();
 private launched=false;
 private originSeen=false;
 constructor(parent:T.Group,private actors:Actor[],private bodies:Solid[],shade:T.Material,material:T.Material,
  private reduced:boolean,private compact=false){
  parent.add(this.root);
  this.root.name='雾外 · 两阵';
  this.ranks=distantRanks(compact);
  this.adversaries=skyElders(this.root,material);
  this.flights=new SevenFlights(this.root,reduced);
  this.root.add(this.ranks,this.jade);
  this.fire=makeCloudFire(this.root,reduced,compact);
  this.torch=this.root.getObjectByName('赤焰 · 云中来')!;
  for(const actor of actors){
   for(const child of actor.root.children)if(child instanceof T.Mesh&&child.material===shade)child.visible=false;
  }
  this.torch.name='凌空 · 赤焰';this.jade.name='青光会晤';
 }
 private glow(mesh:typeof this.jade,point:T.Vector3,size:number,speed:number,weight=1){
  mesh.visible=size>.001&&weight>.001;
  mesh.position.copy(point);mesh.position.y+=.894;
  mesh.scale.set(size,size*1.08,size);
  mesh.material.uniforms.age.value=this.reduced?.13:speed;
  mesh.material.uniforms.strength.value=weight;
 }
 update(q:SummitStory,opening:number){
  const {stage:id,page,clock,elapsed:t}=q,{shadow,tall,caster}=this.adversaries;
  shadow.root.visible=!isLightningStage(id);
  if(this.duel)this.duel.root.visible=isDuelStage(id);
  if(this.battle)this.battle.root.visible=isLightningStage(id);
  const atGate=id==='fogGate',out=id==='flight',hasChallenge=id==='challenge';
  this.root.visible=isSkyStage(id);
  this.proof.stage=id;this.proof.page=page;
  this.proof.companions=0;this.proof.above=false;
  const sway=this.reduced?0:.058*Math.sin(clock*1.4);
  const glide=atGate&&!page?s(t,.09,1.38):1;
  shadow.root.position.copy(black);shadow.root.position.y+=sway;
  tall.root.position.copy(high);
  tall.root.position.x-=4.29*(1-glide);
  tall.root.position.z-=1.30*(1-glide);
  tall.root.position.y-=sway*.7;
  poseSupportingRole(shadow,atGate&&!page?-.75:.04,-.12,.065,0,.04,clock);
  poseSupportingRole(tall,atGate&&!page?1.26:.16,-.27,.15,0,.14,clock);
  this.glow(this.jade,tall.root.position,1.01,clock,.91*Math.sin(Math.PI*glide));
  const fall=hasChallenge&&page===1?s(t,.41,2.74):hasChallenge&&page===2?1:0;
  const ignition=hasChallenge&&page===1?s(t,0,.66):fall;
  caster.root.position.copy(red).lerp(flameStop,fall);
  caster.root.position.x-=Math.sin(fall*Math.PI)*1.46;
  caster.root.position.y+=sway*.26;
  const target=caster.root.position;
  poseSupportingRole(caster,-.78,-.18,-.06,0,-.01,clock);
  // The same fire spirit cannot sit on the warrior's shoulder
  // and fill the sky as a drake. Do not invent a second return.
  const {snake}=this.adversaries;
  snake.visible=atGate||out||hasChallenge;
  if(snake.visible)snake.morphTargetInfluences![0]=this.reduced?0:.5+.5*Math.sin(2.4*clock);
  if(hasChallenge&&page===2){
   const folded=this.reduced?1:s(t,.11,1.02);
   for(const arm of caster.arms)arm.hand?.fold(arm.shoulder,folded);
  }
  this.fire.update(target,ignition,fall,clock,hasChallenge?caster.head:undefined);
  const lit=this.torch.visible;
  if(hasChallenge&&page===1&&fall<.035&&target.distanceTo(red)<.18)this.originSeen=true;
  if(this.originSeen&&fall>.14&&fall<.84&&lit)this.launched=true;
  this.proof.above=this.launched&&lit&&target.distanceTo(flameStop)<.09&&target.y>marks[0].y+7.6;
  if(atGate)this.flights.update(-1,opening,this.proof);
  else if(out)this.flights.update(t,opening,this.proof);
  else this.flights.root.visible=false;

  for(let i=0;i<this.actors.length;i++){
   this.actors[i].root.visible=false;this.bodies[i].alive=false;
  }
  this.heroVisible=false;
  for(let i=0;i<airCast.length;i++){
   if(!(this.proof.arrived&(1<<i)))continue;
   const actorIndex=airCast[i];
   const foot=aerialSeat(i,this.newSeat,clock,this.reduced);
   if(actorIndex<0){
    this.heroPoint.copy(foot);this.heroVisible=true;
   }else{
    const actor=this.actors[actorIndex];
    actor.root.position.copy(foot);
    actor.root.visible=this.bodies[actorIndex].alive=true;
    const looking=this.facingPoint.copy(hasChallenge&&page>0?target:shadow.root.position);
    poseSupportingRole(actor,facing(foot,looking),.24,0,0,.08,clock+.53*i);
   }
   if(foot.distanceToSquared(marks[i])<.025)this.proof.companions|=1<<i;
  }
  if(isDuelStage(id)){
   this.duel??=new HuanglongDuel(this.root,this.reduced,this.compact,{
    elder:this.actors[5],caster,shadow,tall,lu:this.actors[0],gu:this.actors[6],hero:this.heroPoint,
    light:(where,strength,clock)=>{
     this.fire.update(where,strength,0,clock);
     return this.torch.visible;
    }
   });
   this.duel.update(q,this.actors[5],caster);
  }
  if(isLightningStage(id)){
   this.battle??=new HuanglongLightning(this.root,this.reduced,this.compact,{
    elder:this.actors[5],lu:this.actors[0],caster,tall,shadow,hero:this.heroPoint,
   });
   this.battle.prepare(q);
  }
  return this.proof;
 }
 dispose(){this.battle?.dispose();this.duel?.dispose();this.fire.dispose()}
 view(q:SummitStory,aspect:number){
  const {stage:id,elapsed:t,page}=q,portrait=1-s(aspect,.57,1.29);
  const shot=(name:string,eye:T.Vector3,focus:T.Vector3,fov:number)=>
   ({eye,focus,fov,shot:'huanglong-outside-'+name,allowReduced:true,blend:1});
  if(isLightningStage(id)&&this.battle)return this.battle.view(q,aspect);
  if(isDuelStage(id)&&this.duel)return this.duel.view(q,aspect,this.heroPoint);
  if(id==='fogGate'&&!page){
   const follow=this.reduced?1:s(t,0,1.41);
   const focus=v(-3.39+.59*follow+.44*portrait*(1-follow),57.73,-38.3);
   return shot('voices',v(-3.67,58.04,-33.67+portrait*1.61),focus,39+25*portrait);
  }
  if(id==='fogGate'||id==='flight'&&t<1.46){
   const eye=v(-1.08,29.67,-31.32-4.3*portrait);
   return shot('passage',eye,v(.11,26.04,-11.87),43+16*portrait);
  }
  if(id==='flight'){
   const lift=this.reduced?.49:s(t,1.58,3.93);
   const eye=v(-9.4,34.4,-38.4-10*portrait);
   const focus=v(.63+.67*portrait,30.25+8.13*lift,-22.8);
   return shot('bank',eye,focus,71-(this.reduced?10:21)*(1-portrait));
  }
  if(id==='challenge'&&!page){
   return shot('watch',v(2.69,41.58,-26.27),v(.219,40.69,-23.31),39+27*portrait);
  }
  if(id==='challenge'&&page===1&&t<2.91){
   const target=this.adversaries.caster.root.position.clone().add(v(0,.84,0));
   const eye=v(1.46,47.28,-19.25);
   return shot('descent',eye,this.reduced?v(7.38,52.61,-35):target,46+23*portrait);
  }
  // Keep the challenge at eye level. Back up on the same sight line in
  // narrow views so the veil fits, rather than widening into the ranks.
  const pull=Math.max(1,.825/Math.max(.28,aspect));
  return shot('terms',v(6.8-4.45*pull,48.98,-30+4.58*pull),v(6.8,48.32,-30),39);
 }
}
