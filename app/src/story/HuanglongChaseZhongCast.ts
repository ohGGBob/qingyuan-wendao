import * as T from 'three';
import {makeZhongScholar} from './HuanglongZhongSculpt';
import {poseSupportingRole} from './NascentWitnesses';
import {echoPacked,echoExtent,echoMin,echoVertexCount,echoIndexCount} from './HuanglongZhongEcho744Asset';

export function unpackEcho744(){
 const n=echoVertexCount,k=echoIndexCount,bytes=Uint8Array.from(atob(echoPacked),c=>c.charCodeAt(0));if(bytes.length!==9*n+2*k)throw Error('仲神师远景数据长度错误');
 const view=new DataView(bytes.buffer),p=new Float32Array(n*3),c=new Float32Array(n*3),ix=new Uint16Array(k);
 for(let i=0;i<n;i++)for(let j=0;j<3;j++){
  p[3*i+j]=echoMin[j]+echoExtent[j]*view.getUint16(6*i+2*j,true)/65535;
  const srgb=bytes[6*n+3*i+j]/255;c[3*i+j]=srgb<=.04045?srgb/12.92:Math.pow((srgb+.055)/1.055,2.4);
 }
 for(let i=0;i<k;i++)ix[i]=view.getUint16(9*n+2*i,true);
 const g=new T.BufferGeometry().setAttribute('position',new T.BufferAttribute(p,3)).setAttribute('color',new T.BufferAttribute(c,3)).setIndex(new T.BufferAttribute(ix,1));
 g.computeVertexNormals();g.computeBoundingBox();g.computeBoundingSphere();return g;
}

// Ch.744's close body uses a stand collar under the same blue crossed robe.
// Re-cut only the existing 16×21 ivory panel, keeping the shared 743 sculpture,
// frozen distant duplicate mesh and draw budget unchanged.
function fitChaseStandCollar(actor:ReturnType<typeof makeZhongScholar>){
 const torso=actor.upper.children.find(o=>o instanceof T.Mesh&&o.name==='仲神师 · 黛蓝交领与炭灰外袍');
 if(!(torso instanceof T.Mesh))return;
 const g=torso.geometry,p=g.getAttribute('position'),c=g.getAttribute('color'),rings:number[]=[];
 const ivory=new T.Color(0xe3d9bf),linen=new T.Color(0xd2cabc),proof=linen.clone();
 const {lerp,smootherstep:step}=T.MathUtils;
 const shoulder=[[.459,.193,.098],[.492,.145,.083],[.521,.070,.061],[.538,.060,.058]];
 const facing=(x:number,y:number)=>{
  let i=0;while(i<shoulder.length-2&&y>shoulder[i+1][0])i++;
  const a=shoulder[i],b=shoulder[i+1],t=T.MathUtils.clamp((y-a[0])/(b[0]-a[0]),0,1);
  const half=lerp(a[1],b[1],t),deep=lerp(a[2],b[2],t);
  return deep*Math.sqrt(Math.max(0,1-(x/half)**2))+.0061;
 };
 // Resolve the original white facing before changing it; if a later costume
 // does not match this whole regularly sampled panel, leave it intact.
 for(let i=0;i<p.count;i++){
  const t=(p.getY(i)-.424)/.113,z=p.getZ(i),red=c.getX(i);
  if(t<-.00001||t>1.00001||z<.032||red<linen.r||red>ivory.r)continue;
  const f=(red-linen.r)/(ivory.r-linen.r),u=(f-.14)/.13;proof.copy(linen).lerp(ivory,f);
  if(u>=-.00002&&u<=1.00002&&Math.abs(c.getY(i)-proof.g)<.000002&&Math.abs(c.getZ(i)-proof.b)<.000002)rings.push(i);
 }
 if(rings.length!==336||rings.some((i,k)=>i!==rings[0]+k||Math.abs(p.getY(i)-lerp(.424,.537,Math.floor(k/16)/20))>.000002))return;
 for(let i=0;i<rings.length;i++){
  const k=rings[i],t=Math.floor(i/16)/20,u=2*(i%16)/15-1,a=Math.abs(u);
  if(t<.45)continue; // original point over the chest stays on the crossed lapel
  const rise=step(t,.60,1), y=p.getY(k)+rise*(.002+.019*a**1.65+.0015*u);
  const wrap=step(t,.66,1),angle=u*(.74+1.68*wrap),tight=Math.sqrt(Math.max(0,1-((y-.548)/.092)**2));
  const foldLine=.77-.127*a+.033*u, crease=Math.exp(-(((t-foldLine)/.049)**2));
  const fold=.0015*Math.exp(-(((t-foldLine+.045)/.05)**2))-.00065*crease;
  const x=Math.sin(angle)*(.052*tight+.0024+fold),z=.001+Math.cos(angle)*(.054*tight+.0024+fold);
  const nx=lerp(p.getX(k),x,wrap),nz=lerp(p.getZ(k),z,wrap);
  // The shoulder extends in front of the neck sphere at the join. Keep
  // the collar on that exterior until the cloth climbs onto the neck.
  const seam=step(y,.487,.512)*(1-step(y,.540,.552))*(1-.97*step(a,.64,.96));
  p.setXYZ(k,nx,y,lerp(nz,Math.max(nz,facing(nx,y)),seam));
  const lowerFold=Math.exp(-(((t-(.51+.115*a+.040*u))/.052)**2));
  const tone=1-(.09*lowerFold+.16*step(t,.58,.79)*crease+.048*step(a,.81,1))*step(t,.40,.56);
  c.setXYZ(k,c.getX(k)*tone,c.getY(k)*tone,c.getZ(k)*tone);
 }
 g.computeVertexNormals();g.computeBoundingBox();g.computeBoundingSphere();
}

type Member={root:T.Object3D;head:T.Object3D};
export class ChaseZhongCast {
 readonly original; readonly mesh:T.InstancedMesh; readonly figures:Member[]; readonly geometry:T.BufferGeometry;
 readonly realTris:number; readonly realMeshes:number;private disposed=false;
 constructor(readonly scene:T.Scene,compact:boolean){
  const a=this.original=makeZhongScholar(compact);
  fitChaseStandCollar(a);
  // Neutral hands with the actual five fingers. Do not call ScholarGrip.seal:
  // 743 assigned that operation to the net and carried basket, both absent here.
  poseSupportingRole(a,Math.PI,.045,.06,0,.009,0);scene.add(a.root);
  a.root.name='仲神师 · 追遁本体';for(const arm of a.arms){arm.hand?.relax();if(arm.hand)arm.hand.mesh.name=arm.side<0?'仲神师 · 空左手':'仲神师 · 空右手';}
  let tris=0,draws=0;a.root.traverseVisible(o=>{if(o instanceof T.Mesh){tris+=(o.geometry.index?.count??o.geometry.getAttribute('position').count)/3;draws++;}});this.realTris=tris;this.realMeshes=draws;
  const g=this.geometry=unpackEcho744(),mesh=this.mesh=new T.InstancedMesh(g,a.skirt.material,2);
  mesh.name='仲神师 · 两道化身（共用一份远景网格）';mesh.count=0;mesh.frustumCulled=false;mesh.visible=false;scene.add(mesh);
  this.figures=[a,...[-1,1].map((side)=>{
   const root=new T.Object3D(),head=new T.Object3D();root.visible=false;root.name=side<0?'仲神师 · 左化身':'仲神师 · 右化身';root.add(head);head.position.set(0,1.55,0);return{root,head};
  })];
 }
 place(i:number,position:T.Vector3,visible:boolean,time:number,reduced:boolean){
  const a=this.figures[i];a.root.position.copy(position);a.root.visible=visible;
  if(!i)poseSupportingRole(this.original,Math.PI,.045,.06,0,.009,reduced?0:time);
  else{const sign=i===1?-1:1;
   a.root.rotation.set(reduced?0:.008*Math.sin(.72*time+sign),Math.PI+sign*(.027+.015*(reduced?0:Math.sin(time*.65))),sign*(.010+.007*(reduced?0:Math.sin(time*.8))));}
  a.root.updateMatrixWorld(true);
 }
 sync(){
  let n=0;for(const a of this.figures.slice(1))if(a.root.visible){this.mesh.setMatrixAt(n++,a.root.matrix);}
  this.mesh.count=n;this.mesh.visible=n>0;this.mesh.instanceMatrix.needsUpdate=true;
 }
 get submittedTris(){return(this.original.root.visible?this.realTris:0)+this.mesh.count*echoIndexCount/3;}
 get submittedDraws(){return(this.original.root.visible?this.realMeshes:0)+(this.mesh.visible?1:0);}
 // Removing the manifestations must not dispose the true body's borrowed
 // material, its live hand morph data, or any other actor in the world.
 disposeEcho(){if(this.disposed)return;this.disposed=true;this.scene.remove(this.mesh);this.mesh.dispose();this.geometry.dispose();}
}
