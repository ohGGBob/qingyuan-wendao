import {Vector3,type Camera} from 'three'

type WindPage={stage:string;page:number;clock:number};
export type SilverPoint={x:number;y:number};
export type SilverFrame={width:number;height:number;target:SilverPoint;dragon:SilverPoint;source:SilverPoint};
export const silverPage=(q:WindPage)=>q.stage==='wind'&&q.page===0;
const clamp=(n:number,min:number,max:number)=>Math.min(max,Math.max(min,n));
const busy=(a:readonly number[],held:boolean)=>held||a.some(n=>!Number.isFinite(n))||Math.hypot(...a)>.065;
const gap=(a:SilverPoint,b:SilverPoint)=>Math.hypot(a.x-b.x,a.y-b.y);
const displayRect=(p:SilverPoint,w:number,h:number)=>p.x>=.065*w&&p.x<=.935*w&&p.y>=.135*h&&p.y<=.77*h;
const radius=(w:number,h:number)=>clamp(.03*Math.min(w,h),11,18);

// One CSS-pixel aim gate for keyboard and touch. No selected-enemy list,
// retargeting, damage or ammo: this is Ma's shot at the person in the scene.
export class HuanglongSilverAim{
 readonly cursor:SilverPoint={x:0,y:0};
 private shot?:SilverFrame&{clock:number};
 private directed=false;
 private still=0;
 invalidate(){this.shot=undefined;this.directed=false;this.still=0}
 disturb(){this.still=0}
 observe(q:WindPage,s?:SilverFrame){
  if(!silverPage(q)||!Number.isFinite(q.clock)||!s||
   !Number.isFinite(s.width+s.height)||s.width<260||s.height<230||
   ![s.target,s.dragon,s.source].every(p=>displayRect(p,s.width,s.height))){this.invalidate();return}
  if(!this.shot||s.width!==this.shot.width||s.height!==this.shot.height){
   this.cursor.x=.43*s.width;this.cursor.y=.56*s.height;this.directed=false;this.still=0;
  }
  this.shot={...s,clock:q.clock};
 }
 shown(q:WindPage){
  const f=this.shot;
  return f&&silverPage(q)&&q.clock>=f.clock-1e-6&&q.clock-f.clock<.115?f:undefined;
 }
 get radius(){return this.shot?radius(this.shot.width,this.shot.height):0}
 private aligned(f:SilverFrame){return gap(this.cursor,f.target)<=this.radius&&gap(this.cursor,f.dragon)>this.radius+5}
 advance(q:WindPage,dt:number,a:readonly [number,number],held=false){
  const f=this.shown(q);if(!f||!(dt>0)||!Number.isFinite(dt)){this.still=0;return}
  const h=Math.min(dt,.08);
  if(busy(a,held)){
   this.still=0;
   if(!Number.isFinite(a[0]+a[1])||Math.hypot(...a)<=.065)return;
   const speed=clamp(.70*Math.min(f.width,f.height),185,470), diagonal=Math.max(1,Math.hypot(...a));
   this.cursor.x=clamp(this.cursor.x+a[0]*speed*h/diagonal,.065*f.width,.935*f.width);
   this.cursor.y=clamp(this.cursor.y-a[1]*speed*h/diagonal,.135*f.height,.77*f.height);
   this.directed=true;
  }else this.still=this.directed&&this.aligned(f)?Math.min(.26,this.still+h):0;
 }
 ready(q:WindPage,a:readonly [number,number]=[0,0],held=false){
  const f=this.shown(q);
  return !!f&&!busy(a,held)&&this.still>=.19&&this.directed&&this.aligned(f);
 }
 state(q:WindPage){
  const f=this.shown(q);
  return !f?'off':!this.directed||!this.aligned(f)?'aim':this.ready(q)?'ready':'settle';
 }
}

/** Project existing world transforms, never hard-code a screen-space hit
 * target. Failed/behind-camera/behind-HUD points do not reuse a stale mark. */
export function silverProjection(camera:Camera,width:number,height:number,
 source:Vector3,target:Vector3,dragon:Vector3):SilverFrame|undefined{
 camera.updateMatrixWorld();
 const p=new Vector3();
 const project=(v:Vector3)=>{
  p.copy(v).project(camera);
  if(!(Number.isFinite(p.x+p.y+p.z)&&p.z>-1&&p.z<1))return undefined;
  const screen={x:(.5+.5*p.x)*width,y:(.5-.5*p.y)*height};
  return displayRect(screen,width,height)?screen:undefined;
 };
 const a=project(source),b=project(target),c=project(dragon);
 if(a&&b&&c&&gap(b,c)>2*radius(width,height)+6)return {width,height,source:a,target:b,dragon:c};
}
