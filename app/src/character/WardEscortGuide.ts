import * as T from 'three';
import type {Player} from '../types';
import type {WardInterior} from '../world/harbor/WardInterior';
import type {EscortActor} from '../story/WardFragrantPillsPlay';
import type {FragrantStep} from '../story/WardFragrantPillsRules';
import type {CharacterSculptor} from './CharacterSculptor';
import {SkeletonAnimator} from './SkeletonAnimator';
import {PleatedSkirt} from './SalonProps';

const spoken:ReadonlySet<FragrantStep>=new Set(['request','reply','price','boast','catch','doubt','verify','resume']);
const V=()=>new T.Vector3();
type Pose={object:T.Object3D;location:T.Vector3;rotation:T.Quaternion;scale:T.Vector3;visible:boolean};

/** Rehomes the actual SalonDuo daughter; no duplicate copy will wait upstairs.
 * Ground movement drives its articulated gait at real speed rather than a
 * translated standing model. Park puts the borrowed hierarchy back exactly. */
export class WardEscortGuide implements EscortActor{
 private readonly sceneRoot=new T.Group();
 private readonly skirt=new PleatedSkirt(false);
 private readonly animator:SkeletonAnimator;
 private saved:Pose[]=[];
 private home:T.Object3D|null=null;
 private homeIndex=-1;
 private readonly foot:Player={position:V(),velocity:V(),yaw:0,mode:'ground',health:100,maxHealth:100,qi:0,maxQi:0,stamina:100,maxStamina:100,stones:0,herbs:0,pearls:0,invulnerable:0};
 private distance=0;
 private mounted=false;
 private next=V();
 constructor(scene:T.Scene,readonly person:CharacterSculptor,room:WardInterior,
    private readonly onBorrow:(taken:boolean)=>void){
  this.sceneRoot.name='西园 · 彩环领路';this.sceneRoot.visible=false;
  this.skirt.root.visible=false;this.sceneRoot.add(this.skirt.root);scene.add(this.sceneRoot);
  this.animator=new SkeletonAnimator(person,(x,z,y)=>room.ground(x,z,y));
 }
 private mount(p:T.Vector3,clock:number){
  const body=this.person.root;
  const limb=this.person.parts;
  this.home=body.parent;this.homeIndex=this.home?.children.indexOf(body)??-1;
  if(!limb.base.visible)this.person.animateDetail(clock,0,0);
  body.traverse(object=>this.saved.push({object,location:object.position.clone(),rotation:object.quaternion.clone(),scale:object.scale.clone(),visible:object.visible}));
  this.onBorrow(true);this.sceneRoot.add(body);
  body.position.copy(p);body.visible=true;
  limb.base.visible=true;
  const hems=new Set(['骑襟','压襟','行褶裙','垂膝裙']);
  limb.waist.traverse(o=>{if(hems.has(o.name))o.visible=false;});
  limb.sword.visible=limb.sky.visible=limb.scabbard.visible=limb.satchel.visible=false;
  limb.body.position.set(0,.939,0);
  this.foot.position.copy(p);this.foot.velocity.set(0,0,0);
  this.distance=0;this.animator.resetContacts();
  this.sceneRoot.visible=this.skirt.root.visible=this.mounted=true;
 }
 point(p:T.Vector3,yaw:number,dt:number,clock:number,step:FragrantStep,progress:number){
  if(!this.mounted)this.mount(p,clock);
  const actor=this.person,root=actor.root,f=this.foot;
  const safe=Math.max(.001,Math.min(dt,.10));
  const delta=this.next.copy(p).sub(f.position);
  this.distance+=Math.hypot(delta.x,delta.z);
  f.position.copy(p);f.velocity.copy(delta).multiplyScalar(1/safe);f.yaw=yaw;
  root.position.copy(f.position);root.rotation.y=Math.PI-yaw;
  actor.setExpression(spoken.has(step)?'speak':step==='sniff'?'listen':'rest',step);
  this.animator.update(safe,f,null,clock,false,!this.walking(step,f.velocity));
  // Follow the animator's head angles after its gait. This re-evaluates the
  // existing face performance, keeping a stable mouth in the dark garden.
  actor.animateDetail(clock,step==='follow'?.15:.037,0);
  root.updateMatrixWorld(true);
  const stride=Math.min(1,Math.hypot(f.velocity.x,f.velocity.z)/1.25);
  this.skirt.update(.80+.02*stride,0,stride*Math.sin(this.distance*5.8));
  this.skirt.root.position.copy(f.position);
  this.skirt.root.rotation.y=-yaw;
  const s=actor.root.scale.y;this.skirt.root.scale.set(s,s,s);
 }
 private walking(step:FragrantStep,v:T.Vector3){return (step==='follow'||step==='resume')&&v.lengthSq()>.025;}
 hide(){
  if(!this.mounted)return;
  const body=this.person.root;
  if(this.home){
   this.home.add(body);
   if(this.homeIndex>=0){
    const x=this.home.children.indexOf(body);
    if(x!==this.homeIndex)this.home.children.splice(this.homeIndex,0,...this.home.children.splice(x,1));
   }
  }else body.removeFromParent();
  for(const p of this.saved){p.object.position.copy(p.location);p.object.quaternion.copy(p.rotation);
   p.object.scale.copy(p.scale);p.object.visible=p.visible;}
  this.saved.length=0;this.home=null;this.homeIndex=-1;
  this.sceneRoot.visible=this.skirt.root.visible=this.mounted=false;
  this.onBorrow(false);body.updateMatrixWorld(true);
 }
 dispose(){
  this.hide();this.skirt.root.geometry.dispose();
  const material=this.skirt.root.material;
  for(const m of Array.isArray(material)?material:[material])m.dispose();
  this.sceneRoot.removeFromParent();
 }
}
