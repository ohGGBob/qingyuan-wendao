import type {FaceParams} from './CharacterSculptor'
import {faceIds,type FaceId} from './FaceIdentity'

/** Editable geometry, separated from the renderer, inventory and story saves. */
export type StudioFace = FaceParams & { jaw:number; browGap:number; tip:number; lips:number }
export type StudioFaceId = FaceId
export type StudioPortrait = { role:StudioFaceId; params:StudioFace }
export type FaceStudioAdapter = {
  labels: Record<StudioFaceId,string>
  preset:(role:StudioFaceId)=>StudioFace
  preview:(portrait:StudioPortrait)=>void
  revealHair?:()=>void
}
export const portraitRoles = faceIds
const ranges=[
  ['骨相', [['width','面部宽度'],['jaw','下颌宽与方圆'],['chin','下巴尖度']]],
  ['眉目', [['browGap','眉眼间距'],['brow','眉峰角度'],['eyes','眼裂宽度'],['tilt','眼尾上挑']]],
  ['鼻唇与肤色', [['nose','鼻梁高度'],['tip','鼻头圆润度'],['lips','唇厚'],['warm','肤色冷暖']]]
] as const
const colors=['#2b2320','#347364','#b08343']
const options={iris:['墨黑','青玉','鎏金'],hair:['筑基散落木簪','结丹高束银冠','元婴长发玉冠'],robe:['青衫','玄衣','月白']}
const schema='qingyuan.portrait.v1'
const isRecord=(v:unknown):v is Record<string,unknown>=>typeof v==='object'&&v!==null&&!Array.isArray(v)

export function readPortrait(data:string,defaults:FaceStudioAdapter['preset']):StudioPortrait {
  if(data.length>16384)throw Error('这份文件过长，请只粘贴一份捏脸参数。')
  let record:unknown
  try { record=JSON.parse(data) } catch { throw Error('JSON 格式有误，请检查引号和逗号。') }
  if(!isRecord(record) || record.schema!==schema)throw Error('请使用本影棚导出的第 1 版 JSON。')
  const roleName=record.role
  const role=portraitRoles.find(id=>roleName===id)
  if(!role||!isRecord(record.params))throw Error('角色或参数缺失。')
  const result={...defaults(role)}
  for(const k of Object.keys(result) as (keyof StudioFace)[]){
    const value=record.params[k]
    if(k==='hairColor'){
      if(typeof value!=='string'||!/^#[0-9a-f]{6}$/i.test(value))throw Error('发色应为六位十六进制。')
      result[k]=value
    }else{
      const choice=k==='hair'||k==='iris'||k==='robe'
      if(typeof value!=='number'||!Number.isFinite(value)||(choice?(!Number.isInteger(value)||value<0||value>2):Math.abs(value)>1)){
        throw Error('参数 '+k+' 不在可用范围内。')
      }
      result[k]=value
    }
  }
  return {role,params:result}
}

/** Rendering is injected; live edits are never committed to the main game. */
export class FaceCustomizerUI {
  private current:StudioPortrait
  private controls:(()=>void)[]=[]
  private dialog=document.createElement('dialog')
  private events=new AbortController()
  private editor=document.createElement('textarea')
  private note=document.createElement('p')

  constructor(private readonly host:HTMLElement, private readonly adapter:FaceStudioAdapter) {
    this.current={role:'han',params:{...adapter.preset('han')}}
    const tools=document.createElement('div')
    tools.className='ps-tools'
    const label=document.createElement('label')
    label.textContent='人物预设'
    const select=document.createElement('select')
    select.name='preset'
    select.setAttribute('aria-label','人物预设')
    for(const role of portraitRoles)select.add(new Option(adapter.labels[role],role))
    label.append(select)
    tools.append(label)
    select.onchange=()=>this.choose(select.value as StudioFaceId)
    this.controls.push(()=>{select.value=this.current.role})
    const reset=this.button('恢复韩立基准预设',()=>this.choose('han'))
    reset.className='ps-reset'
    tools.append(reset)
    const scopes=document.createElement('div')
    scopes.className='ps-scopes'
    scopes.setAttribute('role','group');scopes.setAttribute('aria-label','编辑区域')
    const fields=document.createElement('div'), looks=document.createElement('div')
    fields.className=looks.className='ps-fields'
    const activate=(which:number)=>{
      fields.hidden=which===1;looks.hidden=which===0
      face.setAttribute('aria-pressed',String(which===0));wear.setAttribute('aria-pressed',String(which===1))
    }
    const face=this.button('骨相与五官',()=>activate(0))
    const wear=this.button('发冠与服色',()=>activate(1))
    scopes.append(face,wear); activate(0)
    for(const [title,sliders] of ranges) {
      const group=this.group(title)
      for(const [key,title] of sliders) {
        const row=document.createElement('label'), slider=document.createElement('input'), out=document.createElement('output')
        row.className='ps-slider'
        slider.type='range'; slider.min='-1'; slider.max='1'; slider.step='.01'; slider.name=key
        slider.setAttribute('aria-label',title)
        slider.oninput=()=>{this.current.params[key]=slider.valueAsNumber; this.refresh()}
        this.controls.push(()=>{
          const v=this.current.params[key]
          slider.value=String(v)
          out.textContent=(v>0?'+':'')+v.toFixed(2)
          slider.style.setProperty('--v',(50+v*50)+'%')
        })
        row.append(title,slider,out)
        group.append(row)
      }
      fields.append(group)
    }
    const group=this.group('瞳色与服饰')
    for(const [key,title] of [['iris','瞳色'],['hair','发式'],['robe','道袍']] as const) {
      const row=document.createElement('div')
      row.className='ps-pick';row.dataset.choice=key
      row.setAttribute('role','group'); row.setAttribute('aria-label',title)
      row.append(title)
      options[key].forEach((name,index)=>{
        const button=this.button(name,()=>{this.current.params[key]=index; if(key==='hair')this.adapter.revealHair?.();this.refresh()})
        button.dataset.option=key
        if(key==='iris')button.style.setProperty('--pigment',colors[index])
        if(key==='robe')button.style.setProperty('--pigment',['#287267','#252831','#d7e4df'][index])
        if(key==='hair') {
          const mark=document.createElement('span')
          mark.textContent='0'+(index+1);mark.setAttribute('aria-hidden','true')
          button.prepend(mark)
        }
        this.controls.push(()=>button.setAttribute('aria-pressed',String(this.current.params[key]===index)))
        row.append(button)
      })
      group.append(row)
    }
    const color=document.createElement('input'), colorLabel=document.createElement('label')
    color.name='hairColor'; color.type='color'
    colorLabel.className='ps-color'
    colorLabel.append('发色',color)
    this.controls.push(()=>{color.value=this.current.params.hairColor})
    color.oninput=()=>{this.current.params.hairColor=color.value; this.adapter.revealHair?.(); this.refresh()}
    group.append(colorLabel)
    looks.append(group)
    const actions=document.createElement('div')
    actions.className='ps-actions'
    actions.append(this.button('粘贴 / 复制',()=>this.showEditor()),this.button('导出 JSON',()=>this.download()))
    this.configureEditor()
    host.replaceChildren(tools,scopes,fields,looks,actions,this.dialog)
    this.refresh()
  }
  get portrait():StudioPortrait {return {role:this.current.role,params:{...this.current.params}}}
  choose(role:StudioFaceId){
    this.current={role,params:{...this.adapter.preset(role)}}
    this.refresh()
  }
  private group(name:string){
    const section=document.createElement('fieldset'), legend=document.createElement('legend')
    legend.textContent=name; section.append(legend)
    return section
  }
  private button(label:string, action:()=>void) {
    const b=document.createElement('button')
    b.type='button'; b.textContent=label
    b.addEventListener('click',action,{signal:this.events.signal})
    return b
  }
  private refresh(){
    this.controls.forEach(sync=>sync())
    this.adapter.preview(this.portrait)
  }
  serialize(){return JSON.stringify({schema,...this.portrait},null,2)}
  private download(){
    const url=URL.createObjectURL(new Blob([this.serialize()],{type:'application/json'}))
    const anchor=document.createElement('a')
    anchor.href=url; anchor.download='qingyuan-'+this.current.role+'.json'
    anchor.click(); setTimeout(()=>URL.revokeObjectURL(url),5000)
  }
  private configureEditor(){
    const title=document.createElement('h2'), buttons=document.createElement('footer')
    title.textContent='调整参数'
    this.dialog.setAttribute('aria-label','调整参数')
    this.editor.setAttribute('aria-label','捏脸 JSON')
    this.editor.spellcheck=false; this.editor.maxLength=16385
    this.note.setAttribute('role','status')
    const copy=this.button('复制',async()=>{
      try { await navigator.clipboard.writeText(this.editor.value); this.note.textContent='已复制。' }
      catch { this.editor.select(); this.note.textContent='已选中，请按 Ctrl + C 复制。' }
    })
    buttons.append(this.button('取消',()=>this.dialog.close()),copy,this.button('应用',()=>{
      try{this.current=readPortrait(this.editor.value,this.adapter.preset)}
      catch(err){this.note.textContent=(err as Error).message; return}
      this.refresh(); this.dialog.close()
    }))
    this.dialog.append(title,this.editor,this.note,buttons)
  }
  private showEditor(){
    this.editor.value=this.serialize()
    this.note.textContent='粘贴一份影棚预设或复制当前数据。只影响本页。'
    this.dialog.showModal()
    this.editor.select()
  }
  dispose(){this.events.abort();this.dialog.close();this.host.replaceChildren()}
}
