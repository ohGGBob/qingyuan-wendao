import * as T from 'three'
import {CharacterSculptor,defaultFace} from './character/CharacterSculptor'
import {HanCelLook} from './character/HanCelLook'
import {faceIds,faceRigs,faceLabels,type FaceId} from './character/FaceIdentity'
import {FaceCustomizerUI,type StudioFace,type StudioPortrait} from './character/FaceCustomizerUI'
import {PortraitStudioMotion,STUDIO_MOTIONS,STUDIO_HZ,STUDIO_LENGTH,type StudioMotion} from './character/PortraitStudioMotion'
import './portrait-studio.css'

const get=<E extends HTMLElement=HTMLElement>(query:string)=>document.querySelector<E>(query)!
const canvas=get<HTMLCanvasElement>('canvas')
const area=get('.stage')
const compare=get<HTMLButtonElement>('#compare')
const hairless=get<HTMLButtonElement>('#hairless')
const ref=get<HTMLSelectElement>('[name=reference]')
const frame=get<HTMLInputElement>('[name=frame]')
const play=get<HTMLButtonElement>('#play')
const shots=Array.from(document.querySelectorAll<HTMLButtonElement>('[data-view]'))
const preset=(_id: FaceId):StudioFace=>({jaw:0,browGap:0,tip:0,lips:0,...defaultFace,iris:0})
const center=new T.Vector3(0,1.625,.007)

// A private camera and actors, with no link to game persistence or inventory.
class Sitter {
  readonly world=new T.Scene()
  readonly actor=new CharacterSculptor()
  readonly motion=new PortraitStudioMotion(this.actor)
  readonly look=new HanCelLook(this.world,this.actor)
  private role?:FaceId
  constructor(){
    const {sky,sword,satchel,scabbard}=this.actor.parts
    for(const item of [sky,sword,satchel,scabbard])item.visible=false
    this.world.add(this.actor.root)
    const light=(color:number,power:number,x:number,y:number,z:number)=>{
      const l=new T.DirectionalLight(color,power)
      l.target.position.copy(center)
      l.position.set(x,y,z).normalize().multiplyScalar(2).add(center)
      this.world.add(l,l.target)
      return l
    }
    const key=light(0xffeedb,2.66,-1,Math.SQRT2,1)
    key.castShadow=true
    key.shadow.mapSize.set(1024,1024)
    key.shadow.bias=-.00011; key.shadow.normalBias=.001
    Object.assign(key.shadow.camera,{left:-.49,right:.49,top:.44,bottom:-.54,near:.7,far:3.5})
    key.shadow.camera.updateProjectionMatrix()
    light(0xadcaf4,.79,1,.28,.72)
    light(0xffe3bc,1.08,.44,.65,-1)
    this.world.add(new T.HemisphereLight(0xb6cddc,0x645b50,.23))
  }
  apply({role,params}:StudioPortrait){
    if(this.role!==role){
      this.actor.setCranialRig(faceRigs[role],false)
      this.actor.useRiverProfile(role==='han',false)
      this.role=role
    }
    this.actor.apply(params)
  }
  sample(mode:StudioMotion,index:number,bald:boolean){
    const p=this.actor.parts
    p.hair.visible=p.pony.visible=!bald
    return this.motion.sample(mode,index/STUDIO_HZ)
  }
}

// A shared linear HDR negative is exposed only once. The circle of confusion
// uses the capture depth, protecting eyelashes and hair silhouettes against
// bleed from the out-of-focus nape, garment and distant studio backdrop.
function darkroom(renderer:T.WebGLRenderer){
  const floating=renderer.extensions.has('EXT_color_buffer_float')
  const film=new T.WebGLRenderTarget(1,1,{
    type:floating?T.HalfFloatType:T.UnsignedByteType,
    depthTexture:new T.DepthTexture(1,1,T.UnsignedIntType),samples:renderer.capabilities.maxSamples>=4?4:0
  })
  const camera=new T.OrthographicCamera(-1,1,1,-1,0,1)
  const scene=new T.Scene()
  const uniforms={
    negative:{value:film.texture},depthMap:{value:film.depthTexture},
    px:{value:new T.Vector2()}, optics:{value:new T.Vector3()}
  }
  const pass=new T.ShaderMaterial({
    uniforms,depthTest:false,depthWrite:false,
    vertexShader:`
      varying vec2 coord;
      void main(){ coord=uv; gl_Position=vec4(position.xy,0.,1.); }`,
    fragmentShader:`
      varying vec2 coord;
      uniform sampler2D negative, depthMap;
      uniform vec2 px;
      uniform vec3 optics;
      float distanceAt(vec2 uv) {
        float d=texture2D(depthMap,uv).x;
        return optics.x*optics.y/(optics.y+d*(optics.x-optics.y));
      }
      vec3 paper(vec2 uv){
        vec2 p=(uv-vec2(.55,.59))*vec2(px.y/px.x,1.);
        float glow=exp(-4.8*dot(p,p));
        vec3 c=mix(vec3(.008,.013,.016),vec3(.056,.086,.094),glow);
        vec2 gold=p+vec2(.41,-.12);
        c+=vec3(.022,.012,.006)*exp(-11.*dot(gold,gold));
        return c;
      }
      void main(){
        float d=distanceAt(coord);
        vec4 c=texture2D(negative,coord);
        float radius=clamp((abs(d-optics.z)-.080)*12.,0.,3.4)*clamp(.0013/px.y,.5,1.8);
        if(radius>.12 && c.a>.001){
          float weights=1.;
          for(int i=0;i<12;i++){
            float f=float(i)+.5, angle=f*2.399963;
            vec2 uv=coord+vec2(cos(angle),sin(angle))*sqrt(f/12.)*radius*px;
            float w=1.-smoothstep(.012,.050,abs(distanceAt(uv)-d));
            c+=w*texture2D(negative,uv); weights+=w;
          }
          c/=weights;
        }
        gl_FragColor=vec4(c.rgb+(1.-c.a)*paper(coord),1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`
  })
  scene.add(new T.Mesh(new T.PlaneGeometry(2,2),pass))
  return (source:Sitter,lens:T.PerspectiveCamera,distance:number,x:number,w:number,h:number)=>{
    film.setSize(w,h)
    renderer.setScissorTest(false)
    renderer.setRenderTarget(film)
    source.look.sync(lens)
    renderer.render(source.world,lens)
    renderer.setRenderTarget(null)
    renderer.setViewport(x,0,w,h)
    renderer.setScissor(x,0,w,h)
    renderer.setScissorTest(true)
    uniforms.px.value.set(1/w,1/h)
    uniforms.optics.value.set(lens.near,lens.far,distance-.068)
    renderer.render(scene,camera)
  }
}

function start(){
  const renderer=new T.WebGLRenderer({canvas,alpha:false,antialias:false,powerPreference:'high-performance'})
  renderer.setClearColor(0,0)
  renderer.outputColorSpace=T.SRGBColorSpace
  renderer.toneMapping=T.ACESFilmicToneMapping;renderer.toneMappingExposure=1.06
  renderer.shadowMap.enabled=true;renderer.shadowMap.type=T.PCFSoftShadowMap
  const print=darkroom(renderer)
  const camera=new T.PerspectiveCamera(26,1,.05,5)
  const sitter=new Sitter()
  let twin:Sitter|undefined, pending:StudioPortrait|undefined, current:FaceId='han'
  let pair=false, bald=false, beforePair=false, dirty=true, time=0, angle=0, tilt=0, zoom=1, mode:StudioMotion='rest'
  let playing=!matchMedia('(prefers-reduced-motion: reduce)').matches
  const invalidate=()=>{dirty=true}
  const buttonState=(b:HTMLElement,on:boolean)=>b.setAttribute('aria-pressed',String(on))
  const refLabel=get('#secondary')
  for(const id of faceIds)ref.add(new Option(faceLabels[id],id))
  ref.value='yan'
  const reference=()=>{
    refLabel.hidden=!pair; area.classList.toggle('dual',pair)
    buttonState(compare,pair); buttonState(hairless,bald)
    if(pair){
      const role=ref.value as FaceId
      twin??=new Sitter()
      twin.apply({role,params:preset(role)})
    }
    invalidate()
  }
  const ui=new FaceCustomizerUI(get('#edit'),{labels:faceLabels,preset,revealHair:()=>{
    bald=false;buttonState(hairless,false);invalidate()
  },preview:portrait=>{
    current=portrait.role;pending=portrait
    get('#primary').textContent=(pair?'编辑　':'')+faceLabels[current]
    invalidate()
  }})
  ref.onchange=reference
  hairless.onclick=()=>{bald=!bald;buttonState(hairless,bald);invalidate()}
  compare.onclick=()=>{
    pair=!pair
    if(pair){beforePair=bald;bald=true;if(ref.value===current)ref.value=current==='han'?'yan':'han'}
    else bald=beforePair
    get('#primary').textContent=(pair?'编辑　':'')+faceLabels[current]
    reference()
  }
  const orient=(degrees:number)=>{
    angle=T.MathUtils.degToRad(degrees);tilt=0;zoom=1
    shots.forEach(b=>buttonState(b,Number(b.dataset.view)===degrees));invalidate()
  }
  shots.forEach(b=>b.onclick=()=>orient(Number(b.dataset.view)))
  const orbit=(dx:number,dy:number)=>{
    angle-=dx*.007;tilt=T.MathUtils.clamp(tilt+dy*.005,-.63,.63)
    shots.forEach(b=>buttonState(b,false));invalidate()
  }
  const magnify=(factor:number)=>{zoom=T.MathUtils.clamp(zoom*factor,.69,2.15);invalidate()}
  const contacts=new Map<number,T.Vector2>()
  canvas.onpointerdown=e=>{
    canvas.setPointerCapture(e.pointerId)
    contacts.set(e.pointerId,new T.Vector2(e.clientX,e.clientY))
  }
  canvas.onpointermove=e=>{
    const old=contacts.get(e.pointerId)
    if(!old)return
    const next=new T.Vector2(e.clientX,e.clientY)
    if(contacts.size===1)orbit(next.x-old.x,next.y-old.y)
    if(contacts.size===2){
      const other=[...contacts.values()].find(point=>point!==old)!
      if(old.distanceTo(other)>8)magnify(next.distanceTo(other)/old.distanceTo(other))
    }
    contacts.set(e.pointerId,next)
  }
  canvas.onlostpointercapture=canvas.onpointerup=canvas.onpointercancel=e=>{contacts.delete(e.pointerId)}
  canvas.ondblclick=()=>orient(0)
  canvas.addEventListener('wheel',e=>{e.preventDefault();magnify(Math.exp(-e.deltaY*.001))},{passive:false})
  canvas.onkeydown=e=>{
    switch(e.key){
      case 'ArrowRight':orbit(-16,0);break
      case 'ArrowLeft':orbit(16,0);break
      case 'ArrowUp':orbit(0,16);break
      case 'ArrowDown':orbit(0,-16);break
      case '=':case '+':magnify(1.09);break
      case '-':magnify(.92);break
      case 'Home':orient(0);break
      default:return
    }
    e.preventDefault()
  }
  const reels=STUDIO_MOTIONS.map(take=>{
    const button=document.createElement('button')
    button.textContent=take.label;button.dataset.action=take.name
    button.onclick=()=>{mode=take.name;time=0;syncControls()}
    get('#tapes').append(button)
    return button
  })
  const syncControls=()=>{
    reels.forEach(b=>buttonState(b,b.dataset.action===mode))
    play.setAttribute('aria-label',playing?'暂停':'播放')
    invalidate()
  }
  frame.max=String(STUDIO_LENGTH-1)
  play.onclick=()=>{playing=!playing;syncControls()}
  frame.oninput=()=>{playing=false;time=frame.valueAsNumber;syncControls()}
  const resize=()=>{
    // Bound HDR + multisample allocations on high-DPI / 4K displays.
    const pixels=Math.max(1,area.clientWidth*area.clientHeight)
    const ratio=Math.min(devicePixelRatio,1.75,Math.sqrt(3800000/pixels))
    const w=Math.max(2,2*Math.round(area.clientWidth*ratio/2)),h=Math.max(1,Math.round(area.clientHeight*ratio))
    renderer.setSize(w,h,false);invalidate()
  }
  new ResizeObserver(resize).observe(area)
  resize();orient(0);syncControls()
  let previous=performance.now(),lastIndex=-1
  const output=get('#frame')
  function render(now:number){
    const dt=Math.min(.12,(now-previous)*.001)
    previous=now
    if(playing&&!document.hidden)time=(time+dt*STUDIO_HZ)%STUDIO_LENGTH
    const index=Math.floor(time)
    if(dirty||lastIndex!==index){
      if(pending){sitter.apply(pending); pending=undefined}
      const w=canvas.width/(pair?2:1),h=canvas.height
      const scale=sitter.actor.root.scale.x
      const height=Math.max(bald?.38:.468,.306*h/w)/zoom
      const radius=height*.5/Math.tan(T.MathUtils.degToRad(camera.fov*.5))
      camera.aspect=w/h;camera.updateProjectionMatrix()
      const headroom=pair&&!bald&&area.clientHeight<380 ? .023 : 0
      const aim=new T.Vector3(0,((bald?1.616:1.622)+headroom)*scale,.012*scale)
      camera.position.setFromSphericalCoords(radius,Math.PI/2-tilt,angle).add(aim)
      camera.lookAt(aim)
      const target=sitter.sample(mode,index,bald)
      print(sitter,camera,radius,0,w,h)
      if(pair&&twin){
        twin.sample(mode,target.frame,bald)
        print(twin,camera,radius,w,w,h)
      }
      frame.value=String(index)
      frame.style.setProperty('--v',(index*100/(STUDIO_LENGTH-1))+'%')
      output.textContent=String(index).padStart(3,'0')+' / '+String(STUDIO_LENGTH-1)
      lastIndex=index;dirty=false
    }
    requestAnimationFrame(render)
  }
  requestAnimationFrame(render)
  addEventListener('pagehide',e=>{if(!e.persisted)ui.dispose()})
}

try {start()} catch (e) {
  const notice=get('#notice')
  notice.hidden=false;notice.textContent='影棚无法启动。请检查浏览器是否已启用 WebGL 2。'
  console.error(e)
}
