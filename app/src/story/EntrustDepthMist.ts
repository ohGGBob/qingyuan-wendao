import * as T from 'three';
import {sceneAirLens,type AirCamera} from '../engine/SceneAirLens';
import {makeAirShade} from '../shaders/skyAndRays.glsl';
import {jadeVolumeGLSL} from '../world/HuanglongJadeReturn';
type Bank=T.Mesh<T.BufferGeometry,T.ShaderMaterial>;
// The array's original colour & extinction function is reused. Only integrate
// up to the nearest actually drawn surface, not behind the actor/props/ground.
const helpers=`#define night cutJadeNight\n${jadeVolumeGLSL}\n#undef night\nuniform vec3 cutEye;uniform vec3 cutForward;`;
const operation=`vec3 rr=normalize((inversePV*vec4(st*2.-1.,1.,1.)).xyz);\n    float limit=z/max(.001,dot(rr,cutForward));\n    vec4 mist=integrateJadeMist(cutEye,rr,limit);\n    // Thin the first few metres of this camera only. Short paths keep the
    // warm skin/ink colours; beyond 32 metres keep the authored jade exactly.
    // A smooth optical-depth transform (not a screen ellipse) remains sane
    // at edges shared by a wrist, knees and the rock behind them.
    float farMix=smoothstep(4.,32.,limit);
    float tauScale=mix(.16,1.,farMix);
    float closeAlpha=1.-pow(max(.000001,1.-clamp(mist.a,0.,1.)),tauScale);
    float luma=dot(mist.rgb,vec3(.2126,.7152,.0722));
    vec3 pale=luma*vec3(.90,1.01,1.035);
    vec3 fogTone=mix(pale,mist.rgb,.24+.76*farMix);
    lit=mix(lit,fogTone,mix(closeAlpha,mist.a,step(32.,limit)));`;
export class EntrustDepthMist{
 private banks:Bank[]=[];
 private cache=new Map<Bank,T.ShaderMaterial>();
 constructor(private readonly field:T.Group){}
 private shader(bank:Bank,base:T.ShaderMaterial,camera:T.PerspectiveCamera){
  let m=this.cache.get(bank);if(!m){
   const source=bank.material;
   m=new T.ShaderMaterial({name:'银月托付 · 地形深度截断碧雾',
    uniforms:{...source.uniforms,...base.uniforms,cutJadeNight:source.uniforms.night,cutEye:{value:new T.Vector3()},cutForward:{value:new T.Vector3()}},
    defines:{...source.defines},vertexShader:base.vertexShader,fragmentShader:makeAirShade(helpers,operation),
    depthTest:false,depthWrite:false,blending:T.NoBlending});this.cache.set(bank,m);
  }
  m.uniforms.cutEye.value.copy(camera.position);camera.getWorldDirection(m.uniforms.cutForward.value);return m;
 }
 draw(camera:AirCamera,paint:()=>void){
  if(!this.banks.length)this.field.traverse(o=>{if(o.userData.entrustFogBank===true)this.banks.push(o as Bank)});
  const bank=this.banks.find(b=>{for(let a:T.Object3D|null=b;a;a=a.parent)if(!a.visible)return false;return true});
  if(!bank){paint();return}
  const old=camera[sceneAirLens],visible=bank.visible;
  camera[sceneAirLens]=(base,view)=>this.shader(bank,base,view);bank.visible=false;
  try{paint()}finally{bank.visible=visible;if(old)camera[sceneAirLens]=old;else delete camera[sceneAirLens]}
 }
 dispose(){for(const m of this.cache.values())m.dispose();this.cache.clear();this.banks=[]}
}
