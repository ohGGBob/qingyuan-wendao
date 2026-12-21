import * as T from 'three';
import {poseSupportingRole,aimSupportingPalm} from './NascentWitnesses';
import {makeZhongScholar} from './HuanglongZhongSculpt';
import {spectralGrip,type Glyphs} from './HuanglongPursuitArt';
import {moonRescueMotion} from './HuanglongMoonRescue';
import type {ClashCue} from './HuanglongLampClashRules';
import type {PursuitTime} from './HuanglongPursuitRules';
import type {LotusAimFrame} from './HuanglongLotusAim';

const v=(x=0,y=0,z=0)=>new T.Vector3(x,y,z),up=v(0,1,0);
const s=T.MathUtils.smootherstep;
const pushed=(p:T.Vector3,x=0,y=0,z=0)=>p.clone().add(v(x,y,z));
export const scholarStage=(k:string)=>k==='lotusScholarTrace'||k==='lotusScholarReturn';
export const heldAtEdge=(q:PursuitTime)=>({...q,stage:'lotusMoonEdge',elapsed:2.37});
type Cue=(c:ClashCue,ok:boolean)=>void;
type Layout=ReturnType<typeof scholarLayout>;

// Local blocking only; the fictional handoff has no connection to inventory or combat targeting.
export function scholarLayout(q:PursuitTime,start:T.Vector3,w:T.Vector3){
 const m=moonRescueMotion(heldAtEdge(q),start,w);
 // Reuse the exact previous hand positions as the cut begins. Block the scholar in
 // the air where the hands meet, rather than teleporting the basket to a new prop.
 const middle=m.firstHand.clone().lerp(m.secondHand,.48);
 // The earlier kinetic midpoint can intersect Le on one flank. The empty hand
 // arcs outward as it rejoins the other. Preserve both start points and stage
 // the resulting person clear of her body on either flank.
 const outward=m.farHand.clone().sub(w).setY(0).normalize();
 const feet=w.clone().addScaledVector(outward,2.85);feet.y=Math.max(w.y+.27,Math.min(w.y+.72,middle.y-1.36));
 const facing=Math.atan2(w.x-feet.x,w.z-feet.z);
 const local=(x:number,y:number,z:number)=>v(x,y,z).applyAxisAngle(up,facing).add(feet);
 return {feet,face:local(0,1.57,.065),knot:local(-.268,1.09,.235),hold:local(.265,1.03,.245),
   meet:local(0,1.23,.115),facing,m,local};
}
export function scholarMotion(q:PursuitTime,l:Layout,lePalm:T.Vector3){
 const trace=q.stage==='lotusScholarTrace',t=q.elapsed,age=trace?t:2.45;
 const merge=s(age,.10,.96),form=s(age,.76,1.44),travel=trace?0:s(t,.30,1.40),settle=trace?0:s(t,1.40,1.68);
 const h0=l.m.firstHand.clone().lerp(l.meet,merge),h1=l.m.secondHand.clone().lerp(l.meet,merge);
 // Keep the seized wicker handles inside the first spectral palm during
 // its return flight, and only release that grip when the human form emerges.
 const from=h0.clone().add(l.m.farHand.clone().sub(l.m.firstHand)).lerp(l.hold,s(age,.77,1.36));
 // bottom of the basket rests on the recipient's actual joint at the end
 const end=pushed(lePalm,0,.014,0),basket=from.lerp(end,travel);
 basket.y+=.53*Math.sin(Math.PI*travel);
 return {trace,merge,form,travel,settle,h0,h1,basket,lamp:pushed(basket,0,.092,0),end};
}
export function scholarView(q:PursuitTime,aspect:number,start:T.Vector3,w:T.Vector3){
 const l=scholarLayout(q,start,w),tr=q.stage==='lotusScholarTrace';
 // Fit the two moving palms, not their long-abandoned start positions.
 // Keeping their old extremes in the lens makes the revealed scholar a
 // 27-pixel stick figure in portrait despite technically "visible" cues.
 const m=scholarMotion(q,l,pushed(w,0,1.22,0));
 const pts=tr?[m.h0,m.h1,m.basket,l.face,l.knot,l.hold,l.meet,l.local(0,.58,0),l.local(0,1.80,0)]:
   [l.face,l.knot,l.hold,l.local(0,.75,0),pushed(w,0,1.60,0),pushed(w,.47,.75,.33),pushed(w,-.47,1.43,-.35),pushed(l.hold.clone().lerp(pushed(w,0,1.24,0),.5),0,.61,0)];
 const direction=w.clone().sub(l.feet).setY(0).normalize();
 const side=direction.clone().cross(up).normalize();
 // A three-quarter angle on the sender still reads his face, his two props and the catcher's silhouette.
 const portrait=T.MathUtils.clamp((1-aspect)/.55,0,1);
 const from=direction.multiplyScalar(tr?.78:.48+.38*portrait).addScaledVector(side,tr?.77:1-.40*portrait).addScaledVector(up,.10).normalize();
 const right=up.clone().cross(from).normalize(),vert=from.clone().cross(right).normalize();
 const mid=(axis:T.Vector3)=>{const n=pts.map(p=>p.dot(axis));return (Math.min(...n)+Math.max(...n))/2};
 const focus=v().addScaledVector(right,mid(right)).addScaledVector(vert,mid(vert)-.04).addScaledVector(from,mid(from));
 const a=Math.max(.30,aspect),d=tr?4.25:5.20,eye=focus.clone().addScaledVector(from,d);
 let tan=.195;for(const p of pts){const r=p.clone().sub(focus),depth=Math.max(1,d-r.dot(from));
  tan=Math.max(tan,Math.abs(r.dot(right))/(depth*a*.78),Math.abs(r.dot(vert))/(depth*.66));}
 return {eye,focus,fov:T.MathUtils.radToDeg(2*Math.atan(tan*1.13)),blend:1,allowReduced:true,flightLens:true,shot:tr?'huanglong-zhong-from-silver':'huanglong-zhong-returns-lamp'};
}
const visible=(c:T.Camera,p:T.Vector3)=>{const n=p.clone().project(c);return Number.isFinite(n.x+n.y+n.z)&&Math.abs(n.z)<1&&Math.abs(n.x)<.97&&Math.abs(n.y)<.96};
function gatheredNet(){
 const pts:number[]=[];const n=13,d=10;
 for(let i=0;i<n;i++)for(const swirl of [-1,1]){
  const at=(k:number)=>{const a=i*Math.PI*2/n+swirl*k/d*1.62,u=k/d,r=.022+.072*Math.sin(Math.PI*u);
   return v(r*Math.cos(a),-.225*u,r*Math.sin(a));};
  for(let k=0;k<d;k++)pts.push(...at(k).toArray(),...at(k+1).toArray());
 }
 const line=new T.LineSegments(new T.BufferGeometry().setAttribute('position',new T.Float32BufferAttribute(pts,3)),new T.LineBasicMaterial({color:0xa481bd,toneMapped:false}));
 line.name='仲神师 · 收拢的紫网';return line;
}
export class ScholarHandoff{
 readonly root=new T.Group();readonly actor;readonly net=gatheredNet();
 readonly hands=[spectralGrip(),spectralGrip()];
 constructor(parent:T.Group,private reduced:boolean,compact:boolean){
  this.root.name='仲神师 · 现身还灯';this.actor=makeZhongScholar(compact);
  for(const h of this.hands){
   h.name='银手 · 合光';h.material.toneMapped=false;
   const rgb=h.geometry.getAttribute('color'),cold=new T.Color(0x607184),bright=new T.Color(0xdae9f3),c=new T.Color();
   for(let i=0;i<rgb.count;i++){c.copy(cold).lerp(bright,T.MathUtils.clamp(.10+rgb.getX(i)*2.38,0,1));rgb.setXYZ(i,c.r,c.g,c.b);}rgb.needsUpdate=true;
  }
  this.root.add(this.actor.root,this.net,...this.hands);parent.add(this.root);this.hide();
 }
 hide(){this.root.visible=false}
 draw(q:PursuitTime,l:Layout,lePalm:T.Vector3,bronze:T.Vector3,basket:T.Group,camera:T.Camera,frame:LotusAimFrame,cursor:number,fx:Glyphs,see:Cue){
  this.root.visible=true;
  const m=scholarMotion(q,l,lePalm),tr=m.trace,t=q.elapsed;
  for(let i=0;i<2;i++){
   const h=this.hands[i],u=1-s(m.merge,.90,1);h.visible=tr&&u>.014;
   h.position.copy(i?m.h1:m.h0);h.scale.setScalar((i?.70:.62)*u);
   h.rotation.set(.58,i?.88:-.59,i?.84:-.68);
  }
  const reveal=tr?m.form:1,actor=this.actor,clock=this.reduced?0:q.clock;
  actor.root.position.copy(l.feet);actor.root.visible=reveal>.12;
  // An iris of strands uncovers the scholar; never scale the body from a point.
  const contact=tr?s(t,.68,.88)*(1-s(t,.88,1.16)):0;
  if(contact>.03){fx.ring(l.meet,up,.13+.20*contact,0xbccbdc,.81);fx.point(l.meet,(this.reduced?.038:.087)*contact,0xdce7ed,.70,0,'glow');}
  const hem=tr?s(t,.74,1.31)*(1-s(t,1.31,1.72)):0;
  if(hem>.025){
   const at=l.local(0,.38+1.18*reveal,.05);fx.ring(at,up,.20+.20*hem,0xa8bdcf,.62*hem);
   if(!this.reduced)fx.point(l.meet,.073*hem,0xd1dbe9,.48,0,'glow');
  }
  const toss=tr?0:s(t,.04,.31)*(1-s(t,.51,1.18));
  poseSupportingRole(actor,l.facing,.015,.13,0,.014,clock);
  for(const arm of actor.arms){
   const r=arm.side>0,aim=r?l.hold.clone().lerp(l.local(.245,1.30,.39),toss):l.knot;
   aimSupportingPalm(actor,arm.shoulder,arm.elbow,aim,.993,arm.side);
   arm.hand?.seal(r?(.51*(1-toss)):.68);
  }
  actor.root.updateMatrixWorld(true);
  const head=actor.head.getWorldPosition(v()),netHand=actor.arms.find(b=>b.side<0)!.elbow.localToWorld(v(0,-.258,.006));
  this.net.visible=actor.root.visible;this.net.position.copy(netHand);this.net.rotation.y=l.facing;
  basket.visible=true;basket.position.copy(m.basket);basket.rotation.set(0,l.facing+.22*m.travel,0);basket.scale.setScalar(1);basket.updateMatrixWorld(true);
  const inBasket=bronze.distanceTo(m.lamp)<.025&&visible(camera,bronze)&&visible(camera,m.basket);
  if(tr){
   see('hands-rejoin',m.merge>.72&&this.hands.every(x=>x.visible&&visible(camera,x.position))&&m.h0.distanceTo(m.h1)<1.0);
   see('scholar-appears',reveal>.99&&actor.root.visible&&this.net.visible&&visible(camera,head)&&visible(camera,netHand)&&inBasket);
   if(t<1.42)return false;
   // Focus ring on the real basket rim, not in a fixed HUD corner. A leftward or still cursor does not advance.
   const fore=v(0,0,1).applyQuaternion(camera.quaternion),target=pushed(m.basket,0,.22,0).addScaledVector(fore,.09),ndc=target.clone().project(camera);
   const error=T.MathUtils.clamp((1.9-cursor)/1.9,0,1.64);ndc.x-=Math.max(.11,Math.min(.44,ndc.x+.78))*error;
   // The movement controller starts asking for release at |cursor-target| < .30.
   // Express that last part of the stroke in world-space rim radii. A wide
   // lens, or a distant basket, must not turn a "release now" into a dead end.
   const gap=Math.abs(1.9-cursor),lever=.14*gap+.36*s(gap,.30,1.9);
   const mark=ndc.unproject(camera).sub(target).clampLength(0,lever).add(target);
   fx.ring(target,fore,.089,0xaddecf,.86);fx.ring(mark,fore,.064,frame.phase==='ready'?0xb9f0d5:0xdcc49e,.89);
   frame.target.copy(target);frame.marker.copy(mark);
   return inBasket&&m.form>.99&&visible(camera,target)&&visible(camera,mark)&&mark.distanceTo(target)<.044;
  }
  see('wicker-departs',m.travel>.10&&m.travel<.90&&m.basket.y>l.hold.clone().lerp(m.end,m.travel).y+.14&&inBasket&&visible(camera,head));
  see('lamp-arrives',m.settle>.99&&m.basket.distanceTo(lePalm)<.03&&this.net.visible&&netHand.distanceTo(lePalm)>.48&&visible(camera,lePalm)&&inBasket);
  return false;
 }
}
