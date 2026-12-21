import * as T from 'three';

export const ringPierce=.235, ringImpact=.65;
const windowPass=.38,landPass=.82;
export const handoffMark=.58;
type Marks=Pick<Record<'pierce'|'drop'|'letter',T.Vector3>,'pierce'|'drop'|'letter'>;
const fraction=(x:number)=>T.MathUtils.clamp(Number.isFinite(x)?x:0,0,1);

/** Cut points are world positions. The first two path segments go through the
 * paper opening and all the way to the floor before their brief rebound. */
export function ringSample(start:T.Vector3,pierce:T.Vector3,drop:T.Vector3,seconds:number,out=new T.Vector3()){
 const p=seconds<=ringPierce?fraction(seconds/ringPierce)*windowPass:windowPass+fraction((seconds-ringPierce)/(ringImpact-ringPierce))*(landPass-windowPass);
 if(p<=windowPass){
  const k=p/windowPass;
  return out.copy(start).lerp(pierce,k).addScaledVector(new T.Vector3(0,1,0),.115*4*k*(1-k));
 }
 if(seconds<=ringImpact){
  const k=(p-windowPass)/(landPass-windowPass);
  out.copy(pierce).lerp(drop,k);
  out.y+=.35*4*k*(1-k);
  return out;
 }
 const rest=fraction((seconds-ringImpact)/.165);
 return out.copy(drop).addScaledVector(new T.Vector3(.075,.23*(1-rest),-.055),rest);
}
export class AudienceProps{
 readonly group=new T.Group();
 private readonly ring=new T.Group();
 private readonly letter:T.Mesh;
 private readonly start=new T.Vector3();
 private previous=0;
 private readonly metal=new T.MeshStandardMaterial({color:0xa48043,metalness:.72,roughness:.31,emissive:0x251408,emissiveIntensity:.21});
 private readonly paper=new T.MeshStandardMaterial({color:0xc7a67c,roughness:.92});
 private readonly binding=new T.MeshStandardMaterial({color:0x59422c,roughness:.6});
 constructor(scene:T.Scene,private readonly marks:Marks,private readonly sound:(type:string,gain:number)=>void){
  this.group.name='纹龙戒与信件 · 交接动作';
  this.ring.add(new T.Mesh(new T.TorusGeometry(.025,.004,12,48),this.metal));
  const curl=new T.CatmullRomCurve3([
   new T.Vector3(-.023,-.01,.002),new T.Vector3(-.02,.014,.008),new T.Vector3(-.006,.025,.02),
   new T.Vector3(.01,.023,.012),new T.Vector3(.017,.01,.019),new T.Vector3(.026,.018,.012)
  ]);
  this.ring.add(new T.Mesh(new T.TubeGeometry(curl,21,.0026,7,false),this.metal));
  this.letter=new T.Mesh(new T.BoxGeometry(.16,.009,.107),this.paper);
  this.letter.add(new T.Mesh(new T.BoxGeometry(.019,.011,.110),this.binding));
  this.group.add(this.letter,this.ring);
  this.ring.visible=this.letter.visible=false;
  scene.add(this.group);
 }
 ringStart(hand:T.Vector3){this.start.copy(hand);this.previous=0;this.ring.visible=true}
 animateRing(seconds:number){
  if(this.previous<ringPierce&&seconds>=ringPierce)this.sound('paper-pierce',.19);
  if(this.previous<ringImpact&&seconds>=ringImpact)this.sound('ring-stone',.31);
  this.previous=seconds;
  this.ring.visible=seconds<1.24;
  ringSample(this.start,this.marks.pierce,this.marks.drop,seconds,this.ring.position);
  if(seconds<.8)this.ring.rotation.set(seconds*15,seconds*8,-.22);
  else this.ring.rotation.set(Math.PI*.5,0,-.22);
 }
 animateLetter(hand:T.Vector3,progress:number){
  this.letter.visible=progress<handoffMark;
  this.letter.position.copy(hand);
  this.letter.rotation.y=.08;
 }
 hide(){this.ring.visible=this.letter.visible=false}
 dispose(){
  this.group.removeFromParent();
  this.group.traverse(o=>{if(o instanceof T.Mesh)o.geometry.dispose()});
  this.metal.dispose();this.paper.dispose();this.binding.dispose();
 }
}
