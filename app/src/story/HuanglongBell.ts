import * as T from 'three';
import type {CharacterSculptor} from '../character/CharacterSculptor';
import type {LotusAimFrame} from './HuanglongLotusAim';
import {v,type Glyphs} from './HuanglongPursuitArt';
import {arrayDisc,banner,silverChime,greenGlobe} from './HuanglongBellArt';
import {BellWyrm} from './HuanglongMistDragon';
import {BellThreads} from './HuanglongBellThreads';
import {type BellCue,type BellTime} from './HuanglongBellRules';
import type {PursuitControl} from './HuanglongPursuitRules';

const {PI,cos,sin}=Math,TAU=PI*2;
const {smootherstep:s,lerp,clamp}=T.MathUtils;
const U=v(0,1,0);
const near=(p:T.Vector3,x=0,y=0,z=0)=>p.clone().add(v(x,y,z));
const fade=(t:number,a:number,b:number,c:number,d:number)=>s(t,a,b)*(1-s(t,c,d));
const CYAN=0x38ffdc,WARM=0xffbc69,PALE=0xddfff6;
type Proof=(cue:BellCue,ok:boolean)=>void;
type Anchors={
 hand:T.Vector3;wick:T.Vector3;finger:T.Vector3;mouth:T.Vector3;
};
type Applied={node:T.Object3D;was:T.Quaternion;after:T.Quaternion};

/** All objects are children of the existing west basin root; disposal
 * belongs to its one traversal. The closed mountain and saves stay intact. */
export class HuanglongBell{
 readonly root=new T.Group();
 private readonly flag=banner();
 private readonly dial=arrayDisc();
 private readonly chime=silverChime();
 private readonly sphere=greenGlobe();
 private readonly wyrm;
 private readonly thread;
 private readonly supporting=v();
 private readonly knots={a:v(),b:v()};
 private readonly pc=v();
 private readonly working=v();
 private left:Applied[]=[];
 private chosen=1;
 private readonly right=v();
 private readonly up=v();
 private readonly look=v();
 private readonly cameraPoint=v();
 private readonly bellTop=v();
 constructor(parent:T.Group,private reduced:boolean,private compact:boolean){
  this.root.name='灯下三路 · 雾蛟、光丝、银钟';
  this.root.add(this.flag,this.dial,this.chime,this.sphere);
  this.wyrm=new BellWyrm(this.root,compact);
  this.thread=new BellThreads(this.root,compact);
  parent.add(this.root);
 }
 private reset(){
  for(const x of this.left)if(x.node.quaternion.equals(x.after))x.node.quaternion.copy(x.was);
 }
 hide(){this.reset();this.left=[];this.root.visible=false}
 pose(q:BellTime,hero:CharacterSculptor,ctrl:PursuitControl){
  this.reset();
  const {stage,elapsed:t}=q,limb=hero.parts.arms[0];
  if(!this.left.length||this.left[0].node!==limb.arm){
   this.left=[limb.arm,limb.elbow,limb.hand,limb.fingers].map(node=>({node,was:new T.Quaternion(),after:new T.Quaternion()}));
  }
  const disc=stage==='lotusDial'?s(-ctrl.x,0,1.9):0;
  const drop=stage==='lotusBell'?s(t,.06,.47):0;
  const out=stage==='lotusAssault'||stage==='lotusMelt';
  const k=stage==='lotusFlag'?s(t,.02,.42):out?.16:1-.38*drop;
  const release=disc+.68*drop;
  const rotations=[
   [.72-.43*release,-.13,-.35-.11*drop],[1.24-.47*release,.2,-.16],
   [-.38-.11*release,-.23,1.23-.41*release],[.08,.12,.13]
  ];
  for(let i=0;i<this.left.length;i++){
   const b=this.left[i],r=rotations[i];b.was.copy(b.node.quaternion);
   b.after.setFromEuler(new T.Euler(r[0],r[1],r[2],'YXZ'));
   b.node.quaternion.slerp(b.after,k);b.after.copy(b.node.quaternion);
  }
 }
 private projected(camera:T.Camera,p:T.Vector3){
  const z=this.cameraPoint.copy(p).project(camera);
  return Math.abs(z.x)<.99&&Math.abs(z.y)<.969&&Math.abs(z.z)<1;
 }
 private flicker(fx:Glyphs,p:T.Vector3,t:number,k:number){
  if(k<.002)return;
  fx.point(p,.079*k,CYAN,1.58,.07,'glow');
  fx.point(p,.029*k,0xd7ffed,1.57,.04);
  for(let j=0;j<7;j++){
   const a=j*TAU/7+1.05*t;
   const f=this.working.set(cos(a)*.039,.055+.022*sin(2*a+t),sin(a)*.039).multiplyScalar(k).add(p);
   fx.ray(p,f,.013*k,j%2?0x43e4a1:0x5febdd);
  }
 }
 private cursor(fx:Glyphs,camera:T.Camera,frame:LotusAimFrame,origin:T.Vector3,shift:number,target:number,
  vertical:boolean,scale:number){
  const dir=vertical?this.up:this.right;
  const at=frame.marker.copy(origin).addScaledVector(dir,scale*shift);
  const dest=frame.target.copy(origin).addScaledVector(dir,scale*target);
  const tone=frame.phase==='ready'?CYAN:frame.phase==='settle'?PALE:WARM;
  fx.ring(dest,this.look,.114*scale/.35,0xbffffb);
  fx.ring(at,this.look,.078*scale/.35,tone);
  fx.point(at,.017*scale/.35,tone);
  if(!vertical)fx.ring(near(origin).addScaledVector(dir,-scale*target),this.look,.087*scale/.35,0x7ccac2);
  for(let i=0;i<6;i++){
   this.knots.a.copy(at).lerp(dest,i/6);
   this.knots.b.copy(at).lerp(dest,(i+.51)/6);
   fx.ray(this.knots.a,this.knots.b,.007*scale/.35,tone);
  }
  return this.projected(camera,dest)&&this.projected(camera,at);
 }
 private relics(q:BellTime,ctrl:PursuitControl,hero:CharacterSculptor,fx:Glyphs,h:T.Vector3,
  a:Anchors,camera:T.Camera,frame:LotusAimFrame,see:Proof){
  const {stage,elapsed:t}=q,flag=stage==='lotusFlag',dial=stage==='lotusDial',bell=stage==='lotusBell';
  const lift=flag?s(ctrl.x,0,1.9):1,lower=dial?s(-ctrl.x,0,1.9):bell?1:0;
  const use=flag?s(t,0,.41):1;
  const rise=dial?s(t,0,.66):0,fall=bell?s(t,0,.56):0;
  hero.parts.arms[0].hand.localToWorld(this.supporting.set(.04,-.058,0));
  const p=this.flag.position,d=this.dial.position;
  const sky=near(h,.46,3.33,-.29);
  p.copy(a.hand).lerp(sky,rise);p.y+=.064;
  this.flag.rotation.set(.075,-.34+rise*2.51,.64-.65*lift-.24*rise);
  this.flag.scale.setScalar((1-s(t*(dial?1:0),.53,.73))*use*(1+.7*rise));
  this.flag.visible=flag||dial&&t<.73;
  d.copy(this.supporting);d.y+=.052;
  d.lerp(this.working.copy(h).add(v(.11,-.17,.04)),fall);
  this.dial.rotation.set(.17+.29*lower,fall*PI,.19-.71*lower);
  this.dial.scale.setScalar(.84*use*(1-s(fall,.58,.99)));
  this.dial.visible=flag||dial||bell&&fall<.99;
  if(this.dial.visible)fx.point(d,.169*use*(1-fall),0x3acdc4,1,.15,'glow');
  if(flag){
   const ok=this.projected(camera,p)&&this.projected(camera,d)&&p.distanceTo(d)>.18;
   see('two-relics',use>.97&&ok);
   see('flag-raised',lift>.88&&ok);
   const centre=near(h,.24,1.44,.05).addScaledVector(this.right,-.69);
   return this.cursor(fx,camera,frame,centre,ctrl.x,ctrl.target,true,.233)&&ok;
  }
  if(dial){
   const flash=fade(t,.35,.57,.75,1.23);
   if(flash>.001){
    fx.point(sky,.51*flash,CYAN,1.13,0,'glow');
    for(let j=0;j<23;j++){
     const theta=j*2.4,reach=.17+s(t,.39,1.25)*(1.74+.23*cos(j));
     const leaf=near(sky,reach*cos(theta),reach*sin(theta)*.58,reach*cos(2.17*j)*.47);
     fx.point(leaf,.06*flash,j%4?CYAN:WARM,2.1,theta);
     fx.ray(leaf,sky.clone().lerp(leaf,.65),.033*flash,CYAN);
    }
    see('flag-burst',t>.57&&this.projected(camera,sky)&&this.flag.scale.x<.73);
   }
   see('dial-low',lower>.91&&this.projected(camera,d)&&d.y<h.y+1.32);
   const centre=near(h,.33,1.34,.14).addScaledVector(this.right,1.09);
   return this.cursor(fx,camera,frame,centre,ctrl.x,ctrl.target,true,.462)&&this.projected(camera,d);
  }
  if(bell){
   const cloud=fade(t,.07,.34,.49,.99);
   if(cloud>.001){
    for(let j=0;j<14;j++){
     const m=j*.91,loc=near(d,.255*cos(m),.13*sin(m),.28*sin(m));
     fx.point(loc,.29*cloud,PALE,1.28,m,'fog');fx.point(loc,.09*cloud,PALE,1.07,m,'glow');
    }
    fx.ring(near(h,0,.035,0),U,.68*cloud,0xe8fff9);
   }
   see('dial-sinks',fall>.98&&!this.dial.visible&&this.projected(camera,d));
  }
  return false;
 }
 private silver(q:BellTime,ctrl:PursuitControl,h:T.Vector3,w:T.Vector3,fx:Glyphs,a:Anchors,
  camera:T.Camera,frame:LotusAimFrame,see:Proof,time:number){
  const {stage,elapsed:t}=q,bell=stage==='lotusBell',send=stage==='lotusAssault',melt=stage==='lotusMelt';
  const growth=bell?s(t,.49,1.21):1,flight=send?s(t,.02,1.66):melt?1:0;
  const p=this.chime.position;
  if(bell)this.chosen=ctrl.x<0?-1:1;
  const shift=bell?ctrl.x/1.9:this.chosen;
  const route=near(h,.65,1.89,.24).addScaledVector(this.right,shift*1.15);
  p.copy(a.hand).lerp(route,growth);
  this.bellTop.copy(w).add(v(0,3.51,0));
  p.lerp(this.bellTop,flight);p.y+=sin(PI*flight)*.78+.039*sin(time*3)*growth;
  if(send)p.z+=shift*.56*sin(PI*flight);
  const hot=melt?s(t,5.37,6.49):0;
  this.chime.visible=(bell||send||melt)&&growth>.001&&hot<.999;
  this.chime.scale.setScalar(growth*(.129+.69*growth+.26*flight)*(1-.87*s(hot,.68,1)));
  this.chime.rotation.set(.14*sin(7*time)*(1-hot),.33*time,.071*cos(8*time)+.26*hot);
  this.chime.morphTargetInfluences![0]=hot;
  if(bell){
   const valid=growth>.98&&this.projected(camera,p)&&this.chime.visible;
   see('silver-bell',valid);
   // Aiming changes the actual path above the shoulder, not just a glyph.
   const centre=near(h,.64,2.77,.20);
   const guide=this.cursor(fx,camera,frame,centre,ctrl.x,ctrl.target,false,.621);
   return guide&&valid;
  }
  if(send||melt&&t<2.82){
   const power=melt?1-s(t,1.78,2.82):s(t,.11,.73);
   if(power<.02)return false;
   const core=near(w,0,1.09,0),delta=this.working.subVectors(core,p).normalize();
   let wavefront=false;
   for(let j=0;j<6;j++){
    const u=(t*(melt?1.42:1.09)+j/6)%1;
    const arm=this.pc.copy(p).lerp(core,u*power);
    const r=(.21+.95*u)*(1+.31*(melt?1:0))*power;
    fx.ring(arm,delta,r,j%2?0xf0f7ff:0x9ecff4,.93);
    if(u>.83&&power>.97&&arm.distanceTo(core)<.45&&this.projected(camera,arm))wavefront=true;
   }
   if(send){
    see('through-wave',t>1.72&&wavefront&&this.projected(camera,p));
    return t>=2.27&&this.projected(camera,p)&&this.projected(camera,core);
   }
  }
  return false;
 }
 private heat(q:BellTime,w:T.Vector3,fx:Glyphs,a:Anchors,camera:T.Camera,see:Proof,time:number){
  const t=q.elapsed,p=this.chime.position;
  const pick=s(t,2.73,3.35),blow=s(t,4.22,4.62);
  const flame=near(a.finger,0,.042,0);
  const tiny=a.wick.clone().lerp(flame,pick);
  this.flicker(fx,tiny,time,1-blow);
  if(blow>0&&blow<1){
   // The flame vanishes by the lips. The sphere *appears* at the bell;
   // there is no invented arrow from one to the other.
   const glow=near(tiny,-.08*blow,.015*blow,.01);
   fx.point(glow,.19*sin(blow*PI),CYAN,1,0,'glow');
  }
  see('cup-flame',pick>.99&&blow<.05&&this.projected(camera,a.mouth)&&
    this.projected(camera,tiny)&&this.projected(camera,a.wick)&&tiny.distanceTo(a.wick)>.082);
  const globe=this.sphere,heat=s(t,4.96,5.76);
  const shell=fade(t,4.68,4.94,6.38,6.79);
  globe.visible=shell>.002;globe.position.copy(this.bellTop);
  globe.scale.setScalar((.96+.13*s(t,6.33,6.76))*s(t,4.69,4.89));
  if(globe.visible){
   const u=globe.material.uniforms;u.clock.value=time;u.strength.value=shell;u.heat.value=heat;
   see('azure-globe',shell>.99&&this.chime.visible&&globe.position.distanceTo(p)<.13&&
     globe.scale.x>.88&&this.projected(camera,p));
   fx.ring(globe.position,this.look,globe.scale.x,0x70fdc2);
  }
  const flare=fade(t,5.12,5.36,5.44,5.64);
  if(flare>.001)fx.point(p,.65*flare,0xd6f4ff,1.32,0,'glow');
  if(t<4.8||t>7.25)return;
  let drops=0;
  for(let i=0;i<(this.compact?22:36);i++){
   const a=i*2.399,vary=sin(a*3),u=(time*.86+.737*i)%1;
   const r=.51+.048*cos(a*3+time);
   const foot=near(p,r*cos(a),-.43+.27*u,r*sin(a));
   const tip=near(foot,.084*sin(a+t),.32+.68*u+.24*vary,-.09*cos(a));
   const green=fade(t,4.86,5.45,6.24,6.57)*sin(PI*u);
   if(green>.005){
    fx.ray(foot,tip,.106*green,i%3?0x2af9ac:0x38d09d);
    fx.point(tip,.109*green,CYAN,1.52,a,'glow');
   }
   const fall=s(t,5.48+.47*Math.abs(vary),6.71+.47*Math.abs(vary));
   if(fall<=0||fall>=1)continue;
   const dist=(.18+.67*fall)*(.8+.26*cos(a*5));
   const drop=near(p,dist*cos(a),-.38-1.62*fall,dist*sin(a));
   const size=(1-s(fall,.63,1))*(.032+.018*cos(a*4));
   fx.point(drop,size,i%4?0xc3dff5:0xe5f9ff,3.36,.09*cos(a));
   fx.ray(drop,near(drop,0,.36*(1-fall),0),size*.87,0xe1f7ff);
   if(this.projected(camera,drop)&&size>.006)drops++;
  }
  see('silver-falls',t>6.37&&this.chime.morphTargetInfluences![0]>.94&&drops>=3);
 }
 draw(q:BellTime,ctrl:PursuitControl,hero:CharacterSculptor,camera:T.Camera,frame:LotusAimFrame,
  fx:Glyphs,h:T.Vector3,w:T.Vector3,a:Anchors,see:Proof){
  this.root.visible=true;
  const {stage,elapsed:t}=q,time=this.reduced?0:q.clock;
  const dial=stage==='lotusDial',bell=stage==='lotusBell',send=stage==='lotusAssault',melt=stage==='lotusMelt';
  this.right.set(1,0,0).applyQuaternion(camera.quaternion);
  this.up.set(0,1,0).applyQuaternion(camera.quaternion);
  this.look.set(0,0,1).applyQuaternion(camera.quaternion);
  const held=this.relics(q,ctrl,hero,fx,h,a,camera,frame,see);
  const birth=dial?s(t,.51,1.26):bell||send||melt?1:0;
  const rush=send?s(t,.06,1.16):melt?1:0;
  const coil=melt?s(t,.06,.98):0,cut=melt?s(t,1.60,2.62):0;
  const visible=this.wyrm.draw(fx,h,w,time,birth,rush,coil,cut);
  const head=this.wyrm.head.position;
  if(dial)see('mist-form',visible&&birth>.97&&this.projected(camera,head));
  if(send&&rush>.69){
   const front=near(w,-.81,1.46,-.25);
   const jet=s(t,.96,1.33);
   for(let i=0;i<11;i++){
    const u=jet*i/10;
    const at=head.clone().lerp(front,u);
    fx.point(at,.22+.07*sin(i+time),0x4ec8a3,.92,i+time,'fog');
    if(i%2===1)fx.point(at,.129,0x20827c,1,.2*i,'glow');
   }
   see('mist-stopped',jet>.99&&visible&&this.projected(camera,front)&&head.distanceTo(front)>.47);
  }
  const growth=bell?s(t,.4,1.18):send||melt?1:0;
  const contact=this.thread.draw(fx,camera,w,time,growth,send?s(t,.20,1.49):melt?1:0,coil,cut);
  if(bell)see('bicolour',growth>.95&&this.projected(camera,near(w,0,.84)));
  if(send)see('threads-stopped',contact>=8&&this.projected(camera,near(w,0,1.20)));
  if(melt){
   see('net-closes',coil>.98&&cut<.08&&visible&&this.projected(camera,w));
   if(cut>.01&&cut<1){
    for(let i=0;i<31;i++){
     const a=i*2.39+cut*.67,r=1.27+cut*1.81;
     const chip=near(w,r*cos(a),.96+.82*sin(a*4.7)+.25*cut,r*sin(a));
     fx.ray(chip,near(chip,.41*cut*cos(a),.18,.41*cut*sin(a)),.037*(1-cut),i%2?CYAN:0xff7462);
    }
    see('blade-petals',cut>.46&&this.projected(camera,near(w,0,.96)));
   }
  }
  const ready=this.silver(q,ctrl,h,w,fx,a,camera,frame,see,time);
  this.sphere.visible=false;
  if(melt)this.heat(q,w,fx,a,camera,see,time);
  else this.flicker(fx,a.wick,time,s(t,0,.45)*(stage==='lotusFlag'?1:0)+Number(stage!=='lotusFlag'));
  return held||ready;
 }
}
