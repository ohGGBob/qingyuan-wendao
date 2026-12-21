import {cupHand} from './HanHand'
import {realmCuts,type RealmCut} from './HanRealmWardrobe'
import {defaultStyle,editChannel,hanKit,stylings,type HanStyle} from './HanPortrait'
import type {LocalAvatarController} from './LocalAvatarController'
import {defaultFace,type FaceParams,type CharacterSculptor} from './CharacterSculptor'

const panels=['容貌','发饰','身形']
const sliders=[
  ['width','脸型宽窄'],['jaw','下颌方圆'],['chin','下巴尖圆'],['browGap','眉眼间距'],
  ['brow','眉峰角度'],['eyes','眼裂宽度'],['tilt','眼尾平挑'],['nose','鼻梁高度'],
  ['tip','鼻头圆润度'],['lips','唇厚'],['warm','肤色冷暖'],
  ['height','身高'],['shoulder','肩宽'],['build','体型比例']
] as const
const choices={iris:['墨黑','青玉','鎏金'],hair:['束云','道髻','披月'],robe:['青衫','玄衣','月白']}
const defaultKey='qingyuan.sculpt.v1'
const shapeCount=sliders.length-3
function readFace(storeKey:string|null,defaults:FaceParams){
  const d={...defaults}
  if(storeKey===null)return d
  try{
    const parsed=JSON.parse(localStorage.getItem(storeKey)??'{}')
    for(const [key] of sliders)if(Number.isFinite(parsed[key]))d[key]=Math.max(-1,Math.min(1,parsed[key]))
    for(const key of ['iris','hair','robe'] as const)if([0,1,2].includes(parsed[key]))d[key]=parsed[key]
    if(/^#[0-9a-f]{6}$/i.test(parsed.hairColor))d.hairColor=parsed.hairColor
  }catch{ /* Read-only browsing uses the in-memory profile. */ }
  return d
}
function readLook(storeKey:string|null,values:FaceParams):HanStyle{
  if(storeKey!==null)try{
    const choice=JSON.parse(localStorage.getItem(storeKey)??'{}')?.hanStyle
    if(stylings.includes(choice))return (choice==='part'||choice==='r35')&&!hanKit.hair?'r19':choice
  }catch{ /* a stale or private-mode storage record is not an install error */ }
  return defaultStyle(values)
}
const panelStyles=`
.qy-face{--sun:#e0c597;--jade:#acf2dd;position:fixed;z-index:99;right:max(3vw,env(safe-area-inset-right));top:50%;transform:translateY(-50%);width:clamp(294px,24vw,369px);max-height:94dvh;display:flex;flex-direction:column;box-sizing:border-box;color:#f1ecde;background:linear-gradient(150deg,#192e31f0,#0e1b24ed 66%,#1b3034ed);border:1px solid #e1c38472;box-shadow:inset 0 0 0 4px #12282b76,0 18px 60px #08191f43;backdrop-filter:blur(13px);padding:19px 22px;pointer-events:auto;font:15px/1.5 "Songti SC","SimSun",serif;letter-spacing:.07em;user-select:none}
.qy-face[hidden],.qy-face [hidden]{display:none!important}
.qy-face header,.qy-face nav,.qy-face footer,.qy-face .qy-row,.qy-face .qy-choices{display:flex;align-items:center;justify-content:space-between;gap:8px}
.qy-face header{padding:0 0 9px;color:var(--sun);font-size:21px;letter-spacing:.16em}
.qy-face button{background:none;cursor:pointer;border:1px solid transparent;line-height:1.3;font:inherit;color:inherit;letter-spacing:.08em;min-height:32px;white-space:nowrap;padding:3px 6px;flex:1;touch-action:manipulation}
.qy-face button:hover{background:#c5efd51c}
.qy-face header button{font-size:22px;flex:none;width:34px;padding:0}
.qy-face nav{border-bottom:1px solid #d7c38f37;margin-bottom:9px}
.qy-face nav [aria-pressed=true]{border-bottom-color:var(--sun);color:var(--sun)}
.qy-face .qy-tools{min-height:0;overflow-y:auto;overscroll-behavior:contain;scrollbar-width:thin;touch-action:pan-y;scrollbar-color:#b1c3b394 transparent}
.qy-face section{padding:0 3px 5px}
.qy-avatar p{font-size:13px;letter-spacing:.03em;margin:0 0 8px}
.qy-avatar-drop{border:1px dashed #afe4d7a6;background:#0e2b2d57;padding:10px 6px;display:grid;justify-items:center;margin:4px 0 8px;border-radius:4px}
.qy-avatar-drop.qy-avatar-hover{background:#315f60;border-color:#e8ffed}
.qy-avatar-drop button{min-height:44px;padding:4px 12px;letter-spacing:.02em;border:1px solid #9ccabb80}
.qy-avatar-drop small{color:#aad2c6!important;opacity:1!important;text-align:center}
.qy-avatar output[data-local-avatar-status]{display:block;min-height:2.3em;overflow-wrap:anywhere;font-size:13px;letter-spacing:.03em;color:#c5f1e3}
.qy-avatar button:disabled{opacity:.45;cursor:default}
.qy-avatar-enabled nav button{min-width:0;padding-inline:3px;font-size:13px;letter-spacing:.02em}

.qy-face label,.qy-face fieldset{display:block;margin:8px 0;border:none;padding:0;min-width:0}
.qy-face .qy-row{font-size:14px}
.qy-face .qy-row output{font:12px system-ui;color:var(--jade);font-variant-numeric:tabular-nums}
.qy-face input[type=range]{cursor:ew-resize;width:100%;height:17px;margin:2px 0 0;display:block;background:transparent;touch-action:none;appearance:none}
.qy-face input[type=range]::-webkit-slider-runnable-track{height:2px;background:linear-gradient(90deg,#e4ca91 0 var(--amount),#779fab66 var(--amount) 100%)}
.qy-face input[type=range]::-webkit-slider-thumb{appearance:none;width:11px;height:11px;transform:rotate(45deg);margin-top:-4.5px;background:#e6dec2;box-shadow:0 0 0 2px #22353a,0 0 0 3px #acc7bc85}
.qy-face input[type=range]::-moz-range-track{height:2px;background:#aec4bd9c}
.qy-face input[type=range]::-moz-range-thumb{width:11px;height:11px;transform:rotate(45deg);border-radius:0}
.qy-face input[type=color]{width:50%;height:31px;background:transparent;border:1px solid #a4b8b061;cursor:pointer}
.qy-face legend{font-size:14px;margin-bottom:5px}
.qy-face .qy-choices button,.qy-face footer button{border-color:#a4b8b061;font-size:14px}
.qy-face .qy-choices [aria-pressed=true]{color:var(--jade);background:#8cbdb119;border-color:#a6dace96}
.qy-face footer button:last-child{background:var(--sun);color:#13262c;border-color:var(--sun)}
.qy-face footer{margin-top:7px}
.qy-face small{display:block;margin-top:12px;color:#b6c9c7;font:12px/1.3 system-ui;text-align:center;letter-spacing:.04em}
.qy-face .qy-outfit button{min-height:44px;letter-spacing:.015em;padding:3px 2px;min-width:0}
.qy-face [data-robe]:disabled{opacity:.43;cursor:default}
.qy-face .qy-identity{margin:0 0 10px}
.qy-face .qy-identity .qy-choices{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:6px}
.qy-face .qy-identity button{min-height:44px;padding:4px;letter-spacing:.03em}
.qy-face .qy-identity span{display:block;color:#b6c9c7;font-size:12px;margin-top:6px;letter-spacing:.03em}
@media(max-width:670px) and (orientation:portrait){.qy-face{right:4vw;top:auto;transform:none;bottom:max(8px,env(safe-area-inset-bottom));width:92vw;max-height:42dvh;padding:11px 16px}.qy-face header{font-size:16px;padding:0}.qy-face small{margin-top:6px}}
@media(max-height:520px) and (orientation:landscape){.qy-face{padding:9px 14px;right:1.3vw;width:min(38vw,300px)}.qy-face header{font-size:16px;padding:0}.qy-face small{margin-top:5px}.qy-face button{min-height:27px;font-size:13px;padding:2px 3px}.qy-face nav{margin-bottom:0}}
`
export class FaceCustomization {
  private panel=document.createElement('aside')
  private current:FaceParams
  private readonly storeKey:string|null
  private readonly defaults:FaceParams
  private page=0
  private look:HanStyle
  private mixHair=false
  private tip:HTMLElement
  active=false
  fullBody=false
  constructor(readonly character:CharacterSculptor,private open:(active:boolean)=>void,overrides?:{storageKey?:string|null;defaults?:FaceParams;localAvatar?:LocalAvatarController}){
    this.storeKey=overrides?.storageKey===undefined?defaultKey:overrides.storageKey;
    this.defaults={...defaultFace,...overrides?.defaults};
    this.current=readFace(this.storeKey,this.defaults);
    this.look=readLook(this.storeKey,this.current)
    if(this.storeKey!==null)try{
      this.mixHair=JSON.parse(localStorage.getItem(this.storeKey)??'{}')?.mixHair===true
    }catch{ /* in-memory styling */ }
    const panel=this.panel
    panel.className='qy-face';panel.classList.toggle('qy-avatar-enabled',!!overrides?.localAvatar);panel.hidden=true;panel.setAttribute('aria-label','角色易容')
    const style=document.createElement('style');style.textContent=panelStyles;document.head.append(style)
    const buttons=(list:string[],key:string)=>list.map((word,i)=>`<button data-${key}="${i}" type="button">${word}</button>`).join('')
    const options=(key:keyof typeof choices,title:string)=>`<fieldset><legend>${title}</legend><div class="qy-choices">${buttons(choices[key],key)}</div></fieldset>`
    const rows=(begin:number,end:number)=>sliders.slice(begin,end).map(([key,label])=>
      `<label><span class="qy-row">${label}<output></output></span><input name="${key}" type="range" min="-1" max="1" step=".01" aria-label="${label}"></label>`).join('')
    const outfits=character.riverCoat?`<fieldset class="qy-outfit"><legend>衣式 · 仅本次试穿</legend>
      <div class="qy-choices">${Object.entries(realmCuts).map(([key,label])=>
        `<button type="button" data-outfit="${key}">${label}</button>`).join('')}</div></fieldset>`:''
    const cut=character.portrait?`<div class="qy-identity"><div class="qy-choices" aria-label="韩立外观">
      ${hanKit.hair?'<button type="button" data-han-cut="part">偏分长发</button><button type="button" data-han-cut="r35">旧偏分</button>':''}
      <button type="button" data-han-cut="r19">十九版</button>
      <button type="button" data-han-cut="custom">自由捏脸</button>
    </div><span>调整五官或瞳色会切回自由捏脸，原参数保留。</span></div>`:''
    panel.innerHTML=`<header><span>易容镜</span><button title="退出 · C" aria-label="关闭" data-do="close">×</button></header>
      <nav>${buttons(overrides?.localAvatar?[...panels,'本机模型']:panels,'page')}</nav><div class="qy-tools"><section>${cut}${rows(0,shapeCount)}${options('iris','瞳色')}</section>
      <section>${options('hair','发式')}<label class="qy-row">发色<input type="color" aria-label="发色" name="hairColor"></label>${options('robe','衣色')}</section>
      <section>${outfits}${rows(shapeCount,sliders.length)}${options('robe','衣色')}</section>
      ${overrides?.localAvatar?`<section class="qy-avatar" hidden>
        <p>使用你自己的全身人物模型。只记在这个浏览器，不上传。</p>
        <div role="group" class="qy-avatar-drop" data-local-avatar-drop>
          <button type="button" data-local-avatar-choose>选择 .glb / .vrm</button><small>也可拖到这里 · 贴图须内嵌</small>
        </div>
        <input type="file" data-local-avatar-file accept=".glb,.vrm,model/gltf-binary" hidden>
        <div class="qy-choices"><button type="button" data-local-avatar-turn>转向 180°</button><button type="button" data-local-avatar-restore>恢复默认</button></div>
        <output data-local-avatar-status role="status"></output>
      </section>`:''}</div>
      <footer><button data-do="random">随机</button><button data-do="reset">重置</button><button data-do="save">保存</button></footer>
      <small aria-live="polite"></small>`
    this.tip=panel.querySelector(':scope > small')!
    document.body.append(panel)
    const avatar=panel.querySelector<HTMLElement>('.qy-avatar');if(avatar)overrides?.localAvatar?.bind(avatar)
    panel.addEventListener('input',e=>{
      const item=e.target as HTMLInputElement
      if(item.type==='file')return
      if(editChannel(item.name))this.look='custom'
      if(item.type==='range')this.current[item.name as Exclude<keyof FaceParams,'hairColor'>]=item.valueAsNumber
      else if(item.type==='color'){
        if(this.character.portrait&&this.look!=='custom'&&!this.mixHair)this.current.hair=0
        this.mixHair=true;this.current.hairColor=item.value
      }
      this.paint()
    })
    panel.addEventListener('click',e=>{
      const button=(e.target as Element).closest('button')
      if(!button||button.closest('.qy-avatar'))return
      const d=button.dataset
      if(d.do==='close')return this.close()
      if(d.outfit&&Object.hasOwn(realmCuts,d.outfit))this.character.wearCut(d.outfit as RealmCut)
      if(d.do==='reset'||d.do==='random')this.character.wearCut('travel')
      if(d.do==='save'){
        if(this.storeKey===null){this.tip.textContent='试游外观仅本次有效，不改正式存档';return}
        const save=this.look!=='custom'&&this.mixHair?{...this.current,hanStyle:this.look,mixHair:true}:
          this.look===defaultStyle(this.current)?this.current:{...this.current,hanStyle:this.look}
        try{localStorage.setItem(this.storeKey,JSON.stringify(save));this.tip.textContent=this.character.travelStyle==='travel'?'已存入本机，下次自动载入':'已保存外观；试穿衣式仅本次有效'}
        catch{this.tip.textContent='浏览器未允许本地存储，外观仅本次有效'}
        return
      }
      if(d.do==='reset'){this.current={...this.defaults};this.look=defaultStyle(this.defaults);this.mixHair=false}
      if(d.hanCut&&stylings.includes(d.hanCut as HanStyle)){
        this.look=d.hanCut as HanStyle
        this.mixHair=false
      }
      if(d.iris!=null||d.do==='random')this.look='custom'
      if(d.hair!=null)this.mixHair=true
      if(d.do==='random'){
        for(const [key] of sliders)this.current[key]=(Math.round(Math.random()*164)-82)/100
        for(const k of ['hair','iris','robe'] as const)this.current[k]=Math.floor(Math.random()*3)
        this.current.hairColor=['#282029','#161b2e','#331a14','#dee0e0','#1d293c','#4c3646'][Math.floor(Math.random()*6)]
      }
      if(d.page!=null){this.page=Number(d.page);panel.querySelector('.qy-tools')!.scrollTop=0}
      for(const k of ['hair','iris','robe'] as const)if(d[k]!=null)this.current[k]=Number(d[k])
      this.paint()
    })
    this.paint()
  }
  private paint(){
    this.fullBody=this.page===2||this.page===3
    this.panel.querySelector<HTMLElement>('footer')!.hidden=this.page===3
    const shown=this.character.portrait&&this.look!=='custom'&&!this.mixHair?
      {...this.current,hair:0,hairColor:'#29211f'}:this.current
    if(this.character.portrait)this.character.portrait.wear(this.character,shown,this.look)
    else this.character.apply(this.current)
    if(this.active&&this.character.riverCoat){
      relaxMirrorPose(this.character)
      this.character.root.updateMatrixWorld(true)
    }
    this.panel.querySelectorAll('section').forEach((section,i)=>section.hidden=this.page!==i)
    const first=this.panel.querySelector<HTMLButtonElement>('[data-hair="0"]')!
    first.textContent=!this.character.portrait||this.look==='custom'?'束云':this.look==='r19'?'十九版':this.look==='r35'?'旧偏分':'偏分'
    this.panel.querySelectorAll('button').forEach(b=>{
      if(b.dataset.outfit)b.setAttribute('aria-pressed',String(this.character.travelStyle===b.dataset.outfit))
      if(b.dataset.robe!=null&&this.character.riverCoat)b.disabled=this.character.travelStyle!=='travel'
      if(b.dataset.hanCut)b.setAttribute('aria-pressed',String(this.look===b.dataset.hanCut))
      for(const k of ['hair','iris','robe','page'] as const)if(k in b.dataset)
        b.setAttribute('aria-pressed',String(Number(b.dataset[k])===(k==='page'?this.page:shown[k])))
    })
    this.panel.querySelectorAll<HTMLInputElement>('input').forEach(input=>{
      if(input.type==='file')return
      const value=shown[input.name as keyof FaceParams]
      input.value=String(value)
      if(typeof value==='number'){
        input.style.setProperty('--amount',50+value*50+'%')
        input.parentElement!.querySelector('output')!.textContent=(value>0?'+':'')+String(Math.round(value*100))
      }
    })
    this.tip.textContent=this.character.riverCoat&&this.character.travelStyle!=='travel'?
      '切回原衣可改衣色　·　C 返回':'拖动画面环视　·　C 返回'
  }
  toggle(){
    if(this.active)return this.close()
    this.active=true;this.panel.hidden=false;this.open(true)
    const {body,waist,chest,head,neck,sky,sword,legs,arms,pony}=this.character.parts
    body.position.set(0,.939,0);if(this.character.travelCoatStudy)neck.position.set(0,.517,0)
    for(const q of [body,waist,chest,head,neck,pony])q.rotation.set(0,0,0)
    for(const {leg,knee,foot,fan,s} of legs){
      leg.rotation.set(.12,0,.04*s);knee.rotation.set(-.24,0,0);foot.rotation.set(.12,0,0);fan.rotation.set(-.08,0,s*.12)
    }
    for(const {arm,elbow,hand,fingers,s} of arms){
      arm.rotation.set(-.23,0,s*.18);elbow.rotation.set(.41,0,0);hand.rotation.set(0,0,0);fingers.scale.set(1,1,1);cupHand(hand)
    }
    sword.visible=sky.visible=false
    this.character.root.updateMatrixWorld(true)
    this.paint()
  }
  close(){
    if(!this.active)return
    for(const {hand} of this.character.parts.arms)cupHand(hand)
    this.panel.hidden=true;this.active=false;this.open(false)
  }
}

// Wardrobe only. Keep the live animation and every joint length intact.
// Turn the pelvis slightly against the chest; the hand on the back foot
// settles forward of the pouch. Counter-rotate the neck so the selected
// face still looks straight into the original camera.
export function relaxMirrorPose(actor:CharacterSculptor){
  const {waist,chest,neck,legs,arms}=actor.parts
  waist.rotation.y=.045
  chest.rotation.set(.008,-.034,-.008)
  neck.quaternion.copy(chest.quaternion).invert()
  for(const {s,leg,knee,foot,fan} of legs){
    const step=s>0?.181:.044,spread=s*.036
    leg.rotation.set(step,0,spread)
    // Solve the shin angle at the existing sole plane. A guessed ankle
    // pitch planted the toe but lifted the opposite heel on a stagger.
    const up=Math.cos(step)*Math.cos(spread),forward=Math.sin(step)
    const rise=(actor.parts.body.position.y-.067+knee.position.y*up)/-foot.position.y
    knee.rotation.set(-Math.atan2(forward,up)-Math.acos(Math.min(1,rise/Math.hypot(up,forward))),0,0)
    foot.quaternion.copy(leg.quaternion).multiply(knee.quaternion).invert()
    foot.rotateY(-s*(s>0?.121:.174))
    fan.rotation.set(-.063-.034*s,0,s*.073)
  }
  // The shoulder slider moves the sleeve roots by up to 30 mm. Leave
  // room for the pouch at the narrow end without splaying wide wrists.
  const shoulder=actor.params.shoulder
  const ease=-shoulder*(shoulder<0?.138:.081)
  for(const {s,arm,elbow,hand,fingers} of arms){
    arm.rotation.set(s>0?-.136:-.094,-.065*s,s*((s>0?.104:.115)+ease))
    elbow.rotation.set(s>0?.327:.398,0,-s*(.076+ease*1.245))
    hand.rotation.set(-.033,.287*s,-.023*s)
    fingers.rotation.set(0,0,-s*(s>0?.30:.25))
    cupHand(hand,s>0?.011:-.047,s>0?.13:.071)
  }
}
