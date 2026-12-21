import * as T from 'three';
import {sceneAirLens,type AirCamera} from './SceneAirLens';
import {EffectComposer} from 'three/addons/postprocessing/EffectComposer.js';
import {RenderPass} from 'three/addons/postprocessing/RenderPass.js';
import {UnrealBloomPass} from 'three/addons/postprocessing/UnrealBloomPass.js';
import {OutputPass} from 'three/addons/postprocessing/OutputPass.js';
import {ShaderPass} from 'three/addons/postprocessing/ShaderPass.js';
import {skyVert,skyFrag,rayVert,rayFrag,airVert,airFrag} from '../shaders/skyAndRays.glsl';
export const lightDirection=new T.Vector3(-.322,.254,-1).normalize();
export class Renderer{
  readonly renderer:T.WebGLRenderer;readonly scene=new T.Scene();
  private composer:EffectComposer;private readonly sun:T.DirectionalLight;
  private readonly scenePass:RenderPass;
  private sky:T.Mesh<T.SphereGeometry,T.ShaderMaterial>;private shafts:T.ShaderMaterial[]=[];
  private dpr=1;private w=0;private h=0;private adaptation=1;private avg=1/60;private timer=0;
  private pending=true;private lost=false;private right=new T.Vector3();private up=new T.Vector3();private center=new T.Vector3();
  private frames=0;
  private readonly air:ShaderPass;
  private readonly fill:T.HemisphereLight;
  private readonly daylight=new T.Color(0xffbf7b);
  private readonly moonlight=new T.Color(0xa9d5ff);
  private readonly skyDay=new T.Color(0xafcdfb);
  private readonly skyNight=new T.Color(0x84aedf);
  private readonly warmRock=new T.Color(0xae8067);
  private readonly coldRock=new T.Color(0x415879);
  private readonly rayNight={value:0};
  private compact=false;
  private urban=false;
  private readonly wardDirection=new T.Vector3(65,142,72).normalize();
  private readonly wardDayLight=new T.Color(0xffedd4);
  constructor(readonly canvas:HTMLCanvasElement,readonly camera:T.PerspectiveCamera){
    const r=this.renderer=new T.WebGLRenderer({canvas,antialias:true,alpha:false,powerPreference:'high-performance',stencil:false});
    r.toneMapping=T.ACESFilmicToneMapping;r.toneMappingExposure=1.08;r.outputColorSpace=T.SRGBColorSpace;
    r.shadowMap.enabled=true;r.shadowMap.type=T.PCFSoftShadowMap;
    r.setClearColor(0x263e55,1);
    this.scene.fog=new T.FogExp2(0xa4bac4,.00031);
    this.fill=new T.HemisphereLight(this.skyDay,this.warmRock,1.27);this.scene.add(this.fill);
    const l=this.sun=new T.DirectionalLight(this.daylight,3.6);
    l.castShadow=true;l.shadow.mapSize.set(2048,2048);l.shadow.bias=-.00023;l.shadow.normalBias=.028;
    l.shadow.camera.left=l.shadow.camera.bottom=-153;l.shadow.camera.right=l.shadow.camera.top=153;
    l.shadow.camera.near=1;l.shadow.camera.far=750;l.shadow.radius=2.5;l.shadow.camera.updateProjectionMatrix();
    this.scene.add(l,l.target);
    this.right.crossVectors(lightDirection,new T.Vector3(0,1,0)).normalize();this.up.crossVectors(this.right,lightDirection).normalize();
    this.sky=new T.Mesh(new T.SphereGeometry(4000,56,27),new T.ShaderMaterial({
      uniforms:{time:{value:0},sunDir:{value:lightDirection},night:{value:0}},vertexShader:skyVert,fragmentShader:skyFrag,
      depthWrite:false,side:T.BackSide,fog:false
    }));
    this.sky.renderOrder=-50;this.sky.frustumCulled=false;this.scene.add(this.sky);
    const g=new T.CylinderGeometry(1.1,1,1,20,1,true),quat=new T.Quaternion().setFromUnitVectors(new T.Vector3(0,1,0),lightDirection);
    for(let i=0;i<14;i++){
      const band=i<8?0:1, k=i<8?i:i-8;
      const mat=new T.ShaderMaterial({uniforms:{time:{value:0},seed:{value:i*8.2},night:this.rayNight},vertexShader:rayVert,fragmentShader:rayFrag,
        transparent:true,side:T.FrontSide,depthWrite:false,blending:T.AdditiveBlending,toneMapped:false});
      this.shafts.push(mat);const cone=new T.Mesh(g,mat);cone.position.set(band?100+k*18: -112+k*29,72+(i%3)*14,band?25-k*12:-470+(i%3)*44);
      cone.quaternion.copy(quat);cone.scale.set(6.5+(i%4)*3.1,172+(i%4)*29,7.8+(i%5)*2.5);
      // Thin, valley-scale sunlight streaks; the temple retains its main shafts.
      if(i>=9){
        const [x,y,z,r]=[[-163,34,657,1.44],[-166,36,655,1.07],[-111,32,623,2.42],[-20,50,587,2.16],[29,45,530,2.08]][i-9];
        cone.position.set(x,y,z);cone.scale.set(r,103,r);
      }
      cone.renderOrder=5;this.scene.add(cone);
    }
    this.composer=new EffectComposer(r);
    this.scenePass=new RenderPass(this.scene,this.camera);
    this.composer.addPass(this.scenePass);
    // RenderPass writes the first read target. The aerial and output passes
    // swap twice, so depth storage is needed only on this one attachment.
    const depth=new T.DepthTexture(1,1,T.UnsignedIntType);
    this.composer.readBuffer.depthTexture=depth;
    this.air=new ShaderPass(new T.ShaderMaterial({
      name:'Folded-valley perspective',depthTest:false,depthWrite:false,blending:T.NoBlending,
      uniforms:{tDiffuse:{value:null},sceneDepth:{value:depth},night:this.rayNight,
        unit:{value:new T.Vector2()},inversePV:{value:new T.Matrix4()},sunDir:{value:lightDirection},
        lens:{value:new T.Vector2(camera.near,camera.far)},survey:{value:0}},vertexShader:airVert,fragmentShader:airFrag
    }));
    this.composer.addPass(this.air);
    this.composer.addPass(new UnrealBloomPass(new T.Vector2(1,1),.48,.55,.85));
    this.composer.addPass(new OutputPass());
    window.addEventListener('resize',()=>this.pending=true,{passive:true});
    window.addEventListener('orientationchange',()=>this.pending=true,{passive:true});
    canvas.addEventListener('webglcontextlost',e=>{e.preventDefault();this.lost=true});
    canvas.addEventListener('webglcontextrestored',()=>{this.lost=false;this.pending=true});
    this.resize();
  }
  setWardLighting(){
    this.urban=true;
    this.scene.userData.wardKey=true;
    this.sky.visible=false;
    this.air.enabled=false;
    this.right.crossVectors(this.wardDirection,new T.Vector3(0,1,0)).normalize();
    this.up.crossVectors(this.right,this.wardDirection).normalize();
  }
  private resize(){
    const w=Math.max(1,innerWidth|0),h=Math.max(1,innerHeight|0);
    const dpr=Math.min(devicePixelRatio||1,1.55,Math.sqrt(2600000/(w*h)))*this.adaptation;
    this.dpr=dpr;this.w=w;this.h=h;this.pending=false;
    this.renderer.setDrawingBufferSize(w,h,dpr);
    this.composer.setSize(Math.max(1,Math.floor(w*dpr)),Math.max(1,Math.floor(h*dpr)));
    this.air.uniforms.unit.value.set(1/(w*dpr),1/(h*dpr));
    this.camera.aspect=w/h;this.camera.updateProjectionMatrix();
  }
  beforeSceneRender?:(view:T.PerspectiveCamera)=>void;
  /** A scene cut can override the view without taking on the remote survey look.
   * Keep the five-argument survey call and the ordinary camera's defaults intact. */
  render(dt:number,time:number,p:T.Vector3,night=0,viewOverride?:T.PerspectiveCamera,viewStyle:'scene'|'survey'=viewOverride?'survey':'scene'){
    const view=viewOverride??this.camera;
    const survey=viewStyle==='survey';
    if(this.lost)return;
    if(this.frames>35&&dt<.17){this.avg+=(dt-this.avg)*.06;this.timer+=dt;}
    if(this.timer>1.6){
      this.timer=0;const d=this.avg>.029?-.1:this.avg<.0155?.045:0;
      const value=T.MathUtils.clamp(this.adaptation+d,.60,1);
      if(value!==this.adaptation){this.adaptation=value;this.pending=true;}
    }
    if(this.pending)this.resize();
    const valley=!!this.scene.userData.canonScenery;
    const compact=this.urban||valley&&p.y<105;
    const radius=compact?64:153;
    if(compact!==this.compact){
      const lens=this.sun.shadow.camera;
      lens.left=lens.bottom=-radius;lens.right=lens.top=radius;lens.updateProjectionMatrix();
      this.sun.shadow.bias=compact?-.000069:-.00023;
      this.compact=compact;
    }
    const texel=radius*2/2048;
    this.center.copy(p);
    for(const axis of [this.right,this.up]){const a=p.dot(axis);this.center.addScaledVector(axis,Math.round(a/texel)*texel-a)}
    this.sun.target.position.copy(this.center);this.sun.position.copy(this.center).addScaledVector(this.urban?this.wardDirection:lightDirection,282);
    this.sky.position.copy(view.position);this.sky.material.uniforms.time.value=time;
    this.sky.material.uniforms.night.value=night;
    this.sun.intensity=this.urban?3.966-3.416*night:3.65-2.89*night;
    this.sun.color.lerpColors(this.urban?this.wardDayLight:this.daylight,this.moonlight,night);
    this.fill.intensity=1.27-.47*night;
    this.fill.color.lerpColors(this.skyDay,this.skyNight,night);
    this.fill.groundColor.lerpColors(this.warmRock,this.coldRock,night);
    this.rayNight.value=night;
    view.updateMatrixWorld();
    this.air.uniforms.lens.value.set(view.near,view.far);
    this.air.uniforms.survey.value=survey?1:0;
    this.air.uniforms.inversePV.value.extractRotation(view.matrixWorld).multiply(view.projectionMatrixInverse);
    this.scene.userData.canonScenery?.(time,night,view.position);
    this.renderer.toneMappingExposure=1.08-night*.19;
    for(const m of this.shafts)m.uniforms.time.value=time;
    this.beforeSceneRender?.(view);
    const fog=this.scene.fog instanceof T.FogExp2?this.scene.fog:null,density=fog?.density??0;
    this.scenePass.camera=view;
    if(survey&&fog)fog.density=.000075;
    const originalAir=this.air.material,lens=(view as AirCamera)[sceneAirLens];
    try{if(lens&&this.air.enabled)this.air.material=lens(originalAir,view);this.composer.render(dt);this.frames++;}
    finally{this.air.material=originalAir;this.air.fsQuad.material=originalAir;this.scenePass.camera=this.camera;if(fog)fog.density=density;}
  }
  /** Independent rehearsal viewpoint; never feeds the story scene's render passes. */
  renderIsolatedView(scene:T.Scene,camera:T.PerspectiveCamera){
    if(this.lost)return;
    if(this.pending)this.resize();
    const target=this.renderer.getRenderTarget(),auto=this.renderer.autoClear;
    try{this.renderer.setRenderTarget(null);this.renderer.autoClear=true;this.renderer.render(scene,camera);this.frames++}
    finally{this.renderer.autoClear=auto;this.renderer.setRenderTarget(target)}
  }
  quality(){return {frames:this.frames,pixelRatio:this.dpr,width:this.w,height:this.h,error:this.renderer.getContext().getError()};}
}
