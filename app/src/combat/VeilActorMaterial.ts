import {Mesh,ShaderMaterial,type Material,type Object3D} from 'three'

type Slot={mesh:Mesh;original:Material|Material[];replacement:Material|Material[]}
const mask='  vec2 qyPixel=mod(floor(gl_FragCoord.xy),vec2(4.));\n'
 +'  float qyDither=fract((qyPixel.x+qyPixel.y*2.)*.25+qyPixel.y*.0625);\n'
 +'  if(qyDither>=qyFlightAlpha)discard;\n'
/** Put the mask at the start of main, so no conditional exit may bypass it.
 * With depth still written, nested face/coat geometry shares the same pixel
 * coverage instead of becoming an x-ray. Does not alter any scene material. */
function masked(src:string){
 if(src.includes('qyFlightAlpha'))return src
 return src.replace(/void\s+main\s*\(\s*(?:void\s*)?\)\s*\{/,m=>'uniform float qyFlightAlpha;\n'+m+'\n'+mask)
}
export class VeilActorMaterial {
 private readonly alpha={value:1}
 private slots:Slot[]=[]
 private sets=new Map<Material,Material>()
 private root:Object3D|null=null
 private acquire(mat:Material){
  let copy=this.sets.get(mat);if(copy)return copy
  copy=mat.clone()
  if(mat instanceof ShaderMaterial&&copy instanceof ShaderMaterial){
   copy.fragmentShader=masked(mat.fragmentShader)
   copy.uniforms={...mat.uniforms,qyFlightAlpha:this.alpha}
   copy.onBeforeCompile=(src,renderer)=>mat.onBeforeCompile.call(mat,src,renderer)
  }else{
   copy.onBeforeCompile=(src,renderer)=>{
    mat.onBeforeCompile.call(mat,src,renderer)
    src.uniforms.qyFlightAlpha=this.alpha
    src.fragmentShader=masked(src.fragmentShader)
   }
  }
  copy.customProgramCacheKey=()=>mat.customProgramCacheKey()+'|qy-actor-dither-v1'
  this.sets.set(mat,copy);return copy
 }
 update(root:Object3D,alpha:number){
  this.alpha.value=Math.min(1,Math.max(0,alpha))
  if(this.alpha.value>.997){if(this.root)this.revert();return}
  if(root!==this.root){this.revert();this.root=root}
  const known=new Set(this.slots.map(s=>s.mesh))
  root.traverse(o=>{
   if(!(o instanceof Mesh)||known.has(o)||!o.material||o.userData.qyVeilSkip)return
   const original=o.material as Material|Material[]
   const replacement=Array.isArray(original)?original.map(m=>this.acquire(m)):this.acquire(original)
   this.slots.push({mesh:o,original,replacement});o.material=replacement
  })
 }
 revert(){
  for(const {mesh,original,replacement} of this.slots)if(mesh.material===replacement)mesh.material=original
  for(const m of this.sets.values())m.dispose()
  this.slots=[];this.sets.clear();this.root=null
 }
}
