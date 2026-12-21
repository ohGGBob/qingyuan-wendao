import * as T from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';

function beetle(compact:boolean){
 const pieces:T.BufferGeometry[]=[];
 const style=(source:T.BufferGeometry,hex:number)=>{
  const c=new T.Color(hex),p=source.getAttribute('position'),arr=new Float32Array(p.count*3);
  for(let i=0;i<p.count;i++){
   const gain=.89+.113*Math.cos(12*p.getX(i)+14*p.getY(i));
   arr.set([c.r*gain,c.g*gain,c.b*gain],i*3);
  }
  source.setAttribute('color',new T.BufferAttribute(arr,3));source.deleteAttribute('uv');pieces.push(source);
 };
 const sphere=(scale:[number,number,number],at:[number,number,number],hex:number)=>
  style(new T.SphereGeometry(1,compact?6:9,compact?4:6).scale(...scale).translate(...at),hex);
 sphere([.032,.024,.065],[0,.0,.0],0xb57729);
 sphere([.024,.020,.029],[0,-.005,.062],0xe3b848);
 for(const side of [-1,1]){
  const wing=new T.SphereGeometry(1,compact?6:10,compact?4:6).scale(.021,.017,.057)
    .rotateY(-side*.069).translate(side*.018,.013,-.022);
  style(wing,side<0?0xc79a42:0xf2cc60);
  for(let j=0;j<3;j++){
   const foot=new T.CylinderGeometry(.0026,.0032,.025,4).rotateZ(side*1.31)
    .translate(side*(.036-j*.0017),-.013,.036-.030*j);
   style(foot,0x825827);
  }
 }
 const g=mergeGeometries(pieces);
 pieces.forEach(x=>x.dispose());
 if(!g)throw new Error('insect silhouettes could not share a draw');
 return g;
}
const v=(x=0,y=0,z=0)=>new T.Vector3(x,y,z);
const {smootherstep:s}=T.MathUtils;
const phase=(i:number)=>2.399963229728653*i;
const finite=(a:T.Vector3)=>Number.isFinite(a.x+a.y+a.z);

/** An existing, quietly suspended cloud. This prop owns no combat input,
 * collision, charging, autonomous target, item or player save. */
export class HuanglongStillSwarm {
 readonly root=new T.Group();
 private readonly mesh:T.InstancedMesh<T.BufferGeometry,T.MeshStandardMaterial>;
 private readonly groupSize:number;
 private readonly scratch=new T.Object3D();
 private readonly tint=new T.Color();
 private readonly seeds:Array<{pos:T.Vector3;phase:number;scale:number}>=[];
 private dead=false;
 constructor(parent:T.Object3D,private readonly reduced:boolean,compact:boolean){
  this.groupSize=compact?58:104;
  this.mesh=new T.InstancedMesh(beetle(compact),new T.MeshStandardMaterial({
   vertexColors:true,roughness:.40,metalness:.42,emissive:0x6b3810,emissiveIntensity:.65}),this.groupSize);
  this.mesh.name='金虫云 · 已凝立';
  this.mesh.frustumCulled=false;this.root.add(this.mesh);parent.add(this.root);
  this.root.visible=false;this.root.name='西坳上空 · 金云';
  for(let i=0;i<this.groupSize;i++){
   const z=1-2*(i+.5)/this.groupSize,a=phase(i),r=Math.sqrt(Math.max(0,1-z*z));
   const scatter=.43+.67*(.5+.5*Math.cos(a*2.71+.82));
   this.seeds.push({pos:v(Math.cos(a)*r*1.53*scatter,z*.71*scatter,Math.sin(a)*r*1.20*scatter),
    phase:a,scale:.74+.68*(.5+.5*Math.sin(i*.812+.6))});
  }
 }
 update(on:boolean,position:T.Vector3,clock:number,opacity=1){
  if(this.dead)return;
  const fade=Number.isFinite(opacity)?T.MathUtils.clamp(opacity,0,1):0;
  this.root.visible=on&&finite(position)&&Number.isFinite(clock)&&fade>.045;
  if(!this.root.visible)return;
  this.root.position.copy(position);
  const t=this.reduced?0:clock;
  const p=this.scratch;
  this.seeds.forEach(({pos,phase:spin,scale},i)=>{
   p.position.copy(pos);
   p.position.x+=.032*Math.cos(t*.84+spin);
   p.position.y+=.023*Math.sin(t*.77+spin*.61);
   p.position.z+=.027*Math.sin(t*.69+spin*.95);
   p.rotation.set(.27*Math.sin(t+spin),spin+t*.08,.51*Math.cos(t*.73+spin*.67));
   p.scale.setScalar(scale*(.72+.30*s(fade,.10,.86)));p.updateMatrix();
   this.mesh.setMatrixAt(i,p.matrix);
   const light=(.69+.26*Math.sin(t*.96+spin*.73))*(.57+.43*fade);
   this.tint.setScalar(light);this.mesh.setColorAt(i,this.tint);
  });
  this.mesh.instanceMatrix.needsUpdate=true;
  if(this.mesh.instanceColor)this.mesh.instanceColor.needsUpdate=true;
 }
 point(out:T.Vector3){return !this.dead&&this.root.visible?this.root.getWorldPosition(out):out.set(NaN,NaN,NaN)}
 get present(){return !this.dead&&this.root.visible&&this.mesh.count===this.groupSize}
 dispose(){
  if(this.dead)return;
  this.dead=true;this.root.visible=false;this.root.removeFromParent();
  this.mesh.dispose();this.mesh.geometry.dispose();this.mesh.material.dispose();
 }
}
