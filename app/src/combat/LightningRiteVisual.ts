import {
 AdditiveBlending,BufferGeometry,Float32BufferAttribute,Group,IcosahedronGeometry,InstancedMesh,LineBasicMaterial,
 LineSegments,Mesh,MeshBasicMaterial,Object3D,RingGeometry,SphereGeometry,Vector3,
} from 'three';
import type {LightningRiteCore} from './LightningRiteCore';

const V=(x=0,y=0,z=0)=>new Vector3(x,y,z);
const emissive=(color:number,opacity=.77)=>new MeshBasicMaterial({color,opacity,transparent:true,depthWrite:false,blending:AdditiveBlending,side:2});
const lines=(vertices:number,c:number,op:number)=>{
 const g=new BufferGeometry();g.setAttribute('position',new Float32BufferAttribute(new Float32Array(vertices*3),3));
 const f=new LineSegments(g,new LineBasicMaterial({color:c,transparent:true,opacity:op,depthWrite:false,blending:AdditiveBlending}));
 f.frustumCulled=false;return f;
};
const smooth=(a:number,b:number,v:number)=>{
 const u=Math.min(1,Math.max(0,(v-a)/(b-a)));return u*u*(3-2*u);
};
// A broken lozenge with a falling ink stroke. All of the seals share one draw.
function seal(){
 const verts:number[]=[];
 function stroke(x:number,y:number,u:number,v:number,w:number){
  const k=w/Math.hypot(u-x,v-y),dx=(v-y)*k,dy=(x-u)*k;
  verts.push(x-dx,y-dy,0,x+dx,y+dy,0,u+dx*.45,v+dy*.45,0,
    x-dx,y-dy,0,u+dx*.45,v+dy*.45,0,u-dx*.45,v-dy*.45,0);
 }
 stroke(-.07,.048,0,.122,.011);stroke(0,.122,.065,.05,.008);stroke(.061,.05,-.035,-.029,.01);
 stroke(-.065,-.019,.059,-.019,.013);stroke(.003,.06,.003,-.126,.013);stroke(.003,-.126,-.046,-.077,.007);
 return new BufferGeometry().setAttribute('position',new Float32BufferAttribute(verts,3));
}
function band(){
 const g=new BufferGeometry(),idx:number[]=[];
 for(let i=0;i<16;i++){
  const j=2*i;idx.push(j,j+1,j+2,j+1,j+2,j+3);
 }
 g.setAttribute('position',new Float32BufferAttribute(new Float32Array(34*3),3));g.setIndex(idx);
 const m=new Mesh(g,new MeshBasicMaterial({color:0x192130,side:2}));
 m.frustumCulled=false;return m;
}
export class LightningRiteVisual {
 readonly root=new Group();
 readonly gathering=lines(12*18*2,0xffc66b,.86);
 readonly goldOrbits=lines(4*18*2,0xffb151,.85);
 readonly discharged=lines(5*15*2,0xffda70,.91);
 readonly front=lines(3*32*2,0xffca65,.31);
 readonly breakout=lines(5*12*2,0xffe8a0,.95);
 readonly held=new Mesh(new SphereGeometry(.208,18,15),new MeshBasicMaterial({color:0xf0b34a,toneMapped:false}));
 readonly travel=new Mesh(this.held.geometry,emissive(0xffdb8a));
 readonly shell=new Mesh(new SphereGeometry(.272,20,16),emissive(0xefa650,.33));
 readonly airGlyphs=new InstancedMesh(seal(),emissive(0xffc477,.67),22);
 readonly threads=new Group();
 readonly helpers=new Group();
 private readonly targets:Mesh<RingGeometry,MeshBasicMaterial>[]=[];
 private readonly links:ReturnType<typeof band>[]=[];
 private readonly sparkheads:Mesh[]=[];
 private readonly pose=new Object3D();
 private readonly center=V();
 private readonly path=V();
 private readonly grid=Array.from({length:18*15},()=>V());
 private readonly quiet=globalThis.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches??false;

 constructor(){
  this.root.add(this.gathering,this.goldOrbits,this.discharged,this.held,this.shell,this.airGlyphs,
    this.threads,this.helpers,this.travel,this.front,this.breakout);
  this.airGlyphs.frustumCulled=false;
  for(let i=0;i<2;i++){
   const point=new Mesh(new IcosahedronGeometry(.19,1),emissive(i===0?0x86bca4:0xcb9b80,.65));
   this.helpers.add(point);this.sparkheads.push(point);
  }
  for(let i=0;i<5;i++){
   const ring=new Mesh(new RingGeometry(.10,.13,16),emissive(0x8aacb3,.60));
   const l=band();l.name='ritual-black-thread';this.threads.add(l,ring);this.links.push(l);this.targets.push(ring);
  }
  this.root.name='slow-lightning-rite-holding-golden-sphere';
  this.root.visible=false;
 }

 // Five horizontal hoops and nine twisted, pole-to-pole threads share the
 // exact same intersections. Reuse the old 216-segment vertex budget.
 private weave(c:LightningRiteCore,t:number,actor:Vector3){
  const fold=smooth(.61,1,c.weave),expand=smooth(0,.56,c.weave);
  const extent=.44+expand*.97,radius=extent+(.211-extent)*fold;
  this.center.set(actor.x,actor.y+1.08,actor.z).lerp(c.palm,fold);
  const snaking=(1-fold)*.069;
  for(let j=0;j<15;j++){
   const phi=(j-7)*Math.PI/14,ring=j===0||j===14?0:Math.cos(phi);
   const y=Math.sin(phi)*Math.min(1.01,radius);
   for(let i=0;i<18;i++){
    const theta=i*Math.PI/9+t*1.39+phi*.49+snaking*Math.sin(i*29+j*13+t*11);
    const span=ring*(radius+snaking*Math.cos(i*11+j*31+t*7));
    this.grid[j*18+i].set(this.center.x+span*Math.cos(theta),
      this.center.y+y+snaking*ring*Math.sin(i*17+j*5+t*9),this.center.z+span*Math.sin(theta));
   }
  }
  const b=this.gathering.geometry.getAttribute('position');
  let cursor=0;
  for(let j=3;j<=11;j+=2)for(let i=0;i<18;i++)for(let k=0;k<2;k++){
   const point=this.grid[j*18+(i+k)%18];b.setXYZ(cursor++,point.x,point.y,point.z);
  }
  for(let i=0;i<18;i+=2)for(let j=0;j<14;j++)for(let k=0;k<2;k++){
   const point=this.grid[(j+k)*18+i];b.setXYZ(cursor++,point.x,point.y,point.z);
  }
  b.needsUpdate=true;this.gathering.material.opacity=.55+.28*c.net;
  // Seals fly free of the web; the strands themselves must converge, not vanish.
  const drift=smooth(.55,.95,c.weave);
  this.seals(t,extent+.09+drift*.68,.72,1-drift,actor.x,actor.y+1.12,actor.z);
 }
 private seals(t:number,rad:number,high:number,life:number,x:number,y:number,z:number){
  this.airGlyphs.visible=life>.035;if(!this.airGlyphs.visible)return;
  this.airGlyphs.material.opacity=.74*life;
  for(let i=0;i<this.airGlyphs.count;i++){
   const a=i*2.39996+t*(i%2===0?2:-1.62),rho=rad*(.96+.05*Math.sin(a*3.1));
   this.pose.position.set(x+Math.sin(a)*rho,y+high*Math.cos(i*1.64+t*.79),z+Math.cos(a)*rho);
   this.pose.rotation.set(.26*Math.sin(a),a,.39*Math.cos(a*3));
   this.pose.scale.setScalar((.61+.29*Math.sin(a*1.47)**2)*Math.min(1,rad*1.68));
   this.pose.updateMatrix();this.airGlyphs.setMatrixAt(i,this.pose.matrix);
  }
  this.airGlyphs.instanceMatrix.needsUpdate=true;
 }
 private hold(c:LightningRiteCore,t:number){
  this.center.copy(c.palm);this.held.position.copy(c.palm);this.shell.position.copy(c.palm);
  this.shell.scale.setScalar(.95+.08*Math.sin(t*9));
  const data=this.goldOrbits.geometry.getAttribute('position');
  for(let r=0;r<4;r++)for(let j=0;j<18;j++)for(let k=0;k<2;k++){
   const a=(j+k)*Math.PI/9+t*(r%2===0?7:-6)+r*.81;
   const y=(r-1.5)*.062+.091*Math.sin(a*2+r);
   const axis=r%2===0?1:-1,wide=.25+.021*Math.sin(a*3+r+t*11);
   data.setXYZ((r*18+j)*2+k,this.center.x+Math.sin(a)*wide,this.center.y+y,this.center.z+axis*Math.cos(a)*wide);
  }
  data.needsUpdate=true;
  this.seals(t,.36,.24,.61,this.center.x,this.center.y,this.center.z);
 }
 private arc(c:LightningRiteCore,t:number){
  const impact=c.impact;
  this.front.visible=this.travel.visible=this.discharged.visible=impact>.012;
  if(this.discharged.visible){
   const d=this.discharged.geometry.getAttribute('position');
   for(let r=0;r<5;r++)for(let j=0;j<15;j++)for(let k=0;k<2;k++){
    const u=(j+k)/15;this.path.lerpVectors(c.palm,c.shot,u);
    const flare=Math.sin(u*Math.PI)*(.083+r*.048);
    this.path.x+=flare*Math.sin(r*2.4+t*18+u*23);
    this.path.y+=flare*Math.cos(r*1.96+t*12+u*16);
    d.setXYZ((r*15+j)*2+k,this.path.x,this.path.y,this.path.z);
   }
   d.needsUpdate=true;this.discharged.material.opacity=.80*impact;
   this.travel.position.copy(c.shot);this.travel.material.opacity=impact;
   // A small bright core is not the actual radius. The dim, braided
   // shell and per-hit arcs expose where each strip entered the field.
   const f=this.front.geometry.getAttribute('position');
   for(let r=0;r<3;r++)for(let j=0;j<32;j++)for(let k=0;k<2;k++){
    const a=(j+k)*Math.PI/16,theta=t*2.21+r*Math.PI/3+.18*Math.sin(a*3);
    const rho=c.radius*Math.sin(a);
    f.setXYZ((r*32+j)*2+k,rho*Math.cos(theta),c.radius*Math.cos(a),rho*Math.sin(theta));
   }
   f.needsUpdate=true;this.front.position.copy(c.shot);this.front.material.opacity=.33*impact;
  }
  const b=this.breakout.geometry.getAttribute('position');
  let cursor=0;
  for(let i=0;i<c.threads.length;i++){
   const age=c.elapsed-c.touchedAt[i];if(!c.cleared[i]||age<0||age>=.31)continue;
   const cut=smooth(.073,.31,age);
   for(let j=0;j<12;j++)for(let k=0;k<2;k++){
    const u=(j+k)/12,w=cut+(1-cut)*u;
    this.path.lerpVectors(c.contact[i],c.threads[i],w);
    const flick=.1*Math.sin(u*Math.PI)*(1-cut);
    b.setXYZ(cursor++,this.path.x+flick*Math.sin(38*u+i+t*9),
      this.path.y+flick*Math.cos(28*u+t*19),this.path.z);
   }
  }
  this.breakout.geometry.setDrawRange(0,cursor);this.breakout.visible=cursor>0;
  if(cursor)b.needsUpdate=true;
 }
 update(c:LightningRiteCore,t:number,actor:Vector3){
  this.root.visible=c.phase!=='idle';if(!this.root.visible)return;
  if(this.quiet)t*=.16;
  this.gathering.visible=c.phase==='net';this.held.visible=c.phase==='palm';this.shell.visible=this.held.visible;
  this.goldOrbits.visible=this.held.visible;this.airGlyphs.visible=false;
  if(this.gathering.visible)this.weave(c,t,actor);
  if(this.held.visible)this.hold(c,t);
  this.arc(c,t);
  for(let i=0;i<5;i++){
   const p=c.threads[i],l=this.links[i],rp=this.targets[i],buf=l.geometry.getAttribute('position');
   l.visible=c.received===2&&!c.cleared[i];
   rp.position.set(p.x,p.y-.52,p.z);rp.rotation.x=-Math.PI/2;
   rp.material.color.setHex(c.cleared[i]?0xffbd4d:0x9fb4ba);
   rp.scale.setScalar(c.cleared[i]?1.18+.78*Math.max(0,1-(c.elapsed-c.touchedAt[i])/.32):1);
   if(l.visible){
    for(let j=0;j<=16;j++){
     // The middle knot is exactly the point used by the swept-sphere test.
     const q=(j-8)/8,shift=Math.sin(Math.PI*q);
     const x=p.x+.11*shift*Math.sin(q*8+t*4+i),y=p.y+q*(q<0?.66:1.03);
     const z=p.z+.13*shift*Math.sin(q*6-t*5+i),w=.018+.020*(1-Math.abs(q));
     buf.setXYZ(j*2,x-w,y,z);buf.setXYZ(j*2+1,x+w,y,z);
    }
    buf.needsUpdate=true;
   }
  }
  for(let i=0;i<2;i++){
   const sphere=this.sparkheads[i],p=c.helpers[i];sphere.position.copy(p);
   sphere.visible=c.phase==='palm'||c.phase==='released';
   sphere.scale.setScalar(i<c.received?1.42:.82+.18*Math.sin(t*6+i));
  }
 }
}
