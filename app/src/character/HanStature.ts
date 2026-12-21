import {Color,MathUtils,Quaternion,Vector3,type MeshStandardMaterial,type Object3D} from 'three'

const {smoothstep}=MathUtils
const bulb=(t:number,x:number,r:number)=>Math.exp(-(((t-x)/r)**2))

// Support the cloak over the rib cage and shoulder blades rather than
// increasing the actor scale. Collapse the lower rib envelope onto the
// existing waist seam, leaving the collar, legs and hip pivot in place.
export function travellingTorso(y:number,angle:number){
  const collar=1-smoothstep(y,.463,.535),sash=smoothstep(y,.028,.108)
  const ch=bulb(y,.338,.112),blade=bulb(y,.402,.077),tuck=bulb(y,.138,.092)
  const q=Math.cos(angle)
  const ribs=.019*ch*Math.max(0,q)**1.34
  const shoulders=.024*blade*Math.max(0,-q)**1.23
  const side=.011*bulb(y,.28,.098)*(1-q*q)
  return {width:collar*sash*(.015*ch+.022*blade-.016*tuck),
    depth:collar*sash*(ribs+shoulders+side-.014*tuck)}
}

const oldChest=new Quaternion(),invChest=new Quaternion(),neckSocket=new Vector3(0,.517,0)
// Only the rib cage and shoulders angle over a planted hip. Keep neck
// world orientation and socket point, and do not touch Footwork/physics.
export function balanceTravelCoat(chest:Object3D,neck:Object3D,strength:number){
  neck.position.copy(neckSocket)
  if(strength<.00001)return
  oldChest.copy(chest.quaternion)
  chest.rotation.x+=.035*strength
  chest.rotation.y-=.023*strength
  chest.rotation.z-=.022*strength
  invChest.copy(chest.quaternion).invert()
  neck.position.multiply(chest.scale).applyQuaternion(oldChest).applyQuaternion(invChest).divide(chest.scale)
  neck.quaternion.premultiply(oldChest).premultiply(invChest)
}

// Shoulder braid belongs to the same cloth surface (one depth, one shadow).
// Screen-space derivatives filter the threads instead of hard clipping
// narrow geometric rails where two nearly coplanar folds used to fight.
type BraidThreads={lining:Color,border:Color,gilt:Color}
export function weaveShoulderBraid(m:MeshStandardMaterial,river?:BraidThreads){
  const laid=m.onBeforeCompile.bind(m)
  const col=(hex:string)=>{
    const c=new Color(hex)
    return 'vec3('+[c.r,c.g,c.b].map(x=>x.toFixed(5)).join(',')+')'
  }
  const lining=river?'qyYokeLining':col('#2b505a')
  const jade=river?'qyYokeEdge':col('#5c8b84')
  const silk=river?'qyYokeGilt':col('#a29674')
  // A narrow turned-down gilt rim and a curled cloud. The two layers share
  // one depth and one draw; fwidth suppresses moiré at gameplay distance.
  const cloud=river?`
      float rimLine=1.-smoothstep(.017,.021+rw*.7,abs(rv-.065));
      float bow=.71-.33*sin(3.1415926*ru)+.072*cos(6.2831853*ru);
      float band=1.-smoothstep(.022,.026+rw*.63,abs(rv-bow));
      vec2 rain=vec2(1.6*(ru-.315),rv-.746);
      float q=atan(rain.y,rain.x+.00001);
      float curlR=.138+.019*q;
      float curl=(1.-smoothstep(.021,.024+rw*.76,abs(length(rain)-curlR)))
          *smoothstep(-3.14,-2.39,q)*(1.-smoothstep(2.58,3.12,q));
      // One smaller returning curl faces the larger cloud. Keep both on
      // the woven surface so the seam still foreshortens on a lifted arm.
      vec2 echo=vec2((ru-.737)*1.48,.684-rv);
      float turn=atan(echo.y,echo.x+.00001);
      float returnLine=1.-smoothstep(.012,.017+rw*.64,abs(length(echo)-(.111+.014*turn)));
      returnLine*=smoothstep(-3.12,-2.26,turn)*(1.-smoothstep(2.45,3.08,turn));
      float falloff=1.-smoothstep(.047,.123,max(fwidth(ru)*1.45,fwidth(rv)));
      curl=max(curl,returnLine*.86);
      diffuseColor.rgb=mix(diffuseColor.rgb,${silk},max(rimLine,max(curl,band))*falloff*.90);
      diffuseColor.rgb=mix(diffuseColor.rgb,${jade},(1.-smoothstep(.013,.015+rw*.65,abs(rv-bow+.064)))*falloff*.68);
    `:''

  m.name='肩片 · 青绢嵌边'
  m.onBeforeCompile=(shader,renderer)=>{
    laid(shader,renderer)
    if(river){
      shader.uniforms.qyYokeLining={value:river.lining}
      shader.uniforms.qyYokeEdge={value:river.border}
      shader.uniforms.qyYokeGilt={value:river.gilt}
      shader.fragmentShader='uniform vec3 qyYokeLining, qyYokeEdge, qyYokeGilt;\n'+shader.fragmentShader
    }
    shader.vertexShader='varying vec2 robeShoulderUv;\n'+shader.vertexShader.replace(
      '#include <begin_vertex>','#include <begin_vertex>\nrobeShoulderUv=uv;')
    shader.fragmentShader='varying vec2 robeShoulderUv;\n'+shader.fragmentShader.replace('#include <color_fragment>',`
      #include <color_fragment>
      float ru=robeShoulderUv.x, rv=robeShoulderUv.y;
      float rw=clamp(fwidth(rv),.004,.068);
      float hem=1.-smoothstep(.075-rw*.35,.107+rw*.55,rv);
      float endA=smoothstep(.042,.105,ru)*(1.-smoothstep(.706,.765,ru));
      float endB=smoothstep(.103,.167,ru)*(1.-smoothstep(.782,.833,ru));
      float endC=smoothstep(.386,.436,ru)*(1.-smoothstep(.853,.898,ru));
      float gs0=abs(rv-(.145+.147*ru+.049*sin(ru*3.141593)));
      float bs0=abs(rv-(.351+.278*ru-.111*sin(ru*3.141593)));
      float gs1=abs(rv-(.723-.204*sin(ru*3.141593)+.042*ru));
      float threadA=endA*(1.-smoothstep(.015,.016+rw*.7,gs0));
      float threadB=endB*(1.-smoothstep(.017,.019+rw*.7,bs0));
      float threadC=endC*(1.-smoothstep(.011,.012+rw*.7,gs1));
      float braidHi=max(threadA,threadC*.78);
      diffuseColor.rgb=mix(diffuseColor.rgb,${lining},hem*.64);
      diffuseColor.rgb=mix(diffuseColor.rgb,${jade},threadB*.56);
      diffuseColor.rgb=mix(diffuseColor.rgb,${silk},braidHi*${river?'.44':'.71'});
      ${cloud}
    `)
  }
  m.customProgramCacheKey=()=>river?'qy-shoulder-river-cloud-v2':'qy-shoulder-braid-uv-v1'
  return m
}
