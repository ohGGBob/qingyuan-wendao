import * as T from 'three'

/**
 * Six pieces of one drawing. Face is in the unposed head chart (metres,
 * +Y up, -Z toward the viewer); the two lens pieces are in iris radii.
 * Lids and brows follow their own deforming strips rather than the skull.
 * Rectangles are top-left source pixels, including neither gutter nor bleed.
 */
export const CEL_WARD_TILES = {
  face:      [16, 40, 640, 944],
  iris:      [676, 16, 336, 336],
  lights:    [676, 368, 336, 336],
  brow:      [676, 722, 336, 104],
  upperLid:  [676, 846, 336, 80],
  lowerLid:  [676, 944, 336, 68]
} as const
export type CelWardTile = keyof typeof CEL_WARD_TILES
export const CEL_WARD_SIZE = 1024
export const CEL_WARD_FACE_EXTENT = [.16, .236] as const
export const CEL_WARD_LENS_RADIUS = 1.13
type Sheet = HTMLCanvasElement | OffscreenCanvas
type Brush = CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D
type Paint = string | CanvasGradient
type Stops = readonly (readonly [number, string])[]
const tau = Math.PI * 2

/** offset.xy, repeat.zw for a bottom-left-origin WebGL UV. */
export function celWardTileUV(name:CelWardTile) {
  const [x,y,w,h] = CEL_WARD_TILES[name], n = CEL_WARD_SIZE
  return new T.Vector4(x/n, 1-(y+h)/n, w/n, h/n)
}

function stops<TGradient extends CanvasGradient>(gradient:TGradient, keys:Stops) {
  for (const [t,colour] of keys) gradient.addColorStop(t,colour)
  return gradient
}

function oval(c:Brush,x:number,y:number,rx:number,ry:number,colour:Paint,tilt=0) {
  c.fillStyle = colour
  c.beginPath()
  c.ellipse(x,y,rx,ry,tilt,0,tau)
  c.fill()
}

/** A soft hand-painted wash with no blend-mode dependence on the browser. */
function bloom(c:Brush,x:number,y:number,rx:number,ry:number,
               rgb:string,alpha:number,tilt=0) {
  c.save()
  c.translate(x,y)
  c.rotate(tilt)
  c.scale(rx,ry)
  const at = (a:number)=>'rgba('+rgb+','+a+')'
  const g = stops(c.createRadialGradient(0,0,.015,0,0,1),[
    [0,at(alpha)],[.42,at(alpha*.7)],[.78,at(alpha*.16)],[1,at(0)]
  ])
  c.fillStyle=g
  c.fillRect(-1,-1,2,2)
  c.restore()
}

function stroke(c:Brush,colour:Paint,width:number) {
  c.lineWidth=width
  c.lineCap='round'
  c.lineJoin='round'
  c.strokeStyle=colour
  c.stroke()
}

function face(c:Brush) {
  // The chart is centred on (336,512) in the atlas. Local coordinates below
  // are millimetres in tissue.xy: they don't slide as a jaw or nose is edited.
  const [, ,w,h]=CEL_WARD_TILES.face
  const base=stops(c.createLinearGradient(0,0,0,h),[
    [0,'#b89986'],[.29,'#c6a28a'],[.465,'#d6b296'],
    [.66,'#d7b198'],[.84,'#cdaa90'],[1,'#b99986']
  ])
  c.fillStyle=base
  c.fillRect(0,0,w,h)
  c.translate(w*.5,h*.5)
  c.scale(4,4)
  for (const side of [-1,1]){
    c.save()
    c.scale(side,1)
    // Under-bangs and umber above the lids. Do not paint a second eye:
    // the moving aperture must be free to blink and look sideways.
    bloom(c,52,-45,44,29,'140,106,99',.16,.12)
    bloom(c,72,12,25,69,'168,110,101',.15)
    // Soft orbital wash, not a second eyelash or a fixed dark socket.
    bloom(c,33,4,26,6.6,'124,107,103',.20,-.08)
    bloom(c,34,17,21,6,'170,131,113',.11,-.06)
    bloom(c,43,31,24,8.6,'222,178,146',.14,-.29)
    bloom(c,46,54,24,14,'129,109,106',.135,-.30)
    bloom(c,46,68,25,19,'150,122,109',.09,-.37)
    bloom(c,15,11,7,7,'211,103,90',.13)
    bloom(c,22,69,5,2.8,'159,115,103',.12)
    bloom(c,10,48.1,6,3.4,'213,117,93',.19,.53)
    c.restore()
  }
  // Nasal plane: a broken, warm accent, not bilateral black nostrils.
  bloom(c,-1,43.6,11.5,7.8,'216,148,111',.14)
  // Matte paper sheen, not a pinpoint "plastic" specular.
  bloom(c,-1.2,42.1,3.1,1.55,'228,194,163',.25,-.12)
  bloom(c,-.9,25.5,2.6,13.1,'224,190,158',.14,-.04)
  // A tiny joined plane, not two nostril marks. Registered to the tip.
  c.fillStyle='rgba(139,103,88,.48)'
  c.beginPath()
  c.moveTo(-3.9,49.5);c.lineTo(5.2,49.2);c.lineTo(.53,52.1);c.closePath();c.fill()
  // One quiet interrupted lip line plus a short reflected shadow.
  // The lip fold remains real 3D geometry when speaking.
  bloom(c,-.32,71.84,10.0,2.34,'216,165,143',.16)
  bloom(c,-.25,74.34,9.4,1.40,'137,108,96',.25)
  for(const side of [-1,1]){
    c.save();c.scale(side,1)
    c.beginPath();c.moveTo(.76,69.54)
    c.bezierCurveTo(5.1,69.14,13.4,69.47,21.38,69.12)
    const line=stops(c.createLinearGradient(0,0,22,0),[
      [0,'rgba(147,104,97,.69)'],[.51,'rgba(149,109,101,.67)'],
      [.82,'rgba(157,123,110,.57)'],[1,'rgba(163,131,116,.19)']
    ])
    stroke(c,line,.74);c.restore()
  }
}

function eye(c:Brush,reflection:boolean) {
  const r=CEL_WARD_TILES.iris[2]*.5
  c.translate(r,r)
  c.scale(r/CEL_WARD_LENS_RADIUS,-r/CEL_WARD_LENS_RADIUS)
  if(reflection){
    // Separate highlights let the corneal plane move less than the iris.
    bloom(c,-.37,.255,.18,.17,'205,221,231',.25)
    oval(c,-.37,.255,.109,.081,'#eee9d5',.48)
    oval(c,.413,-.392,.047,.038,'#ece2c7',-.23)
    return
  }
  const lacquer=stops(c.createLinearGradient(0,1,0,-1),[
    [0,'#171627'],[.33,'#372437'],[.55,'#694232'],
    [.73,'#a86d3d'],[.91,'#9d7348'],[1,'#422838']
  ])
  oval(c,0,0,1.01,1.01,'#241c2b')
  oval(c,0,0,.896,.919,lacquer)
  c.save()
  c.beginPath()
  c.arc(0,0,.874,0,tau)
  c.clip()
  bloom(c,.12,-.598,.83,.313,'187,150,101',.35)
  // Seeded brushlets, never flickering frame-to-frame or using a file.
  let seed=0xa1c76
  const random=()=>((seed=Math.imul(seed,1664525)+1013904223)>>>0)/4294967296
  for(let i=0;i<64;i++){
    const a=(i+random()*.37)*tau/64
    const length=.12+.35*random(),at=.47+random()*.16
    c.beginPath()
    c.moveTo(Math.cos(a)*at,Math.sin(a)*at)
    c.quadraticCurveTo(Math.cos(a+.052)*.71,Math.sin(a+.052)*.71,
      Math.cos(a+.019)*(at+length),Math.sin(a+.019)*(at+length))
    stroke(c,i%3?'rgba(254,198,111,.162)':'rgba(88,37,40,.26)',.01+.031*random())
  }
  c.restore()
  // Two broken ribbons of reflected sky and gold curve around the pupil.
  c.beginPath();c.arc(.01,.06,.804,3.85,4.76)
  stroke(c,'rgba(255,212,124,.83)',.052)
  c.beginPath();c.arc(.01,.06,.808,4.85,5.29)
  stroke(c,'rgba(255,241,179,.78)',.033)
  oval(c,0,.04,.423,.529,'#251b27')
  oval(c,0,.11,.374,.455,'#161422')
  bloom(c,.005,.27,.81,.216,'89,116,169',.39,.082)
  oval(c,.234,-.694,.085,.023,'rgba(255,238,173,.66)',.17)
  oval(c,.537,-.419,.046,.042,'rgba(246,212,161,.74)')
}

function brow(c:Brush) {
  const colour=stops(c.createLinearGradient(0,0,333,5),[
    [0,'rgba(80,63,58,.17)'],[.18,'#493b3b'],[.59,'#332c31'],[1,'#2e2830']
  ])
  c.fillStyle=colour
  c.beginPath()
  c.moveTo(3,61)
  c.bezierCurveTo(49,40,120,35,188,34)
  c.bezierCurveTo(240,30,279,32,303,36)
  c.lineTo(333,43)
  c.quadraticCurveTo(289,38,226,48)
  c.bezierCurveTo(126,59,73,67,3,61)
  c.fill()
  for(let i=0;i<18;i++){
    const f=i/17
    c.beginPath()
    c.moveTo(12+192*f,64-8*f-11*f*f)
    c.quadraticCurveTo(24+213*f,49-16*f,39+220*f,41-13*f)
    stroke(c,'rgba(40,25,35,.58)',1.36+1.6*Math.sin(f*Math.PI))
  }
}

function eyelid(c:Brush,upper:boolean) {
  const [, ,w,h]=CEL_WARD_TILES[upper?'upperLid':'lowerLid']
  const paint=stops(c.createLinearGradient(0,0,w,0),upper?[
    [0,'#605055'],[.18,'#4a3837'],[.65,'#211f25'],[1,'#3b3135']
  ]:[
    [0,'#e48a78'],[.37,'#b16c5e'],[.84,'#854142'],[1,'#672b35']
  ])
  c.fillStyle=paint
  c.beginPath();c.moveTo(0,h*.83)
  c.quadraticCurveTo(w*.4,h*.35,w*.74,h*.12)
  c.lineTo(w,h*.04);c.lineTo(w*.95,h*.93)
  c.quadraticCurveTo(w*.28,h,0,h*.87)
  c.fill()
  if(upper){
    c.beginPath();c.moveTo(w*.56,h*.49);c.quadraticCurveTo(w*.8,h*.42,w*.99,h*.01)
    stroke(c,'#251722',h*.16)
  }
}

export interface CelWardFaceAtlas {
  readonly canvas:Sheet
  readonly texture:T.CanvasTexture
  dispose():void
}

/** No-graphics SSR and tests without a canvas keep their existing materials. */
export function createCelWardFaceAtlas(sheet?:Sheet):CelWardFaceAtlas|null {
  const canvas=sheet??(typeof document!=='undefined'&&document.createElement?
    document.createElement('canvas'):typeof OffscreenCanvas!=='undefined'?
      new OffscreenCanvas(CEL_WARD_SIZE,CEL_WARD_SIZE):null)
  if(!canvas||typeof canvas.getContext!=='function')return null
  canvas.width=canvas.height=CEL_WARD_SIZE
  const c=canvas.getContext('2d',{willReadFrequently:true}) as Brush|null
  if(!c)return null
  const tile=(name:CelWardTile,draw:(g:Brush)=>void)=>{
    const [x,y,w,h]=CEL_WARD_TILES[name]
    c.save();c.translate(x,y)
    c.beginPath();c.rect(0,0,w,h);c.clip()
    draw(c);c.restore()
  }
  tile('face',face)
  tile('iris',g=>eye(g,false))
  tile('lights',g=>eye(g,true))
  tile('brow',brow)
  tile('upperLid',g=>eyelid(g,true))
  tile('lowerLid',g=>eyelid(g,false))

  const texture=new T.CanvasTexture(canvas)
  texture.name='Cel Ward · pigment, lenses and brush strokes'
  texture.colorSpace=T.SRGBColorSpace
  texture.flipY=true
  texture.anisotropy=4
  texture.generateMipmaps=true
  texture.magFilter=T.LinearFilter
  texture.minFilter=T.LinearMipmapLinearFilter
  let live=true
  return {canvas,texture,dispose(){if(live){live=false;texture.dispose()}}}
}
