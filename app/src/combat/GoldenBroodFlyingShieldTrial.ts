import {
 AdditiveBlending,BufferGeometry,BoxGeometry,ConeGeometry,CylinderGeometry,DoubleSide,Float32BufferAttribute,
 Group,LineBasicMaterial,LineSegments,Mesh,MeshBasicMaterial,MeshStandardMaterial,OctahedronGeometry,
 RingGeometry,SphereGeometry,TorusGeometry,Vector3,ShaderMaterial,Material,Object3D,Box3,DynamicDrawUsage,
} from 'three';
import type {Player} from '../types';
import type {PracticeControls} from './PracticeControl';
import {GoldenBroodFlyingShieldCore} from './GoldenBroodFlyingShieldCore';
const V=(x=0,y=0,z=0)=>new Vector3(x,y,z);
const light=(color:number,opacity:number)=>new MeshBasicMaterial({color,opacity,transparent:true,depthWrite:false,side:DoubleSide,blending:AdditiveBlending});
const hard=(color:number,emissive=0)=>new MeshStandardMaterial({color,emissive,roughness:.67});
const valid=(p:Player)=>p.health>0&&p.mode==='ground';
type Field={ground(x:number,z:number,y:number):number;colliders?:readonly {box:Box3}[]};
export class GoldenBroodFlyingShieldTrial{
 readonly root=new Group();
 readonly rules:GoldenBroodFlyingShieldCore;
 readonly opponent=new Group();
 readonly umbrella=new Group();
 readonly field=new Mesh(new SphereGeometry(1.45,40,26),new ShaderMaterial({
  uniforms:{pulse:{value:0},time:{value:0}},transparent:true,depthWrite:false,side:DoubleSide,blending:AdditiveBlending,toneMapped:false,
  vertexShader:'varying vec3 V,N,P;void main(){vec4 vp=modelViewMatrix*vec4(position,1.);V=-vp.xyz;N=normalize(normalMatrix*normal);P=normalize(position);gl_Position=projectionMatrix*vp;}',
  fragmentShader:`uniform float pulse,time;varying vec3 V,N,P;
    void main(){float r=pow(1.-abs(dot(normalize(N),normalize(V))),2.28);
    float fine=pow(max(0.,sin(P.y*32.+time*2.6+.69*sin(P.x*7.+P.z*5.))),11.);
    float a=.014+.37*r+.043*fine+(.27*r+.06)*pulse;
    vec3 c=mix(vec3(.58,.31,.066),vec3(1.,.73,.30),r);
    gl_FragColor=vec4(c,a);
    #include <colorspace_fragment>
    }`,
 }));
 readonly panel=new Group();
 readonly goldenKnife=new Group();
 readonly parentBlade=new Group();
 readonly blades=Array.from({length:8},()=>new Group());
 readonly ring=new Mesh(new TorusGeometry(.57,.035,6,40),light(0xf5cb9a,.6));
 readonly cracks:LineSegments<BufferGeometry,LineBasicMaterial>;
 readonly trails:LineSegments<BufferGeometry,LineBasicMaterial>;
 private readonly tail=Array.from({length:8},()=>Array.from({length:7},()=>V()));
 private readonly contacts:LineSegments<BufferGeometry,LineBasicMaterial>;
 private readonly hold=V();
 private readonly tangent=V();
 private readonly normal=V();
 private readonly binormal=V();
 private yaw=0;
 private castYaw=0;
 private time=0;
 private cursor=0;
 private peek=0;
 private defenseGlow=0;
 private pop=0;
 private disposed=false;
 private note='';
 private lastNote=-10;
 private readonly jewel=new MeshBasicMaterial({color:0xffedbd,toneMapped:false});
 private readonly darkFace=hard(0x1c2738,0x080e1a);
 private readonly inlay=hard(0x91807b,0x211c26);
 private readonly traceFrame=Array.from({length:8},(_,i)=>[Math.cos(i*Math.PI/4+.22),-Math.sin(i*Math.PI/4+.22)]);
 constructor(scene:{add:(g:Group)=>unknown},field:Field,origin:Vector3,private notify:(s:string)=>void,private sound:(s:string,n:number)=>void,private readonly hand?:Object3D){
  const target=origin.clone().add(V(0,0,-8.58));target.y=field.ground(target.x,target.z,origin.y+1.0);
  this.rules=new GoldenBroodFlyingShieldCore(origin,target,field);
  const steel=hard(0x30313f,0x0d0e16),bronze=hard(0xa2703d,0x2d190d),gold=hard(0xe1b96d,0x6b3e08);
  const flare=new OctahedronGeometry(1),part=new SphereGeometry(1,13,9);
  this.root.name='炼气 · 一母八子与飞天盾';
  this.parentBlade.name='掌中母刃';this.umbrella.name='对方手中黄罗伞';this.panel.name='局部飞天盾';
  this.blades.forEach((b,i)=>b.name='子刃 '+(i+1));
  scene.add(this.root);this.root.add(this.opponent,this.umbrella,this.panel,this.field,this.goldenKnife,this.parentBlade,...this.blades);
  const m=(g:Group,shape:SphereGeometry|CylinderGeometry|BoxGeometry|OctahedronGeometry|ConeGeometry,mat:MeshStandardMaterial,x:number,y:number,z:number)=>{
   const o=new Mesh(shape,mat);o.position.set(x,y,z);g.add(o);return o;
  };
  this.opponent.position.copy(target);
  const mantle=m(this.opponent,new CylinderGeometry(.24,.38,1.15,12),hard(0x5a4a36),0,.70,0);mantle.scale.z=.72;
  const neck=m(this.opponent,part,bronze,0,1.37,.008);neck.scale.set(.107,.157,.094);
  const hood=m(this.opponent,part,hard(0x362921),0,1.52,-.031);hood.scale.set(.152,.183,.14);
  const nose=m(this.opponent,flare,bronze,0,1.42,.118);nose.scale.set(.035,.055,.047);
  for(const s of [-1,1]){
   const sleeve=m(this.opponent,new CylinderGeometry(.10,.15,.46,10),hard(0x695638),s*.239,1.07,.11);sleeve.rotation.z=s*.17;
   m(this.opponent,new BoxGeometry(.19,.19,.28),steel,s*.14,.12,.02);
  }
  this.umbrella.position.copy(target).add(V(.16,1.79,.14));
  const top=m(this.umbrella,new ConeGeometry(1.37,.39,12,2,true),gold,0,.06,0);top.scale.z=.99;
  m(this.umbrella,new CylinderGeometry(.045,.041,1.14,8),bronze,0,-.48,0);
  for(let i=0;i<12;i++){
   const a=i*Math.PI/6,trim=m(this.umbrella,new BoxGeometry(.018,.024,1.31),bronze,Math.sin(a)*.666,-.11,Math.cos(a)*.666);
   trim.rotation.y=a;trim.rotation.x=.147;
   const pendant=m(this.umbrella,flare,bronze,Math.sin(a)*1.34,-.229,Math.cos(a)*1.34);pendant.scale.set(.035,.11,.035);
  }
  for(const mt of [this.darkFace,this.inlay]){mt.transparent=true;mt.depthWrite=false}
  const shield=m(this.panel,new CylinderGeometry(.60,.52,.103,14),this.darkFace,0,0,.0);shield.rotation.x=Math.PI/2;shield.scale.set(.84,1,1.0);
  const face=m(this.panel,flare,this.inlay,0,0,.057);face.scale.set(.25,.36,.069);
  this.panel.add(this.ring);this.ring.position.z=.073;this.ring.scale.x=.84;
  for(let i=0;i<8;i++){
   const a=i*Math.PI/4,rivet=m(this.panel,part,gold,Math.sin(a)*.444,Math.cos(a)*.527,.061);
   rivet.scale.set(.044,.044,.029);
  }
  const c=new BufferGeometry();c.setAttribute('position',new Float32BufferAttribute(new Float32Array(6*6),3));
  this.cracks=new LineSegments(c,new LineBasicMaterial({color:0xce6336,transparent:true,opacity:.56,depthWrite:false,blending:AdditiveBlending}));this.panel.add(this.cracks);this.cracks.frustumCulled=false;
  const gleam=hard(0xffdc82,0xffbd52);
  for(const [g,size,mat] of [[this.goldenKnife,.41,hard(0xe3c842,0xd49516)],[this.parentBlade,.425,hard(0xda874f,0x873413)],...this.blades.map(b=>[b,.27,gleam] as const)] as const){
   const edge=m(g,flare,mat,0,0,-size*.31);edge.scale.set(.067,.035,size);
   const inset=m(g,new BoxGeometry(.078,.025,.092),steel,0,0,.13);inset.rotation.y=.193;
  }
  for(const s of [-1,1]){
   const fin=m(this.parentBlade,flare,bronze,s*.081,0,.042);fin.scale.set(.068,.035,.13);fin.rotation.y=-s*.57;
  }
  const jewel=new Mesh(flare,this.jewel);jewel.position.set(0,.038,-.155);jewel.scale.set(.065,.044,.22);this.parentBlade.add(jewel);
  const plume=new Mesh(flare,light(0xffe082,.62));plume.scale.set(.106,.086,.59);plume.position.z=.05;this.goldenKnife.add(plume);
  // Tiny surface flecks at the eight individual contact sites, one draw call.
  const g=new BufferGeometry();
  g.setAttribute('position',new Float32BufferAttribute(new Float32Array(8*7*6),3).setUsage(DynamicDrawUsage));
  this.contacts=new LineSegments(g,new LineBasicMaterial({color:0xffedab,transparent:true,opacity:.93,depthWrite:false,blending:AdditiveBlending}));
  this.contacts.frustumCulled=false;this.root.add(this.contacts);
  // Thin bright core and warmer tapered edges share a single draw call.
  const t=new BufferGeometry(),rgb=new Float32BufferAttribute(new Float32Array(8*6*6*3),3);
  t.setAttribute('position',new Float32BufferAttribute(new Float32Array(8*6*6*3),3).setUsage(DynamicDrawUsage));
  for(let i=0;i<8;i++)for(let j=0;j<6;j++)for(let lane=0;lane<3;lane++)for(let k=0;k<2;k++){
   const u=1-(j+k)/6,central=lane===1;
   rgb.setXYZ(((i*6+j)*3+lane)*2+k,u*(central?1:.66),u*(central?.85:.27),u*(central?.36:.035));
  }
  t.setAttribute('color',rgb);
  this.trails=new LineSegments(t,new LineBasicMaterial({vertexColors:true,opacity:.91,transparent:true,depthWrite:false,blending:AdditiveBlending,toneMapped:false}));
  this.trails.frustumCulled=false;this.root.add(this.trails);
  const ringPad=new Mesh(new RingGeometry(1.04,1.11,44),light(0xe7bf92,.43));ringPad.position.copy(origin).add(V(0,.061,0));ringPad.rotation.x=-Math.PI/2;this.root.add(ringPad);
  this.updateVisual();
 }
 private palm(){return this.hand?.localToWorld(this.hold.set(-.036,-.064,0))}
 private get qReason(){
  const r=this.rules;
  if(!r.active)return '先按 F 入对峙';
  if(r.state==='interrupted')return '去路被截，按 F 重练';
  return r.releaseReason(r.actorAt,this.yaw);
 }
 private get xReason(){
  const r=this.rules;
  if(!r.active)return '先按 F 入对峙';
  if(r.state==='opposition')return '还没有放出子刃';
  if(r.state==='interrupted')return '去路被截，按 F 重练';
  if(r.state==='spreading')return '等八柄全被弹开，再按 X';
  if(r.state==='returning')return '正在归手 · '+r.returned+'/8';
  if(!r.routeFree)return '回路受阻，侧移后再按 X';
  return undefined;
 }
 get controls():PracticeControls{
  const r=this.rules;
  return {
   F:{name:r.active&&r.state!=='interrupted'?'撤演':r.state==='idle'?'入对峙':'重练',reason:!r.active&&!r.near?'回到金线附近':undefined},
   K:{name:r.guardOn?'收飞天盾':r.worn===0?'盾光尽':'飞天盾',reason:!r.active?'先按 F 入对峙':!r.guardReady?'这一轮黄芒已停':undefined},
   Q:{name:r.active&&r.state!=='opposition'?'已挥母刃':'挥母刃',reason:this.qReason},
   X:{name:r.state==='returning'?r.returned+'/8 归':'召八刃',reason:this.xReason}
  }
 }
 get promptKey():'F'|'K'|'Q'|'X'|null{
  const r=this.rules;
  if(!r.active)return r.near?'F':null;
  if(r.state==='interrupted')return 'F';
  if(r.state==='rebuffed')return this.xReason?null:'X';
  if(r.state!=='opposition')return null;
  if(!r.guardOn&&r.guardReady)return 'K';
  return this.qReason?null:'Q';
 }
 get cue(){
  const r=this.rules;
  if(!r.active&&!r.near)return '回金线附近再入场';
  if(r.state==='idle')return 'F 入对峙 · 一母留手，八子齐出';
  if(r.state==='settled')return r.complete?'F 八刃归手 · 拦下 '+r.blocks+' 次 · 重练':'F 已收势，未放子刃 · 重练';
  if(r.state==='interrupted')return 'F 去路被截，未成八返 · 重练';
  const guard=r.worn===0?'盾光耗尽':r.guardOn?'盾余 '+r.worn:r.dummyHits?'擦入 '+r.dummyHits+' 次':'未放盾';
  if(r.state==='opposition'){
   if(!r.guardOn&&r.guardReady)return 'K 放飞天盾 · '+(r.warning>.5?'黄芒将近':guard)+' · Q 挥母刃';
   return this.qReason??'Q 挥母刃 · '+guard+(r.guardOn?' · K 收盾':'');
  }
  if(r.state==='spreading')return (r.umbrella?'伞光反弹 '+r.avoid+'/8':'八道金光离手')+' · '+guard;
  if(r.state==='rebuffed')return this.xReason??(r.held?'X 回路已通 · 再召余刃':'X 伞光弹开八刃 · 召回');
  return '归手 '+r.returned+'/8 · '+guard;
 }
 private say(t:string){
  if(t===this.note&&this.time-this.lastNote<.65)return;
  this.lastNote=this.time;this.note=t;this.notify(t);
 }
 operate(key:string,p:Player,yaw:number){
  if(this.disposed)return false;
  if(!valid(p)){this.pause();this.say('站稳后再入场。');return false}
  const r=this.rules;this.yaw=yaw;
  if(key==='F'){
   if(r.active&&r.state!=='interrupted'){this.pause();this.say('本轮已撤，不计回刃。');return true}
   if(r.state==='interrupted')this.pause();
   if(!r.start(p.position,this.palm())){this.say('回金线附近再按 F。');return false}
   this.cursor=this.peek=this.defenseGlow=this.pop=0;
   if(this.note)this.say('一母留手，八子齐出。');
   this.tail.forEach(a=>a.forEach(v=>v.copy(r.basket)));this.updateVisual();return true;
  }
  if(!r.active){this.say('先按 F 入对峙。');return false}
  if(key==='K'){
   if(!r.shield(p.position,yaw)){this.say('本轮已不能再催动飞天盾。');return false}
   this.sound(r.guardOn?'ring-stone':'censer-ebb',.31);return true;
  }
  if(key==='Q'){
   if(!r.release(p.position,yaw,this.palm())){this.say(this.qReason??'两侧有遮挡，换个站位。');return false}
   if(this.time-this.lastNote<2.85)this.say('母刃留手，八道金光齐出。');
   this.castYaw=yaw;this.tail.forEach(a=>a.forEach(v=>v.copy(r.basket)));this.sound('soar',.42);this.updateVisual();return true;
  }
  if(key==='X'){
   if(!r.recall(p.position,this.palm())){this.say(this.xReason??'回到金线附近再召回。');return false}
   if(this.time-this.lastNote<2.85)this.say('收势，等八刃归掌。');
   this.sound('censer-wake',.37);return true;
  }
  return false;
 }
 pause(){
  if(this.disposed)return;
  this.rules.clear();this.cursor=this.pop=this.defenseGlow=this.peek=0;this.updateVisual();
 }
 tick(dt:number,p:Player,yaw=this.yaw){
  if(this.disposed||!Number.isFinite(dt)||dt<=0)return;
  const r=this.rules;
  if(r.active&&!valid(p)){this.pause();return}
  this.yaw=yaw;this.time+=dt;this.peek+=dt;this.defenseGlow=Math.max(0,this.defenseGlow-dt);this.pop=Math.max(0,this.pop-dt);
  const live=r.active;r.tick(dt,p.position,this.palm());
  if(live&&r.state==='idle'){this.cursor=0;this.say('离开金线，本轮已撤。')}
  for(;this.cursor<r.events.length;this.cursor++){
   const e=r.events[this.cursor];
   if(e.startsWith('flying-shield-physically-intercepts')){this.sound('block',.31);this.defenseGlow=.20}
   if(e.startsWith('gold-child-really-bounces')){
    if(this.pop<.173)this.sound('ring-stone',.24);
    this.pop=.21
   }
   if(e==='enemy-opens-held-yellow-umbrella')this.sound('censer-wake',.22);
   if(e==='outward-route-obstructed')this.say('子刃途中被阻，按 F 重练。');
   if(e==='return-route-obstructed')this.say('回路受阻，换站位再按 X。');
   if(e==='all-eight-physically-returned'){this.say('八道金光尽数归掌。');this.sound('censer-ebb',.33)}
  }
  if(this.peek>.035){
   this.peek=0;
   for(let i=0;i<8;i++){
    const a=this.tail[i];for(let j=a.length-1;j>0;j--)a[j].copy(a[j-1]);a[0].copy(r.blades[i].at);
   }
  }
  this.updateVisual();
 }
 private updateVisual(){
  const r=this.rules;
  this.opponent.visible=r.active;
  this.umbrella.visible=r.active&&r.umbrella>.001;
  this.umbrella.scale.set(Math.max(.04,r.umbrella),1,Math.max(.04,r.umbrella));
  this.field.position.copy(r.umbrellaSpot);this.field.visible=this.umbrella.visible;this.field.scale.setScalar(r.umbrella);
  this.field.material.uniforms.pulse.value=this.pop*4.3;this.field.material.uniforms.time.value=this.time;
  this.panel.visible=r.active&&r.guardOn&&r.worn>0;
  // Fade only the *visual* face of the near panel where it would cover
  // the opponent's canopy from the existing shoulder camera. The rim,
  // wear, timing and collision stay unchanged. No camera takeover.
  let opacity=1;
  if(this.panel.visible&&(r.state==='spreading'||r.umbrella>0)){
   const x=Math.sin(this.yaw),z=Math.cos(this.yaw);
   const perp=(v:Vector3)=>(v.x-r.actorAt.x)*z+(v.z-r.actorAt.z)*x-1.06;
   const depth=(v:Vector3)=>6.5+(v.x-r.actorAt.x)*x-(v.z-r.actorAt.z)*z;
   const nearDepth=depth(r.shieldAt),canopyDepth=depth(r.umbrellaSpot);
   if(nearDepth>.05&&canopyDepth>.05){
    const gap=Math.abs(perp(r.shieldAt)/nearDepth-perp(r.umbrellaSpot)/canopyDepth);
    opacity=.17+.83*Math.max(0,Math.min(1,(gap-.052)/.125));
   }
  }
  this.darkFace.opacity=this.inlay.opacity=opacity;
  this.panel.scale.setScalar(.13+.87*r.unfold);
  this.panel.position.copy(r.shieldAt);this.panel.lookAt(r.actorAt.x,r.actorAt.y+1.14,r.actorAt.z);
  this.ring.material.opacity=(.31+1.9*this.defenseGlow)*Math.max(.28,r.worn/100);
  const crack=this.cracks.geometry.getAttribute('position');
  for(let i=0;i<6;i++){
   const theta=(i*2.42+.21),present=Number(i<Math.ceil(r.cracks*6));
   crack.setXYZ(i*2,.005,0,.112);
   crack.setXYZ(i*2+1,.44*Math.sin(theta)*present,.49*Math.cos(theta)*present,.112);
  }
  crack.needsUpdate=true;
  this.goldenKnife.visible=r.knifeVisible;
  this.goldenKnife.position.copy(r.knife);this.goldenKnife.lookAt(r.actorAt.x,r.actorAt.y+1.15,r.actorAt.z);
  this.goldenKnife.scale.setScalar(1+.17*r.warning);
  this.parentBlade.visible=r.active;
  this.parentBlade.position.copy(r.basket);
  const bearing=r.state==='opposition'&&Number.isFinite(this.yaw)?this.yaw:this.castYaw;
  this.parentBlade.rotation.set(.63,-bearing-.94,.13,'YXZ');
  this.jewel.color.setHex(!this.qReason||r.avoid===8?0xffec9c:0xe4a849);
  const attr=this.trails.geometry.getAttribute('position');
  this.trails.visible=r.state==='spreading'||r.state==='rebuffed'||r.state==='returning';
  const contacts=this.contacts.geometry.getAttribute('position');
  let n=0;
  for(let i=0;i<8;i++){
   const o=this.blades[i],b=r.blades[i],a=this.tail[i];
   o.visible=r.active&&b.phase!=='sheathed'&&b.phase!=='back';
   o.position.copy(b.at);
   if(a[1].distanceToSquared(a[0])>.0001)o.lookAt(a[1]);
   o.rotation.z=i*.27+this.time*2.1;
   if(this.trails.visible)for(let j=0;j<6;j++)for(let lane=0;lane<3;lane++)for(let k=0;k<2;k++){
    const index=j+k,v=index===0?b.at:a[index-1],d=(lane-1)*.034*(1-index/6);
    const n=((i*6+j)*3+lane)*2+k;
    if(!o.visible||a[5].distanceToSquared(b.at)<.002)attr.setXYZ(n,b.at.x,b.at.y,b.at.z);
    else attr.setXYZ(n,v.x+d*this.traceFrame[i][0],v.y+d*this.traceFrame[i][1],v.z);
   }
   if(!o.visible||b.phase!=='bounced'||b.age>.26)continue;
   this.normal.subVectors(b.hit,r.umbrellaSpot).normalize();
   this.tangent.set(this.normal.z,0,-this.normal.x).normalize();this.binormal.crossVectors(this.normal,this.tangent);
   for(let j=0;j<7;j++){
    const angle=j*2*Math.PI/7+i*.41,x=Math.cos(angle),y=Math.sin(angle);
    for(let k=0;k<2;k++){
     const d=.023+b.age*1.17+k*(.26-b.age)*.48;
     contacts.setXYZ(n++,b.hit.x+d*(x*this.tangent.x+y*this.binormal.x),b.hit.y+d*y*this.binormal.y,b.hit.z+d*(x*this.tangent.z+y*this.binormal.z));
    }
   }
  }
  this.contacts.visible=n>0;this.contacts.geometry.setDrawRange(0,n);
  if(n)contacts.needsUpdate=true;
  attr.needsUpdate=true;
 }
 // Never rotate the player's aim, including while deciding when to recall.
 view(_aspect:number,_p:Player,_interrupted:boolean){return null}
 dispose(){
  if(this.disposed)return;
  this.pause();this.disposed=true;
  const mats=new Set<Material>(),shapes=new Set<BufferGeometry>();
  this.root.traverse(o=>{
   if(o instanceof Mesh||o instanceof LineSegments){
    shapes.add(o.geometry);
    for(const m of Array.isArray(o.material)?o.material:[o.material])mats.add(m);
   }
  });
  for(const m of mats)m.dispose();
  for(const g of shapes)g.dispose();
  this.root.removeFromParent();this.root.clear();
 }
}
