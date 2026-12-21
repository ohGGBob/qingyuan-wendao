import * as T from 'three';
import type {MapMarker,Player} from '../types';
import type {WorldBuilder} from '../world/WorldBuilder';
import {safeFooting,type Contact} from './CanonReturn';
import type {CanonPlace} from '../world/CanonRegion';

export const passPlaces:CanonPlace[]=[
 {id:'borderNews',name:'神手谷 · 谷口',actor:'起火的方向',x:40,z:573},
 {id:'findFeiyu',name:'彩霞山 · 背风岔路',actor:'厉飞雨',x:19,z:565},
 {id:'reachSunset',name:'落日峰 · 外坪',actor:'落日峰门人',x:23,z:598},
 {id:'acceptDuel',name:'落日峰 · 门前',actor:'王绝楚',x:26,z:601}
];
export const passDialogue=[
 '谈判设在落沙坡，山火却从门中几处同时冒起。眼下追去谈判地来不及了。先离开谷口，从背风一侧找受伤的厉飞雨。',
 '断水门的人也进了山。正路并非不能走，但从西径穿过门楼，或从东径绕上去，都比停在开阔地强。到了外坪先弄清守门的人还在不在。',
 '野狼帮已压至落日峰。王门主不肯交出七玄门，双方眼下把最后的胜负压在一场死契血斗上。',
 '对面带来的红衣道人并非寻常武夫。先把站位和来路认清楚，不要把他亮起的金光当成寻常护身功。'
];
export const passButtons=['沿烟寻人','赶往落日峰','去见王门主','在场边候战'];
const trails=[
 [[17,572],[11,579],[5,591]],
 [[23,575],[22,584],[24,592]],
] as const;

export class SunsetPass{
 readonly smoke=new T.Group();
 private glow:T.InstancedMesh;
 private smokePos=new T.Object3D();
 private base:T.Vector3[]=[];
 private routes:T.Vector3[][];
 private marks:T.Group;
 private guide:T.Mesh[][];
 private progress=[0,0];
 readonly contacts:Contact[]=[];
 /** Replay ordered ground contacts rather than trusting a stored counter. */
 restore(world:WorldBuilder,contacts:unknown[],point:T.Vector3){
   const next=[0,0],verified:Contact[]=[];
   for(const item of contacts){
     if(!Array.isArray(item)||item.length!==5||Math.max(...next)>=3)return false;
     const [side,index,x,y,z]=item;
     if((side!==0&&side!==1)||index!==next[side])return false;
     const foot=safeFooting(world,[x,y,z]);
     if(!foot||foot.distanceToSquared(this.routes[side][index])>=3.2**2)return false;
     verified.push([side,index,x,y,z]);next[side]++;
   }
   // A damaged bookmark can't grant the next visit on the first stationary frame.
   if(Math.max(...next)<3&&next.some((n,i)=>point.distanceToSquared(this.routes[i][n])<3.2**2))return false;
   this.contacts.splice(0,this.contacts.length,...verified);this.progress=next;return true;
 }
 constructor(scene:T.Scene,world:WorldBuilder,private notify:(text:string)=>void){
  this.routes=trails.map(r=>r.map(([x,z])=>new T.Vector3(x,world.ground(x,z,world.terrain(x,z)+.45),z)));
  this.marks=new T.Group();this.marks.name='两条去落日峰的小径';
  const stone=new T.DodecahedronGeometry(.29,0);
  const markerMat=[0x877866,0xb09a78].map(c=>new T.MeshStandardMaterial({color:c,roughness:.9,emissive:0xffb370,emissiveIntensity:.05}));
  this.guide=this.routes.map((r,i)=>r.map((p,j)=>{
   const group=new T.Group();group.position.copy(p);
   for(let n=0;n<3;n++){
    const m=new T.Mesh(stone,markerMat[i].clone());m.scale.set(.65+n*.24,.68-n*.11,.76);m.rotation.y=n*1.7+j*.97;
    m.position.set(-.28+n*.3,.12+n*.13,.11*n);m.castShadow=true;group.add(m);
   }
   this.marks.add(group);return group.children[2] as T.Mesh;
  }));
  scene.add(this.marks);
  const material=new T.ShaderMaterial({
   transparent:true,depthWrite:false,fog:false,
   vertexShader:`varying vec2 st;void main(){ st=uv; gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(position,1.); }`,
   fragmentShader:`varying vec2 st;void main(){ vec2 q=st*2.-1.; float r=dot(q,q); float rag=.68+.17*sin(q.x*13.+q.y*8.)+.11*sin(q.x*27.-q.y*13.); float a=(1.-smoothstep(.05,1.,r))*rag*.22; gl_FragColor=vec4(mix(vec3(.15,.102,.078),vec3(.29,.23,.19),st.y),a); }`
  });
  this.glow=new T.InstancedMesh(new T.PlaneGeometry(2,2),material,24);this.glow.frustumCulled=false;
  for(const [x,z] of [[15,591],[6,610],[39,606]]){
    this.base.push(new T.Vector3(x,world.terrain(x,z)+.6,z));
  }
  this.smoke.name='落日峰 · 起火后的烟迹';this.smoke.add(this.glow);scene.add(this.smoke);
 }
 get metersDone(){return Math.max(...this.progress)}
 get ready(){return this.metersDone>=3}
 get waypoints():MapMarker[]{
  if(this.ready)return [];
  return this.routes.flatMap((route,i)=>{
   const n=this.progress[i],at=route[n];
   return at?[{id:'sunset-route-'+i,x:at.x,z:at.z,label:(i===0?'西径':'东径')+' 路标 '+(n+1)+'/3',kind:'story' as const}]:[];
  });
 }
 update(dt:number,t:number,p:Player,beat:number){
   this.marks.visible=beat===41;
   this.smoke.visible=beat>=39&&beat<=43;
   if(beat===41&&dt>0&&p.mode==='ground'&&!this.ready){
    const old=this.metersDone;
    for(let i=0;i<this.routes.length;i++){
     const n=this.progress[i],at=this.routes[i][n];
     if(at&&p.position.distanceToSquared(at)<3.2**2){
       const {x,y,z}=p.position;
       this.contacts.push([i,n,x,y,z]);this.progress[i]++;
     }
    }
    if(this.metersDone>old)this.notify(this.ready?'路已认清 · 去落日峰外坪':'认得小径路标 · '+this.metersDone+'/3');
   }
   if(this.marks.visible)for(let i=0;i<this.guide.length;i++)for(let j=0;j<this.guide[i].length;j++){
    const m=this.guide[i][j].material as T.MeshStandardMaterial;
    m.emissiveIntensity=j===this.progress[i]?.48+.19*Math.sin(t*2.7+j*1.3):.04;
   }
   if(this.smoke.visible){
    const d=this.smokePos;
    for(let i=0;i<24;i++){
     const s=(t*.15+i*.127)%1, o=this.base[Math.floor(i/8)];
     d.position.set(o.x+s*s*6+Math.sin(i*4.1+s*10)*s,o.y+s*21,o.z+Math.sin(i*2.6)*s*2.5);
     d.rotation.set(0,Math.atan2(p.position.x-d.position.x,p.position.z-d.position.z),-.21*s);
     d.scale.set(1.25+s*4.1,1.8+s*3.64,1);d.updateMatrix();this.glow.setMatrixAt(i,d.matrix);
    }
    this.glow.instanceMatrix.needsUpdate=true;
   }
 }
}
