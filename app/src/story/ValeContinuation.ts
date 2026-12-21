import * as T from 'three';
import type {CanonPlace} from '../world/CanonRegion';
import type {WorldBuilder} from '../world/WorldBuilder';
export const laterPlaces:CanonPlace[]=[
 {id:'years',name:'神手谷 · 弟子房',actor:'书案',x:54,z:554},
 {id:'watchDuel',name:'七玄门 · 弟子练武场',actor:'小算盘',x:22,z:599},
 {id:'consult',name:'七玄门 · 后山僻径',actor:'厉飞雨',x:14,z:582},
 {id:'relief',name:'神手谷 · 药堂',actor:'药案',x:44,z:559},
 {id:'promise',name:'七玄门 · 后山僻径',actor:'厉飞雨',x:14,z:582},
 {id:'evidence',name:'神手谷 · 林边',actor:'绿液试验的痕迹',x:59,z:548},
 {id:'willow',name:'神手谷 · 柳枝',actor:'地上的柳枝',x:67,z:546},
 {id:'grow',name:'神手谷 · 药圃',actor:'药畦',x:60,z:569},
 {id:'brew',name:'神手谷 · 药堂',actor:'案上的药材',x:44,z:559},
];
export const laterDialogue=[
 '此后四年，韩立留在神手谷，读医书、练口诀。瓶中的液体一时仍不知有何用途。这天，他久未出谷，决定去看看门中弟子。',
 '场边的小算盘让了个位置。场上有人使刀，招数刚猛，旁人纷纷叫好。韩立第一次留意到厉飞雨，却看不出他这一身功夫的代价。',
 '厉飞雨刚才还站得稳，现在背靠着石头喘气。他听见脚步就抬起眼。你认出是抽髓丸发作，不是午间比试留下的伤。',
 '此处只备下缓解疼痛的药，不能抵消抽髓丸伤身。案边几包药已各自封好，挑一包带去，不要把这事说给别人。',
 '厉飞雨把药收进袖口，问你想要什么。你没有逼他解释，只约定这件事不告诉旁人。往后的交情，从此慢慢有了开头。',
 '方才的试验只说明这液体不能当成寻常补药。你决定换一种不冒险的办法：先在无人注意的地方试一试植物。',
 '你把那点绿液留给柳枝，而不是用在自己身上。等再来查看时，柳枝的变化已经看得出来。',
 '柳枝不是例外。药畦里的变化说明，这绿液确实能催动草木的生长。韩立不打算把秘密告诉门中任何人。',
 '把刚收好的药材分开放回药案。此前的试验让你知道了小瓶的一个用途；至于能把这条路走多远，还得等日后亲自试。'
];
export const laterButtons=['四年后，出谷看看','看完门内比试','悄悄回谷备药','带上止痛药','只在两人之间','改用柳枝试试','隔日查看柳枝','收下催长的药材','收好药材'];
const bark=new T.MeshStandardMaterial({color:0x73563c,roughness:.90});
const leaf=new T.MeshStandardMaterial({color:0x7fad55,roughness:.82});
const clay=new T.MeshStandardMaterial({color:0x6f4432,roughness:.81});

export class ValeProps{
 private readonly willow=new T.Group();
 private readonly herb=new T.Group();
 private readonly evidence=new T.Group();
 private readonly medicine=new T.Group();
 private size=.12;
 constructor(scene:T.Scene,world:WorldBuilder){
  const loc=(g:T.Group,x:number,z:number,name:string,alt=0)=>{g.name=name;g.position.set(x,world.ground(x,z)+alt,z);scene.add(g);};
  loc(this.willow,67,546,'柳枝 · 试验');
  loc(this.herb,60,569,'药圃 · 待观察草木',.08);
  loc(this.evidence,59,548,'林边 · 试验记载',.05);
  loc(this.medicine,44,559,'药案 · 包好的止痛药',.08);
  const tube=(parent:T.Group,a:T.Vector3,b:T.Vector3,r:number,mat:T.Material)=>{
   const d=b.clone().sub(a),m=new T.Mesh(new T.CylinderGeometry(r*.51,r,d.length(),7),mat);
   m.position.copy(a).lerp(b,.5);m.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),d.normalize());m.castShadow=true;parent.add(m);
  };
  tube(this.willow,new T.Vector3(0,0,0),new T.Vector3(.26,1.34,-.17),.085,bark);
  for(let i=0;i<9;i++){
    const a=i*2.39996,pt=new T.Vector3(.21+Math.cos(a)*(.42+(i%3)*.14),1.05+(i%3)*.22,-.17+Math.sin(a)*.53);
    tube(this.willow,new T.Vector3(.13,.68+(i%3)*.16,-.08),pt,.029,bark);
    for(let j=0;j<5;j++){
     const m=new T.Mesh(new T.SphereGeometry(.103,8,5),leaf);
     m.position.copy(pt).add(new T.Vector3(Math.cos(i+j)*.14,-j*.068,Math.sin(i*j+.8)*.13));
     m.scale.set(.61,1.67,.34);m.rotation.x=.46*Math.sin(i);m.castShadow=true;this.willow.add(m);
    }
  }
  for(let i=0;i<9;i++){
   const m=new T.Mesh(new T.SphereGeometry(.12,8,5),leaf);
   const a=i*2.39;m.position.set(Math.cos(a)*.42,.24+(i%3)*.10,Math.sin(a)*.41);
   m.scale.set(.65,2.1,.31);m.rotation.z=Math.cos(a)*.81;m.castShadow=true;this.herb.add(m);
  }
  const tray=new T.Mesh(new T.CylinderGeometry(.28,.31,.08,12),clay);tray.position.y=.06;this.evidence.add(tray);
  const smooth=new T.MeshStandardMaterial({color:0xc3aa7e,roughness:.93});
  for(let j=0;j<3;j++){
   const wrap=new T.Mesh(new T.BoxGeometry(.26,.13,.34),smooth);wrap.position.set(j*.32-.32,.13,.003*Math.sin(j));wrap.rotation.y=.22*Math.sin(j);this.medicine.add(wrap);
  }
 }
 state(beat:number,dt:number){
  this.willow.visible=beat>=17;
  this.evidence.visible=beat===16;
  this.herb.visible=beat>=18;
  this.medicine.visible=beat===14||beat===19;
  this.size+=( (beat>=18?1:.14)-this.size)*(1-Math.exp(-dt*2.7));
  this.willow.scale.setScalar(this.size);
  this.herb.scale.setScalar(beat>=19?1.55:1);
 }
}
