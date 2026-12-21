import {
 AdditiveBlending,BufferGeometry,DoubleSide,Float32BufferAttribute,Group,IcosahedronGeometry,LineBasicMaterial,
 LineSegments,Mesh,MeshBasicMaterial,MeshStandardMaterial,SphereGeometry,Vector3,
} from 'three';
import type {GoldBeetleTrioCore} from './GoldBeetleTrioCore';

const V=(x=0,y=0,z=0)=>new Vector3(x,y,z),orb=new SphereGeometry(1,14,10),plate=new IcosahedronGeometry(1,1);
function piece(g:Group,m:MeshStandardMaterial|MeshBasicMaterial,x:number,y:number,z:number,sx:number,sy:number,sz:number,geo:BufferGeometry=orb){
 const e=new Mesh(geo,m);e.position.set(x,y,z);e.scale.set(sx,sy,sz);g.add(e);return e;
}
const halo=(c:number,o:number)=>new MeshBasicMaterial({color:c,transparent:true,opacity:o,side:DoubleSide,blending:AdditiveBlending,depthWrite:false});
function branches(c:number){
 const g=new BufferGeometry();g.setAttribute('position',new Float32BufferAttribute(new Float32Array(3*10*6),3));
 const d=new LineSegments(g,new LineBasicMaterial({color:c,transparent:true,opacity:.81,depthWrite:false,blending:AdditiveBlending}));d.frustumCulled=false;return d;
}

export class GoldBeetleTrioVisual {
 readonly root = new Group();
 readonly bodies:Group[]=[];
 readonly shells:Group[][]=[];
 readonly wings:Group[][]=[];
 readonly legs:Group[][]=[];
 readonly lightning=branches(0xb6dbff);
 readonly claweffect=branches(0x83ecb8);
 readonly intake=branches(0xc7d9f1);
 readonly lateGlow:Mesh<IcosahedronGeometry,MeshBasicMaterial>;
 private readonly path=V();
 private lastPhase:string='';
 private residue=0;

 constructor(){
  const gold=new MeshStandardMaterial({color:0xbf9037,metalness:.48,roughness:.34,emissive:0x834d22,emissiveIntensity:.31});
  const bronze=new MeshStandardMaterial({color:0x664321,metalness:.39,roughness:.48});
  const foil=new MeshStandardMaterial({color:0xf9d187,roughness:.46,metalness:.25,emissive:0x95713a,emissiveIntensity:.38});
  const thin=new MeshStandardMaterial({color:0xffd89c,side:DoubleSide,transparent:true,opacity:.72,roughness:.29,metalness:.10});
  const eye=new MeshBasicMaterial({color:0x291f1d,toneMapped:false});
  this.lateGlow=new Mesh(plate,halo(0xdf7a91,.57));this.lateGlow.visible=false;this.root.add(this.lateGlow);
  for(let i=0;i<3;i++){
   const b=new Group();b.name='one-separate-adult-gold-devouring-beetle-'+(i+1);this.root.add(b);this.bodies.push(b);
   piece(b,bronze,0,-.047,.08,.24,.112,.38);
   piece(b,gold,0,-.016,-.25,.22,.116,.18);
   piece(b,gold,0,0,-.414,.16,.085,.166);
   const carapace:Group[]=[],wings:Group[]=[],legs:Group[]=[];
   for(const side of [-1,1]){
     const s=new Group(),wing=new Group();s.position.set(side*.023,.044,-.24);
     wing.position.set(side*.068,.015,-.268);b.add(s,wing);carapace.push(s);wings.push(wing);
     piece(s,gold,side*.087,.044,.234,.15,.102,.327);
     for(let j=0;j<5;j++)piece(s,foil,side*(.11+j*.013),.097+j*.007,.076+j*.074,.025,.024,.067,plate);
     const prim=piece(wing,thin,side*.23,.028,.19,.42,.035,.217);prim.rotation.y=-side*.35;
     for(let j=0;j<3;j++){
       const ank=new Group();ank.position.set(side*.17,-.095,-.235+.225*j);
       b.add(ank);legs.push(ank);
       piece(ank,bronze,side*.089,-.081,.009,.116,.026,.036,plate).rotation.z=-side*.40;
       piece(ank,foil,side*.154,-.118,.067,.091,.019,.025,plate).rotation.y=-side*.65;
     }
     const mandible=piece(b,bronze,side*.094,-.024,-.549,.059,.044,.104,plate);mandible.rotation.y=side*.40;
     piece(b,eye,side*.113,.028,-.462,.039,.041,.044);
   }
   this.shells.push(carapace);this.wings.push(wings);this.legs.push(legs);
  }
  for(const fx of [this.lightning,this.claweffect,this.intake]){this.root.add(fx);fx.visible=false;}
  this.root.visible=false;
 }
 update(c:GoldBeetleTrioCore,t:number){
  this.root.visible=c.stage!=='idle';if(!this.root.visible)return;
  if(this.lastPhase!==c.stage){
   this.residue=c.stage==='claw-counter'?1:c.stage==='white-pull'?1.0:0;
   this.lastPhase=c.stage;
  }
  this.residue*=.963;
  const underway=c.stage!=='ready';
  for(let i=0;i<3;i++){
   const b=this.bodies[i];
   b.position.copy(c.beetles[i]);b.visible=underway&&c.alive[i]&&!c.inside[i];
   b.scale.setScalar((.62+i*.069)*(1+c.enlarged*.62));
   const toward=(c.stage==='spitting'||c.stage==='done')?Math.PI:0;
   b.rotation.set(.13*Math.sin(t*10+i),toward+.23*Math.sin(t*7+i*.6),.094*Math.cos(t*8+i));
   for(let j=0;j<2;j++){
    const k=j===0?-1:1;
    this.shells[i][j].rotation.z=k*(.14+.23*Math.sin(t*4+i));
    this.wings[i][j].rotation.z=k*(.28+.61*Math.sin(t*39+i*1.7));
    this.wings[i][j].rotation.y=k*.23;
   }
   this.legs[i].forEach((l,j)=>{l.rotation.x=.22*Math.sin(t*21+i+j);l.rotation.z=.16*Math.sin(t*17+i-j)});
  }
  this.lightning.visible=c.stage==='silver-split'||c.stage==='claw-counter'&&this.residue>.42;
  this.claweffect.visible=c.stage==='claw-counter'||c.stage==='white-pull'&&this.residue>.53;
  this.intake.visible=c.stage==='white-pull'||c.stage==='inside'&&c.white>.08;
  if(this.lightning.visible)this.wires(this.lightning,c.mouth,c.lightning,t,1);
  if(this.claweffect.visible)this.wires(this.claweffect,c.beast.clone().add(V(0,.72,1.05)),c.claws,t,2);
  if(this.intake.visible)this.wires(this.intake,c.mouth,c.beetles,t,3);
  this.lateGlow.visible=c.bloodGlow>.01;this.lateGlow.position.copy(c.mouth).add(V(0,0,.48));
  this.lateGlow.scale.set(.23+c.bloodGlow*.64,.16+c.bloodGlow*.28,.45+c.bloodGlow*.76);
  this.lateGlow.material.opacity=c.bloodGlow*.46;
 }
 private wires(g:LineSegments<BufferGeometry,LineBasicMaterial>,start:Vector3,ends:Vector3[],time:number,style:number){
  const p=g.geometry.getAttribute('position');
  for(let i=0;i<ends.length;i++)for(let j=0;j<10;j++)for(let k=0;k<2;k++){
   const u=(j+k)*.1,band=Math.sin(u*Math.PI);
   this.path.copy(start).lerp(ends[i],u);this.path.x+=.14*band*Math.sin(u*40+time*16+style+i*2);
   this.path.y+=band*(style===3?.14:style===2?.44:.018)+.13*band*Math.cos(u*29-time*17+i*3.04);
   p.setXYZ((i*10+j)*2+k,this.path.x,this.path.y,this.path.z);
  }
  p.needsUpdate=true;
 }
}
