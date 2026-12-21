import {
 AdditiveBlending,NormalBlending,BufferGeometry,Color,CylinderGeometry,Quaternion,DoubleSide,Float32BufferAttribute,Group,
 IcosahedronGeometry,InstancedMesh,LineBasicMaterial,LineSegments,Mesh,MeshBasicMaterial,
 MeshStandardMaterial,Object3D,OctahedronGeometry,SphereGeometry,TorusGeometry,Vector3,
} from 'three';
import type {ThoughtChainCore} from './ThoughtChainCore';
const A=(x=0,y=0,z=0)=>new Vector3(x,y,z);
const N=42;
const ball=new SphereGeometry(1,18,12);
const tori=new TorusGeometry(1,.15,6,13);
const tier=new IcosahedronGeometry(1,1);
const shade=(color:number)=>new MeshStandardMaterial({color,roughness:.83});
const shell=shade(0x211b2a),plate=shade(0x453747),leg=shade(0x2a2534),dark=shade(0x382c45);
const glow=(color:number,opacity:number,add=true)=>new MeshBasicMaterial({color,transparent:true,opacity,depthWrite:false,side:DoubleSide,blending:add?AdditiveBlending:NormalBlending});
const beamShell=new CylinderGeometry(1,1,1,7,1,true);
const beamUp=A(0,1,0);
const light=[0x9dbdff,0xeca9ad,0x87eaa7,0xeac98b,0xcbacf6];
const obs=(root:Group,g:SphereGeometry|IcosahedronGeometry,m:MeshStandardMaterial,x:number,y:number,z:number,sx:number,sy:number,sz:number)=>{
 const o=new Mesh(g,m);o.position.set(x,y,z);o.scale.set(sx,sy,sz);root.add(o);return o
};
export class ThoughtChainVisual{
 readonly root=new Group();
 readonly insect=new Group();
 readonly heads=Array.from({length:3},()=>new Group());
 readonly pupils:Mesh<SphereGeometry,MeshBasicMaterial>[]=[];
 readonly links=new InstancedMesh(tori,glow(0xbfdcff,.68),N);
 readonly shadowFire=new InstancedMesh(tier,glow(0x1b0e27,.76,false),20);
 readonly lightning=light.map(color=>{const g=new BufferGeometry();g.setAttribute('position',new Float32BufferAttribute(new Float32Array(12*6),3));return new LineSegments(g,new LineBasicMaterial({color,transparent:true,opacity:.82,depthWrite:false,blending:AdditiveBlending}))});
 readonly wideRays=new InstancedMesh(beamShell,glow(0xffffff,.78),60);
 readonly impact=new Mesh(new OctahedronGeometry(1,1),glow(0xdfcdfd,.46));
 private readonly b=new Object3D();
 private readonly a=A();
 private readonly c=A();
 private readonly high=A();
 private readonly last=A();
 private readonly orientation=new Quaternion();
 private landed=0;
 private readonly gold=new Color();
 constructor(){
  this.root.name='qy.thoughtChain';this.links.name='qy.thoughtChain.visibleLinks';this.links.frustumCulled=false;this.shadowFire.frustumCulled=false;
  this.root.add(this.insect,this.links,this.shadowFire,this.impact,this.wideRays,...this.lightning);
  this.wideRays.frustumCulled=false;this.wideRays.count=0;
  this.lightning.forEach(x=>x.frustumCulled=false);
  obs(this.insect,ball,shell,0,1.30,-.31,1.21,.86,1.80);
  obs(this.insect,tier,plate,0,1.88,-.43,1.14,.58,1.43);
  for(const k of [-1,1])for(let j=0;j<4;j++){
   const o=obs(this.insect,tier,leg,k*(.98+(j%2)*.09),.87,1.15-j*.79,.28,.22,.68);
   o.rotation.y=k*(.61-j*.33);
   const tip=obs(this.insect,tier,dark,k*(1.45+(j%2)*.14),.49,1.30-j*.83,.22,.58,.38);
   tip.rotation.z=k*.59;
  }
  for(let i=0;i<3;i++){
   const head=this.heads[i];head.position.set((i-1)*.82,1.82+(i===1?.29:0),1.00);head.rotation.y=(i-1)*.36;
   this.insect.add(head);
   obs(head,tier,shell,0,0,0,.52,.49,.62);
   obs(head,tier,plate,0,.20,.04,.45,.33,.56);
   for(const k of [-1,1]){
    const blade=obs(head,tier,dark,k*.29,-.21,.38,.17,.26,.39);blade.rotation.y=k*.3;
    const e=new Mesh(ball,glow(i===1?0xe0a963:0xa65acb,.72));
    e.position.set(k*.24,.046,.46);e.scale.set(.124,.062,.078);head.add(e);this.pupils.push(e);
   }
  }
  this.links.count=0;this.shadowFire.count=0;this.impact.visible=false;
 }
 update(r:ThoughtChainCore,time:number,dt:number){
  this.insect.position.copy(r.body);this.insect.rotation.y=(r.contact?.1*r.tension:0)*Math.sin(time*17);
  for(let i=0;i<3;i++){
   const strength=r.heads[i];this.heads[i].rotation.x=(1-strength)*.25-.14*Math.sin(time*9+i)*strength;
   this.pupils[i*2].visible=this.pupils[i*2+1].visible=strength>.21;
  }
  const casting=r.cast&&r.phase==='confrontation';
  this.links.count=r.contact&&r.phase!=='finished'?N:casting?Math.min(N,Math.max(5,Math.floor(r.clock*19))):0;
  this.links.material.opacity=r.phase==='black-melt'?.23+.40*r.tension:.57+.10*Math.sin(time*16);
  for(let i=0;i<this.links.count;i++){
   const theta=i/N*Math.PI*4+time*.7;
   if(casting){
    const ratio=i/Math.max(1,this.links.count-1);
    this.a.copy(r.mark).lerp(r.body,ratio*.91);this.a.y+=1.22+.23*Math.sin(theta);this.a.x+=.2*Math.sin(theta);
   }else{
    const width=1.64-.40*r.tension;
    this.a.set(r.body.x+Math.sin(theta)*width,r.body.y+.85+i/N*1.63,r.body.z+Math.cos(theta)*(1.66-r.tension*.18))
   }
   this.b.position.copy(this.a);this.b.rotation.set(i%2?Math.PI*.34:-.18,theta,.18);
   this.b.scale.set(.27,.132,.143).multiplyScalar(r.phase==='black-melt'?Math.max(.2,.62+r.tension):1);
   this.b.updateMatrix();this.links.setMatrixAt(i,this.b.matrix);
   this.gold.setHSL(.58+.035*Math.sin(i*.6+time*6),.57,.67+.19*Math.sin(i*.91+time*9));
   this.links.setColorAt(i,this.gold);
  }
  this.links.instanceMatrix.needsUpdate=true;if(this.links.instanceColor)this.links.instanceColor.needsUpdate=true;
  this.shadowFire.count=Math.floor(20*r.black);
  for(let i=0;i<this.shadowFire.count;i++){
   const theta=i*2.399+time*.37,run=.5+.5*Math.sin(i+time*11);
   this.b.position.copy(r.body).add(this.c.set(Math.sin(theta)*(1.18+run*.21),.96+1.25*run,Math.cos(theta)*1.43));
   this.b.rotation.set(0,theta,.42*Math.sin(i+time*13));this.b.scale.set(.21+run*.24,.27+run*.45,.19+run*.24);this.b.updateMatrix();
   this.shadowFire.setMatrixAt(i,this.b.matrix);
  }
  this.shadowFire.instanceMatrix.needsUpdate=true;
  if(!r.caught)this.landed=0;else this.landed+=dt;
  const showBolt=r.bolt>0&&(r.phase==='silver-held'||r.phase==='black-melt'||r.caught&&this.landed<.42);
  this.high.copy(r.boltPoint);this.high.y=r.opponent.y+30.12;
  this.wideRays.count=showBolt?60:0;
  this.wideRays.material.opacity=r.caught?Math.max(0,.75*(1-this.landed/.44)):.52+.32*r.bolt;
  for(let i=0;i<5;i++){
   const l=this.lightning[i];l.visible=showBolt;if(!showBolt)continue;
   const a=l.geometry.getAttribute('position');
   l.material.opacity=r.caught?Math.max(0,.88*(1-this.landed/.43)):.55+.35*r.bolt;
   for(let j=0;j<12;j++)for(let k=0;k<2;k++){
    const u=(j+k)/12;
    this.a.copy(this.high).lerp(r.boltPoint,u);const room=.42+.48*Math.sin(u*Math.PI);
    this.a.x+=room*Math.sin(i*1.4+u*31.4+time*21);this.a.z+=room*Math.cos(i*1.4+u*25.1-time*29);
    a.setXYZ(j*2+k,this.a.x,this.a.y,this.a.z);
    if(k===0)this.last.copy(this.a);
    else{
     this.c.copy(this.a).sub(this.last);
     const len=this.c.length();const id=i*12+j;
     this.orientation.setFromUnitVectors(beamUp,len>1e-5?this.c.multiplyScalar(1/len):beamUp);
     this.b.position.copy(this.last).lerp(this.a,.50);
     this.b.quaternion.copy(this.orientation);
     const w=(.031+.018*(1-i*.11))*(.91+.12*Math.sin(j*3+time*28));
     this.b.scale.set(w,len+.04,w);this.b.updateMatrix();this.wideRays.setMatrixAt(id,this.b.matrix);
     this.wideRays.setColorAt(id,this.gold.setHex(light[i]));
    }
   }
   a.needsUpdate=true;
  }
  this.wideRays.instanceMatrix.needsUpdate=true;if(this.wideRays.instanceColor)this.wideRays.instanceColor.needsUpdate=true;
  this.impact.visible=r.caught&&this.landed<.26;
  this.impact.position.copy(r.body).add(this.c.set(0,1.18,.2));this.impact.scale.setScalar(.67+this.landed*8.2);
  this.impact.material.opacity=Math.max(0,.57-this.landed*1.9);
 }
}
