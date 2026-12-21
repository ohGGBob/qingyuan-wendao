import { DataTexture, LinearFilter, Object3D, Sprite, SpriteMaterial, SRGBColorSpace, Vector2, Vector3 } from 'three'
import type { Enemy } from './EnemyManager'

// A tiny set of hand-drawn numeral outlines. No platform font, Canvas or font
// download: the offscreen and mobile paths get exactly the same transparent stamp.
const outlines:Record<string,string[]>={
  '0':['6,1 9,2 10,5 9,12 7,16 4,17 1,15 1,10 2,5 4,2 6,1'],
  '1':['2,5 7,1 5,16','1,17 9,17'],
  '2':['1,5 3,2 6,1 9,2 10,5 9,8 6,11 1,16 1,17 9,17 10,15'],
  '3':['1,3 4,1 8,1 10,3 9,6 6,9 3,9','6,9 9,10 9,13 7,16 4,17 1,16'],
  '4':['8,1 1,12 10,12','8,3 6,17'],
  '5':['10,1 3,1 2,8 5,7 8,8 9,10 9,13 7,16 4,17 1,16'],
  '6':['10,2 7,1 4,3 2,7 1,12 2,15 4,17 7,16 9,13 9,10 7,8 4,8 2,10'],
  '7':['1,4 2,1 10,1 6,9 3,17'],
  '8':['5,9 2,7 2,4 4,2 7,1 9,2 10,4 9,7 5,9 2,11 1,14 2,16 5,17 8,16 9,13 8,11 5,9'],
  '9':['1,16 4,17 7,15 9,11 10,5 9,2 7,1 4,2 2,5 2,8 4,10 7,10 9,8'],
  '-':['2,9 9,9'],'.':['5,16 5,17'],'<':['8,4 2,9 7,14']
}
const w=192,h=40,sw=21,advance=17
const stamps=new Map<string,Float32Array>()
function glyph(char:string){
  let stamp=stamps.get(char)
  if(stamp)return stamp
  stamp=new Float32Array(sw*h).fill(30)
  for(const chain of outlines[char]??[]){
    const pts=chain.split(' ').map(s=>s.split(',').map(Number))
    for(let k=1;k<pts.length;k++){
      const ax=pts[k-1][0]*1.36+2,ay=pts[k-1][1]*1.52+5
      const dx=pts[k][0]*1.36+2-ax,dy=pts[k][1]*1.52+5-ay
      for(let y=0;y<h;y++)for(let x=0;x<sw;x++){
        const t=Math.max(0,Math.min(1,((x-ax)*dx+(y-ay)*dy)/(dx*dx+dy*dy)))
        const d=Math.hypot(x-ax-dx*t,y-ay-dy*t)
        if(d<stamp[y*sw+x])stamp[y*sw+x]=d
      }
    }
  }
  stamps.set(char,stamp)
  return stamp
}
type Slot={sprite:Sprite; texture:DataTexture; data:Uint8Array; at:number; raised:boolean; fromY:number; who:Enemy|null; text:string}
const sat=(n:number)=>Math.max(0,Math.min(1,n))
function paint(slot:Slot,amount:string,closed:boolean){
  if(slot.text===amount&&slot.raised===closed)return
  slot.text=amount;slot.raised=closed
  const out=slot.data;out.fill(0)
  const ink=closed?[255,233,167]:[230,248,220],edge=closed?[67,40,18]:[24,37,31]
  // A short taper of ink sits under the strokes. Without this, the valley's
  // pale sky and lit strands swallow the outline at the exact closing frame.
  // It is clipped to the stamp, rather than a rectangular, floating UI card.
  const half=((amount.length-1)*advance+sw)*.5+(closed?10:5)
  for(let y=1;y<h-1;y++)for(let x=Math.floor(w/2-half);x<=w/2+half;x++){
    const v=(y-20)*.061,dx=x-w/2-(y-20)*.085
    const d=Math.min((1-Math.abs(v))*13,half-Math.abs(dx)-Math.abs(v)**2.5*6)
    if(d<=0)continue
    const i=((h-1-y)*w+x)*4
    out[i]=closed?30:19;out[i+1]=closed?25:34;out[i+2]=closed?21:33;out[i+3]=Math.round(233*sat(d))
  }
  function put(x:number,y:number,d:number){
    const alpha=sat(3.0-d)
    if(!alpha||x<0||x>=w)return
    const i=((h-1-y)*w+x)*4,fill=sat(1.83-d)
    // Porter-Duff source over the tinted backing, so pale strokes do not
    // disappear into its alpha and their antialiased fringe remains intact.
    const oldA=out[i+3]/255,newA=alpha+oldA*(1-alpha)
    for(let c=0;c<3;c++)out[i+c]=Math.round(((edge[c]+(ink[c]-edge[c])*fill)*alpha+out[i+c]*oldA*(1-alpha))/newA)
    out[i+3]=Math.round(newA*255)
  }
  let start=Math.floor((w-((amount.length-1)*advance+sw))/2)
  for(const char of amount){
    const a=glyph(char)
    for(let y=0;y<h;y++)for(let x=0;x<sw;x++)put(start+x,y,a[y*sw+x])
    start+=advance
  }
  // A closing cut has a pair of tapered lozenges beside the number. Even
  // without colour or motion it is distinguishable from the two ordinary cuts.
  if(closed){
    const left=Math.floor((w-((amount.length-1)*advance+sw))/2)-5
    for(const cx of [left,w-left-1])for(let y=10;y<30;y++)for(let x=cx-4;x<=cx+4;x++)
      put(x,y,Math.abs(x-cx-(19-y)*.2)+.32*Math.abs(y-19))
  }
  slot.texture.needsUpdate=true
}

/** World-space receipt, not a target marker. Freeze the actual impact position:
 * never follow a target into cover, acquire a lock or participate in raycasts. */
export class FormationHitMarks{
  private readonly slots:Slot[]=[]
  private readonly viewport=new Vector2()
  constructor(private readonly parent:Object3D){}
  private create(){
    const data=new Uint8Array(w*h*4),texture=new DataTexture(data,w,h)
    texture.magFilter=texture.minFilter=LinearFilter;texture.colorSpace=SRGBColorSpace
    const sprite=new Sprite(new SpriteMaterial({map:texture,transparent:true,depthWrite:true,
      depthTest:true,sizeAttenuation:false,toneMapped:false,alphaTest:.12}))
    sprite.visible=false;sprite.renderOrder=12;sprite.frustumCulled=false;sprite.raycast=()=>{}
    const slot:Slot={sprite,data,texture,at:-Infinity,who:null,raised:false,fromY:0,text:''}
    // Constant CSS-pixel height on either phone or desktop; no world-sized
    // labels filling the screen when the third-person camera is close.
    sprite.onBeforeRender=(renderer,_scene,camera)=>{
      const vh=renderer.getSize(this.viewport).y,zoom=Math.abs(camera.projectionMatrix.elements[5])
      const sy=(slot.raised?27:22)*2/Math.max(1,vh*zoom)
      sprite.scale.set(sy*w/h,sy,1);sprite.updateMatrixWorld()
    }
    this.parent.add(sprite);this.slots.push(slot);return slot
  }
  settled(who:Enemy,at:Vector3,loss:number,close:boolean,time:number){
    if(!(loss>0)||!Number.isFinite(loss)||who.culledByRange)return
    // Nonlethal invisible actors are not witnesses; a real lethal contact can
    // legitimately hide its actor in EnemyManager before its receipt arrives.
    if(who.alive&&!who.model.visible)return
    let s=this.slots.find(x=>x.who===who)??this.slots.find(x=>!x.who)
    if(!s){if(this.slots.length>=4)return;s=this.create()}
    const text=loss<.05?'-<0.1':'-'+(Math.round(loss*10)/10)
    paint(s,text,close);s.at=time;s.who=who
    s.sprite.position.copy(at);s.fromY=at.y+1.18
    s.sprite.position.y=s.fromY;s.sprite.material.opacity=1;s.sprite.visible=true
    s.sprite.name=(close?'大庚合绞':'金丝触敌')+' · '+text
  }
  tick(time:number,reduced:boolean){
    for(const s of this.slots){
      if(!s.who)continue
      const age=time-s.at,life=s.raised?.84:.44
      if(age<0||age>=life||s.who.culledByRange){s.who=null;s.sprite.visible=false;continue}
      const t=age/life
      s.sprite.position.y=s.fromY+(reduced?0:.32*t*(2-t))
      s.sprite.material.opacity=1-sat((t-.50)/.50)
    }
  }
  clear(){for(const s of this.slots){s.who=null;s.sprite.visible=false}}
  dispose(){this.clear();for(const s of this.slots){s.sprite.removeFromParent();s.sprite.material.dispose();s.texture.dispose()}this.slots.length=0}
}
