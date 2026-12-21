import {Mesh,Quaternion,Vector3,type Object3D} from 'three';

export type CapturedWisp={position:Vector3;scale:Vector3;rotation:Quaternion};
type Stamp={stamp:number;stopped:boolean};
/** Snapshot the actual net fragment at the authored transition only.
 * No target, prior chapter tile, or default camera can manufacture a receipt. */
export function capturedWisp(source:Object3D|undefined,proof:Stamp|undefined,clock:number):CapturedWisp|undefined{
 if(!source?.visible||!proof?.stopped||!Number.isFinite(clock+proof.stamp)||clock<proof.stamp||clock-proof.stamp>=.081)return;
 const mesh=source.getObjectByName('被困元婴 · 暗影');
 if(!(mesh instanceof Mesh)||!mesh.visible)return;
 for(let child=mesh.parent;child&&child!==source;child=child.parent)if(!child.visible)return;
 const position=mesh.getWorldPosition(new Vector3());
 const scale=mesh.getWorldScale(new Vector3());
 const rotation=mesh.getWorldQuaternion(new Quaternion());
 if(!Number.isFinite(position.x+position.y+position.z+scale.x+scale.y+scale.z)||Math.min(scale.x,scale.y,scale.z)<=.005||
    Math.max(scale.x,scale.y,scale.z)>.4)return;
 return {position,scale,rotation};
}
