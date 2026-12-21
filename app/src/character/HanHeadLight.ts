import { Mesh, MeshStandardMaterial, Object3D, ShaderChunk } from 'three'

/**
 * Local GLB lighting shim. The install scope is the independent QY head only.
 * Retains standard Three PBR, shadow, fog, point light and postprocess paths.
 * Does not set any scene light, ambient color, renderer option or emissive floor.
 * Tested against three@0.169.0; fail closed on an unknown ShaderChunk shape.
 */
const source = ShaderChunk.lights_fragment_begin
const direct = 'getDirectionalLightInfo( directionalLight, directLight );'
const end = '#include <lights_fragment_end>'
const begin = '#include <lights_fragment_begin>'
// Also consumed as GLSL by the travelling hand skin. Keep the actual head
// material and its generated shader unchanged.
export const headKeyResponse = `
  // The outdoor renderer has one directional sun. Multi-key portrait
  // rigs have their own authored fill, which must stay byte-for-byte intact.
  #if NUM_DIR_LIGHTS == 1
  {
    // Identify a strong amber directional key or a low cyan moon by
    // its own irradiance; warm local lamps never run through this block.
    vec3 qyFlux = directLight.color;
    float qyWarm = smoothstep(2.05, 3.56, qyFlux.r)
                 * smoothstep(.42, .768, (qyFlux.r-qyFlux.b)/max(.0001,qyFlux.r));
    float qyCool = (1.0 - smoothstep(.815, 1.31, qyFlux.b))
                * smoothstep(.29, .565, (qyFlux.b-qyFlux.r)/max(.0001,qyFlux.b))
                * smoothstep(.14, .39, qyFlux.b);
    qyMoon = max(qyMoon, qyCool);
    directLight.color *= mix(vec3(1.), vec3(.676,.927,1.51), qyWarm);
    directLight.color *= vec3(1.)+vec3(.485,.286,.157)*qyCool;
  }
  #endif
`
const directional = source.replace(direct, direct+headKeyResponse)
export const headSkyResponse = `
  // Modulate the light already present in this fragment, never add a
  // constant output. On a local highlight retain the lamp's full contrast.
  float qyStrong = max(reflectedLight.directDiffuse.r,
                    max(reflectedLight.directDiffuse.g, reflectedLight.directDiffuse.b));
  float qyBounce = qyMoon * (1. - smoothstep(.121, .40, qyStrong));
  reflectedLight.indirectDiffuse *= vec3(1.) + vec3(.442,.268,.154)*qyBounce;
`
const marked = new WeakSet<MeshStandardMaterial>()
export function installHeadLight(root:Object3D):number {
  if(source.split(direct).length !== 2) throw new Error('Unexpected Three directional block')
  const mats = new Set<MeshStandardMaterial>()
  root.traverse(node=>{
    if(!(node instanceof Mesh))return
    for(const m of (Array.isArray(node.material)?node.material:[node.material])){
      if(!(m instanceof MeshStandardMaterial) || !/^QY /.test(m.name))continue
      mats.add(m)
      if(marked.has(m))continue
      const compile=m.onBeforeCompile
      const key=m.customProgramCacheKey()
      m.onBeforeCompile=function(shader,renderer){
        compile.call(this,shader,renderer)
        if(!shader.fragmentShader.includes(begin)||!shader.fragmentShader.includes(end)){
          throw new Error('Unexpected Three standard-lighting shader')
        }
        shader.fragmentShader=shader.fragmentShader
          .replace(begin,'float qyMoon = 0.;\n'+directional)
          .replace(end,end+'\n'+headSkyResponse)
      }
      m.customProgramCacheKey=()=>key+'|QY-head-only-v18b'
      m.needsUpdate=true
      marked.add(m)
    }
  })
  return mats.size
}
