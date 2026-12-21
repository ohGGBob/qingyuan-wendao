import {
 AdditiveBlending,BufferGeometry,Color,ConeGeometry,DoubleSide,Float32BufferAttribute,Group,IcosahedronGeometry,
 Mesh,MeshBasicMaterial,MeshStandardMaterial,RingGeometry,SphereGeometry,Vector3,
} from 'three';
import type {PhoenixRiftCore} from './PhoenixRiftCore';
const COLORS=[0xfaac71,0x73d3ba,0x81b8e9,0xcd80b4,0xfbd985];
const V=(x=0,y=0,z=0)=>new Vector3(x,y,z);
const BASIC=(c:number,o:number)=>new MeshBasicMaterial({color:c,opacity:o,transparent:true,depthWrite:false,side:DoubleSide,blending:AdditiveBlending});
const globe=new SphereGeometry(1,16,11),shape=new IcosahedronGeometry(1,1),needle=new ConeGeometry(1,1,6);

function mesh(g:Group,geo:BufferGeometry,mat:MeshStandardMaterial|MeshBasicMaterial,x:number,y:number,z:number,sx:number,sy:number,sz:number){
 const a=new Mesh(geo,mat);a.position.set(x,y,z);a.scale.set(sx,sy,sz);g.add(a);return a;
}

function feather(leeward:number){
 const b=new BufferGeometry(),positions:number[]=[],colors:number[]=[],idx:number[]=[];
 const light=new Color(0xffffff),mid=new Color(0x90a2b5),edge=new Color(0x536085);
 for(let i=0;i<=13;i++){
  const u=i/13,w=Math.pow(Math.sin(Math.PI*u),.78)*(.72+.28*u);
  let oy=.11*Math.sin(u*2.7)+.14*u*u;
  let x0=.25*u*u*leeward;
  for(let j=-2;j<=2;j++){
   const x=x0+j*.20*w,y=oy+.067*w*(1-Math.abs(j/2));
   positions.push(x,y,u);(Math.abs(j)===2?edge:j===0?light:mid).clone().lerp(light,u*.22).toArray(colors,colors.length);
  }
  if(i)for(let j=0;j<4;j++){const a=(i-1)*5+j;idx.push(a,a+5,a+6,a,a+6,a+1);}
 }
 b.setAttribute('position',new Float32BufferAttribute(positions,3));
 b.setAttribute('color',new Float32BufferAttribute(colors,3));b.setIndex(idx);b.computeVertexNormals();
 return b;
}

export class PhoenixRiftVisual{
 readonly root=new Group();
 readonly bird=new Group();
 readonly wings:Group[]=[];
 readonly flightFeathers:Mesh[]=[];
 readonly tailFeathers:Mesh[]=[];
 readonly palms:Group[]=[];
 readonly rifts:Group[]=[];
 readonly crest=new Group();
 readonly neck=new Group();
 readonly featherMaterial:MeshStandardMaterial[];
 private readonly pupils=new MeshBasicMaterial({color:0xffe5ac,toneMapped:false});
 private readonly copper=new MeshStandardMaterial({color:0x9f563d,roughness:.57,metalness:.24});
 private readonly dark=new MeshStandardMaterial({color:0x21192f,roughness:.48,emissive:0x35264b,emissiveIntensity:.31});
 private sparkAge=0;
 constructor(){
  this.root.add(this.bird);
  this.featherMaterial=COLORS.map(c=>new MeshStandardMaterial({
    color:c,vertexColors:true,side:DoubleSide,roughness:.48,metalness:.11,emissive:c,emissiveIntensity:.16,
  }));
  const torso=new MeshStandardMaterial({color:0xdd9c6a,roughness:.54,emissive:0x693834,emissiveIntensity:.33});
  const lower=new MeshStandardMaterial({color:0xe1b797,roughness:.59,emissive:0x593c5f,emissiveIntensity:.22});
  mesh(this.bird,globe,torso,0,0,.09,.31,.34,.69);
  mesh(this.bird,globe,lower,0,-.105,-.36,.261,.27,.51);
  this.neck.position.set(0,.20,-.52);this.bird.add(this.neck);
  const throat=mesh(this.neck,globe,lower,0,.14,-.17,.163,.27,.27);throat.rotation.x=.62;
  mesh(this.neck,globe,torso,0,.33,-.36,.18,.173,.282);
  mesh(this.neck,needle,this.copper,0,.30,-.61,.069,.27,.089).rotation.x=-Math.PI*.53;
  for(const side of [-1,1]){
   mesh(this.neck,globe,this.pupils,side*.153,.36,-.47,.043,.038,.045);
   mesh(this.neck,globe,this.copper,side*.171,.36,-.471,.012,.021,.021);
  }
  this.crest.position.set(0,.47,-.23);this.neck.add(this.crest);
  this.crest.rotation.x=-.44;
  const right=feather(1),left=feather(-1);
  for(let i=0;i<5;i++){
    const n=mesh(this.crest,i<2?left:right,this.featherMaterial[(i+2)%5],(i-2)*.061,0,i*.018,.15-i*.009,1,.42+.075*Math.sin(i*1.7));
    n.rotation.y=(i-2)*.37;n.rotation.x=-.68+i*.08;
  }
  for(const sign of [-1,1]){
   const wing=new Group();wing.position.set(sign*.226,.015,-.19);this.wings.push(wing);this.bird.add(wing);
   const group=sign===-1?left:right;
   mesh(wing,globe,torso,sign*.39,.021,.09,.51,.112,.234).rotation.y=-sign*.29;
   for(let i=0;i<12;i++){
    const x=sign*(.25+i*.126),z=.21-i*.029;
    const f=mesh(wing,group,this.featherMaterial[(i+1)%5],x,0,z,.20+.08*i/11,1,.66+.052*i);
    f.rotation.y=sign*(.29+i*.021);f.rotation.x=.10+.19*(i/11);this.flightFeathers.push(f);
   }
   for(let i=0;i<9;i++){
    const f=mesh(wing,group,this.featherMaterial[(i+3)%5],sign*(.13+i*.156),.070,.045-i*.038,.16,1,.53-.025*i);
    f.rotation.y=sign*(.24+i*.037);f.rotation.x=-.085;this.flightFeathers.push(f);
   }
  }
  for(let i=-3;i<=3;i++){
   const tail=mesh(this.bird,i<0?left:right,this.featherMaterial[(i+10)%5],i*.055,-.015,.51,.185+Math.abs(i)*.019,1,1.65-.095*Math.abs(i));
   tail.rotation.y=i*.15;tail.rotation.x=.13+Math.abs(i)*.020;
   this.tailFeathers.push(tail);
  }
  for(let side=0;side<2;side++){
   const hand=new Group();this.palms.push(hand);this.root.add(hand);
   mesh(hand,shape,this.dark,0,0,0,.58,.19,.63);
   for(let j=0;j<5;j++){
    const a=mesh(hand,shape,this.dark,(j-2)*.18,-.020,.42,.12,.13,.41-(j-2)**2*.028);
    a.rotation.y=(j-2)*.107;
   }
   hand.visible=false;
  }
  for(let side=0;side<2;side++){
   const rift=new Group();rift.visible=false;this.rifts.push(rift);this.root.add(rift);
   for(let i=0;i<6;i++){
    const r=mesh(rift,new RingGeometry(.77+i*.045,.80+i*.046,46,1,i*.81,4.13),BASIC(COLORS[i%5],.71-i*.059),0,0,0,1.10,.82,1);
    r.rotation.z=i*.55;
   }
  }
  this.root.name='actual-self-phoenix-not-summoned-fan-projectile';
  this.root.visible=false;
 }

 update(c:PhoenixRiftCore,t:number,actor:Vector3,yaw:number){
  this.root.visible=c.state!=='waiting';if(!this.root.visible)return;
  this.bird.visible=c.changed>.12&&!c.hidden;
  this.bird.position.copy(actor).add(V(0,.69+c.airborneRift*.58,0));this.bird.rotation.y=yaw;
  const blend=Math.max(.21,c.changed);
  this.bird.scale.setScalar(blend);
  const flap=Math.sin(t*(c.state==='wingbeat'?24:11))*(c.state==='wingbeat'?.69:.36);
  for(let i=0;i<2;i++){
   const s=i===0?-1:1,g=this.wings[i];g.rotation.z=s*(.10+flap);
   g.rotation.x=.22*flap;g.rotation.y=-s*(.12+.24*c.airborneRift);
  }
  this.neck.rotation.x=-.09+.13*Math.sin(t*4);this.crest.rotation.x=-.57+.21*Math.sin(t*8);
  for(let i=0;i<this.tailFeathers.length;i++)this.tailFeathers[i].rotation.x=.11-.20*c.airborneRift+.09*Math.sin(t*7+i*.54);
  for(let i=0;i<this.featherMaterial.length;i++){
   const strength=.10+.13*Math.sin(t*7+i*.9)+c.airborneRift*.34;
   this.featherMaterial[i].emissiveIntensity=Math.max(.06,strength);
  }
  for(let i=0;i<2;i++){
   const p=this.palms[i];p.visible=c.assault&&!c.impact;
   p.position.copy(i===0?c.leftPalm:c.rightPalm);
   p.rotation.z=(i===0?1:-1)*(.39+.28*Math.sin(t*4));
   p.rotation.x=Math.PI*.52; p.rotation.y=(i===0?-1:1)*.61; p.scale.setScalar(1.42);
  }
  this.sparkAge=c.state==='space'?1:c.state==='returning'?1:this.sparkAge*.94;
  for(let i=0;i<2;i++){
    const r=this.rifts[i],p=i===0?c.launch:c.land;
    r.visible=this.sparkAge>.025&&(c.hidden||c.state==='returning'||c.state==='safe')&&c.pathDistance>1;
    r.position.copy(p).add(V(0,1.10,0));r.rotation.y=yaw+.23;
    for(let j=0;j<r.children.length;j++){
      const m=r.children[j] as Mesh<RingGeometry,MeshBasicMaterial>;
      m.rotation.z=j*.18+t*(j%2===0?4.2:-3.4);
      m.material.opacity=this.sparkAge*(i===0?.62:.67)*(1-j*.075);
      m.scale.set((1+.18*Math.sin(t*9+j))*this.sparkAge,(.86+.047*j)*this.sparkAge,1);
    }
  }
 }
}
