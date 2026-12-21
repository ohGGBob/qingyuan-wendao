import {MathUtils as M,Matrix4,Quaternion,Vector3} from 'three';
import type {CharacterSculptor} from './CharacterSculptor';
import {thunderPalm} from './HuanglongThunderAct';
import {cupHand} from './HanHand';

const down=new Vector3(0,-1,0);
const v=()=>new Vector3(),q=()=>new Quaternion();
type Arm=CharacterSculptor['parts']['arms'][number];

// Two fixed-length arm chains. The right hand touches the changing nape
// in world space; the left remains free until Q (or the passive cast).
// Own only the four bone rotations of each arm during this shot.
export class HuanglongIceHands {
 private readonly bones;
 private readonly aim=v();
 private readonly dir=v();
 private readonly elbow=v();
 private readonly lower=v();
 private readonly pole=v();
 private readonly x=v();
 private readonly y=v();
 private readonly z=v();
 private readonly palm=v();
 private readonly goal=v();
 private readonly basis=new Matrix4();
 private readonly wrist=q();
 private readonly chestAim=q();
 private readonly forearm=q();
 private readonly undo=q();
 private active=false;
 constructor(private readonly hero:CharacterSculptor){
  this.bones=hero.parts.arms.flatMap(a=>[a.arm,a.elbow,a.hand,a.fingers].map(node=>({node,before:q(),after:q()})));
 }
 reset(){
  if(!this.active)return;
  for(const b of this.bones)if(b.node.quaternion.equals(b.after))b.node.quaternion.copy(b.before);
  for(const a of this.hero.parts.arms)cupHand(a.hand);
  this.active=false;
 }
 private reach(arm:Arm,target:Vector3,w:number,close=0){
  if(w<=0)return;
  const a=this.hero.parts.chest;
  const {s,elbow,hand,fingers}=arm;
  a.worldToLocal(this.aim.copy(target));
  const d0=this.dir.copy(this.aim).sub(arm.arm.position).normalize();
  this.y.set(0,.88,.27).addScaledVector(d0,-.72).normalize();
  this.x.copy(d0).multiplyScalar(s).addScaledVector(this.y,-s*d0.dot(this.y)).normalize();
  this.z.crossVectors(this.x,this.y).normalize();
  this.x.crossVectors(this.y,this.z).normalize();
  this.chestAim.setFromRotationMatrix(this.basis.makeBasis(this.x,this.y,this.z));
  // Scale the real hand anchor before withdrawing it from the goal.
  this.palm.copy(thunderPalm(s,this.palm)).multiply(hand.scale).applyQuaternion(this.chestAim);
  this.aim.sub(this.palm).sub(arm.arm.position);
  this.goal.copy(hand.position).applyQuaternion(elbow.quaternion).add(elbow.position).applyQuaternion(arm.arm.quaternion);
  this.aim.lerp(this.goal,1-w);
  const l=elbow.position.length(),r=hand.position.length();
  const length=M.clamp(this.aim.length(),Math.abs(l-r)+.001,l+r-.001);
  const axis=this.aim.normalize();
  this.pole.set(.58*s,-.88,.12).addScaledVector(axis,-axis.dot(this.pole)).normalize();
  const along=(length*length+l*l-r*r)/(2*length);
  this.elbow.copy(axis).multiplyScalar(along).addScaledVector(this.pole,Math.sqrt(Math.max(0,l*l-along*along)));
  this.lower.copy(axis).multiplyScalar(length).sub(this.elbow).normalize();
  this.wrist.copy(arm.arm.quaternion).multiply(elbow.quaternion).multiply(hand.quaternion).slerp(this.chestAim,w);
  arm.arm.quaternion.setFromUnitVectors(down,this.elbow.normalize());
  // Keep roll in the sleeve, rather than storing it all in the wrist.
  this.forearm.setFromUnitVectors(this.dir.copy(down).applyQuaternion(this.wrist),this.lower).multiply(this.wrist);
  hand.quaternion.copy(this.forearm).invert().multiply(this.wrist);
  elbow.quaternion.copy(this.undo.copy(arm.arm.quaternion).invert()).multiply(this.forearm);
  fingers.rotation.z=-s*(.037+.35*close)*w;
  cupHand(hand,.16*w+.57*close,.20*w+.34*close,.055*w);
 }
 pose(nape:Vector3,grip:number,flash:number,close:number){
  this.reset();
  const chest=this.hero.parts.chest;
  chest.updateWorldMatrix(true,false);
  if(grip>0||flash>0){
   for(const b of this.bones)b.before.copy(b.node.quaternion);
   this.reach(this.hero.parts.arms[1],nape,grip);
   this.goal.set(-.338,.515,-.412);
   chest.localToWorld(this.goal);
   this.reach(this.hero.parts.arms[0],this.goal,flash,close);
   for(const b of this.bones)b.after.copy(b.node.quaternion);
   this.active=true;
  }
  this.hero.root.updateMatrixWorld(true);
 }
 sample(right:Vector3,left:Vector3){
  const [l,r]=this.hero.parts.arms;
  r.hand.localToWorld(thunderPalm(1,right));
  l.hand.localToWorld(thunderPalm(-1,left));
 }
}
