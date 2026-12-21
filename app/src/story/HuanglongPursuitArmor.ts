import * as T from 'three';
import type {CharacterSculptor} from '../character/CharacterSculptor';
import {Glyphs,v} from './HuanglongPursuitArt';

const {smootherstep:s,clamp}=T.MathUtils;
const down=v(0,-1,0);
const panel=(x:number,y:number)=>v(x,y,-.20+1.23*x*x+.52*(y-.34)**2);
const scaleGeo=()=>{
 // A single black elytron with a nickel-silver spine and a bevel of
 // tarnished gold. Re-colouring whole rows makes it read as cloth or beads.
 const pos:number[]=[],rgb:number[]=[],idx:number[]=[];
 const facet=(a:number[],b:number[],c:number[],ink:number,levels=[.97,.88,1])=>{
  const col=new T.Color(ink);
  for(const [j,p] of [a,b,c].entries()){
   idx.push(idx.length);pos.push(...p);
   rgb.push(col.r*levels[j],col.g*levels[j],col.b*levels[j]);
  }
 };
 const outline=[[0,.92],[.77,.74],[.97,.21],[.81,-.40],[.39,-.74],[0,-1.09],
    [-.39,-.74],[-.81,-.40],[-.97,.21],[-.77,.74]];
 const shell=(i:number,r:number,z:number)=>{
  const [x,y]=outline[i%outline.length];return [r*x,r*y+.07*(1-r),z+.066*Math.abs(x)];
 };
 for(let i=0;i<outline.length;i++){
  const a=shell(i,1,.087),b=shell(i+1,1,.087),c=shell(i,.912,-.10),d=shell(i+1,.912,-.10);
  const e=shell(i,.80,-.179),f=shell(i+1,.80,-.179);
  facet(a,b,d,0x101724);facet(a,d,c,0x1b2130);
  const gold=i<5?0xb58952:0x6a523d;
  facet(c,d,f,gold,[.46,.11,1.12]);facet(c,f,e,gold,[.43,.79,1.17]);
  const glint=i===1||i===6?0x9ea99d:i===2||i===5?0x545f6a:0x253344;
  facet(e,f,[0,.14,-.48],glint,[.63,.27,.93]);
 }
 for(const side of [-1,1]){
  const a=[0,.79,-.217],b=[0,.14,-.506],c=[.09*side,.036,-.471],d=[0,-.86,-.21];
  facet(a,b,c,0xc3cec8,[.51,.86,.21]);facet(b,c,d,0xc6b38a,[1.3,.65,.32]);
 }
 return new T.BufferGeometry().setAttribute('position',new T.Float32BufferAttribute(pos,3))
  .setAttribute('color',new T.Float32BufferAttribute(rgb,3)).setIndex(idx);
};

/** Shell pieces move with the animated thorax. Damage is a central depression
 * plus branched fissures. The stroke raises only the lamellae already crossed. */
export class InsectArmour{
 readonly root=new T.Group();
 readonly world=v();
 readonly scales=new T.InstancedMesh(scaleGeo(),new T.MeshBasicMaterial({
   vertexColors:true,side:T.DoubleSide,toneMapped:false}),174);
 private node=new T.Object3D();
 private color=new T.Color();
 private touched?:{node:T.Object3D;before:T.Quaternion;after:T.Quaternion}[];
 constructor(parent:T.Object3D){
  this.root.name='隐甲显形 · 三色虫甲';
  this.scales.name='凹陷与复原 · 胸前甲叶';
  this.scales.frustumCulled=false;this.root.add(this.scales);parent.add(this.root);
 }
 reset(){
  if(this.touched)for(const {node,before,after} of this.touched)if(node.quaternion.equals(after))node.quaternion.copy(before);
  this.touched=undefined;
 }
 pose(hero:CharacterSculptor,x:number,weight:number){
  if(weight<=0)return;
  const {arm,elbow,hand}=hero.parts.arms[1];
  this.touched=[arm,elbow,hand].map(node=>({node,before:node.quaternion.clone(),after:node.quaternion.clone()}));
  const px=-.078*x,py=.318-.025*s(-x,.9,1.8);
  // The mitten's local -X points into the palm, -Y along the fingers.
  // Keep that palm against the rounded carapace, not facing the sky.
  const out=v(2.46*px,1.04*(py-.34),-1).normalize();
  const across=v(1,-.12,0);across.addScaledVector(out,-out.dot(across)).normalize();
  const goal=panel(px,py).addScaledVector(out,.053).addScaledVector(across,.059);
  const d=goal.sub(arm.position);
  const l1=-elbow.position.y,l2=-hand.position.y,r=clamp(d.length(),Math.abs(l1-l2)+.004,l1+l2-.004);
  const u=(r*r+l1*l1-l2*l2)/(2*r);
  d.normalize();
  const pole=v(1,-1,-.08);pole.addScaledVector(d,-pole.dot(d)).normalize();
  const joint=d.clone().multiplyScalar(u).addScaledVector(pole,Math.sqrt(Math.max(0,l1*l1-u*u)));
  const fore=d.multiplyScalar(r).sub(joint).normalize();
  const shoulder=new T.Quaternion().setFromUnitVectors(down,joint.normalize());
  const total=new T.Quaternion().setFromRotationMatrix(
   new T.Matrix4().makeBasis(out,across,v().crossVectors(out,across).normalize()));
  const axis=down.clone().applyQuaternion(total);
  const bend=Math.acos(clamp(axis.dot(fore),-1,1));
  if(bend>.96)total.premultiply(new T.Quaternion().slerp(new T.Quaternion().setFromUnitVectors(axis,fore),1-.96/bend));
  const target=new T.Quaternion().setFromUnitVectors(down.clone().applyQuaternion(total),fore).multiply(total);
  arm.quaternion.slerp(shoulder,weight);
  elbow.quaternion.slerp(shoulder.invert().multiply(target),weight);
  hand.quaternion.slerp(target.invert().multiply(total),weight);
  for(const {node,after} of this.touched)after.copy(node.quaternion);
 }
 draw(hero:CharacterSculptor,fx:Glyphs,reveal:number,heal:number,stroke:number|undefined){
  const {chest}=hero.parts;chest.updateWorldMatrix(true,false);
  this.root.visible=hero.root.visible&&reveal>.001;if(!this.root.visible)return false;
  chest.matrixWorld.decompose(this.root.position,this.root.quaternion,this.root.scale);
  this.root.updateMatrixWorld();
  const point=(x:number,y:number,z=0)=>panel(x,y).add(v(0,0,z)).applyMatrix4(chest.matrixWorld);
  this.world.copy(point(0,.329));
  // The wearer faces the lens. Positive chest X projects to screen-left;
  // cracks and depressed scales disappear behind the moving hand, not ahead.
  const passed=(x:number)=>s(heal,.5-x/.363-.061,.5-x/.363+.075);
  const wound=(x:number,y:number)=>
    Math.exp(-((x/.093)**2+((y-.327)/.083)**2))*(1-passed(x));
  let count=0;
  for(let row=0;row<14;row++){
   const span=[2,3,4,5,5,5,6,6,6,6,6,6,6,5][row];
   for(let col=-span;col<=span;col++){
    const x=col*.0282+.0056*(row%2),side=Math.abs(x)/.182;
    const y=.132+row*.0229+(.045+.019*s(row,6,12))*(side**1.62)-.031*s(row,9,13);
    const g=wound(x,y),frame=Math.abs(col)===span||row===13||row===1;
    const node=this.node;
    node.position.copy(panel(x,y));node.position.z+=g*.038;
    node.rotation.set(.014+y*.25+g*.31,-x*2.26,(col*.014)+g*.30*Math.sin(73*row+col));
    const matures=s(reveal,.22*side,.75+.25*side);
    node.scale.set(.0187,.0238,.0194).multiplyScalar(Math.max(.001,matures));
    node.updateMatrix();
    // Spread the gold glints across a nearly black-silver shell. Avoid
    // full-colour plates, which obscure the dent under the moving fingers.
    const pigment=frame?0xffcf89:Math.abs(col)===2?0xd0e4f3:0xe3effd;
    const glint=.96+.18*Math.sin(2.40*row+.63*col)+.13*Math.cos(1.46*col);
    const colr=this.color.setHex(pigment).multiplyScalar((frame?1.91:1.01)*glint*(1-.63*g));
    this.scales.setMatrixAt(count,node.matrix);this.scales.setColorAt(count++,colr);
   }
  }
  this.scales.count=count;this.scales.instanceMatrix.needsUpdate=true;
  if(this.scales.instanceColor)this.scales.instanceColor.needsUpdate=true;
  for(let i=0;i<6;i++){
   const a=i*1.047+.24;
   let prev=point(0,.329,-.024);
   for(let j=1;j<=5;j++){
    const x=.026*j*Math.cos(a)+.009*Math.cos(i*5+j*2.33),y=.326+.022*j*Math.sin(a);
    const p=point(x,y,-.028);
    if(passed(x)<1){
     const w=.0092*(1-.08*j)*(1-passed(x));
     fx.ray(prev,p,w,0x040609);
     if(j%2===0){
      const q=point(x+.014*Math.sin(a),y+.026*Math.cos(a),-.023);
      fx.ray(prev,q,.48*w,0x201711);
      fx.ray(q,point(x+.028*Math.sin(a),y+.037*Math.cos(a),-.026),.23*w,0xb18b54);
     }
    }
    prev=p;
   }
  }
  if(stroke!==undefined){
   const x=-stroke*.078;
   fx.point(point(x,.296,-.046),.043,0x28e09e,1.92,0,'glow');
   for(let i=0;i<12;i++){
    const j=i/12,y=.19+.255*j;
    const p=point(x+.009*Math.sin(j*13),y,-.038);
    fx.ray(p,point(x+.032,y-.012,-.025),.005,0x9cffd3);
   }
  }
  return count>55&&this.scales.visible;
 }
}
