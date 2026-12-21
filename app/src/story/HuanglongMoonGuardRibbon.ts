import * as T from 'three';

type Stamp={stage:string;page:number;elapsed:number;clock:number};
type Pin=(u:number,a:number,p:T.Vector3)=>T.Vector3;
const {smootherstep:s,lerp,clamp}=T.MathUtils;
const up=new T.Vector3(0,1,0);
const v=()=>new T.Vector3();
const finite=(p:T.Vector3)=>Number.isFinite(p.x+p.y+p.z);
const noGuard=()=>({active:false,coverage:0,visible:false,shelters:false,intercept:false,faceGap:0});
const N=12,R=11,S=10;
export const guardStages=(stage:string)=>stage==='lotusSiphon'||stage==='lotusWicker'||stage==='lotusBreachTop';
export function guardSpan(q:Stamp,x:number){
 if(q.page!==0||!Number.isFinite(q.clock+q.elapsed)||q.elapsed<0||!guardStages(q.stage))return {open:0,left:0};
 const siphon=q.stage==='lotusSiphon';
 return {open:siphon?s(q.elapsed,1.77,1.92):1,left:siphon?s(Number.isFinite(x)?-x:0,.04,1.58):1};
}

/** Rw-742 public section. Guide the loose edge of the existing net toward
 * Silvermoon. The exterior face lies BEFORE her: it does not extinguish the
 * lamp. A later basket and the existing roof cut remain separate. */
export class HuanglongMoonGuardRibbon {
 readonly mesh:T.LineSegments<T.BufferGeometry,T.LineBasicMaterial>;
 readonly center=v();
 readonly target=v();
 readonly stop=v();
 readonly face=v();
 private readonly bend=v();
 private readonly aim=v();
 private readonly span=v();
 private readonly a=v();
 private readonly b=v();
 private readonly p=v();
 private readonly proj=v();
 private readonly reach=v();
 private readonly buffer:T.Float32BufferAttribute;
 proof=noGuard();
 constructor(parent:T.Group){
  this.buffer=new T.Float32BufferAttribute(new Float32Array(6*(N*R+R*S+4*N)),3).setUsage(T.DynamicDrawUsage);
  const g=new T.BufferGeometry().setAttribute('position',this.buffer),m=new T.LineBasicMaterial({
   color:0xc49aea,transparent:true,opacity:.59,depthWrite:false,toneMapped:false});
  this.mesh=new T.LineSegments(g,m);this.mesh.frustumCulled=false;this.mesh.renderOrder=4;
  this.mesh.name='紫铖兜 · 引原网护在银月身前';this.mesh.raycast=()=>{};
  this.mesh.visible=false;parent.add(this.mesh);
 }
 place(w:T.Vector3,moon:T.Vector3){
  this.aim.subVectors(moon,w).setY(0).normalize();this.span.crossVectors(this.aim,up).normalize();
  this.face.copy(moon).addScaledVector(up,1.22);
  this.stop.copy(this.face).addScaledVector(this.aim,-1.025);
  return finite(this.stop)&&this.aim.lengthSq()>.99&&w.distanceToSquared(moon)>2;
 }
 draw(q:Stamp,x:number,w:T.Vector3,moon:T.Vector3,lantern:T.Vector3,pin:Pin,camera:T.Camera){
  const {open,left}=guardSpan(q,x);
  if(!(open>.015)||!this.place(w,moon)||!finite(lantern)){this.hide();return this.proof;}
  // Pitch the gathered curtain a little toward the descending ember.
  // Aligning the left edge can still be ready at the native window, not
  // six frames later simply because the light is still high in the air.
  const full=this.a.copy(this.face).addScaledVector(this.aim,-.61);
  this.target.copy(this.face).addScaledVector(this.aim,-.745);
  const along=this.reach.subVectors(this.target,lantern).dot(this.aim);
  const lift=clamp(lerp(lantern.y,this.face.y,clamp(along/(.745+Math.max(0,along)),0,1))-this.face.y,0,.23);
  this.bend.copy(full).addScaledVector(this.span,.84*(1-left)).addScaledVector(up,(1-left)*.13+lift);
  this.target.addScaledVector(up,lift-.071);
  const width=lerp(.32,.53,left)*open,height=lerp(.34,.65,left)*open;
  const fresh=(u:number,y:number,out:T.Vector3)=>{
   const leaf=1-.32*y*y,catenary=(1-u*u)*(.135-.06*y*y),bow=.053*u*u;
   return out.copy(this.bend)
    .addScaledVector(this.span,u*width*leaf)
    .addScaledVector(up,y*height+.055*y*(1-u*u)-.071*(1-u*u))
    .addScaledVector(this.aim,-catenary+bow);
  };
  fresh(0,0,this.center);
  let i=0;
  const line=(a:T.Vector3,b:T.Vector3)=>{this.buffer.setXYZ(i++,a.x,a.y,a.z);this.buffer.setXYZ(i++,b.x,b.y,b.z);};
  for(let j=0;j<N;j++){
   const u=2*j/(N-1)-1;
   for(let k=0;k<R;k++){
    const y=2*k/R-1,z=2*(k+1)/R-1;
    fresh(u+.26*y*(1-u*u)+.013*Math.sin(y*9+j),y,this.a);fresh(u+.26*z*(1-u*u)+.013*Math.sin(z*9+j),z,this.b);
    line(this.a,this.b);
   }
  }
  for(let j=0;j<R;j++){
   const y=2*j/(R-1)-1;
   for(let k=0;k<S;k++){
    const u=2*k/S-1,tt=2*(k+1)/S-1;
    fresh(u,y-.28*u*(1-y*y)+.017*Math.sin(u*8+j),this.a);fresh(tt,y-.28*tt*(1-y*y)+.017*Math.sin(tt*8+j),this.b);
    line(this.a,this.b);
   }
  }
  // Stitch back into the *same* Purple Cloudlace that surrounds Le.
  // The sampled anchors are on its existing near quadrants.
  const towards=Math.atan2(this.aim.z,this.aim.x);
  for(let j=0;j<N;j++){
   const z=2*j/(N-1)-1;
   for(const sign of [-1,1]){
    pin(.419+.22*(z+1),towards+sign*(.27+.16*(1-z*z)),this.a);
    fresh(sign*.998,z,this.b);line(this.a,this.b);
    fresh(z,sign,this.p);line(this.a,this.p);
   }
  }
  this.mesh.material.opacity=.22+.31*left;
  this.buffer.needsUpdate=true;
  this.mesh.geometry.setDrawRange(0,i);this.mesh.visible=i>0;
  const vis=(p:T.Vector3)=>{
   this.proj.copy(p).project(camera);
   return finite(this.proj)&&Math.abs(this.proj.x)<.978&&Math.abs(this.proj.y)<.963&&Math.abs(this.proj.z)<1;
  };
  const faceGap=this.reach.subVectors(this.face,this.center).dot(this.aim);
  const flameGap=this.reach.subVectors(this.center,lantern).dot(this.aim);
  const denom=Math.max(.01,faceGap+flameGap);
  this.reach.lerpVectors(lantern,this.face,flameGap/denom).sub(this.center);
  const lateral=this.reach.dot(this.span),vertical=this.reach.y;
  const visible=this.mesh.visible&&vis(this.center)&&vis(fresh(.74,.69,this.a))&&vis(fresh(-.74,-.69,this.b))&&vis(this.face);
  // This checks the geometry, not a damage or contact event. The lamp
  // remains ahead of the network and is not destroyed by appearance.
  const intercept=faceGap>.58&&faceGap<.89&&flameGap>.11&&Math.abs(lateral)<width*.36&&Math.abs(vertical)<height*.56;
  this.proof={active:true,coverage:left,visible,shelters:visible&&open>.94&&left>.95&&intercept,intercept,faceGap};
  return this.proof;
 }
 hide(){this.mesh.visible=false;this.proof=noGuard();}
}
