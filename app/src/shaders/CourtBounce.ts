import {Vector4, type Vector3, type Scene, type ShaderMaterial} from 'three'

/** A first-order light probe built from the same courtyard wicks as the stone's
 * light grid. No new Three lights, texture units or shadow passes. Releasing
 * one court cannot drop a replacement installed in the same scene. */
type Probe={wicks:readonly Vector4[],night:{value:number},origin:Vector3}
const gardens=new WeakMap<Scene,Probe>()
export function bindCourtBounce(scene:Scene,origin:Vector3,night:{value:number},wicks:readonly Vector4[]){
  const sample={origin,night,wicks}
  gardens.set(scene,sample)
  return ()=>{if(gardens.get(scene)===sample)gardens.delete(scene)}
}

/** Measure at portrait height on the actor root, not each independently
 * moving eyelid. Smooth finite support keeps transitions between lamps.
 * xyz = radiant moment in world space, w = strength. */
export function sampleCourtBounce(scene:Scene,x:number,y:number,z:number,out:Vector4){
  out.set(0,0,0,0)
  const probe=gardens.get(scene)
  if(!probe||probe.night.value<=0)return
  x-=probe.origin.x;y+=1.52-probe.origin.y;z-=probe.origin.z
  let energy=0
  for(const lamp of probe.wicks){
    const dx=lamp.x-x,dy=lamp.y-y,dz=lamp.z-z
    const d2=dx*dx+dy*dy+dz*dz
    const t=1-d2/(3.58*3.58)
    if(t<=0)continue
    const e=lamp.w*t*t/(.84+.18*d2)
    const slope=e/Math.sqrt(.05+d2)
    out.x+=dx*slope;out.y+=dy*slope;out.z+=dz*slope
    energy+=e
  }
  if(energy<1e-6)return
  out.multiplyScalar(1/energy)
  out.w=probe.night.value*(1-Math.exp(-energy*7.4))
}
export function receiveCourtBounce(m:ShaderMaterial){
  const value=new Vector4(0,0,0,0)
  m.uniforms.courtBounce={value}
  m.onBeforeRender=(_renderer,scene,_camera,_geometry,mesh)=>{
    if(!gardens.has(scene)){value.w=0;return}
    let root=mesh
    while(root.parent&&root.parent!==scene)root=root.parent
    const world=root.matrixWorld.elements
    sampleCourtBounce(scene,world[12],world[13],world[14],value)
  }
}
