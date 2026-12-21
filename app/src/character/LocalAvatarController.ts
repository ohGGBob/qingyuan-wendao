import {Mesh,type Object3D} from 'three'
import type {LocalAvatarRig} from './LocalAvatar'
import {makeSourcePose,type Rig} from './AvatarRetargetSource'

type Saved={file:Blob;name:string;turn:number}
const dbName='qingyuan-local-avatar-v1'
const key='protagonist'
function getDB(){
 return new Promise<IDBDatabase>((ok,no)=>{
  if(!globalThis.indexedDB){no(new Error('浏览器关闭了本机模型存储'));return}
  const r=indexedDB.open(dbName,1)
  r.onupgradeneeded=()=>r.result.createObjectStore('avatar')
  r.onsuccess=()=>ok(r.result);r.onerror=()=>no(r.error);r.onblocked=()=>no(new Error('换模存储正被另一个标签占用'))
 })
}
async function read():Promise<Saved|undefined>{
 const db=await getDB()
 try{return await new Promise<Saved|undefined>((ok,no)=>{
  const tx=db.transaction('avatar','readonly'),r=tx.objectStore('avatar').get(key)
  r.onsuccess=()=>ok(r.result as Saved|undefined);r.onerror=()=>no(r.error)
 })}finally{db.close()}
}
async function write(data:Saved|null){
 const db=await getDB()
 try{await new Promise<void>((ok,no)=>{
  const tx=db.transaction('avatar','readwrite'),store=tx.objectStore('avatar')
  tx.oncomplete=()=>ok();tx.onabort=()=>no(tx.error);tx.onerror=()=>no(tx.error)
  if(data)store.put(data,key);else store.delete(key)
 })}finally{db.close()}
}
const sel='[data-local-avatar-status]'
export class LocalAvatarController{
 private seq=0
 private native=new Map<Mesh,number>()
 private incoming:LocalAvatarRig|null=null
 private readonly sourceRest:ReturnType<typeof makeSourcePose>
 private record:Saved|null=null
 private panel:HTMLElement|null=null
 private state='还未导入本地模型。'
 private busy=false
 private lastPersist:Promise<void>=Promise.resolve()
 private readonly skip:Set<Object3D>
 private readonly garmentMounts:Object3D[]
 private readonly statusNotify?:(msg:string)=>void
 constructor(private readonly rig:Rig,statusNotify?:(msg:string)=>void){
  this.sourceRest=makeSourcePose(rig)
  this.skip=new Set([rig.sword,rig.sky])
  this.garmentMounts=[rig.waist,rig.chest,...rig.arms.flatMap(a=>[a.arm,a.elbow])]
  this.capture(rig.base)
  this.statusNotify=statusNotify
 }
 get active(){return !!this.incoming}
 get avatar(){return this.incoming}
 get fileName(){return this.record?.name??null}
 private capture(root:Object3D){
  const visit=(a:Object3D)=>{
   if(this.skip.has(a)||a===this.incoming?.mount)return
   if(a instanceof Mesh&&!this.native.has(a))this.native.set(a,a.layers.mask)
   for(const x of a.children)visit(x)
  }
  visit(root)
 }
 private repaint(text?:string){
  if(text!==undefined)this.state=text
  const panel=this.panel
  if(!panel)return
  panel.setAttribute('aria-busy',String(this.busy))
  panel.querySelector(sel)!.textContent=this.state
  const restored=panel.querySelector<HTMLButtonElement>('[data-local-avatar-restore]')!
  const turn=panel.querySelector<HTMLButtonElement>('[data-local-avatar-turn]')!
  turn.disabled=!this.active||this.busy
  // Keep this available during import so a slow/invalid file can be stopped.
  restored.disabled=!this.active&&!this.busy&&!this.record
 }
 bind(panel:HTMLElement){
  this.panel=panel
  const chooser=panel.querySelector<HTMLInputElement>('[data-local-avatar-file]')!,drop=panel.querySelector<HTMLElement>('[data-local-avatar-drop]')!
  panel.querySelector('[data-local-avatar-choose]')!.addEventListener('click',()=>chooser.click())
  chooser.addEventListener('change',()=>{
   const f=chooser.files?.[0];chooser.value=''
   if(f)void this.install({file:f,name:f.name,turn:0},true)
  })
  for(const event of ['dragenter','dragover'] as const)drop.addEventListener(event,e=>{
   if(!e.dataTransfer?.types.includes('Files'))return
   e.preventDefault();e.stopPropagation();e.dataTransfer.dropEffect='copy';drop.classList.add('qy-avatar-hover')
  })
  drop.addEventListener('dragleave',()=>drop.classList.remove('qy-avatar-hover'))
  drop.addEventListener('drop',e=>{
   e.preventDefault();e.stopPropagation();drop.classList.remove('qy-avatar-hover')
   const f=e.dataTransfer?.files?.[0]
   if(f)void this.install({file:f,name:f.name,turn:0},true)
  })
  panel.querySelector('[data-local-avatar-turn]')!.addEventListener('click',()=>void this.reverse())
  panel.querySelector('[data-local-avatar-restore]')!.addEventListener('click',()=>void this.clear())
  window.addEventListener('qingyuan-native-avatar',(event)=>{
   const {path,name}=(event as CustomEvent).detail??{}
   if(location.hostname!=='play.qingyuan.invalid'||typeof path!=='string'||!/^\/__local_avatar\/[a-f0-9-]{36}$/.test(path)||typeof name!=='string')return
   const id=++this.seq;this.busy=true;this.repaint('正在读取系统选中的本机文件…')
   void fetch(path,{cache:'no-store',credentials:'same-origin'}).then(async r=>{
    if(!r.ok)throw new Error('无法读取系统选中的文件')
    const file=await r.blob()
    if(id===this.seq)await this.install({file,name,turn:0},true)
   }).catch(()=>{if(id===this.seq){this.busy=false;this.repaint('文件未能从系统选择器读入，当前模型未变。')}})
  })
  window.addEventListener('qingyuan-native-avatar-error',(event)=>{
   if(location.hostname==='play.qingyuan.invalid'&&typeof (event as CustomEvent).detail==='string')this.repaint((event as CustomEvent).detail)
  })
  this.repaint()
 }
 async restore(){
  const n=this.seq
  try{
   const r=await read()
   if(r&&n===this.seq&&r.file instanceof Blob&&typeof r.name==='string')await this.install(r,false)
  }catch{ /* No saved model or no local access: leave the built-in model. */ }
 }
 private persist(record:Saved|null){
  const p=this.lastPersist.catch(()=>{}).then(()=>write(record))
  this.lastPersist=p
  return p
 }
 async install(r:Saved,save:boolean){
  if(!/\.(glb|vrm)$/i.test(r.name)||r.file.size===0||r.file.size>36*1024*1024){
   ++this.seq;this.busy=false
   this.repaint('请选择 36 MiB 以内、贴图内嵌的 .glb 或 .vrm。当前模型未变。');return false
  }
  const id=++this.seq
  this.busy=true;this.repaint('正在本机读取 '+r.name+'…')
  try{
   const {loadLocalAvatar}=await import('./LocalAvatar')
   const loaded=await loadLocalAvatar({name:r.name,size:r.file.size,arrayBuffer:()=>r.file.arrayBuffer()},this.rig,this.sourceRest,r.turn)
   if(id!==this.seq){loaded.dispose();return false}
   this.incoming?.dispose();this.incoming=loaded;this.record=r
   this.rig.base.add(loaded.mount)
   this.refreshNative()
   this.busy=false
   const note=loaded.mode==='human'?'已挂接 '+loaded.boneCount+' 个身体关节':'未识别到完整人形骨架，只跟随移动，四肢不会跟动画'
   this.repaint('已使用 '+r.name+' · '+note)
   if(save){
    try{await this.persist(r)}
    catch{if(id===this.seq)this.repaint('已使用 '+r.name+' · '+note+'。无法记住文件，刷新后恢复默认。')}
   }
   return true
  }catch(e){
   if(id!==this.seq)return false
   this.busy=false
   const msg=e instanceof Error&&/[\u3400-\u9fff]/.test(e.message)?e.message:'模型解码失败。请导出含内嵌贴图的标准 GLB 或 VRM。'
   this.repaint(msg+' 当前模型未变。')
   if(!save)this.statusNotify?.('已保留原模型；上次选的文件无法加载。')
   return false
  }
 }
 async reverse(){
  if(!this.incoming||!this.record||this.busy)return
  const turn=this.incoming.facing===1?0:1;this.incoming.turn(turn)
  const r=this.record={...this.record,turn}
  try{await this.persist(r)}catch{}
 }
 async clear(){
  ++this.seq;this.busy=false;this.incoming?.dispose();this.incoming=null;this.record=null
  for(const [x,layers] of this.native)x.layers.mask=layers
  this.repaint('已恢复默认主角。没有修改剧情或存档。')
  try{await this.persist(null)}catch{this.repaint('已恢复默认主角，但浏览器不允许清除保存的模型。')}
 }
 refreshNative(){
  if(!this.incoming)return
  // Facial sliders can rebuild these three native draw subtrees. Keep rig
  // sockets, equipped blades and skill FX alive for game animation.
  this.capture(this.rig.face);this.capture(this.rig.hair);this.capture(this.rig.pony)
  // Outfit sections are sewn lazily, after the rig's initial scan. Only
  // claim the tagged native cloth on these six sockets, never arbitrary
  // props, particles or scene objects attached to them during a cut.
  for(const mount of this.garmentMounts)for(const child of mount.children){
   if(mount===this.rig.chest&&child.name==='曲襟 · 素里')this.capture(child)
   else if(child.userData.qyTailored&&child instanceof Mesh&&!this.native.has(child))this.native.set(child,child.layers.mask)
  }
  for(const [x] of this.native){
   if(x.parent)x.layers.mask=0
   else this.native.delete(x)
  }
 }
 advance(dt:number){this.incoming?.advance(dt);this.refreshNative()}
}
