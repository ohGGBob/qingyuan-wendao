import {
  AdditiveBlending, BoxGeometry, BufferGeometry, ConeGeometry, DataTexture, Float32BufferAttribute,
  Group, IcosahedronGeometry, InstancedMesh, LineBasicMaterial, LineSegments, Mesh, MeshBasicMaterial,
  MeshStandardMaterial, Object3D, PlaneGeometry, RingGeometry, RGBAFormat, Sprite, SpriteMaterial, Vector3,
} from 'three';
import {NINE_PALACE_PAPERS,type NinePalaceSealCore} from './NinePalaceSealCore';

const silver=(color:number,opacity:number)=>new MeshBasicMaterial({color,transparent:true,opacity,blending:AdditiveBlending,depthWrite:false,side:2});
const block=new BoxGeometry(1,1,1), plate=new IcosahedronGeometry(1,1);
const moonstone=(color:number,opacity:number)=>new MeshBasicMaterial({color,transparent:true,opacity,depthWrite:false,side:2,toneMapped:false});
const cloudVeil=()=>{
  const size=52, bytes=new Uint8Array(size*size*4);
  for(let y=0;y<size;y++)for(let x=0;x<size;x++){
    const u=(x+.5)/size*2-1,v=(y+.5)/size*2-1, radius=Math.hypot(u,v);
    const clouds=.13*Math.sin(u*12+v*6)+.08*Math.cos(v*14-u*3)+.035*Math.sin((u+v)*21);
    const alpha=Math.min(1,Math.max(0,1-(radius+clouds)*1.04))**1.40;
    const j=(x+y*size)*4;bytes[j]=199;bytes[j+1]=224;bytes[j+2]=249;bytes[j+3]=255*alpha;
  }
  const t=new DataTexture(bytes,size,size,RGBAFormat);t.needsUpdate=true;return t;
};
const V=(x=0,y=0,z=0)=>new Vector3(x,y,z);
function roof(){
 const g=new BufferGeometry(),v=[-1,-.35,-1, 1,-.35,-1, 1,-.35,1, -1,-.35,1, -.62,.68,0,.62,.68,0];
 g.setAttribute('position',new Float32BufferAttribute(v,3));
 g.setIndex([0,1,5,0,5,4, 3,4,5,3,5,2, 0,4,3,1,2,5, 0,3,2,0,2,1]);
 g.computeVertexNormals();return g;
}
function stone(group:Group,g:BufferGeometry,m:MeshBasicMaterial|MeshStandardMaterial,x:number,y:number,z:number,a:number,b:number,c:number){
 const v=new Mesh(g,m);v.position.set(x,y,z);v.scale.set(a,b,c);group.add(v);return v;
}

export class NinePalaceSealVisual {
 readonly root=new Group();
 readonly hall=new Group();
 readonly creature=new Group();
 readonly cloud=new Group();
 readonly papers:InstancedMesh;
 readonly ink:InstancedMesh;
 readonly borders:InstancedMesh;
 readonly arc:LineSegments<BufferGeometry,LineBasicMaterial>;
 readonly legs:Group[]=[];
 readonly papermat=moonstone(0xd6e5f3,.70);
 readonly hallmat=moonstone(0xb5ceec,.54);
 private readonly hornglow=silver(0xe1e9ff,.92);
 private readonly roofmat=moonstone(0x6a92bc,.67);
 private readonly mist=new SpriteMaterial({map:cloudVeil(),color:0x6a9ccb,transparent:true,opacity:.57,depthWrite:false,toneMapped:false});
 private readonly body=new MeshStandardMaterial({color:0x293641,roughness:.68,emissive:0x12294c,emissiveIntensity:.40});
 private readonly scale=new MeshStandardMaterial({color:0x445961,roughness:.53,metalness:.19,emissive:0x162b42,emissiveIntensity:.36});
 private readonly eye=new MeshBasicMaterial({color:0xffcc5c});
 private readonly o=new Object3D();
 private readonly hornTip=new Vector3();
 private readonly target=new Vector3();
 private readonly head=new Group();
 private readonly halo:Mesh;
 private readonly beads:Mesh[]=[];

 constructor(){
  this.papers=new InstancedMesh(new PlaneGeometry(.19,.34),this.papermat,NINE_PALACE_PAPERS);
  this.ink=new InstancedMesh(new PlaneGeometry(.023,.18),moonstone(0x507698,.86),NINE_PALACE_PAPERS);
  this.borders=new InstancedMesh(new RingGeometry(.083,.093,10),silver(0x87adea,.43),NINE_PALACE_PAPERS);
  this.root.add(this.papers,this.ink,this.borders,this.hall,this.creature,this.cloud);
  const rc=roof();
  // One central hall with four corner roofs. Styling and placement are original to this drill.
  const roofline=[[0,0,2.12],[-2.03,-1.68,.71],[2.03,-1.68,.71],[-2.03,1.68,.71],[2.03,1.68,.71]];
  for(const [x,z,w] of roofline){
    const y=w>2?2.25:1.53;
    stone(this.hall,rc,this.roofmat,x,y,z,w,.79,w*.75);
    stone(this.hall,block,this.hallmat,x,y+.51,z,w*1.26,.070,.15);
    stone(this.hall,block,this.hallmat,x,y-.30,z,w*2.04,.080,w*1.50);
    for(const i of [-1,1])for(const j of [-1,1]){
      stone(this.hall,block,this.hallmat,x+i*w*.81,(y-.34)*.48,z+j*w*.56,.102,y-.34,.102);
      stone(this.hall,plate,this.hallmat,x+i*w*.83,y+.09,z+j*w*.64,.104,.15,.135);
    }
  }
  this.halo=new Mesh(new RingGeometry(3.78,3.94,64),silver(0x98c5ed,.54));
  this.halo.rotation.x=-Math.PI/2;this.hall.add(this.halo);
  for(let i=0;i<14;i++){
    const a=i*Math.PI*2/14;
    const n=stone(this.hall,plate,this.hallmat,3.83*Math.cos(a),.24,3.83*Math.sin(a),.095,.13,.096);this.beads.push(n);
  }
  const skin=this.body, scale=this.scale;
  stone(this.creature,plate,skin,0,-.08,.03,.61,.55,1.12);
  stone(this.creature,plate,scale,0,.10,.63,.61,.50,.69);
  for(let i=0;i<8;i++)for(let j=-1;j<=1;j++){
    const zz=.82-i*.205;
    const shard=stone(this.creature,plate,scale,j*.27,.40-.09*Math.abs(j)-i*.022,zz,.21,.105,.15);
    shard.rotation.z=j*.29;
  }
  this.head.position.set(0,.34,.98);this.creature.add(this.head);
  stone(this.head,plate,skin,0,0,.22,.48,.36,.49);
  stone(this.head,plate,scale,0,-.16,.55,.37,.21,.43);
  stone(this.head,new ConeGeometry(1,1,7),this.hornglow,0,.51,.39,.085,.54,.087).rotation.x=.30;
  for(const side of [-1,1]){
    stone(this.head,plate,scale,side*.38,.24,.09,.21,.13,.30).rotation.z=side*.23;
    stone(this.head,plate,this.eye,side*.29,.05,.56,.097,.084,.056);
    const fang=stone(this.head,new ConeGeometry(1,1,5),this.hornglow,side*.19,-.28,.70,.033,.17,.036);fang.rotation.z=Math.PI;
  }
  for(let i=0;i<4;i++){
    const p=new Group();p.position.set(i%2===0?-.43:.43,-.20,i<2?.68:-.66);this.creature.add(p);this.legs.push(p);
    stone(p,plate,skin,0,-.34,0,.16,.44,.26).rotation.x=.22*(i<2?1:-1);
    stone(p,plate,scale,0,-.76,.14,.13,.34,.18);
    stone(p,plate,scale,0,-.98,.24,.19,.12,.26);
    for(let j=0;j<3;j++)stone(p,plate,this.hornglow,(j-1)*.091,-1.01,.43,.025,.042,.097);
  }
  for(let i=0;i<7;i++)stone(this.creature,plate,scale,.035*i,-.07+i*.032,-.99-i*.22,.239-i*.025,.235-i*.025,.38-i*.012).rotation.x=i*.07;
  for(let i=0;i<16;i++){
    const a=i*2.399;
    const vapor=new Sprite(this.mist);
    vapor.position.set(Math.cos(a)*(1.19+.079*i),Math.sin(a*1.5)*.79,Math.sin(a)*(1.25+.088*i));
    vapor.scale.set(2.66+.07*i,1.43+.045*i,1);this.cloud.add(vapor);
  }
  const g=new BufferGeometry();g.setAttribute('position',new Float32BufferAttribute(new Float32Array(4*12*6),3));
  this.arc=new LineSegments(g,new LineBasicMaterial({color:0xb5d6ff,transparent:true,opacity:.90,depthWrite:false,blending:AdditiveBlending}));
  this.root.add(this.arc);
  this.root.visible=false;
  for(const obj of [this.papers,this.ink,this.arc,this.borders])obj.frustumCulled=false;
 }
 update(c:NinePalaceSealCore,t:number){
  const s=c.state,live=s!=='idle';
  this.root.visible=live;if(!live)return;
  const showingPapers=s==='orbit'||s==='flying'||s==='array';
  this.papers.visible=showingPapers;this.ink.visible=showingPapers;
  this.borders.visible=c.spent&&s!=='escaped';
  if(showingPapers||this.borders.visible)for(let i=0;i<NINE_PALACE_PAPERS;i++){
    const p=c.papers[i];
    this.o.position.copy(p);
    this.o.rotation.set(s==='orbit'?-.19:-1.20,i*.11+t*.8,.29*Math.sin(t*3+i));
    this.o.scale.set(1,1,1);this.o.updateMatrix();this.papers.setMatrixAt(i,this.o.matrix);
    this.o.position.y+=.018;this.o.position.z+=.025;this.o.updateMatrix();this.ink.setMatrixAt(i,this.o.matrix);
    const ang=i*.232+t*.70,r=1.75+(i%12)*.184;
    this.o.position.set(c.palace.x+r*Math.cos(ang),c.palace.y+.42+(i%9)*.25,c.palace.z+r*Math.sin(ang));
    this.o.rotation.set(.13,ang,.27);this.o.updateMatrix();this.borders.setMatrixAt(i,this.o.matrix);
  }
  this.papers.instanceMatrix.needsUpdate=true;this.ink.instanceMatrix.needsUpdate=true;this.borders.instanceMatrix.needsUpdate=true;
  this.cloud.visible=c.cloud>.006;
  this.cloud.position.copy(c.focus).add(V(0,1.47,0));
  this.cloud.rotation.y=t*.36;this.cloud.scale.setScalar(.66+.49*c.cloud);
  this.mist.opacity=.53*c.cloud;
  this.creature.visible=c.cloud<.92;
  this.creature.position.copy(c.beast);
  this.creature.rotation.y=s==='escaped'?Math.PI*.48:.50+.58*Math.sin(t*2.8);
  for(let i=0;i<4;i++)this.legs[i].rotation.x=.35*Math.sin(t*(s==='escaped'?15:9)+(i===0||i===3?0:Math.PI))*(s==='escaped'?1:.45);
  this.head.rotation.x=.11*Math.sin(t*6.1);this.head.rotation.y=.22*Math.sin(t*2.7);
  this.hall.visible=c.spent&&s!=='escaped';
  this.hall.position.copy(c.palace);
  this.hallmat.opacity=s==='confining'?.58:.48+.07*Math.sin(t*4.5);
  this.halo.rotation.z=t*.48;
  this.beads.forEach((b,i)=>{b.position.y=.20+.12*Math.sin(t*5+i);b.rotation.y=t*1.3+i});
  this.arc.visible=c.silverArc>.03;
  this.arc.material.opacity=.74*c.silverArc;
  if(this.arc.visible){
    const pos=this.arc.geometry.getAttribute('position');
    this.hornTip.copy(this.creature.position).add(V(.37,.95,1.16));
    for(let branch=0;branch<4;branch++){
      const ang=t*3.5+branch*Math.PI/2;
      this.target.copy(this.hornTip).add(V(Math.cos(ang)*2.48,1.12+.40*Math.sin(ang),Math.sin(ang)*2.48));
      for(let j=0;j<12;j++){
        for(let k=0;k<2;k++){
          const u=(j+k)/12,so=Math.sin(u*Math.PI);
          this.o.position.lerpVectors(this.hornTip,this.target,u);
          this.o.position.y+=so*.37*Math.sin((j+k)*7+t*19+branch);
          this.o.position.z+=so*.28*Math.cos((j+k)*5.4+t*11+branch);
          pos.setXYZ((branch*12+j)*2+k,this.o.position.x,this.o.position.y,this.o.position.z);
        }
      }
    }
    pos.needsUpdate=true;
  }
 }
}
