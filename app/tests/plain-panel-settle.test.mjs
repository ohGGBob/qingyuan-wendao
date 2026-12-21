import assert from 'node:assert/strict';
import {test} from 'node:test';
import {createHash} from 'node:crypto';
import {bundle} from './free-run-start-fixture.mjs';
const {CharacterSculptor,defaultFace,faceRigs,SkeletonAnimator,Physics,Vector3}=bundle();
const ground=(x,z)=>0, hash=v=>createHash('sha256').update(JSON.stringify(v)).digest('hex');
/** Same displayed/fixed clock as main. During a simple text panel the camera
 * can draw but Physics must stop; animation is deliberately still evaluated. */
function replay(o={}){
 const {hz=60,stage='journey',ordinary=true,walk=true,fast=false,analog=1,guard=false,
  legacy=false,climb=false,salute=false,reset=false,short=false}=o;
 const h=new CharacterSculptor(undefined,{travelCut:true,hanPhysique:true,hanShoulderLine:true,hanRobeStudy:true});
 h.setCranialRig(faceRigs.han,false);h.useRiverProfile(true,false);h.apply(defaultFace);h.setLifeStage(stage);
 const actor=new SkeletonAnimator(h,ground,legacy?'legacy':'weighted-ground-v2'),world={spawn:new Vector3(),ground,terrain:ground,colliders:[],waterLevel:-999,surface:()=>'stone'};
 const p={position:new Vector3(),velocity:new Vector3(),yaw:0,mode:'ground',invulnerable:0,health:100,maxHealth:100,stamina:100,maxStamina:100,qi:100,maxQi:100};
 const physics=new Physics(world),vec=new Vector3(),row=[],states=[],flags=[],boots=[];
 const bones=[...h.parts.arms.map(x=>x.hand),...h.parts.legs.map(x=>x.foot),h.parts.head];
 const first=Math.ceil(hz*1.44),release=first+Math.max(1,Math.floor(hz*(short?.06:.74)));
 let carry=0,t=0;
 for(let f=0;f<Math.ceil(2.95*hz);f++){
  const ordinaryPause=f>=first&&f<release,d=1/hz;
  if(f===first&&salute)actor.gesture('salute');
  if(f===first&&reset)actor.resetContacts();
  if(ordinaryPause){
   if(climb)p.mode='climb';
   const sealed=JSON.stringify(p);carry=0;t+=d;actor.update(d,p,null,t,false,true,ordinary);
   assert.equal(JSON.stringify(p),sealed,'showing the talk panel must not translate or drain the character');
  }else{
   carry=Math.min(.115,carry+d);
   while(carry>=1/120){
    const dt=Math.min(1/90,carry);carry-=dt;t+=dt;
    const move=walk&&f>.3*hz&&f<first;
    physics.update(dt,p,{axes:()=>[0,move?analog:0],shift:fast,down:()=>false},0,0,null);
    h.root.position.copy(p.position);h.root.rotation.y=Math.PI-p.yaw;
    actor.update(dt,p,null,t,guard&&f<first);
   }
  }
  h.root.updateMatrixWorld(true);flags.push(!!actor.panelSettle);states.push([p.position.toArray(),p.velocity.toArray(),p.mode,p.yaw,p.stamina,p.qi]);
  row.push(bones.map(b=>[...b.getWorldPosition(vec).sub(p.position).toArray(),...b.quaternion.toArray()]));
  boots.push([...actor.planted]);
 }
 const steps=(i,only=3)=>row[i].map((a,j)=>Math.hypot(...a.slice(0,only).map((v,k)=>v-row[i-1][j][k])));
 return {entry:steps(first),resume:steps(release),all:hash(row),prior:hash(row.slice(0,first)),states:hash(states),flags,
  first,release,contact:boots[first],wasContact:boots[first-1],largest:Math.max(...row.slice(first,release).flatMap((_,i)=>steps(first+i).slice(0,2)))};
}
test('run into a normal conversation: do not replace a travelling wrist and a swinging boot within one display tick',()=>{
 for(const opt of [{},{fast:true},{stage:'boy'},{hz:30},{hz:20},{hz:60,analog:.35},{short:true}]){
  const cut=replay({...opt,ordinary:false}),settle=replay(opt);
  assert.equal(settle.prior,cut.prior);assert.equal(settle.states,cut.states,'no different player, resource or physical trajectory');
  assert.ok(settle.flags.slice(settle.first,settle.release).every(Boolean));
  assert.ok(settle.flags.slice(settle.release).every(v=>!v),'closing immediately relinquishes the extra owner');
  assert.ok(Math.max(...settle.entry.slice(0,2))<.14);
  assert.ok(Math.max(...settle.entry.slice(0,2))<.58*Math.max(...cut.entry.slice(0,2)));
  assert.ok(Math.max(...settle.entry.slice(2,4))<.11);
  for(let i=0;i<2;i++)if(settle.contact[i]&&settle.wasContact[i])assert.ok(settle.entry[i+2]<.002,'loaded sole remains anchored through the panel handoff');
 }
});
test('stationary, held sword, authored salute, climb, explicitly reset or legacy rig: opting into a text panel does not change the pose',()=>{
 for(const opt of [{walk:false},{guard:true},{salute:true},{climb:true},{reset:true},{legacy:true}]){
  const x=replay({...opt,ordinary:false}),y=replay(opt);
  assert.ok(y.flags.every(v=>!v),'this action must never hand over to ground settling');
  assert.equal(x.all,y.all);assert.equal(x.states,y.states);
 }
});
