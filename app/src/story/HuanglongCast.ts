import {isLegacyStage} from './HuanglongLegacyRules';
import {HuanglongLegacy} from './HuanglongLegacy';
import {capturedWisp} from './HuanglongWispCapture';
import {isAffixStage} from './HuanglongAffixRules';
import {HuanglongAffix} from './HuanglongAffix';
import {HuanglongExposure} from './HuanglongExposure';
import {isChamberStage} from './HuanglongExposureRules';
import * as T from 'three';
import {dressGuide,dressBrocade,councilMember,councilView} from './HuanglongCouncil';
import {HuanglongSky} from './HuanglongSky';
import {isSkyStage} from './HuanglongFlight';
import {isQuietStage} from './HuanglongQuietRules';
import {stairView} from './HuanglongStair';
import {escortGuide,escortView} from './HuanglongEscort';
import {isHuanglongEscortStage} from '../combat/HuanglongEscortSense';
import {departurePose,departureView,westCover} from './HuanglongDeparture';
import {aimSupportingPalm,makeSupportingRole,poseSupportingRole} from './NascentWitnesses';
import type {HuanglongFrame,SummitStory} from './HuanglongRules';
import type {BodyObstacle} from '../engine/BodyContact';

type SummitRig=ReturnType<typeof makeSupportingRole>;
const {smootherstep:s,lerp}=T.MathUtils;
const v=(x=0,y=0,z=0)=>new T.Vector3(x,y,z);
const copper=(c:number)=>new T.MeshStandardMaterial({color:c,roughness:.36,metalness:.31});
const lit=(color:number)=>new T.MeshBasicMaterial({color,toneMapped:false});
function piece(root:T.Object3D,geo:T.BufferGeometry,m:T.Material,x:number,y:number,z:number){
 const mesh=new T.Mesh(geo,m);root.add(mesh);mesh.position.set(x,y,z);return mesh;
}
const hoop=(a:T.Group,material:T.Material,r:number,t:number,y:number)=>{
 const ring=piece(a,new T.TorusGeometry(r,t,7,40),material,0,y,0);
 ring.rotation.x=Math.PI/2;return ring;
};
function smallBell(){
 const g=new T.Group();
 g.name='青钟';
 const jade=copper(0x398c79),edge=copper(0xe2b976),dark=copper(0x193c3b);
 const wall=[[.014,.005],[.044,.001],[.058,-.018],[.064,-.068],[.082,-.120],[.087,-.131],
  [.087,-.142],[.075,-.142],[.055,-.073],[.048,-.023],[.011,-.012]];
 const tone=piece(g,new T.LatheGeometry(wall.map(([r,h])=>new T.Vector2(r,h)),40),jade,0,0,0);
 tone.name='青钟 · 钟体';
 for(const [r,t,y] of [[.087,.004,-.139],[.080,.003,-.116],[.063,.003,-.067],[.055,.003,-.014]])hoop(g,edge,r,t,y);
 piece(g,new T.TorusGeometry(.024,.006,8,24),edge,0,.018,0);
 piece(g,new T.SphereGeometry(.017,12,8),dark,0,-.137,0);
 const ridges=new T.InstancedMesh(new T.SphereGeometry(.006,7,5),edge,12),tmp=new T.Object3D();
 for(let i=0;i<12;i++){
  const q=Math.PI*i/6;tmp.position.set(.060*Math.sin(q),-.042,.060*Math.cos(q));tmp.scale.set(1,2.71,1);
  tmp.updateMatrix();ridges.setMatrixAt(i,tmp.matrix);
 }
 g.add(ridges);
 return g;
}
function makeWhisk(actor:SummitRig){
 const hand=actor.arms[1].elbow;
 const g=new T.Group();g.name='拂尘';hand.add(g);g.position.set(0,-.244,.015);g.rotation.x=.75;
 const ivory=copper(0xf0e4c5),bronze=copper(0x9d7b4c);
 piece(g,new T.CylinderGeometry(.01,.009,.39,9),bronze,0,0,0);
 piece(g,new T.SphereGeometry(.031,10,8),ivory,0,.195,0);
 for(let n=0;n<4;n++){
  const x=(n-1.5)*.018,z=(n%2)*.017;
  piece(g,new T.TubeGeometry(new T.CatmullRomCurve3([v(0,.194,.003),v(x,.202,.071+z),v(1.22*x,.09,.249+z),v(.7*x,-.182,.18+z)]),13,.014,6),
   ivory,0,0,0);
 }
}
function createSignal(){
 const light=new T.Group();light.name='红光传音';
 const p=piece(light,new T.IcosahedronGeometry(.028,1),lit(0xffca92),0,0,0);
 p.scale.y=1.7;
 const mote=new T.InstancedMesh(new T.PlaneGeometry(.071,.084),new T.ShaderMaterial({
  transparent:true,depthWrite:false,blending:T.AdditiveBlending,side:T.DoubleSide,
  vertexShader:'varying vec2 loc;void main(){loc=uv*2.-1.;vec4 c=modelViewMatrix*instanceMatrix*vec4(0.,0.,0.,1.);c.xy+=position.xy*length(instanceMatrix[0].xyz);gl_Position=projectionMatrix*c;}',
  fragmentShader:'varying vec2 loc;void main(){float d=dot(loc,loc);gl_FragColor=vec4(1.,.10,.025,(1.-smoothstep(.04,1.,d))*exp(-4.3*d)*.67);}'
 }),48);
 const halo=piece(light,new T.PlaneGeometry(.34,.34),new T.ShaderMaterial({
   transparent:true,depthWrite:false,blending:T.AdditiveBlending,side:T.DoubleSide,
   vertexShader:'varying vec2 loc;void main(){loc=uv*2.-1.;vec4 c=modelViewMatrix*vec4(0.,0.,0.,1.);c.xy+=position.xy*length(modelMatrix[0].xyz);gl_Position=projectionMatrix*c;}',
   fragmentShader:'varying vec2 loc;void main(){float d=dot(loc,loc);gl_FragColor=vec4(1.,.21,.07,(1.-smoothstep(.13,1.,d))*exp(-3.5*d));}'
 }),0,0,0);
 p.name='传音 · 焰心';halo.name='传音 · 余光';
 mote.frustumCulled=false;
 return {light,mote};
}
const uniform=(coat:number,cloth:number,trim:number,hair=0x28242b,skin=0xc39678)=>({coat,cloth,trim,hair,skin});
export class SummitCast {
 readonly root=new T.Group();
 readonly bodies:(BodyObstacle & {alive:boolean})[]=[];
 readonly proof:HuanglongFrame={caught:false,struck:false,sealed:false};
 readonly stagePoint=v();
 private readonly material=new T.MeshStandardMaterial({vertexColors:true,roughness:.81});
 private readonly shade=new T.MeshBasicMaterial({transparent:true,opacity:.19,depthWrite:false,color:0x162d31});
 private readonly actors:SummitRig[]=[];
 private leftAisle=0;
 private crossedForecourt=0;
 private reachedCover=0;
 private readonly bell=smallBell();
 private readonly sign=createSignal();
 private readonly echoes=Array.from({length:3},(_,i)=>{
  const ring=piece(this.root,new T.RingGeometry(1-.019/(i+1),1,88),new T.MeshBasicMaterial({
   color:i===1?0xe3ce8c:0x9aecca,transparent:true,side:T.DoubleSide,depthWrite:false,blending:T.AdditiveBlending,
  }),0,0,0);
  ring.name='钟鸣 · 第'+(i+1)+'重';ring.rotation.x=-Math.PI/2;
  return ring;
 });
 private readonly skin=new T.MeshStandardMaterial({color:0xb98967,roughness:.79});
 private readonly finger=piece(this.root,new T.CylinderGeometry(.011,.014,1,10),this.skin,0,0,0);
 private readonly tip=piece(this.root,new T.SphereGeometry(.011,14,10),this.skin,0,0,0);
 private readonly touch=v();
 private readonly normal=v();
 private readonly span=v();
 private readonly up=v(0,1,0);
 private readonly first=v();
 private readonly tap=v();
 private readonly wrist=v();
 private readonly catchAt=v();
 private readonly tail=new T.Object3D();
 private readonly mark=v();
 private readonly arc=v();
 private readonly ritual=v();
 private readonly smile:T.Mesh;
 get carrier(){return this.pulse}
 private chamber?:HuanglongExposure;
 private affix?:HuanglongAffix;
 get hallAffix(){return this.affix}
 private legacy?:HuanglongLegacy;
 get handover(){return this.legacy}
 private air?:HuanglongSky;
 get sky(){return this.air}
 private readonly pulse=new T.PointLight(0xff6e33,0,1.55,1.6);
 constructor(parent:T.Object3D,hall:T.Vector3,private ground:(x:number,z:number)=>number,private reduced=false,private compact=false){
  this.root.name='山顶议事厅 · 阵中众人';parent.add(this.root);
  this.stagePoint.copy(hall);
  this.tip.name='青钟 · 指尖';this.finger.name='青钟 · 指节';
  const add=(name:string,x:number,z:number,dye:ReturnType<typeof uniform>,long=false,old=false)=>{
   const who=makeSupportingRole(name,dye,this.material,long,old,32);
   this.actors.push(who);
   who.root.position.set(hall.x+x,this.ground(hall.x+x,hall.z+z),hall.z+z);
   this.root.add(who.root);
   const footprint=piece(who.root,new T.CircleGeometry(.31,20),this.shade,0,.014,0);
   footprint.rotation.x=-Math.PI/2;footprint.scale.set(1,.71,1);
   this.bodies.push({kind:'melee',alive:true,radius:.29,height:1.74,position:who.root.position});
   return who;
  };
  const lu=add('守山人 · 陆姓修士',0,-1.7,uniform(0x346a65,0x293e49,0xcbb18a,0x392b25,0xb98967));
  // Sparse brows, a weathered high forehead. Only the actor's own merged
  // colour buffer changes; other costumes and heads are never shared.
  lu.head.traverse(o=>{
   if(!(o instanceof T.Mesh))return;
   const pos=o.geometry.getAttribute('position'),col=o.geometry.getAttribute('color');
   const skin=new T.Color(0xb98967);
   for(let i=0;i<pos.count;i++)if(Math.abs(pos.getY(i)-.052)<.0055&&pos.getZ(i)>.081&&
      Math.abs(Math.abs(pos.getX(i))-.044)<.027)col.setXYZ(i,skin.r*.77,skin.g*.75,skin.b*.71);
  });
  const brothers=uniform(0x405c81,0x1d334e,0xa7bdc2);
  add('慕容兄弟 · 左',-2.3,-.8,brothers);
  add('慕容兄弟 · 右',2.3,-.8,brothers);
  makeWhisk(add('冲虚子',-2.3,1.2,uniform(0x8e9181,0x434843,0xd8ca9f)));
  add('李姓女修',2.3,1.2,uniform(0x9c6173,0x653750,0xdbbb9e),true).root.scale.setScalar(.935);
  add('马姓老者',-1.47,4.30,uniform(0x8c7557,0x574339,0xe3ba7a,0xb8b1a6),false,true);
  add('谷双蒲',1.47,4.30,uniform(0x4e4f63,0x252536,0xbfad84,0x343132),false,true);
  this.smile=dressGuide(this.actors[4],this.material);
  dressBrocade(add('锦袍修士',-1.05,-.63,uniform(0x657670,0x3b4850,0xe4b667,0x3b3233,0xd1bfad),false,true),this.material);
  add('陌生结丹修士 · 东',2.30,1.03,uniform(0x687392,0x425062,0xc8afa0));
  add('陌生结丹修士 · 西',-2.30,2.39,uniform(0x747e68,0x455950,0xc4aa77));
  for(let i=7;i<this.actors.length;i++){this.actors[i].root.visible=this.bodies[i].alive=false;}
  this.root.add(this.bell,this.sign.light,this.sign.mote,this.pulse);
  this.first.copy(lu.root.position);
  this.ritual.set(-.086,1.31,.307).add(this.first);
  this.catchAt.set(.067,1.23,.357).add(this.first);
 }
 // At theta=pi/2 the 40-segment lathe has a real vertex column.
 // Between y=-68 and -120 mm the target lies on an actual edge, not
 // a sphere around the bell. Cap the reach so a missed pose cannot ring it.
 private tapBell(show:number){
  const live=show>.75;
  this.tip.visible=this.finger.visible=live;
  if(!live)return false;
  const slope=(.082-.064)/(.120-.068);
  this.touch.set(.064+slope*.025,-.093,0).applyQuaternion(this.bell.quaternion).add(this.bell.position);
  this.normal.set(1,slope,0).normalize().applyQuaternion(this.bell.quaternion);
  this.span.copy(this.touch).addScaledVector(this.normal,.011).sub(this.mark);
  const length=this.span.length();
  this.span.normalize();
  const reach=Math.min(length,.079);
  this.tip.position.copy(this.mark).addScaledVector(this.span,reach);
  this.tip.quaternion.setFromUnitVectors(this.up,this.normal);
  this.finger.position.copy(this.mark).addScaledVector(this.span,reach*.5);
  this.finger.scale.y=reach;
  this.finger.quaternion.setFromUnitVectors(this.up,this.span);
  return length<=reach+.0001&&length>.045&&this.tip.position.distanceTo(this.touch)<=.0111;
 }
 private arcPoint(r:number,out:T.Vector3){
  const u=s(r,0,1),t=1-u;
  // Round above the eaves, then enter the palm from frame right.
  // A side offset keeps the live signal from crossing the eyes.
  out.set(2.5*t*Math.cos(3.9*u)+.64*Math.sin(Math.PI*u),2.9*t+1.41*t*Math.sin(u*Math.PI),
    5.84*t-2*t*Math.sin(4.7*u));
  return out.add(this.catchAt);
 }
 private signal(live:boolean,t:number,end:number,clock:number){
  const {light,mote}=this.sign;
  light.visible=mote.visible=live;
  // Keep the light count constant so the first flare does not recompile the whole field.
  this.pulse.visible=true;
  if(!live){this.pulse.intensity=0;return}
  this.arcPoint(t/end,light.position);
  light.position.lerp(this.mark,s(t,end-.23,end));
  const glow=1-s(t,end+.23,end+.84);
  light.scale.setScalar(glow);light.rotation.y=clock*3.2;
  this.pulse.position.copy(light.position);this.pulse.position.z+=.097;this.pulse.intensity=glow*(this.reduced?.08:.19);
  for(let i=0;i<48;i++){
   const f=i/48,b=clock*8.2+4.1*i;
   const r=this.arcPoint((t-.32*f)/end,this.arc).lerp(this.mark,s(t-.32*f,end-.23,end));
   const weight=glow*(1-f*f),k=this.reduced?.01:.04;
   this.tail.position.copy(r);this.tail.position.x+=Math.sin(b)*k*weight;
   this.tail.position.y+=weight*(.07*Math.cos(i+.7*b)+.125*s(t,end-.2,end));
   this.tail.position.z+=weight*.042*Math.cos(.7*b);this.tail.scale.setScalar(weight);
   this.tail.updateMatrix();mote.setMatrixAt(i,this.tail.matrix);
  }
  mote.instanceMatrix.needsUpdate=true;
 }
 update(q:SummitStory,player?:T.Vector3,opening=0){
  const id=q.stage,t=q.elapsed,z=q.clock;
  this.chamber?.boots.reset();
  const indoors=isChamberStage(id),outside=isAffixStage(id),later=isLegacyStage(id);
  const pin=id==='wisp'&&!this.legacy?capturedWisp(this.affix?.root,this.affix?.skirmish?.proof,z):undefined;
  if(this.legacy)this.legacy.root.visible=later;
  if(this.chamber)this.chamber.root.visible=indoors;
  if(this.affix)this.affix.root.visible=outside;
  if(this.air&&(indoors||outside||later))this.air.root.visible=false;
  this.proof.chamber=undefined;this.proof.affix=undefined;this.proof.legacy=undefined;
  if(indoors||outside||later){
   // Do not leave the sortie, bell targets or last duel behind the cut.
   for(let i=0;i<this.actors.length;i++){
    this.actors[i].root.visible=false;this.bodies[i].alive=false;
   }
   this.signal(false,0,1,z);
   this.bell.visible=this.tip.visible=this.finger.visible=this.smile.visible=false;
   for(const ring of this.echoes)ring.visible=false;
   this.proof.sky=undefined;this.proof.bolt=undefined;this.proof.duel=undefined;
   this.proof.council=this.proof.guides=0;this.proof.guideAt=undefined;
   this.pulse.intensity=0;
   if(later){
    this.legacy??=new HuanglongLegacy(this.root,this.actors[0],this.actors[5],this.reduced,this.compact,pin);
    this.proof.legacy=this.legacy.update(q);
   }else if(outside){
    this.affix??=new HuanglongAffix(this.root,this.actors[0],this.actors[5],this.reduced,this.compact);
    this.proof.affix=this.affix.update(q,player);
   }else{
    this.chamber??=new HuanglongExposure(this.root,this.actors[6],this.actors[0],this.reduced,this.compact);
    this.proof.chamber=this.chamber.update(q);
   }
   this.root.updateMatrixWorld(true);
   return this.proof;
  }
  if(isSkyStage(id)){
   if(!this.air){
    this.air=new HuanglongSky(this.root,this.actors,this.bodies,this.shade,this.material,this.reduced,this.compact);
    this.signal(false,0,1,z);
    this.bell.visible=this.tip.visible=this.finger.visible=this.smile.visible=false;
    for(const ring of this.echoes)ring.visible=false;
   }
   this.proof.sky=this.air.update(q,opening);
   this.proof.duel=this.air.duel?.root.visible?this.air.duel.proof:undefined;
   this.proof.bolt=this.air.battle?.root.visible?this.air.battle.proof:undefined;
   this.proof.council=this.proof.guides=0;this.proof.guideAt=undefined;
   this.pulse.intensity=0;
   this.root.updateMatrixWorld(true);
   return this.proof;
  }
  const first=id==='signal',alarm=id==='alarm',second=id==='reply',mist=id==='mist';
  const inHall=second||q.inParty;
  const rigid=this.reduced?0:1;
  const lu=this.actors[0];
  const take=(first||second)?s(t,.12,.78)*(1-s(t,second?1.54:2.24,second?2.29:3.38)):0;
  // Clear the aisle on the second exchange. The same root owns collision.
  const stepAside=id==='audience'&&q.page===1?s(t,0,.64):
    q.heard?1:0;
  lu.root.position.x=this.first.x+.98*stepAside;
  lu.root.position.y=this.ground(lu.root.position.x,this.first.z);
  poseSupportingRole(lu,-.35*stepAside,-.17*take,.17*take,0,0,z,undefined,Math.sin(stepAside*Math.PI)*.54*rigid);
  const show=alarm?s(t,0,.52)*(1-s(t,1.83,2.25)):0;
  const ring=alarm?s(t,.53,.83)*(1-s(t,.94,1.32)):0;
  const left=lu.arms[0],right=lu.arms[1];
  if(take)aimSupportingPalm(lu,right.shoulder,right.elbow,this.catchAt,take);
  if(alarm){
   aimSupportingPalm(lu,left.shoulder,left.elbow,this.ritual,show);
   this.tap.set(.205-.135*ring,1.303-.105*ring,.284+.026*ring).add(this.first);
   aimSupportingPalm(lu,right.shoulder,right.elbow,this.tap,show);
  }
  const leaving=id==='depart',gone=q.heard&&!leaving;
  // The second assembly is staged only after the messenger has left
  // the room. Until then the returning party is still absent from the hall.
  const assembly=id==='return'||id==='council';
  this.proof.council=0;
  this.smile.visible=false;
  this.proof.guides=0;this.proof.guideAt=undefined;
  if(!leaving&&!gone)this.leftAisle=this.crossedForecourt=this.reachedCover=0;
  for(let i=assembly?0:1;i<this.actors.length;i++){
   const who=this.actors[i],side=i%2?-1:1,crew=i>=5;
   if(assembly&&player){
    this.bodies[i].alive=true;
    this.proof.council|=councilMember(who,i,player,id,q.page,t,z,this.ground,this.smile);
    continue;
   }
   if(i>=7){who.root.visible=this.bodies[i].alive=false;continue}
   if(isQuietStage(id)&&(i===3||i===4||i===6)){
    // Keep both escorts where they stopped. The guide is at the door
    // while the player passes; she cannot also appear in the upper room.
    const f=escortGuide(i,'recognized',0),at=who.root.position;
    at.set(f.pos.x,this.ground(f.pos.x,f.pos.z),f.pos.z);
    who.root.visible=this.bodies[i].alive=true;
    const angle=i===4&&player?Math.atan2(player.x-at.x,player.z-at.z):f.yaw;
    poseSupportingRole(who,angle,0,0,0,0,z+.7*i);
    continue;
   }
   // The actor meshes, collisions and occlusion receipt share one root.
   const slot=i===5?0:i===1?1:i===2?2:-1;
   if((leaving||gone)&&slot!==-1){
    const m=1<<slot,at=who.root.position;
    if(leaving){
     const f=departurePose(slot,t),x=f.pos.x+q.points.gate.x,z=f.pos.z+q.points.gate.z;
     at.set(x,this.ground(x,z),z);
     poseSupportingRole(who,f.front,-.24*f.stride,0,0,.095*f.stride,
      f.phase,undefined,1.05*f.stride);
     if(z>10&&z<14&&x<-.4)this.leftAisle|=m;
     if((this.leftAisle&m)&&z<1&&z>-.6&&x< -4.8)this.crossedForecourt|=m;
     if((this.crossedForecourt&m)&&f.done&&Math.hypot(at.x-westCover.x,at.z-westCover.z)<.045&&
       Math.abs(at.y-this.ground(at.x,at.z))<.015)this.reachedCover|=m;
    }
    who.root.visible=this.bodies[i].alive=!gone&&!(this.reachedCover&m);
    continue;
   }
   if(isHuanglongEscortStage(id)&&(i===3||i===4||i===6)){
    const f=escortGuide(i,id,t);
    const at=who.root.position;
    at.set(f.pos.x,this.ground(f.pos.x,f.pos.z),f.pos.z);
    who.root.visible=this.bodies[i].alive=true;
    if(f.done&&Number.isFinite(at.y)&&Math.abs(at.y-q.points.hall.y)<.18)this.proof.guides|=f.mask;
    let yaw=f.yaw;
    const speaks=i===4&&(id==='question'||id==='recognized');
    const bow=speaks&&id==='question'&&q.page===3?s(t,.04,.63):0;
    if(i===4){
     this.proof.guideAt=at;
     if(player&&f.done&&id!=='split'){
      const angle=Math.atan2(player.x-at.x,player.z-at.z);
      yaw=angle;
     }
    }
    poseSupportingRole(who,yaw,-.12*f.stride-.18*bow,.12*bow,0,.036*f.stride,
      f.phase+.29*i,undefined,.93*f.stride);
    if(speaks){
     // Indicate the lodging before asking the personal question. The
     // following pages return to eye contact, not a perpetual salute.
     const point=id==='question'&&q.page===0?s(t,.09,.49)*(1-s(t,1.28,2.05)):0;
     const arm=who.arms[0];
     this.arc.set(-.25,1.20,.39).applyQuaternion(who.root.quaternion).add(at);
     aimSupportingPalm(who,arm.shoulder,arm.elbow,this.arc,point);
     who.head.rotation.y+=.47*point;
     who.head.rotation.x+=.064*bow;
    }
    continue;
   }
   const u=s(t,.2+i*.22,1.66+i*.22);
   who.root.visible=crew?q.inParty:inHall||mist&&u>.001;
   this.bodies[i].alive=who.root.visible;
   if(!who.root.visible)continue;
   if(!crew){
    const x=this.stagePoint.x+side*(2.30+1.65*(inHall?0:1-u));
    who.root.position.x=x;who.root.position.y=this.ground(x,who.root.position.z);
   }
   const salute=id==='audience'?s(t,0,.36)*(1-s(t,.42,1.12)):0;
   const stride=mist&&u>0&&u<1?Math.sin(u*Math.PI)*.73*rigid:0;
   const facing=crew?Math.PI+side*.35:-side*(1.08+stride*.56);
   poseSupportingRole(who,facing,-.094*salute,0,0,0,z+.7*i,undefined,stride,salute);
  }
  this.root.updateMatrixWorld(true);
  this.mark.set(0,-.249,.008).applyMatrix4(right.elbow.matrixWorld);
  this.wrist.set(0,-.249,.008).applyMatrix4(left.elbow.matrixWorld);
  this.bell.position.copy(this.wrist);this.bell.position.y-=.022;
  this.bell.visible=show>.15;
  this.bell.rotation.z=ring*.135;
  this.bell.scale.setScalar(s(show,.12,.89));
  this.signal(first||second,t,first?1.49:1.12,z);
  this.proof.caught=first&&t>=1.49&&this.sign.light.position.distanceTo(this.mark)<.013;
  this.proof.sealed=second&&t>=1.12&&this.sign.light.position.distanceTo(this.mark)<.013;
  const contact=this.tapBell(show);
  this.proof.struck=alarm&&this.bell.visible&&ring>.91&&contact;
  for(let i=0;i<this.echoes.length;i++){
   const age=alarm&&q.rings?t-.81-.165*i:mist?t+1.41-.165*i:0;
   const ring=this.echoes[i];ring.visible=age>0&&age<2.6;
   if(!ring.visible)continue;
   const m=ring.material as T.MeshBasicMaterial;
   m.opacity=(this.reduced?.13:.57)*(1-s(age,.01,2.5));
   ring.position.copy(this.ritual);ring.position.y+=.018*i-.11;
   ring.scale.setScalar(.088+1.85*age+2.75*age*age);
  }
  this.proof.outbound=this.reachedCover;
  return this.proof;
 }
 view(q:SummitStory,aspect:number,player?:T.Vector3,freeLook=false){
  const compact=1-s(aspect,.6,1.38),t=q.elapsed;
  const close=q.stage==='alarm',wide=q.stage==='mist',audience=q.stage==='audience';
  if(isLegacyStage(q.stage)&&this.legacy)return this.legacy.view(q,aspect);
  if(isAffixStage(q.stage)&&this.affix)return this.affix.view(q,aspect);
  if(isChamberStage(q.stage)&&this.chamber)return this.chamber.view(q,aspect);
  if(isSkyStage(q.stage)&&this.air)return this.air.view(q,aspect);
  if(q.route&&player)return stairView(q.route,player,aspect,this.reduced);
  if(q.stage==='council'&&player)return councilView(aspect,q.page,player);
  if(q.walking&&(q.stage!=='lodge'||freeLook))return null;
  if(isHuanglongEscortStage(q.stage)&&player)
   return escortView(q.stage,aspect,player,this.actors[4].root.position,t,q.page,this.reduced);
  if(q.stage==='depart')return departureView(t,aspect,q.points,this.reduced);
  const shot=(name:string,eye:T.Vector3,focus:T.Vector3,fov:number)=>
   ({eye,focus,fov,shot:'huanglong-'+name,allowReduced:true,blend:1});
  if(q.inspected){
   // The actor may stop anywhere in the interaction disc. Keep them in
   // frame on a portrait screen rather than aiming at a fixed horizon.
   const feet=player??q.points.gate;
   return shot('edge',v(1.74-1.15*compact,2.38,4.93+1.61*compact).add(feet),
    v(-.2,.05,-8.7).add(feet),54);
  }
  if(wide){
   const rise=this.reduced?0:s(t,0,3.5);
   // Start outside the hall's eave. The old focus was 1.66 m below
   // the paving, so the collision arm pulled the entire shot into a tile.
   const eye=v((2.74-1.56*rise)*(1-.80*compact),5.36+1.28*rise,-7.14-1.23*rise);
   const target=v(.13,1.12+.48*rise,-26.70);
   return shot('rolling',eye.add(this.stagePoint),target.add(this.stagePoint),54+24*compact);
  }
  if(audience)return shot('waiting',v(-1.01-.45*compact,1.78,3.9).add(this.first),v(0,1.09,.53).add(this.first),41+8*compact);
  if(close){
   const drift=this.reduced?0:s(t,0,1);
   return shot('chime',v(.52-.072*drift,1.51,1.94+.45*compact).add(this.first),v(0,1.215,.145).add(this.first),44+6*compact);
  }
  const dolly=this.reduced||q.stage==='summit'?0:s(t,.18,1.6);
  return shot('letter',v(-1.29+.55*dolly,1.54,3.19-.64*dolly+compact*.54).add(this.first),v(.02,1.09+.11*(1-dolly),.17).add(this.first),39+8*compact);
 }
 dispose(){
  this.legacy?.dispose();this.affix?.dispose();this.chamber?.dispose();this.air?.dispose();
  const shapes=new Set<T.BufferGeometry>(),materials=new Set<T.Material>();
  this.root.traverse(o=>{
   if(o instanceof T.Mesh){
    shapes.add(o.geometry);
    for(const m of Array.isArray(o.material)?o.material:[o.material])materials.add(m);
    if(o instanceof T.InstancedMesh)o.dispose();
   }
  });
  for(const g of shapes)g.dispose();
  for(const m of materials)m.dispose();
  this.pulse.dispose();this.root.removeFromParent();
 }
}
