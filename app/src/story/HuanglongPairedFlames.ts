import * as T from 'three';
import type {Glyphs} from './HuanglongPursuitArt';
import type {PursuitControl,PursuitTime} from './HuanglongPursuitRules';
import {gatheredSpine} from './HuanglongSwordReturnFlow';
const V=(x=0,y=0,z=0)=>new T.Vector3(x,y,z),Y=V(0,1,0),Z=V(0,0,1),TAU=Math.PI*2;
const {smootherstep:s}=T.MathUtils,{sin,cos,PI}=Math;
const offset=(p:T.Vector3,x=0,y=0,z=0)=>p.clone().add(V(x,y,z));
const cold=0xe1f2f2,blue=0x559fff,qi=0x92e1b8,violet=0xc38bfb;
const drawTint=(color:number,transparent=false,opacity=1)=>new T.MeshBasicMaterial({
 color,transparent,opacity,depthWrite:!transparent,side:T.DoubleSide,toneMapped:false
});

export function pairedPalmMotion(q:PursuitTime,input:PursuitControl){
 // The visual destination is the same as the existing settle interval, not
 // a second trigger at the far stop of a touchscreen.
 const travel=s(input.x,0,1.59),first=q.stage==='lotusColdHands',bird=q.stage==='lotusVioletBird';
 return {fold:first?travel:1,breath:q.stage==='lotusBindBreath'?travel:bird?1-s(q.elapsed,.04,.43):0,
  point:bird?s(q.elapsed,.45,.91)*(1-.84*s(q.elapsed,1.76,2.43)):0};
}
function wing(sign:number){
 const path=new T.Shape();
 path.moveTo(0,.033);
 path.bezierCurveTo(sign*.17,.164,sign*.35,.12,sign*.55,-.02);
 path.bezierCurveTo(sign*.69,-.10,sign*.70,-.23,sign*.68,-.28);
 path.bezierCurveTo(sign*.54,-.19,sign*.53,-.20,sign*.48,-.30);
 path.bezierCurveTo(sign*.36,-.21,sign*.35,-.196,sign*.30,-.27);
 path.bezierCurveTo(sign*.19,-.19,sign*.14,-.12,0,-.076);path.closePath();
 const stage=new T.Group(),p=new T.Mesh(new T.ShapeGeometry(path,16),drawTint(0x9d5adc,true,.79));
 p.rotation.x=-PI/2;p.position.y=.012;stage.add(p);
 const rays:number[]=[];
 for(let i=0;i<6;i++){
  const u=i/5,a=V(sign*(.09+.06*u),.019,.064-.16*u),b=V(sign*(.61-.295*u),.018,-.165+.037*sin(i));
  const mid=a.clone().lerp(b,.51).add(V(0,.034,.072));
  rays.push(...a.toArray(),...mid.toArray(),...mid.toArray(),...b.toArray());
 }
 const fibers=new T.LineSegments(new T.BufferGeometry().setAttribute('position',new T.Float32BufferAttribute(rays,3)),
   new T.LineBasicMaterial({transparent:true,opacity:.65,depthWrite:false,color:0xe0bafd,toneMapped:false}));
 stage.add(fibers);return stage;
}

/** Both colors on the palms are stage-native, but the named moves are only
 * descriptive. No damage, treasure ownership, purge, cooldown or drop. */
export class HuanglongPairedFlames {
 readonly root=new T.Group();
 readonly bird=new T.Group();
 readonly wings=[wing(-1),wing(1)] as const;
 readonly seed=new T.Mesh(new T.IcosahedronGeometry(1,2),drawTint(0xd999ff));
 readonly whitePalm=new T.Mesh(new T.SphereGeometry(1,12,8),drawTint(cold,true,.56));
 readonly bluePalm=new T.Mesh(new T.SphereGeometry(1,12,8),drawTint(blue,true,.66));
 private readonly trace=new T.Group();
 private readonly flame=new T.InstancedMesh(new T.IcosahedronGeometry(1,1),drawTint(0xda9bff,true,.75),14);
 private readonly mark=new T.Object3D();
 readonly breathEnd=V();
 constructor(parent:T.Group,private reduced:boolean){
  this.root.name='寒光、蓝焰与紫鸟';
  const body=new T.Mesh(new T.SphereGeometry(1,13,9),drawTint(0xc58af9));
  body.scale.set(.091,.091,.20);
  const head=new T.Mesh(new T.SphereGeometry(1,11,7),drawTint(0xe7bdfc));
  head.scale.set(.068,.063,.088);head.position.set(0,.045,.169);
  const beak=new T.Mesh(new T.ConeGeometry(.037,.090,7),drawTint(0xf5dbfc));
  beak.rotation.x=PI/2;beak.position.set(0,.041,.249);
  const tail=new T.Mesh(new T.ConeGeometry(.092,.268,8),drawTint(0x8842d1,true,.86));
  tail.rotation.x=-PI/2;tail.position.z=-.214;
  this.bird.name='紫焰 · 具翼小鸟';this.bird.add(body,head,beak,tail,...this.wings);
  this.seed.name='两手之间 · 刚凝的紫焰';
  this.whitePalm.name='左掌槽 · 寒光';this.bluePalm.name='右掌槽 · 蓝焰';
  this.flame.name='贴剑 · 紫焰不胜青焰';this.flame.frustumCulled=false;
  this.flame.instanceMatrix.setUsage(T.DynamicDrawUsage);this.flame.renderOrder=15;
  this.trace.add(this.flame);this.root.add(this.bird,this.seed,this.whitePalm,this.bluePalm,this.trace);
  parent.add(this.root);this.hide();
 }
 hide(){
  this.root.visible=this.bird.visible=this.seed.visible=this.whitePalm.visible=this.bluePalm.visible=this.trace.visible=false;
  this.flame.count=0;this.breathEnd.set(NaN,NaN,NaN);
 }
 draw(q:PursuitTime,input:PursuitControl,heroAt:T.Vector3,lotus:T.Vector3,p1:T.Vector3,p2:T.Vector3,mouth:T.Vector3,fx:Glyphs,inView:(p:T.Vector3)=>boolean){
  const {stage,elapsed:t}=q,bird=stage==='lotusVioletBird',clock=this.reduced?0:q.clock;
  const drive=pairedPalmMotion(q,input),spine=gatheredSpine(heroAt,lotus),{towards,axis,anchor}=spine;
  const normal=towards.clone().addScaledVector(axis,-towards.dot(axis)).normalize(),width=V().crossVectors(axis,normal);
  this.root.visible=true;
  const between=p1.clone().lerp(p2,.5).addScaledVector(Y,.105).addScaledVector(towards,.079);
  const warm=s(t,.04,.43)*(bird?1-s(t,.32,.83):1);
  for(const [i,palm] of [this.whitePalm,this.bluePalm].entries()){
   palm.visible=warm>.014;palm.position.copy(i?p2:p1).addScaledVector(Y,.060).addScaledVector(towards,.027);
   const spread=warm*(.104+.049*(1-drive.fold));
   palm.scale.set(spread*.86,spread*(i?1.24:.59),spread);
   if(palm.visible){
    const col=i?blue:cold;
    fx.point(palm.position,spread*.81,col,1.27,.24,'glow');
    for(let k=0;k<5;k++){
     const a=k*2.399+.43*clock,dr=(.28+.091*k)*spread,origin=offset(palm.position,dr*cos(a),.016,dr*sin(a));
     fx.ray(origin,offset(origin,.052*cos(a+.6)*warm,(i?.057:.036)*warm,.048*sin(a+.6)*warm),.010*warm,col);
    }
   }
  }
  let qOrigin=false,qClosed=false;
  this.breathEnd.set(NaN,NaN,NaN);
  if(drive.breath>.023){
   let prev=mouth;
   for(let i=1;i<=15;i++){
    const u=drive.breath*i/15;
    const p=mouth.clone().lerp(between,u).addScaledVector(towards,.16*sin(PI*u));
    p.y+=.092*sin(PI*u);
    fx.ray(prev,p,(.018+.018*u)*drive.breath,qi);
    if(i%4===0)fx.point(p,.038*drive.breath,qi,1.38,.05,'glow');
    prev=p;
   }
   this.breathEnd.copy(prev);
   for(let k=0;k<9;k++){
    const a=k/9*TAU+.35*clock,r=.145*drive.breath;
    const p=offset(between,r*cos(a),.081*sin(2*a)*drive.breath,r*sin(a));
    p.lerp(prev,1-drive.breath);
    fx.point(p,.035*drive.breath,qi,1.18,.08,'glow');
   }
   qOrigin=drive.breath>.23&&inView(mouth)&&inView(prev);
   qClosed=drive.breath>.996&&inView(prev)&&prev.distanceTo(between)<.018&&inView(p1)&&inView(p2);
  }
  this.seed.visible=this.bird.visible=this.trace.visible=false;this.flame.count=0;
  const gap=p1.distanceTo(p2), palms=this.whitePalm.visible&&this.bluePalm.visible&&inView(this.whitePalm.position)&&inView(this.bluePalm.position);
  let seenViolet=false,winged=false,met=false,visibleViolet=0;
  if(bird){
   const born=s(t,.09,.29),hatch=s(t,.52,.81),move=s(t,.69,1.87),contact=anchor.clone().addScaledVector(axis,.58);
   const k=(1-hatch)*born;
   this.seed.visible=k>.014;this.seed.position.copy(between);this.seed.scale.set(.069*k,.104*k,.071*k);
   if(this.seed.visible){
    fx.point(between,.124*k,0xc786f5,1.31,.03,'glow');
    seenViolet=k>.76&&inView(between);
   }
   const path=between.clone().lerp(contact,move).addScaledVector(Y,.36*sin(PI*move)).addScaledVector(axis,-.24*sin(PI*move));
   const rb=this.bird;
   rb.visible=hatch>.016&&t<2.02;
   if(rb.visible){
    rb.position.copy(path);
    rb.quaternion.setFromUnitVectors(Z,contact.clone().sub(between).addScaledVector(Y,.22*(1-move)).normalize());
    rb.scale.setScalar((.48+.71*move)*hatch*Math.max(.42,1-.51*s(t,1.89,2.02)));
    for(const [i,w] of this.wings.entries())w.rotation.z=(i?1:-1)*(.24+(this.reduced?.15:.47)*sin(t*(this.reduced?7:17)));
    fx.point(path,.12*hatch,0xe2acf9,1.18,.12,'glow');
    winged=hatch>.85&&move<.83&&inView(path)&&this.wings.every(w=>w.children.length===2);
    met=move>.996&&path.distanceTo(contact)<.14&&inView(contact);
   }
   const wrestle=s(t,1.87,2.32);
   this.trace.visible=wrestle>.008;
   if(this.trace.visible){
    const nodes=this.reduced?10:14;this.flame.count=nodes;let prev: T.Vector3|undefined;
    for(let i=0;i<nodes;i++){
     const u=i/(nodes-1),a=i*.87+.44*clock,k=.22+.16*sin(PI*u);
     const b=anchor.clone().addScaledVector(axis,-.85+2.52*u)
      .addScaledVector(normal,k*cos(a)).addScaledVector(width,k*sin(a));
     b.lerp(contact,1-wrestle);
     const m=this.mark;
     m.position.copy(b);m.quaternion.setFromUnitVectors(Y,axis.clone().addScaledVector(normal,.30*cos(a)).normalize());
     m.scale.set(.073*wrestle,.175*wrestle,.069*wrestle).multiplyScalar(.74+.26*sin(a+1)**2);
     m.updateMatrix();this.flame.setMatrixAt(i,m.matrix);
     if(prev)fx.ray(prev,b,.033*wrestle,i%2?0x834ad4:violet);
     if(i%3===1)fx.point(b,.114*wrestle,violet,1.33,.18,'glow');
     if(inView(b))visibleViolet++;
     prev=b;
    }
    this.flame.instanceMatrix.needsUpdate=true;
   }
  }
  return {palms,between:palms&&drive.fold>.996&&gap<.38&&gap>.145, gap,
   qOrigin,qClosed,seed:seenViolet,winged,met,contesting:this.trace.visible&&t>2.48&&visibleViolet>=7};
 }
}
