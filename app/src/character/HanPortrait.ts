import {Group,Mesh,MeshStandardMaterial,Vector2} from 'three'
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js'
import type {CharacterSculptor,FaceParams} from './CharacterSculptor'
import {installHeadLight} from './HanHeadLight'
import headUrl from './han19.glb?url'

// Each part can be reverted independently in a release rebuild. No URL or
// gameplay setting grants skills, resets an avatar, or migrates an old save.
const off=new Set<string>((import.meta.env.VITE_HAN_LEGACY??'').split(','))
export const hanKit={face:!off.has('face'),hair:!off.has('hair'),body:!off.has('body'),
  gait:!off.has('gait'),ride:!off.has('ride'),volley:!off.has('volley')}
export type HanStyle='part'|'r35'|'r19'|'custom'
type Morph={weights:number[],left?:number,right?:number,jaw?:number}
export const head19SHA='c00d00c603ec98f05c577d65874a99140b90fdfb225d6b9578fbeabb30f97b0c'
export const stylings=['part','r35','r19','custom'] as const
const neutral={jaw:0,browGap:0,tip:0,lips:0,width:0,chin:0,tilt:0,eyes:0,brow:0,nose:0,warm:0,iris:0}
export const editChannel=(key:string)=>Object.hasOwn(neutral,key)
export const defaultStyle=(p:FaceParams):HanStyle=>
  p.hair!==0||p.hairColor.toLowerCase()!=='#191e2d'||Object.keys(neutral).some(key=>p[key as keyof typeof neutral])
    ?'custom':hanKit.hair?'part':'r19'

/** The released face uses the same geometry and 19 lighting adapter for
 * all three haircuts. Keep the editable mesh attached to its own bone: restoration
 * must also work without networking or reloading the stage. */
export class HanPortrait{
  private morphs:Morph[]=[]
  private eyes:MeshStandardMaterial[]=[]
  private look=new Vector2()
  constructor(readonly model:Group){
    model.name='青元 · 十九'
    model.rotation.y=Math.PI;model.position.set(0,.008,.003)
    model.visible=false
    if(installHeadLight(model)!==10)throw Error('Unexpected head lights')
    model.traverse(o=>{
      if(!(o instanceof Mesh))return
      o.castShadow=true;o.receiveShadow=false
      const m=o.morphTargetDictionary,weights=o.morphTargetInfluences
      if(m&&weights)this.morphs.push({weights,left:m.BlinkLeft,right:m.BlinkRight,jaw:m.JawOpen})
      if(o.material instanceof MeshStandardMaterial&&o.material.name.startsWith('QY corneal shell ')){
        this.eyes.push(o.material)
        this.followGaze(o.material)
      }
    })
    if(this.morphs.length!==4||this.eyes.length!==2)throw Error('Unexpected eye or mouth morphs')
  }
  private followGaze(mat:MeshStandardMaterial){
    const previous=mat.onBeforeCompile,key=mat.customProgramCacheKey()
    const look=this.look
    // The iris is baked into the curved ocular surface. Slide the center
    // along its measured parabola; the support hidden under both lids stays
    // put. Rest gaze therefore uses the original surface, not a new eye card.
    mat.onBeforeCompile=function(shader,renderer){
      previous.call(this,shader,renderer)
      shader.uniforms.qyLook={value:look}
      shader.vertexShader='uniform vec2 qyLook;\n'+shader.vertexShader.replace('#include <begin_vertex>',`
        #include <begin_vertex>
        vec2 mm=position.xy*1000.;
        float ox=abs(mm.x)-31.5;
        float oy=mm.y+12.15;
        vec2 shift=qyLook*(1.-smoothstep(6.,13.4,abs(ox)));
        shift.y*=1.-smoothstep(1.5,5.2,abs(oy+1.7));
        float dx=sign(mm.x)*shift.x;
        float dz=-.192*dx-.0226*dx*(2.*ox+dx)-.023*shift.y*(2.*oy+shift.y);
        transformed+=vec3(shift,dz)*.001;`)
    }
    mat.customProgramCacheKey=()=>key+'|ocular-r19'
  }
  pose(left:number,right:number,jaw:number,gaze:Vector2,blue:number){
    for(const d of this.morphs){
      if(d.left!==undefined)d.weights[d.left]=left
      if(d.right!==undefined)d.weights[d.right]=right
      if(d.jaw!==undefined)d.weights[d.jaw]=jaw
    }
    this.look.set(-5.7*gaze.x,4.6*gaze.y)
    for(const eye of this.eyes)eye.emissive.setRGB(.019*blue,.175*blue,.367*blue)
  }
  wear(actor:CharacterSculptor,p:FaceParams,choice:HanStyle){
    const embedded=choice!=='custom',ref=embedded&&p.hair===0
    const silk=ref&&(choice==='part'||choice==='r35')&&hanKit.hair
    actor.referenceHairPreview=ref
    actor.referenceHairAtelier=actor.referenceHairSilk=silk
    actor.referenceHairSweep=silk&&choice==='part'
    const mat=actor.hairMat
    if(Boolean(mat.defines?.QY_REFERENCE_HAIR)!==ref){
      const defines={...mat.defines}
      if(ref)defines.QY_REFERENCE_HAIR=1
      else delete defines.QY_REFERENCE_HAIR
      mat.defines=defines;mat.needsUpdate=true
    }
    actor.parts.face.visible=!embedded;this.model.visible=embedded
    // Neutralize only the rendered preset. A user's own sliders and robe
    // stay available if they return to editing; no writes happen here.
    actor.apply(embedded?{...p,...neutral}:p)
  }
}
export async function equipHanHead(actor:CharacterSculptor){
  try{
    const response=await fetch(headUrl,{signal:AbortSignal.timeout(9000)})
    if(!response.ok)throw Error('Head asset missing')
    const data=await response.arrayBuffer()
    if(globalThis.crypto?.subtle){
      const hash=new Uint8Array(await crypto.subtle.digest('SHA-256',data))
      if(Array.from(hash,x=>x.toString(16).padStart(2,'0')).join('')!==head19SHA)
        throw Error('Head asset mismatch')
    }
    const gltf=await new GLTFLoader().parseAsync(data,'')
    actor.portrait=new HanPortrait(gltf.scene)
    actor.parts.head.add(actor.portrait.model)
    return true
  }catch{
    console.warn('头部资源未能载入，已保留原版捏脸。')
    return false
  }
}
