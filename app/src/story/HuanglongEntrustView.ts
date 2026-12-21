import * as T from 'three';
import {EntrustDepthMist} from './EntrustDepthMist';
import type {CharacterSculptor} from '../character/CharacterSculptor';
import {HuanglongRetrieve} from '../character/HuanglongRetrieve';
import type {HuanglongField} from '../world/HuanglongField';
import {makeSilverMoonCanid} from '../combat/SilverMoonToxicRetreatTrial';
import {make742Moon} from './HuanglongSilverMoon742';
import {aimSupportingPalm,poseSupportingRole} from './NascentWitnesses';
import {VioletNet,weaveBasket} from './HuanglongLampClashScene';
import {entrustTiming as marks} from './HuanglongEntrustRules';

const v=(x=0,y=0,z=0)=>new T.Vector3(x,y,z), {smootherstep:s,lerp,clamp}=T.MathUtils;
const soft=(t:number,a:number,b:number)=>s(t,a,b);
const bow=(t:number,a:number,b:number)=>Math.sin(Math.PI*soft(t,a,b));

// The two short written light cues are atmospheres, not opaque shells.
// Only draw the far side of the pulse, so the real character depth preserves
// a face, ears and hands whenever they still occupy this camera.
function styleEntrustGlow(material:T.MeshBasicMaterial){
 material.side=T.BackSide;
 material.onBeforeCompile=shader=>{
  shader.vertexShader=shader.vertexShader.replace('#include <common>',
   '#include <common>\nvarying vec3 vEntrustNormal;\nvarying vec3 vEntrustView;').replace('#include <project_vertex>',
   '#include <project_vertex>\nvEntrustNormal=normalMatrix*normal;\nvEntrustView=-mvPosition.xyz;');
  shader.fragmentShader=shader.fragmentShader.replace('#include <common>',
   '#include <common>\nvarying vec3 vEntrustNormal;\nvarying vec3 vEntrustView;').replace('#include <color_fragment>',
   '#include <color_fragment>\nfloat entrustRadial=abs(dot(normalize(vEntrustNormal),normalize(vEntrustView)));\ndiffuseColor.a*=smoothstep(.03,.88,entrustRadial);');
 };
 material.customProgramCacheKey=()=> 'huanglong-entrust-back-glow-v1';
}
function entrustGlowOpacity(reduced:boolean,pulse:number){return (reduced?.15:.33)*pulse;}


/** Parallel cut-in for the Chinese novel only. All actors and both props use
 * the same meshes as the old skills/tableaux. Hanging the net in a small
 * carrier is depiction of a stowed prop, not activating the lotus trap. */
export class HuanglongEntrustView {
 readonly root=new T.Group();
 readonly camera=new T.PerspectiveCamera(44,1,.08,1800);
 // Stage the insert in the bare saddle just uphill of the gorge spur.
 // Treat both performers and their focus as one blocking unit: changing their
 // relative gap would move the basket and hand contacts. These are temporary
 // stand marks, not new colliders or actor spawn locations.
 readonly anchor=v(-12.60,0,-26.45);
 readonly han=this.anchor.clone().add(v(-.73,0,.12));
 readonly foxAt=this.anchor.clone().add(v(.60,0,-.05));
 readonly fox=makeSilverMoonCanid(false);
 readonly moon:ReturnType<typeof make742Moon>;
 readonly basket=weaveBasket();
 readonly netCarrier=new T.Group();
 private net:VioletNet;
 private flash: T.Mesh<T.SphereGeometry,T.MeshBasicMaterial>;
 private readonly gesture:HuanglongRetrieve;
 private readonly oldP=v();private readonly oldR=new T.Quaternion();
 readonly start=v();readonly netEnd=v();readonly basketEnd=v();
 private readonly nearMist:EntrustDepthMist;
 private dead=false;
 constructor(private readonly field:Pick<HuanglongField,'root'|'terrain'>,private readonly hero:CharacterSculptor,
  private readonly reduced:boolean,compact:boolean){
  this.nearMist=new EntrustDepthMist(field.root);
  this.anchor.y=field.terrain(this.anchor.x,this.anchor.z);
  this.han.y=field.terrain(this.han.x,this.han.z)+.042;
  this.foxAt.y=field.terrain(this.foxAt.x,this.foxAt.z)+.051;
  this.gesture=new HuanglongRetrieve(hero);
  this.root.name='雾中托付 · 小说选段';
  this.moon=make742Moon(compact);
  this.net=new VioletNet(this.netCarrier,compact);
  this.net.draw(v(),.88,0,0);
  this.netCarrier.rotation.set(-.21,0,.20);
  this.netCarrier.scale.set(.115,.102,.115);
  this.basket.scale.setScalar(.67);
  this.flash=new T.Mesh(new T.SphereGeometry(1,12,8),new T.MeshBasicMaterial({
   color:0xe7dc9b,transparent:true,depthWrite:false,opacity:0,toneMapped:false,
   blending:T.AdditiveBlending,
  }));
  styleEntrustGlow(this.flash.material);
  this.root.add(this.fox.g,this.moon.root,this.netCarrier,this.basket,this.flash);
  field.root.add(this.root);this.root.visible=false;
 }
 private place(t:number,a:number,b:number,end:T.Vector3,out:T.Vector3,lift:number){
  const m=soft(t,a,b);
  return out.copy(this.start).lerp(end,m).add(v(0,Math.sin(Math.PI*m)*lift,0));
 }
 // Run only for a shot, then restore the existing Han rig and base camera.
 // The old trial player, world and render-selected camera are never changed.
 draw(t:number,passing:boolean,aspect:number,clock:number,render:(camera:T.PerspectiveCamera)=>void){
  if(this.dead)return;
  const age=passing?t:0,h=this.hero.root,was=h.visible,a=Number.isFinite(aspect)?clamp(aspect,.30,3):1.4;
  this.oldP.copy(h.position);this.oldR.copy(h.quaternion);
  this.root.visible=true;h.visible=true;h.position.copy(this.han);
  h.rotation.set(0,Math.atan2(this.foxAt.x-this.han.x,this.foxAt.z-this.han.z),0);
  h.updateMatrixWorld(true);
  try{
   const pass=soft(age,.04,marks.basketStart+.10);
   this.gesture.pose(.87*(1-soft(age,1.12,1.70)),pass,0,clock+age);
   this.gesture.palm(this.start);this.start.add(v(.026,.073,.020));
   this.fox.g.visible=age<1.01;
   this.fox.g.position.copy(this.foxAt);this.fox.g.rotation.y=1.46;
   this.fox.tail.rotation.z=this.reduced?0:.14*Math.sin((clock+age)*3.3);
   this.fox.ears.forEach((e,i)=>{e.rotation.z=(i===0?-1:1)*.18});
   this.moon.root.position.copy(this.foxAt);this.moon.root.visible=age>=1.01&&age<marks.hide;
   const actor=this.moon,yaw=Math.atan2(this.han.x-this.foxAt.x,this.han.z-this.foxAt.z);
   poseSupportingRole(actor,yaw,.145,.21,.022,.02,clock+age);
   actor.root.updateMatrixWorld(true);
   for(const arm of actor.arms){
    const aim=this.foxAt.clone().add(v(-.10,1.12,.16*arm.side).applyAxisAngle(v(0,1,0),yaw));
    aimSupportingPalm(actor,arm.shoulder,arm.elbow,aim,.44,arm.side);arm.hand?.seal(.24);
   }
   this.netEnd.copy(this.foxAt).add(v(-.30,.67,.18));this.basketEnd.copy(this.foxAt).add(v(.27,.41,.05));
   const netCentre=this.place(age,marks.netStart,marks.netAt,this.netEnd,this.netCarrier.position,.19).add(v(-.10,.14,.10));
   const basketCentre=this.place(age,marks.basketStart,marks.basketAt,this.basketEnd,this.basket.position,.11).add(v(.16,-.10,-.05));
   const form=soft(age,.96,1.19),stow=soft(age,1.20,1.39);
   if(form){
    netCentre.y+=.62*form;basketCentre.y+=.58*form;
    netCentre.lerp(actor.arms[0].elbow.localToWorld(v(0,-.23,0)).add(v(-.10,.21,.10)),form*.55);
    basketCentre.lerp(actor.arms[1].elbow.localToWorld(v(0,-.23,0)).add(v(.11,-.03,0)),form*.55);
   }
   this.netCarrier.visible=this.basket.visible=stow<.99;
   this.netCarrier.scale.set(.115,.102,.115).multiplyScalar(lerp(1,.35,stow));
   this.basket.scale.setScalar(lerp(.67,.22,stow));
   tuckEntrustNet(age,this.netCarrier,this.net,actor.arms[0]);
   // White for the white fox's change of form; the separate gold glow is her original Chinese-text concealment.
   const change=bow(age,.88,1.20), conceal=bow(age,1.41,1.94);
   this.flash.visible=change+conceal>.01;this.flash.position.copy(this.foxAt).add(v(0,.85,0));
   this.flash.scale.set(.48,.83,.42).multiplyScalar(.66+.62*(change+conceal));
   this.flash.material.color.setHex(conceal>0?0xeccb79:0xeff4ff);
   this.flash.material.opacity=entrustGlowOpacity(this.reduced,change+conceal);

   this.camera.aspect=a;this.camera.fov=a<.60?58:48;
   // A shoulder-height diagonal stays to the left of the actual gorge banner.
   // This private cut camera never moves the existing battle camera or scenery.
   const fit=clamp(.69/a,1,2.75), focus=this.anchor.clone().add(v(0,.94,0));
   this.camera.position.copy(focus).add(v(-1.17*fit,.85*fit,2.322*fit));
   this.camera.lookAt(focus);this.camera.updateProjectionMatrix();this.camera.updateMatrixWorld(true);
   this.root.updateMatrixWorld(true);h.updateMatrixWorld(true);this.nearMist.draw(this.camera,()=>render(this.camera));
  }finally{
   this.gesture.reset();h.position.copy(this.oldP);h.quaternion.copy(this.oldR);h.visible=was;
   h.updateMatrixWorld(true);this.root.visible=false;
  }
 }
 dispose(){
  if(this.dead)return;
  this.dead=true;this.nearMist.dispose();this.root.removeFromParent();
  // Animal shapes are shared with the cave scene. Only its private materials
  // and other resources created for this bridge are ours to dispose.
  const shared=new Set<T.BufferGeometry>();
  this.fox.g.traverse(o=>{if(o instanceof T.Mesh)shared.add(o.geometry)});
  const materials=new Set<T.Material>(),geometries=new Set<T.BufferGeometry>();
  this.root.traverse(o=>{if(o instanceof T.Mesh||o instanceof T.Line){
   if(!shared.has(o.geometry))geometries.add(o.geometry);
   for(const m of Array.isArray(o.material)?o.material:[o.material])materials.add(m);
  }});
  for(const g of geometries)g.dispose();for(const m of materials)m.dispose();
  this.root.clear();
 }
}

// The story says she collects the two held treasures after taking human form.
// Let the idle net hang from the receiving hand instead of rising past her
// mouth. This is not the expanded net used in the separate lamp encounter.
function tuckEntrustNet(age:number,carrier:T.Group,net:VioletNet,arm:ReturnType<typeof make742Moon>['arms'][number]){
 const take=soft(age,1.045,1.137);
 if(!take||!carrier.visible||!carrier.parent)return;
 // The net mesh grows in +Y. Its tiny closed crown is the end a hand
 // receives, not the centre of its much wider pouch.
 const crown=net.on(v(),1,0,.88,0,v());
 crown.x=crown.z=0;
 crown.multiply(carrier.scale).applyQuaternion(carrier.quaternion);
 // Thumb-side contact, matched to the modeled thumb: not the palm's
 // middle, which sinks the shrinking rim behind the coat too soon.
 const pad=arm.hand?.mesh.localToWorld(v(.043*arm.side,-.033,.032))??arm.elbow.localToWorld(v(0,-.281,.012));
 const hanging=carrier.parent.worldToLocal(pad).sub(crown);
 carrier.position.lerp(hanging,take);
}
