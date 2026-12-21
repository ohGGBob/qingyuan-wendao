import * as T from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';

const v=(x=0,y=0,z=0)=>new T.Vector3(x,y,z);
const TAU=Math.PI*2;
const {smootherstep:s}=T.MathUtils;

/** The figures here are supporting silhouettes, not combat actors.
 * Each visible person has two raised arms and one glowing implement. */
export function musterSilhouette(low:boolean){
 const n=low?5:8,parts:T.BufferGeometry[]=[];
 const add=(g:T.BufferGeometry,col:number,at:T.Vector3,scale:T.Vector3)=>{
  g.scale(scale.x,scale.y,scale.z);g.translate(at.x,at.y,at.z);
  const c=new T.Color(col),rgb=new Float32Array(g.getAttribute('position').count*3);
  for(let i=0;i<rgb.length;i+=3){rgb[i]=c.r;rgb[i+1]=c.g;rgb[i+2]=c.b}
  g.setAttribute('color',new T.BufferAttribute(rgb,3));
  g.deleteAttribute('uv');parts.push(g);
 };
 const robe=new T.LatheGeometry([
  new T.Vector2(.16,.13),new T.Vector2(.238,.27),new T.Vector2(.219,.57),
  new T.Vector2(.161,.96),new T.Vector2(.193,1.28),new T.Vector2(.117,1.43),
 ],n);
 add(robe,0x71404a,v(),v(1,1,.79));
 add(new T.CylinderGeometry(.171,.161,.094,n),0xa69261,v(0,.94,0),v(1,1,.82));
 add(new T.SphereGeometry(.117,n,5),0x9d786b,v(0,1.51,.019),v(.82,1.19,1));
 const hood=new T.SphereGeometry(.133,n,4,0,TAU,0,1.48);
 add(hood,0x391f36,v(0,1.525,.015),v(.94,.95,1.05));
 for(const d of [-1,1]){
  add(new T.BoxGeometry(.108,.16,.12),0x332135,v(d*.093,.12,.045),v(1,1,1));
  const a=v(d*.154,1.29,.014),b=v(d*.193,1.48,.19),c=v(d*.110,1.67,.19);
  for(const [start,end,w,col] of [[a,b,.082,0x923a43],[b,c,.050,0x6a3b49]] as const){
   const axis=end.clone().sub(start);
   const seg=new T.CylinderGeometry(w*.70,w,axis.length(),n);
   seg.applyQuaternion(new T.Quaternion().setFromUnitVectors(v(0,1,0),axis.normalize()));
   add(seg,col,start.clone().lerp(end,.5),v(1,1,1));
  }
  add(new T.SphereGeometry(.038,n,4),0xad7c5e,c,v(1,1.15,1));
 }
 add(new T.CylinderGeometry(.019,.031,.29,n),0x822720,v(0,1.68,.191),v(1,1,1));
 add(new T.ConeGeometry(.057,.154,n),0xff9361,v(0,1.863,.191),v(1,1,1));
 const batch=mergeGeometries(parts,false);
 parts.forEach(g=>g.dispose());
 if(!batch)throw new Error('muster garment batches disagree');
 batch.computeBoundingSphere();
 return batch;
}
export class HuanglongBreachMuster {
 readonly root=new T.Group();
 readonly squads:number;
 private readonly body:T.InstancedMesh<T.BufferGeometry,T.MeshStandardMaterial>;
 private readonly sparks:T.InstancedMesh<T.BufferGeometry,T.MeshBasicMaterial>;
 private readonly actors:Array<{f:T.Vector3;face:number;phase:number;size:number}>=[];
 private readonly actor=new T.Object3D();
 private active=false;
 private dead=false;
 constructor(parent:T.Object3D,private readonly reduced:boolean,low:boolean){
  parent.add(this.root);this.root.name='法士灵术阵 · 多队举火';
  const left=[[-8.5,48.3,-61.1],[-12.8,47.8,-65.4],[-6.3,48.5,-68.0],[-18.8,48.4,-63.8],[-17.2,49,-71.4]];
  const right=[[8.1,48.6,-63.5],[12.8,48.6,-68.3],[6.2,48.7,-70.4],[18.1,49.3,-65.3],[18.6,49.1,-72.4]];
  const back=[[-8.2,49.3,-77.3],[-1.8,48.6,-73.4],[5.1,49.2,-78.6],[12.0,49.4,-76.1]];
  const sites=low?[...left.slice(0,4),...right.slice(0,4)]:[...left,...right,...back];
  this.squads=sites.length;
  const count=low?5:7;
  for(let j=0;j<sites.length;j++){
   const [x,y,z]=sites[j];
   for(let i=0;i<count;i++){
    const a=.39*j+TAU*i/count,spread=1.14+.24*Math.cos(j*.72+i*1.8);
    this.actors.push({f:v(x+Math.cos(a)*spread,y+.096*Math.sin(i*1.3+j),z+Math.sin(a)*spread),
      face:1.57-a,phase:i*.74+j*.58,size:.84+.138*Math.sin(i+j*1.2)});
   }
  }
  const kit=musterSilhouette(low);
  this.body=new T.InstancedMesh(kit,new T.MeshStandardMaterial({vertexColors:true,roughness:.93,emissive:0x361218,emissiveIntensity:.39}),
   this.actors.length);
  this.body.name='火阵法士 · 袖及举火器';
  this.sparks=new T.InstancedMesh(new T.OctahedronGeometry(.059,0),new T.MeshBasicMaterial({color:0xff9559,toneMapped:false}),this.actors.length);
  this.sparks.name='火器尖 · 火种';
  this.body.frustumCulled=this.sparks.frustumCulled=false;
  this.root.add(this.body,this.sparks);this.root.visible=false;
 }
 update(on:boolean,age:number,clock:number){
  if(this.dead)return;
  this.active=on&&Number.isFinite(age+clock);
  this.root.visible=this.active;
  if(!this.active)return;
  const t=this.reduced?0:clock;
  const breath=s(age,0,.62);
  this.actors.forEach(({f,face,phase,size},i)=>{
   const t1=t+phase,tilt=this.reduced?0:.016*Math.sin(1.66*t1);
   this.actor.position.copy(f);this.actor.position.y+=this.reduced?0:.045*Math.sin(t1);
   this.actor.scale.setScalar(size);this.actor.rotation.set(tilt,face+.04*Math.sin(t1*.74),0);
   this.actor.updateMatrix();this.body.setMatrixAt(i,this.actor.matrix);
   const stub=v(0,1.94,.191).applyMatrix4(this.actor.matrix);
   this.actor.position.copy(stub);this.actor.rotation.set(0,t1,0);
   this.actor.scale.setScalar((.31+.68*breath)*(.98+.19*Math.sin(t1*3.9)));
   this.actor.updateMatrix();this.sparks.setMatrixAt(i,this.actor.matrix);
  });
  this.body.instanceMatrix.needsUpdate=this.sparks.instanceMatrix.needsUpdate=true;
 }
 get visibleSquads(){return this.active&&!this.dead?this.squads:0}
 dispose(){
  if(this.dead)return;
  this.dead=true;this.root.removeFromParent();
  for(const p of [this.body,this.sparks]){p.geometry.dispose();p.material.dispose();}
 }
}
