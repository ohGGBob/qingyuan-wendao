import * as T from 'three';
import type {Glyphs} from './HuanglongPursuitArt';

const V=()=>new T.Vector3(),UP=new T.Vector3(0,1,0);
const {smootherstep:s}=T.MathUtils;
const finite=(p:T.Vector3)=>Number.isFinite(p.x+p.y+p.z);
const cut=2.057;
export const shadowStrikeAt=cut;
const empty={closed:0,push:0,travel:0,glint:0,trail:0,burst:0};
export function silverFistBeat(stage:string,t:number,pull:number){
 if(stage!=='lotusMoonRescue'||!Number.isFinite(t+pull)||t<1.66||t>2.40||pull<.10)return empty;
 const closed=s(t,1.793,1.953)*(1-s(t,2.145,2.323));
 const push=s(t,1.957,2.016)*(1-s(t,2.107,2.271));
 const travel=s(t,2.018,cut);
 const glint=s(t,1.989,2.014)*(1-s(t,2.067,2.137));
 const trail=s(t,1.698,1.868)*(1-s(t,cut-.006,cut+.102));
 const burst=s(t,cut,cut+.046)*(1-s(t,cut+.069,cut+.171));
 return {closed,push,travel,glint,trail,burst};
}
export type SilverFistBeat=ReturnType<typeof silverFistBeat>;

/** The same silver hand that closed around the old net curls into a fist.
 * Preserve the wrist base, palm and conversion data for the other hand. */
export function equipSilverFist(mesh:T.Mesh<T.BufferGeometry>){
 const g=mesh.geometry,pos=g.getAttribute('position');
 const curl=new T.Float32BufferAttribute(new Float32Array(pos.count*3),3);
 for(let i=0;i<pos.count;i++){
  const x=pos.getX(i),y=pos.getY(i),z=pos.getZ(i);
  const fingers=s(z,.093,.362)*s(-y,.086,.874);
  const thumb=s(-x,.497,.758)*s(-y,.087,.577)*(1-s(z,-.122,.22));
  curl.setXYZ(i,x*(1-.23*fingers)+.221*thumb,
   y+.614*fingers+.31*thumb,z-.313*fingers+.19*thumb);
 }
 const target=new T.BufferGeometry();target.setAttribute('position',curl);target.setIndex(g.index);
 target.computeVertexNormals();
 g.morphAttributes.position=[curl];g.morphAttributes.normal=[target.getAttribute('normal')];
 target.dispose();
 mesh.updateMorphTargets();mesh.morphTargetInfluences![0]=0;
 g.computeBoundingSphere();
 if(g.boundingSphere)g.boundingSphere.radius+=.12;
}

export function silverFistPose(hand:T.Mesh,towards:T.Vector3,beat:SilverFistBeat){
 const morph=hand.morphTargetInfluences;
 if(morph)morph[0]=beat.closed;
 if(beat.push>.001&&finite(towards)&&towards.lengthSq()>.5)
  hand.position.addScaledVector(towards,.151*beat.push);
}
export type SilverFistProof=Readonly<{fist:boolean;light:boolean;contact:boolean;yellow:boolean;cutOff:boolean;
 gap:number;screenGap:number;lightPoint:T.Vector3;bodyPoint:T.Vector3}>;
const white=0xdff1ff,blue=0xa6bceb,yellow=0xe7b94c;

/** Show the light forming close to the fleeing shoulder; the source books
 * describe a separated blow, not a beam joining the fist and the victim.
 * This is a fictional injury cue. It cannot change input, pose root,
 * health, inventory, target, or replay state. */
export class HuanglongSilverFistCue {
 private readonly axis=V();
 private readonly across=V();
 private readonly glint=V();
 private readonly projected=V();
 private readonly screenBody=V();
 private readonly p=V();
 private readonly b=V();
 private readonly body=V();
 readonly proof={fist:false,light:false,contact:false,yellow:false,cutOff:false,gap:Infinity,
  lightPoint:V(),bodyPoint:V(),screenGap:0};
 hide(){
  this.proof.fist=this.proof.light=this.proof.contact=this.proof.yellow=this.proof.cutOff=false;
  this.proof.gap=Infinity;this.proof.screenGap=0;
 }
 draw(beat:SilverFistBeat,t:number,grip:T.Mesh,body:T.Vector3,camera:T.Camera,fx:Glyphs,reduced:boolean):SilverFistProof{
  this.hide();
  if(!(beat.closed||beat.glint||beat.trail||beat.burst)||!finite(body)||!finite(grip.position)||!grip.visible)return this.proof;
  this.body.copy(body);
  this.axis.subVectors(body,grip.position).setY(0).normalize();
  this.across.crossVectors(this.axis,UP).normalize();
  if(this.axis.lengthSq()<.5)return this.proof;
  const at=(point:T.Vector3)=>{
   this.projected.copy(point).project(camera);
   return finite(this.projected)&&Math.abs(this.projected.x)<.973&&Math.abs(this.projected.y)<.946&&Math.abs(this.projected.z)<1;
  };
  const remaining=1-beat.travel;
  // The blow originates autonomously beside the escape path. Keep its
  // early position on the far shoulder's side, not over the actor's
  // torso, so the forward closure is visible from the fixed story camera.
  this.glint.copy(body).addScaledVector(this.axis,-(.935*remaining+.013))
   .addScaledVector(this.across,.685*remaining).addScaledVector(UP,.173*remaining);
  const gap=this.glint.distanceTo(body);
  const strength=beat.trail;
  // Short, wavering gold tails stay beside the existing retreating body.
  // At the impact they split and drain away without moving that body.
  const cardinal=reduced?4:8, scatter=s(t,cut,cut+.115);
  if(strength>.014)for(let i=0;i<cardinal;i++){
   const theta=i*2.39996,level=-.35+.113*i;
   const edge=i%2?1:-1;
   this.p.copy(body).addScaledVector(this.across,edge*(.25+.028*(i%3)+.33*scatter))
    .addScaledVector(UP,level+.25*scatter*Math.sin(theta)).addScaledVector(this.axis,-.04);
   this.b.copy(this.p).addScaledVector(this.axis,-(.47+.107*(i%3))*strength)
    .addScaledVector(this.across,edge*(.18*strength+.18*scatter)).addScaledVector(UP,.14*strength);
   fx.ray(this.p,this.b,(i%3===0?.047:.031)*strength,i%2?yellow:0xffdea0);
   if(i<4)fx.point(this.p,.044*strength,0xffd888,1.64,.35,'glow');
  }
  if(beat.glint>.016){
   const r=(.116+.076*beat.travel)*beat.glint;
   fx.point(this.glint,r*.56,white,1.22,.01);fx.point(this.glint,r*1.36,white,1.08,.13,'glow');
   fx.point(this.glint,r*1.72,blue,1.13,.13,'glow');
  }
  if(beat.burst>.012){
   const a=beat.burst;
   fx.ring(body,this.axis,.13+.32*(1-a),white,.55*a);fx.point(body,.22*a,white,1.44,.1,'glow');
   for(let i=0;i<(reduced?4:7);i++){
    const theta=i*2.39996;
    this.p.copy(body).addScaledVector(this.across,Math.cos(theta)*(.19+.14*scatter))
     .addScaledVector(UP,Math.sin(theta)*(.17+.13*scatter));
    fx.ray(body,this.p,.025*a,i%3?white:blue);
   }
  }
  const out=this.proof;out.bodyPoint.copy(body);out.lightPoint.copy(this.glint);out.gap=gap;
  out.fist=beat.closed>.93&&at(grip.position);
  out.light=beat.glint>.14&&at(this.glint);
  if(out.light){
   this.screenBody.copy(body).project(camera);
   out.screenGap=Math.hypot(this.projected.x-this.screenBody.x,this.projected.y-this.screenBody.y);
  }
  out.contact=(beat.glint>.22||beat.burst>.13)&&gap<.047&&at(body)&&at(this.glint);
  out.yellow=strength>.38&&at(body);
  out.cutOff=beat.burst>.13&&strength<.10&&at(body);
  return out;
 }
}
