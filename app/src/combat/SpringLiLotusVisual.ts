import {
  AdditiveBlending, BufferGeometry, Color, CylinderGeometry, DoubleSide, Float32BufferAttribute, Group,
  IcosahedronGeometry, InstancedMesh, Mesh, MeshBasicMaterial, MeshStandardMaterial, Object3D, Quaternion, RingGeometry, Vector3,
} from 'three';
import {TRAINING_LOTUS_ANCHORS,type SpringLiLotusCore} from './SpringLiLotusCore';

const PETALS=8, LAYERS=3, SAMPLES=10;
const DIR=new Vector3(0,0,1);
function petalShape(){
 const g=new BufferGeometry(),pts:number[]=[],idx:number[]=[];
 for(let i=0;i<=SAMPLES;i++){
  const u=i/SAMPLES, t=Math.pow(Math.sin(Math.PI*u),.82),cent=.21*Math.sin(u*Math.PI)-.067*u*u;
  for(let k=-1;k<=1;k++)pts.push(k*.29*t,cent-.062*k*k*t,u);
  if(i>0) for(let k=0;k<2;k++){
   const a=(i-1)*3+k,b=a+3;idx.push(a,b,b+1,a,b+1,a+1);
  }
 }
 g.setAttribute('position',new Float32BufferAttribute(pts,3));g.setIndex(idx);g.computeVertexNormals();
 return g;
}
const glow=(c:number,opacity=.85)=>new MeshBasicMaterial({color:c,opacity,transparent:true,depthWrite:false,side:DoubleSide,blending:AdditiveBlending});
export class SpringLiLotusVisual {
 readonly root=new Group();
 readonly petals=new InstancedMesh(petalShape(),new MeshStandardMaterial({color:0xc5ebc0,emissive:0x2d784d,emissiveIntensity:.53,roughness:.48,metalness:.06,side:DoubleSide}),TRAINING_LOTUS_ANCHORS*PETALS*LAYERS);
 readonly stamens=new InstancedMesh(new IcosahedronGeometry(1,0),glow(0xacdf70,.57),TRAINING_LOTUS_ANCHORS);
 readonly swords=new InstancedMesh(new CylinderGeometry(.054,.010,1,4),glow(0x84ead0,.85),TRAINING_LOTUS_ANCHORS);
 readonly whorls=new InstancedMesh(new RingGeometry(.26,.37,20,1,.25,4.6),glow(0x86ecca,.47),TRAINING_LOTUS_ANCHORS*2);
 readonly wall=new Mesh(new CylinderGeometry(1,1,1,TRAINING_LOTUS_ANCHORS,1,true),glow(0x58cf99,.18));
 private readonly o=new Object3D();
 private readonly q=new Quaternion();
 private readonly hue=new Color();

 constructor() {
  this.root.name='spring-li-sword-lotus-formation';
  this.root.add(this.petals,this.swords,this.stamens,this.whorls,this.wall);
  for(const m of [this.petals,this.swords,this.stamens,this.whorls])m.frustumCulled=false;
  this.root.visible=false;this.wall.renderOrder=12;
  for(let i=0;i<this.petals.count;i++){
   const row=Math.floor(i/PETALS)%LAYERS;
   this.hue.setHex(row===2?0xa7db79:row===1?0x74d993:0x4ba98a);
   this.petals.setColorAt(i,this.hue);
  }
 }
 update(c:SpringLiLotusCore,time:number){
  this.root.visible=c.phase!=='idle';
  const n=TRAINING_LOTUS_ANCHORS;
  this.petals.visible=c.bloom>.05;this.stamens.visible=this.petals.visible;this.swords.visible=c.seeded>0&&c.bloom<.85;
  this.whorls.visible=c.opening>.04&&c.phase!=='broken';
  const strength=c.phase==='broken'?.12:c.stability;
  this.wall.visible=c.bloom>.76&&c.phase!=='broken';
  this.wall.position.copy(c.center).add(new Vector3(0,1.37,0));
  this.wall.scale.set(c.radius,2.68,c.radius);this.wall.rotation.y=.5*Math.PI/n;
  this.wall.material.opacity=strength*(.10+.063*Math.sin(time*9)*c.pressure);
  for(let i=0;i<n;i++){
   const p=c.anchors[i];
   const a=i*2*Math.PI/n;
   const o=this.o;
   o.position.copy(p);o.rotation.set(0,0,0); const sword=i<c.seeded?Math.max(.01,1-c.bloom):.0001;
   o.position.y+=.12*Math.sin(time*4+i);
   o.rotation.z=.20*Math.sin(time*2+i);o.scale.set(.58*sword,(1.02+.04*Math.sin(time*3+i))*sword,.58*sword);
   o.updateMatrix();this.swords.setMatrixAt(i,o.matrix);
   o.position.copy(p);o.rotation.set(0,0,0);o.scale.set(.145*c.bloom,.067*c.bloom,.145*c.bloom);
   o.updateMatrix();this.stamens.setMatrixAt(i,o.matrix);
   for(let row=0;row<LAYERS;row++)for(let j=0;j<PETALS;j++){
    const k=i*PETALS*LAYERS+row*PETALS+j,d=j*2*Math.PI/PETALS+a+row*.41+time*c.opening*.90;
    o.position.copy(p);o.position.y+=row*.04;
    o.rotation.set(0,d,0);o.rotateX(-1.26+(.99-.22*row)*c.bloom+.24*c.opening);
    const scale=Math.max(.0001,c.bloom*(.66-.11*row));
    o.scale.set(scale,scale,scale);o.updateMatrix();this.petals.setMatrixAt(k,o.matrix);
   }
   for(let k=0;k<2;k++){
    o.position.copy(p).add(new Vector3(Math.cos(a)*.34,.10,Math.sin(a)*.34));
    o.rotation.set(0,0,0);this.q.setFromUnitVectors(DIR,new Vector3(Math.cos(a),.03,Math.sin(a)).normalize());
    o.quaternion.copy(this.q);o.rotateZ(time*4.8+Math.PI*k+i*.47);
    const spin=(1+k*.36)*Math.max(.0001,c.opening)*(c.absorbed[i]?1.18:.65);
    o.scale.set(spin,spin,1);o.updateMatrix();this.whorls.setMatrixAt(i*2+k,o.matrix);
   }
  }
  for(const m of [this.petals,this.swords,this.stamens,this.whorls])m.instanceMatrix.needsUpdate=true;
 }
}
