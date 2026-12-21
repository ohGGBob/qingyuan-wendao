export interface WorldPos {x:number;y:number;z:number}
/** Double-precision session coordinates. Only a local displacement goes to GPU attributes. */
export class FloatingOrigin {
 readonly origin:WorldPos={x:0,y:0,z:0};
 epoch=0;
 constructor(readonly threshold=512){}
 update(p:WorldPos){
  const {origin:o}=this;
  if(!Number.isFinite(p.x+p.y+p.z)||Math.hypot(p.x-o.x,p.y-o.y,p.z-o.z)<=this.threshold)return false;
  o.x=p.x;o.y=p.y;o.z=p.z;this.epoch++;return true;
 }
 local<T extends WorldPos>(p:WorldPos,out:T):T{
  out.x=p.x-this.origin.x;out.y=p.y-this.origin.y;out.z=p.z-this.origin.z;return out;
 }
 world<T extends WorldPos>(p:WorldPos,out:T):T{
  out.x=p.x+this.origin.x;out.y=p.y+this.origin.y;out.z=p.z+this.origin.z;return out;
 }
}
