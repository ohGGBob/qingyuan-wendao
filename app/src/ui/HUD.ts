import {WorldAtlas} from './WorldAtlas';
import {schools} from '../combat/CombatProfile';
import {daGeng} from '../combat/DaGengFormation';
import type {FirstArts} from '../story/FirstArts';
import {paintThunderTrace} from './ThunderTrace';
import {thunderCue} from './SharedThunderMeter';
import type {WingTrace} from '../combat/ThunderWings';
import type {CombatSystem} from '../combat/CombatSystem';
import type {PracticeCommand,PracticeControls} from '../combat/PracticeControl';
import {DistrictSurvey} from './DistrictSurvey';
import type {AtlasUI} from '../world/atlas/AtlasUI.js';
import type {JiayuanDock} from '../world/JiaYuanDock';
import type {WardInterior} from '../world/harbor/WardInterior';
import type {MoWard} from '../world/harbor/MoWard';
import {canonTrail} from '../world/CanonRegion';
import {atlasTrails} from '../world/OuterValleys';
import {WORLD_EDGE} from '../world/WorldBuilder';
import type { Player, MapMarker, Collider } from '../types';

interface TerrainSource {
  ground(x:number,z:number):number;
  terrain?(x:number,z:number):number;
  waterLevel?:number;
  readonly colliders?:readonly Collider[];
  readonly dock?:JiayuanDock;
  readonly ward?:MoWard;
  readonly inner?:WardInterior;
  surface?(x:number,z:number):'grass'|'stone'|'water';
}
interface LockInfo {
  name:string; health:number; maxHealth:number; posture:number; maxPosture?:number;
  kind:string; phase?:number; telegraph:number;
}
export interface HUDFrame {
  player:Player;
  yaw:number;
  cooldowns:{E:number;Q:number;F:number;R:number;G:number;V:number;B:number;K:number;U:number;Z?:number;Y?:number;T?:number;N?:number;L?:number;I?:number;P?:number;O?:number;X?:number};
  soulEquipped?:boolean;
  vesselEquipped?:boolean;
  coldReady?:number;
  beetlesOut?:boolean;
  puppetEnabled?:boolean;
  practiceControls?:PracticeControls;
  greenVialRound?:number;
  goldNetRound?:number;
  swordWard?:ReturnType<CombatSystem['wardReadout']>;
  windStep?:ReturnType<FirstArts['windReadout']>;
  fanHeld?:boolean;
  recallTrial?:boolean;
  armorActive?:boolean;
  secondSoulTrial?:boolean;
  disorderTrial?:boolean;
  lotusTrial?:boolean;
  magneticTrial?:boolean;
  fiveTrial?:boolean;
  silverTrial?:boolean;
  serpentTrial?:boolean;
  descentTrial?:boolean;
  northLightTrial?:boolean;fourMarkTrial?:boolean;pengTrial?:boolean;peacockTrial?:boolean;palmCatchTrial?:boolean;soulBellTrial?:boolean;yinCocoonTrial?:boolean;xingBeastTrial?:boolean;silverMoonTrial?:boolean;goldBroodTrial?:boolean;galeNineTrial?:boolean;voidEyeGhostTrial?:boolean;earthPrisonBrickTrial?:boolean;linkedPuppetTrial?:boolean;thoughtChainTrial?:boolean;goldBeetleTrioTrial?:boolean;darkBootsTrial?:boolean;phoenixRiftTrial?:boolean;wanlongWatchTrial?:boolean;refinedVajraTrial?:boolean;lightningRiteTrial?:boolean;ninePalaceTrial?:boolean;springLiTrial?:boolean;frostSwarmTrial?:boolean;qingpanTrial?:boolean;ternaryTrial?:boolean;goldBoyTrial?:boolean;malachiteTrial?:boolean;apeTrial?:boolean;projectionTrial?:boolean;taiyiTrial?:boolean;silverFlameTrial?:boolean;bloodTrial?:boolean;concealTrial?:boolean;transitTrial?:boolean;
  invertedTrial?:{f:string;x:string};boatTrial?:boolean;
  recastTrial?:boolean;
  pageTrial?:boolean;
  solarTrial?:boolean;
  sixTrial?:boolean;
  sixLayers?:number;
  jadeTrial?:boolean;
  jadeRemaining?:number;
  silverEnergy?:number;
  pinCharges?:number;
  voiceCharges?:number;
  wingCharges?:number;
  thunderBlink?:WingTrace;
  thunderCharges?:number|null;
  thunderRecovery?:import('../combat/ThunderGear').ThunderRecovery;
  markers:MapMarker[];
  prompt:string;
  promptKey?:Command|null;
  target: LockInfo | null;
  pursuing?:boolean;
  customizing:boolean;
}
// Transparent, scalable DOM instrumentation over the game canvas.
// No image, map, audio, SVG sprite or font requests: the plates are drawn here.
const bounded = (v: number, m = 1) => m > 0 && Number.isFinite(v) ? Math.max(0,Math.min(1,v/m)) : 0;
const tau = Math.PI * 2;
const svg = (size:number, contents:string) =>
  '<svg aria-hidden="true" viewBox="0 0 '+size+' '+size+'" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round">'+contents+'</svg>';

const seal=svg(44,
  '<path d="M22 1 39 11v22L22 43 5 33V11Z" fill="#152831" fill-opacity=".65" stroke="#f4d78f" stroke-width="1.1"/>'+
  '<path d="M12 16q1-10 10-10t10 10q0 6-4 9l6 5M10 30l6-5q-4-3-4-9Z"/>'+
  '<path d="M10 30l5-8 7 10 7-10 5 8M18 15h1m6 0h1m-7 6q3 2 6 0M18 10l-4 5m5-5q4 4 11 4"/>');

const stepArt = '<path d="M5 31L19 20 33 7 28 20 10 31Z" fill="currentColor" fill-opacity=".32"/>'+
  '<path d="M8 29Q5 17 23 9L18 16M24 25Q22 32 9 35M4 23Q4 16 12 13M29 23Q35 20 36 14M12 23L18 30M13 27 6 34" />';

const boltArt = '<path d="M25 2L8 22 18 21 14 38 33 15 22 17Z" stroke-width="1.65" fill="currentColor" fill-opacity=".44"/>'+
  '<path d="M11 9L8 8V15L4 17M30 29L34 30 33 24 37 20M29 8L31 11 37 10 34 13M7 30L4 28 10 26L9 24" stroke-width="1.5"/>';

const arrayArt = '<circle cx="20" cy="20" r="13.7" stroke-width=".7" opacity=".7"/>'+
  Array.from({length:12},(_,i)=>'<path transform="rotate('+(i*30)+' 20 20)" d="M20 2L21.2 6 20 12 18.8 6Z" stroke-width=".85" fill="currentColor" />').join('')+
  '<path d="M20 13L22.4 17.6 27 20 22.4 22.4 20 27 17.6 22.4 13 20 17.6 17.6Z" fill="currentColor"/>';

const vialArt = '<path d="M15 6Q20 7 25 6V9H23Q22 14 27 18T29 31Q27 36 20 36T11 31Q8 24 13 18T17 9H15Z" fill="currentColor" fill-opacity=".13"/>'+
  '<path d="M16 13Q19 15 24 13M17 10 22 10M24 15Q35 11 34 5Q25 7 24 15ZM15 17Q8 18 6 11Q13 10 15 17Z"/>'+
  '<path d="M20 18Q29 27 24 31T16 31Q11 27 20 18Z" fill="currentColor" fill-opacity=".57"/>';

const findArt = '<path d="M7 15L20 7 33 15V32H7ZM7 16L20 23 33 16M20 23V33M14 12L26 20V24"/>';
const eyeArt='<path d="M3 21Q12 10 20 10q8 0 17 11Q28 31 20 31T3 21Z"/><circle cx="20" cy="21" r="5.2" fill="currentColor" fill-opacity=".22"/><path d="M20 3v5m0 26v4" opacity=".65"/>';
const inwardArt='<path d="M3 12q9 .1 13 6m21-6q-9 .1-13 6m-21 9q9 0 13-5m21 5q-9 0-13-5M13 13l4 6-7 1m17-7-4 6 7 1M14 27l3-5-6-1m15 6-3-5 6-1"/><circle cx="20" cy="20" r="2.5" fill="currentColor"/>';
const rankArt='<path d="M11 31V20m18 11V17M5 20l6-6 6 6M22 17l7-8 7 8M8 33h24M19 9l3 2-3 2"/>';
const arts = [
  ['E','御剑',stepArt],['Q','神雷',boltArt],['F','剑阵',arrayArt],['R','聚灵',vialArt],['G','青元剑芒',stepArt],['Z','护体剑盾',arrayArt],['Y','剑影分光',stepArt],['T','风雷翅',boltArt],['N','匿身术',stepArt],['L','流沙术',arrayArt],['I','冰冻术',arrayArt],['P','传音符',findArt],['O','驱物术',arrayArt],['X','定神符',findArt],['V','大庚剑阵',arrayArt],['B','天眼术',findArt],['K','神识',findArt],['U','元婴灵压',arrayArt]
] as const;

function makeRune([key,caption,glyph]:(typeof arts)[number]) {
  return '<button type="button" class="ink-rune" data-rune="'+key+'" aria-label="'+key+' '+caption+'">'+svg(52,
    '<circle class="ink-well" cx="26" cy="26" r="23.5"/>'+
    '<circle class="ink-time" pathLength="1" cx="26" cy="26" r="23.25" stroke-width="2.15" transform="rotate(-90 26 26)"/>'+
    '<path d="M4 17Q6 11 11 8 M41 44Q46 40 48 35M1 26H5M47 26H51" stroke-width="1.15"/>'+
    '<g class="ink-glyph" transform="translate(7 7) scale(.95)">'+glyph+'</g>')+
    '<span class="ink-cd"></span><kbd>'+key+'</kbd><small>'+caption+'</small></button>';
}

type SkillKey=keyof HUDFrame['cooldowns'];
type Command=SkillKey|'jump'|'lock'|'dash';
const names:Readonly<Record<MapMarker['kind'],string>>={
  enemy:'敌人',waypoint:'灵脉',herb:'灵草',chest:'宝箱',pearl:'灵珠',boss:'镇守',story:'见闻'
};
const ink:Readonly<Record<MapMarker['kind'],string>>={
  enemy:'#ff6951',waypoint:'#87f5f4',herb:'#a6ff88',chest:'#ffd575',pearl:'#f5f8ff',boss:'#ff9562',story:'#ffdc98'
};
const number=(n:number)=>String(Math.max(0, Math.ceil(n)));
function put(node:HTMLElement, s:string){
  if(node.textContent!==s)node.textContent=s;
}
function fill(node:HTMLElement, ratio:number){
  const t='scaleX('+bounded(ratio).toFixed(4)+')';
  if(node.style.transform!==t)node.style.transform=t;
}
function setAttr(node:Element, key:string, value:string){
  if(node.getAttribute(key)!==value)node.setAttribute(key,value);
}
function trigger(detail:Command){
  window.dispatchEvent(new CustomEvent('qingyuan-action',{detail}));
}

// Fixed, north-up coordinate system for both views. A miniature 64px preview is
// refined over several frames to avoid a startup stall from sampling every peak.
class Relief {
  readonly base=document.createElement('canvas');
  readonly detail=document.createElement('canvas');
  private atlas:CanvasRenderingContext2D;
  private pixels:ImageData;
  private row=0;
  private lastY:Float32Array;
  private readonly source?:TerrainSource;
  constructor(source?:TerrainSource) {
    this.source=source;
    this.base.width=this.base.height=64;
    this.detail.width=this.detail.height=368;
    const b=this.base.getContext('2d')!;
    this.atlas=this.detail.getContext('2d')!;
    this.pixels=this.atlas.createImageData(this.detail.width,this.detail.height);
    this.lastY=new Float32Array(this.detail.width);
    const preview=b.createImageData(64,64);
    this.paint(preview,0,64,new Float32Array(64));b.putImageData(preview,0,0);
    this.atlas.drawImage(this.base,0,0,this.detail.width,this.detail.height);
  }
  private paint(im:ImageData,start:number,end:number,above:Float32Array) {
    const n=im.width,step=(WORLD_EDGE*2)/n,world=this.source,sea=world?.waterLevel??0;
    for(let v=start;v<end;v++){
      const z=(v+.5)*step-WORLD_EDGE;
      let prev=0;
      for(let u=0;u<n;u++) {
        const x=(u+.5)*step-WORLD_EDGE,idx=(v*n+u)*4;
        const h=(world?.terrain?.(x,z)??world?.ground(x,z)??0)-sea;
        if(!u)prev=h;
        const up=v?above[u]:h;
        const noise=((Math.imul(12553+u*209,v*7247+251)^Math.imul(v+53,u*75577))&1023)/1024;
        const normal=(prev+up-2*h)/step;
        const light=Math.max(-1,Math.min(1,normal))*22+4*(noise-.5);
        const w=bounded((h-5)/105);
        if(h<=0) {
          const shimmer=Math.cos(z*.057+Math.sin(x*.05+z*.016));
          const a=bounded(1+h/16),foam=prev>0||up>0?25:0;
          im.data[idx]=19+14*a+foam;im.data[idx+1]=63+53*a+shimmer*3+foam;im.data[idx+2]=85+42*a+shimmer*4+foam;
        } else {
          const coast=prev<=0||up<=0;
          const contour=Math.floor(h/14)!==Math.floor(prev/14)||Math.floor(h/14)!==Math.floor(up/14);
          const shade=light+(coast?40:contour?12:0);
          im.data[idx]=73+w*91+shade;im.data[idx+1]=126+w*26+shade;im.data[idx+2]=94+w*17+shade*.87;
        }
        im.data[idx+3]=255;prev=h;above[u]=h;
      }
    }
  }
  step():boolean {
    const t=performance.now(),n=this.detail.width,start=this.row;
    if(start>=n)return false;
    do{
      const end=Math.min(n,this.row+4);
      this.paint(this.pixels,this.row,end,this.lastY);this.row=end;
    }while(this.row<n&&performance.now()-t<1.25);
    this.atlas.putImageData(this.pixels,0,0,0,start,n,this.row-start);
    return true;
  }
}

class MiniMap {
  private relief?:Relief;
  private district?:DistrictSurvey;
  private sheet:HTMLCanvasElement;
  private ctx:CanvasRenderingContext2D;
  private prevPaint=0;
  private lastBlink?:WingTrace;
  private wide=false;
  private activeNumber=-1;
  private state:HTMLElement;
  private px=0;
  private readonly svgN:HTMLElement;
  constructor(node:HTMLElement, source?:TerrainSource, private readonly drawCompass?:AtlasUI['drawCompass']){
    if(source?.dock||source?.ward||source?.inner){this.district=new DistrictSurvey(source);node.classList.add('ink-district');}
    else if(!drawCompass)this.relief=new Relief(source);
    // Keep the key in the same visual language as the bearings and actual pins.
    for(const dot of node.querySelectorAll<HTMLCanvasElement>('.ink-legend [data-pin]')){
      const kind=dot.dataset.pin as MapMarker['kind'];
      this.pin({id:'key',kind,active:true,label:'',x:0,z:0},14,14,dot.getContext('2d')!);
    }
    this.sheet=node.querySelector('canvas')!;
    this.ctx=this.sheet.getContext('2d')!;
    if(drawCompass)this.sheet.setAttribute('aria-label','越国行旅 · 道路、渡桥与步行指引');
    this.state=node.querySelector<HTMLElement>('.ink-unsealed')!;
    this.svgN=node.querySelector<HTMLElement>('.ink-north')!;
  }
  invalidate(){this.prevPaint=-1000;}
  draw(frame:HUDFrame, wide:boolean) {
    const now=performance.now();
    const blink=!wide?frame.thunderBlink:undefined;
    if(!this.relief?.step()&&now-this.prevPaint<42&&this.wide===wide&&this.lastBlink===blink)return;
    this.prevPaint=now;this.lastBlink=blink;
    this.wide=wide;
    const size=wide?600:250,c=this.ctx,center=size/2,r=center-3;
    if(size!==this.px) {
      this.sheet.width=this.sheet.height=size;this.px=size;
    }
    const {x:px,z:pz}=frame.player.position;
    // Show all four corners of the square world inside the expanded circle.
    const isCanon=document.body.classList.contains('qy-canon');
    const single=document.body.classList.contains('qy-animated-scene');
    const district=this.district;
    const scale=r/(district?(wide?district.range:district.half):this.drawCompass?96:wide?isCanon?188:2000:126),
      x0=center-(wide?(district?.cx??(single?px:isCanon?-41:0)):px)*scale,
      y0=center-(wide?(district?.cz??(single?pz:isCanon?614:0)):pz)*scale;
    c.clearRect(0,0,size,size);c.save();c.beginPath();c.arc(center,center,r,0,tau);c.clip();
    c.fillStyle='#132f3a';c.fillRect(0,0,size,size);
    if(district)district.draw(c,x0,y0,scale);
    else if(this.relief)c.drawImage(this.relief.detail,x0-WORLD_EDGE*scale,y0-WORLD_EDGE*scale,WORLD_EDGE*2*scale,WORLD_EDGE*2*scale);
    // Unlit regions retain relief and silhouettes. The first attunement restores
    // jade colour and warm light in the actual area around each touched vein.
    const points=frame.markers.filter(m=>m.kind==='waypoint');
    const lit=points.filter(m=>m.active);
    if(this.activeNumber!==lit.length){
      put(this.state,district?.name??('灵脉 '+lit.length+' / '+points.length));this.activeNumber=lit.length;
    }
    c.fillStyle='#0a24324a';c.fillRect(0,0,size,size);
    for(const m of lit){
      const x=x0+m.x*scale,y=y0+m.z*scale,radius=scale*390;
      if(Math.hypot(x-center,y-center)>r+radius)continue;
      const g=c.createRadialGradient(x,y,0,x,y,radius);
      g.addColorStop(0,'#78ffc755');g.addColorStop(.65,'#70fbce37');g.addColorStop(1,'#46e9b900');
      c.fillStyle=g;c.fillRect(x-radius,y-radius,2*radius,2*radius);
    }
    // The map and stone cairns come from the same path samples.
    c.save();c.strokeStyle=wide?'#e7c680b1':'#ecd49884';
    c.lineWidth=wide?1.35:1.0;
    c.setLineDash(wide?[2.4,3.1]:[1.3,2.15]);
    for(const line of district?district.streets:single||this.drawCompass?[]:isCanon?[canonTrail]:atlasTrails){
      c.beginPath();
      line.forEach(([x,z],i)=>{if(i)c.lineTo(x0+x*scale,y0+z*scale);else c.moveTo(x0+x*scale,y0+z*scale);});
      c.stroke();
    }
    c.restore();
    if(wide&&!isCanon){
      c.save();
      c.translate(center,center);
      const half=WORLD_EDGE*scale;
      for(let i=0;i<4;i++){
        c.rotate(Math.PI/2);
        // Soften the limits of the explored world into the dark vellum.
        const fade=c.createLinearGradient(half-40,0,half,0);
        fade.addColorStop(0,'#10263300');fade.addColorStop(1,'#102633ee');
        c.fillStyle=fade;c.fillRect(half-40,-half,41,half*2);
      }
      c.strokeStyle='#fadb934f';c.lineWidth=1;
      c.beginPath();c.arc(0,0,r-25,0,tau);c.stroke();
      c.setLineDash([2,7]);c.beginPath();c.arc(0,0,r-30,0,tau);c.stroke();c.setLineDash([]);
      c.font='600 17px "Songti SC",serif';c.textAlign='center';c.fillStyle='#f6e2b8';
      c.fillText('西',-246,6);c.fillText('东',246,6);c.fillText('南',0,245);
      c.font='15px Georgia, serif';
      c.fillText('400 m',0,-233);
      const a=200*scale;
      c.beginPath();c.moveTo(-a,-228);c.lineTo(-a,-222);c.lineTo(a,-222);c.lineTo(a,-228);
      c.strokeStyle='#efd596bc';c.stroke();c.restore();
      c.strokeStyle='#a6dfcd26';c.lineWidth=.85;
      c.beginPath();
      for(let x=-WORLD_EDGE;x<=WORLD_EDGE;x+=280){
        c.moveTo(x0+x*scale,y0-WORLD_EDGE*scale);c.lineTo(x0+x*scale,y0+WORLD_EDGE*scale);
        c.moveTo(x0-WORLD_EDGE*scale,y0+x*scale);c.lineTo(x0+WORLD_EDGE*scale,y0+x*scale);
      }
      c.stroke();
    }
    this.drawCompass?.(c,px,pz,scale);
    const fx=x0+px*scale,fz=y0+pz*scale,angle=frame.yaw-Math.PI/2;
    const radius=wide?48:r;
    const fan=c.createRadialGradient(fx,fz,3,fx,fz,radius);
    fan.addColorStop(0,'#ffefb67a');fan.addColorStop(1,'#ffe6a000');
    c.beginPath();c.moveTo(fx,fz);c.arc(fx,fz,radius,angle-.58,angle+.58);c.closePath();c.fillStyle=fan;c.fill();
    const labels:{x:number;y:number;name:string}[]=[];
    for(const m of frame.markers) {
      if(!Number.isFinite(m.x+m.z))continue;
      let x=x0+m.x*scale,y=y0+m.z*scale;
      const d=Math.hypot(x-center,y-center);
      if(d>r-7){
        if(wide||m.kind!=='waypoint'&&m.kind!=='boss')continue;
        const f=(r-10)/d;
        x=center+(x-center)*f;y=center+(y-center)*f;
        c.save();c.translate(x,y);c.rotate(Math.atan2(y-center,x-center));
        c.beginPath();c.moveTo(8,0);c.lineTo(-3,-4);c.lineTo(-3,4);c.closePath();
        c.fillStyle=ink[m.kind];c.fill();c.restore();continue;
      }
      if(!wide&&Math.hypot(x-fx,y-fz)<17){
        // A flower at the player's feet must not be hidden by the compass arrow.
        const a=Math.atan2(y-fz,x-fx);
        x=fx+Math.cos(a)*21;y=fz+Math.sin(a)*21;
      }
      if(wide&&m.kind==='pearl'){
        // Pearl trails sit beneath the regional labels and the other rewards.
        c.beginPath();c.arc(x,y,2.7,0,tau);c.fillStyle='#f5f8ffc2';c.fill();
      }else this.pin(m,x,y);
      if(wide&&(m.kind==='waypoint'||m.kind==='story'))labels.push({x,y,name:m.label});
    }
    for(const d of labels){
      const side=d.x<center?-1:1;
      const edge=district?Math.max(90,Math.min(size-90,d.x+side*38)):center+side*96;
      c.beginPath();c.moveTo(d.x+side*14,d.y);c.lineTo(edge-side*6,d.y);
      c.strokeStyle='#fcf6c9aa';c.lineWidth=1.15;c.stroke();
      c.font='600 17px "Songti SC",serif';c.textAlign=side<0?'right':'left';
      c.strokeStyle='#123139';c.lineWidth=4;c.strokeText(d.name,edge,d.y+6);
      c.fillStyle='#f2f6de';c.fillText(d.name,edge,d.y+6);
    }
    c.save();c.translate(fx,fz);c.rotate(frame.yaw);c.lineWidth=2.4;
    c.beginPath();c.moveTo(0,-15);c.lineTo(10,10);c.lineTo(0,5);c.lineTo(-10,10);c.closePath();
    c.strokeStyle='#112438';c.stroke();c.fillStyle='#fff9d9';c.fill();
    c.beginPath();c.moveTo(0,-8);c.lineTo(4,5);c.lineTo(0,2);c.lineTo(-4,5);c.closePath();
    c.fillStyle='#d97441';c.fill();c.restore();
    if(blink)paintThunderTrace(c,blink,x0,y0,scale,size);
    c.restore();
    const opacity=wide?'1':'.92';
    if(this.svgN.style.opacity!==opacity)this.svgN.style.opacity=opacity;
  }
  private pin(m:MapMarker,x:number,y:number,c=this.ctx) {
    const k=m.kind,col=ink[k];
    c.save();c.translate(x,y);c.lineWidth=2;c.lineCap='round';c.lineJoin='round';
    c.strokeStyle='#13252b';c.fillStyle=col;
    function solid(){c.closePath();c.stroke();c.fill()}
    switch(k) {
      case 'waypoint':
        c.beginPath();c.arc(0,0,10.5,0,tau);c.fillStyle='#072d3d';solid();
        c.beginPath();c.moveTo(0,-8);c.lineTo(5,0);c.lineTo(0,8);c.lineTo(-5,0);c.closePath();
        c.lineWidth=2;c.strokeStyle=col;c.stroke();
        if(m.active){c.fillStyle=col;c.fill();c.beginPath();c.arc(0,0,12.3,0,tau);c.lineWidth=1.4;c.stroke()}
        break;
      case 'herb':
        c.beginPath();c.moveTo(0,8);c.quadraticCurveTo(-10,6,-9,-4);c.quadraticCurveTo(-2,-3,-1,1);
        c.quadraticCurveTo(1,-6,9,-8);c.quadraticCurveTo(10,4,0,8);solid();
        c.beginPath();c.moveTo(0,8);c.lineTo(4,-1);c.lineWidth=1.25;c.stroke();break;
      case 'pearl':
        c.beginPath();c.arc(0,0,5,0,tau);solid();break;
      case 'chest':
        c.beginPath();c.rect(-7,-5,14,11);c.fillStyle=m.active?col:'#c6a169';solid();
        c.beginPath();c.moveTo(-7,-1);c.lineTo(7,-1);c.moveTo(0,-1);c.lineTo(0,2);c.stroke();
        if(!m.active){c.strokeStyle='#fa8159';c.lineWidth=1.7;c.beginPath();c.arc(0,0,10.7,0,tau);c.stroke()}break;
      case 'story':
        c.beginPath();c.moveTo(-7,-5);c.lineTo(7,-5);c.lineTo(7,4);c.lineTo(0,4);c.lineTo(-5,8);c.lineTo(-5,4);c.lineTo(-7,4);solid();break;
      case 'enemy':
        c.beginPath();c.moveTo(-6,-3);c.lineTo(0,-6);c.lineTo(6,-3);c.lineTo(0,7);solid();break;
      case 'boss':
        c.beginPath();c.moveTo(-10,-7);c.lineTo(-5,-3);c.lineTo(0,-10);c.lineTo(5,-3);
        c.lineTo(10,-7);c.lineTo(7,4);c.lineTo(0,10);c.lineTo(-7,4);solid();
        c.beginPath();c.moveTo(-4,-1);c.lineTo(0,3);c.lineTo(4,-1);c.stroke();break;
    }
    c.restore();
  }
}

const gaugePath='M8 5Q48 50 8 95';
const buttons=[['dash','闪'],['jump','跃'],['lock','锁']] as const;
function markup(){
  const diam='<path d="M20 1L28 13L39 20L28 27L20 39L12 27L1 20L12 13Z"/>';
  const markers=(Object.keys(names) as MapMarker['kind'][]).map(k=>
    '<span><canvas width="28" height="28" data-pin="'+k+'" aria-hidden="true"></canvas>'+names[k]+'</span>').join('');
  return '<div class="ink-safe">'+
    '<button type="button" class="ink-map" title="舆图 · M" aria-label="展开舆图" aria-expanded="false">'+
      '<canvas width="250" height="250" aria-label="周围地形、朝向与灵物"></canvas>'+
      svg(140,'<circle cx="70" cy="70" r="63.5" stroke="#102f35" stroke-opacity=".65" stroke-width="4"/>'+
        '<circle cx="70" cy="70" r="65" stroke="#f2d89b" stroke-width=".92"/>'+
        '<circle cx="70" cy="70" r="61.8" stroke="#fbf4d6" stroke-width=".55" stroke-opacity=".7"/>'+
        Array.from({length:36},(_,i)=>'<path d="M70 5V'+(i%9===0?'13':i%3===0?'9.5':'7')+'" transform="rotate('+i*10+' 70 70)" stroke-width="'+(i%9===0?1.6:.8)+'"/>').join('')+
        '<path d="M7 81Q11 104 31 120M109 120Q129 104 133 81M8 59Q12 34 33 20M107 20Q128 34 132 59" stroke="#fff4ce" stroke-width=".85"/>'+
        '<path d="M70 0L76 9 70 17 64 9Z" fill="#193c3e" stroke="#ffd98a" stroke-width=".8"/>')+
      '<span class="ink-north">北</span><kbd>M</kbd>'+
    '</button>'+
    '<div class="ink-legend"><span class="ink-unsealed"></span>'+markers+'<span class="ink-inventory"></span><span class="ink-finish">轻触舆图或按 M 收起</span></div>'+
    '<div class="ink-utility">'+
      '<button type="button" class="ink-face" title="捏脸 · C" aria-label="捏脸">'+seal+'<kbd>C</kbd><span>捏脸</span></button>'+
      '<span class="ink-photo"><kbd>H</kbd> 留影</span>'+
    '</div>'+
    '<div class="ink-threat" hidden><span class="ink-enemy"></span><div class="ink-flesh"><i></i></div><div class="ink-break"><i></i></div><span class="ink-signal"></span></div>'+
    '<div class="ink-note" aria-live="polite" role="status"></div>'+
    '<div class="ink-ward-contact" role="status" aria-live="polite" hidden></div>'+
    '<div class="ink-breath">'+svg(100,
      '<path d="'+gaugePath+'" stroke="#0a222c" stroke-opacity=".78" stroke-width="8"/>'+
      '<path d="'+gaugePath+'" stroke="currentColor" stroke-opacity=".31" stroke-width="5"/>'+
      '<path d="M8 95Q48 50 8 5" stroke="currentColor" class="ink-remain" pathLength="1" stroke-width="4.5"/>'+
      '<path d="M10 5L5 3L6 9M6 91L5 97L10 95" stroke-width="1.4" stroke="#fff6ce"/>')+'</div>'+
    '<button type="button" class="ink-interact" hidden><kbd>F</kbd><span></span></button>'+
    '<div class="ink-body">'+
      '<span class="ink-HP-num"></span><span class="ink-MP-num"></span>'+
      '<div class="ink-hp" role="meter" aria-valuemin="0" aria-label="气血"><i></i></div>'+
      '<div class="ink-qi" role="meter" aria-valuemin="0" aria-label="灵力"><i></i></div>'+
      svg(40,diam+'<path d="M20 7L24 18 20 32 16 18Z" fill="currentColor"/><path d="M9 20H13M27 20H31"/>')+
    '</div>'+
    '<div class="ink-strip">'+arts.map(makeRune).join('')+'</div>'+
    '<div class="ink-small">'+buttons.map(([code,name])=>'<button type="button" data-cmd="'+code+'">'+name+'</button>').join('')+'</div>'+
    '</div>';
}
interface Rune {
  key:SkillKey;
  root:HTMLButtonElement;
  ring:SVGCircleElement;
  time:HTMLElement;
  caption:HTMLElement;
  glyph:SVGGElement;
  art:string;
}
export class HUD {
  readonly root=document.createElement('div');
  hidden=false;
  mapOpen=false;
  private faceActive=false;
  private lastFrame:HUDFrame|null=null;
  private resetCard?:(next:HUDFrame)=>void;
  private timer=0;
  private map:MiniMap;
  private runes:Rune[]=[];
  private ref:Record<string,HTMLElement>={};
  private worldAtlas?:WorldAtlas;
  private offM:(ev:KeyboardEvent)=>void;
  constructor(world?:TerrainSource, face?:()=>void, atlas?:{toggle:()=>void;active:()=>boolean;drawCompass?:AtlasUI['drawCompass']}){
    const ui=this.root;
    ui.className='ink-hud';ui.id='hud';
    ui.innerHTML=markup();
    document.body.append(ui);
    const get=(s:string)=>ui.querySelector<HTMLElement>('.ink-'+s)!;
    for(const tag of ['map','legend','face','inventory','note','ward-contact','threat','enemy','flesh','break','signal','interact','hp','qi','HP-num','MP-num','breath','remain'])this.ref[tag]=get(tag);
    this.map=new MiniMap(ui,world,atlas?.drawCompass);
    if(document.body.classList.contains('qy-canon'))this.worldAtlas=new WorldAtlas(ui);
    const formalArts=document.body.classList.contains('qy-canon')&&!document.body.classList.contains('qy-trial');
    const vesselTouch=document.body.classList.contains('qy-sky-vessel');
    const paperTouch=document.body.classList.contains('qy-talisman-trial');
    const sightTouch=document.body.classList.contains('qy-spirit-drill');
    const armorTouch=document.body.classList.contains('qy-beetle-armor');
    const pressureTrial=document.body.classList.contains('qy-mental-pressure');
    const formedCard=document.body.classList.contains('qy-formed-sense')?this.ref.interact:null;
    const vialCard=document.body.classList.contains('qy-green-vial')?this.ref.interact:null;
    const netCard=document.body.classList.contains('qy-gold-net')?this.ref.interact:null;
    const attachedCard=document.body.classList.contains('qy-attached-beetle')?this.ref.interact:null;
    const action=(el:HTMLElement,cmd:Command|(()=>Command|null))=>{
      // An early press during the return flight must not collect the echo
      // when the same F rune becomes available on physical sleeve contact.
      const attachedTouch=el===attachedCard||!!attachedCard&&typeof cmd==='string'&&['K','Q','X','F'].includes(cmd)&&el.classList.contains('ink-rune');
      // A thumb pressed during pressure recovery cannot become a fresh cast
      // just because the same rune turns back into 「放威压」 before pointerup.
      const pressureTouch=pressureTrial&&cmd==='U'&&el.classList.contains('ink-rune');
      const phaseTouch=!!vialCard||!!netCard||el===formedCard||attachedTouch||pressureTouch||vesselTouch||paperTouch||armorTouch||(sightTouch&&(typeof cmd==='function'||cmd==='B'||cmd==='F'));
      const read=()=>typeof cmd==='function'?cmd():cmd;
      const run=()=>{const key=read();if(key&&!this.hidden&&!this.mapOpen&&!this.faceActive)trigger(key);};
      const directTouch=(document.body.classList.contains('qy-disorder')||document.body.classList.contains('qy-second-soul')||document.body.classList.contains('qy-low-arts-trial')||document.body.classList.contains('qy-gold-talisman')||document.body.classList.contains('qy-cold-flames')||document.body.classList.contains('qy-cold-recall')||document.body.classList.contains('qy-azure-sight')||document.body.classList.contains('qy-puppet-trial')||document.body.classList.contains('qy-silver-puppet')||document.body.classList.contains('qy-formation-drill')||document.body.classList.contains('qy-metal-beetles')||document.body.classList.contains('qy-fan-trial')||document.body.classList.contains('qy-beetle-armor')||document.body.classList.contains('qy-wings-trial')||document.body.classList.contains('qy-splitting-trial')||document.body.classList.contains('qy-transit-seal')||document.body.classList.contains('qy-inverted-array')||document.body.classList.contains('qy-concealment')||document.body.classList.contains('qy-blood-shadow')||document.body.classList.contains('qy-silver-flame')||document.body.classList.contains('qy-taiyi-veil')||document.body.classList.contains('qy-fansheng')||document.body.classList.contains('qy-mountain-ape')||document.body.classList.contains('qy-malachite')||document.body.classList.contains('qy-gold-boy')||document.body.classList.contains('qy-ternary')||document.body.classList.contains('qy-qingpan')||document.body.classList.contains('qy-frost-centipedes')||document.body.classList.contains('qy-spring-li')||document.body.classList.contains('qy-nine-palace')||document.body.classList.contains('qy-lightning-rite')||document.body.classList.contains('qy-refined-vajra')||document.body.classList.contains('qy-phoenix-rift')||document.body.classList.contains('qy-wanlong-watch')||document.body.classList.contains('qy-gold-beetle-trio')||document.body.classList.contains('qy-dark-boots')||document.body.classList.contains('qy-thought-chain')||document.body.classList.contains('qy-linked-puppet')||document.body.classList.contains('qy-void-eye')||document.body.classList.contains('qy-earth-brick')||document.body.classList.contains('qy-golden-brood')||document.body.classList.contains('qy-gale-nine')||document.body.classList.contains('qy-silver-moon')||document.body.classList.contains('qy-xing-beast')||document.body.classList.contains('qy-yin-cocoon')||document.body.classList.contains('qy-soul-bell')||document.body.classList.contains('qy-palm-catch')||document.body.classList.contains('qy-peacock-silk')||document.body.classList.contains('qy-peng-feather')||document.body.classList.contains('qy-four-mark')||document.body.classList.contains('qy-north-light')||document.body.classList.contains('qy-mental-drill')||document.body.classList.contains('qy-sense-encounter'))&&el.classList.contains('ink-rune');
      // After a steering swipe some WebViews emit pointerup but omit their
      // compatibility click. Treat a real down/up on this rune as one tap.
      const soulRune=document.body.classList.contains('qy-soul-trial')&&el.classList.contains('ink-rune');
      const earlyRune=formalArts&&(el.dataset.rune==='Q'||el.dataset.rune==='E');
      // Only the standalone skiff: keep the steering thumb down while the other finger activates a rune.
      const helmRune=document.body.classList.contains('qy-wind-skiff')&&!document.body.classList.contains('qy-inverted-array')
        &&el.classList.contains('ink-rune')&&['E','Q','X','F'].includes(el.dataset.rune??'');
      // A second finger on dash while steering may never receive a click.
      const arsenalDash=cmd==='dash'&&document.body.classList.contains('qy-combined-arsenal');
      if(!directTouch&&!helmRune&&!soulRune&&!earlyRune&&!arsenalDash&&!(phaseTouch&&(typeof cmd==='function'||el.classList.contains('ink-rune')))){el.addEventListener('click',run);return;}
      // X changes meaning after physical contact. Snapshot the action, not
      // the countdown label, so an old press can never launch its follow-up.
      // A landing press must not become a puppet order as the array tires its quarry.
      const arrayX=cmd==='X'&&el.classList.contains('ink-rune')&&document.body.classList.contains('qy-inverted-array');
      const intent=()=>{
        const key=read();
        if(arrayX)return key+':'+this.lastFrame?.invertedTrial?.x;
        if(!phaseTouch)return key;
        const op=this.lastFrame?.practiceControls?.[key as PracticeCommand];
        if(vialCard)return key&&key+':'+op?.name+':'+!!op?.reason+':'+this.lastFrame?.greenVialRound;
        if(netCard)return key&&key+':'+op?.name+':'+!!op?.reason+':'+this.lastFrame?.goldNetRound;
        return key&&key+':'+op?.name+':'+!!op?.reason;
      };
      let tracking:{id:number,x:number,y:number,op:string|null}|null=null,lastTap=-Infinity;
      let mouseOp:string|null=null;
      // Changing duel and beetle cards only. A more urgent K still belongs to this
      // window; K → no command → K is a new window even with the same key.
      if(el===vialCard||el===netCard||el===formedCard||el===attachedCard)this.resetCard=next=>{
        if(next.prompt&&next.promptKey&&next.promptKey===this.lastFrame?.promptKey&&!this.hidden&&!this.mapOpen&&!next.customizing)return;
        tracking=null;mouseOp=null;
      };
      el.addEventListener('pointerdown',e=>{
        if(e.pointerType==='touch'||phaseTouch||arrayX){
          mouseOp=null;tracking={id:e.pointerId,x:e.clientX,y:e.clientY,op:intent()};
        }
      });
      el.addEventListener('pointercancel',e=>{if(tracking?.id===e.pointerId)tracking=null;});
      el.addEventListener('pointerup',e=>{
        if(tracking?.id!==e.pointerId)return;
        const origin=tracking;tracking=null;
        const at=document.elementFromPoint(e.clientX,e.clientY);
        if(Math.hypot(e.clientX-origin.x,e.clientY-origin.y)>12||!el.contains(at))return;
        if(e.pointerType!=='touch'){mouseOp=origin.op;return;}
        lastTap=performance.now();if(origin.op===intent())run();
      });
      el.addEventListener('click',e=>{
        if((e as PointerEvent).pointerType==='touch')return;
        if((phaseTouch||arrayX)&&e.detail!==0&&(!mouseOp||mouseOp!==intent()))return;
        mouseOp=null;
        // Legacy synthesized mouse-click after touch has a nonzero detail.
        // Keyboard / accessibility clicks must remain usable.
        if(e.detail!==0&&!(e as PointerEvent).pointerType&&performance.now()-lastTap<420)return;
        run();
      });
    };
    for(const [key] of arts){
      const root=ui.querySelector<HTMLButtonElement>('[data-rune="'+key+'"]')!;
      const glyph=root.querySelector<SVGGElement>('.ink-glyph')!;
      if(vialCard){
        if(key==='Q')glyph.innerHTML='<path d="M13 5H27V9H24V14Q34 21 30 30Q28 35 20 35Q12 35 10 30Q6 21 16 14V9H13Z M12 21Q20 27 28 21M14 28H26" stroke-width="2.2"/>';
        if(key==='K')glyph.innerHTML='<path d="M6 34L17 23Q20 19 21 23L10 36 M15 16Q14 6 25 5Q36 6 34 17Q32 27 23 23M23 13L25 10L27 13L30 15L27 17L25 20L23 17L20 15Z" stroke-width="2.2"/>';
      }
      if(netCard){
        if(key==='Q')glyph.innerHTML='<path d="M4 32Q5 8 20 5Q35 8 36 32M8 19Q20 12 32 19M5 27Q20 20 35 27M20 5V34M18 6Q10 20 12 33M22 6Q30 20 28 33" stroke-width="2"/>';
        if(key==='X')glyph.innerHTML='<path d="M3 34 12 23 8 20 18 7M37 34 28 23 32 20 22 7M20 17V34" stroke-width="2.7"/>';
      }
      if(formalArts&&key==='E')glyph.innerHTML='<path d="M5 16H22C30 16 29 5 22 6Q18 6 17 10M3 21H30C38 21 37 11 32 12M10 26H24C32 26 31 36 24 35Q20 35 19 31" stroke-width="2.1"/><path d="M3 28Q7 34 15 29Q6 27 3 28Z" fill="currentColor" fill-opacity=".55"/>';
      if(formalArts&&key==='Q')glyph.innerHTML='<path d="M18 3C21 13 6 16 8 26C9 33 15 37 21 37C31 37 38 26 29 14Q29 20 25 20C28 12 23 6 18 3Z" fill="#eb602d" fill-opacity=".69" stroke-width="1.7"/><path d="M20 33C12 32 16 24 20 20C20 25 24 23 24 28C27 26 27 30 24 32Q22 34 20 33Z" fill="#ffda7e"/>';
      if(document.body.classList.contains('qy-soul-trial')){
        if(key==='F')glyph.innerHTML='<path stroke-width="1.9" d="M12 5l8 3 8-3-3 7H15zM14 14C10 17 5 21 6 27s7 9 14 9 15-3 14-9-5-10-8-13zM13 13h14M26 13l7 5m-7-5 8 1"/><circle cx="20" cy="25" r="4"/>';
        if(key==='X')glyph.innerHTML='<path stroke-width="1.9" d="M4 27c8 4 14-9 23-9m-23 9c6 8 17 4 23-7M5 25c8 0 5-13 20-15M4 23c3-5 0-10 9-15"/><path stroke="#ffdc8a" d="m27 19 5-9 5 9-5 7z"/>';
      }
      if(document.body.classList.contains('qy-gold-talisman')){
        if(key==='F')glyph.innerHTML='<path stroke-width="2.1" d="M4 30C15 36 22 17 30 18S36 30 25 30C9 30 2 15 13 9S33 8 32 13C31 20 5 27 7 16M27 7l-2 4m-4-5-1 4"/>';
        if(key==='X')glyph.innerHTML='<path stroke-width="1.8" d="M10 5h17v30H10z M14 10l4.5 3L23 10m-4.5-2v5M14 30l4.5-3 4.5 3m-4.5-3v5"/><path stroke="#ffe69e" d="m32 3 1.4 4.6L38 9l-4.6 1.4L32 15l-1.4-4.6L26 9l4.6-1.4z"/>';
      }
      if(document.body.classList.contains('qy-qingpan')&&key==='Q')glyph.innerHTML='<path d="M3 15c8-8 11 7 15 2 3-3 1-5-2-7l-2-5 5 3 3 5M6 14l-3-3m8 5 1 4"/>';
      if(sightTouch){
        if(key==='B')glyph.innerHTML=eyeArt;
        if(key==='F')glyph.innerHTML='<path stroke-width="1.8" d="M4 26l4-9 7-5 12 2 8 11-3 5H9zM8 17l12 4 7-7m-7 7 2 9M20 3v5m-9-3 2 4m16-3-3 4"/>';
      }
      if(armorTouch){
        if(key==='X')glyph.innerHTML='<path stroke-width="2" d="m5 11 9-6 6 5 6-5 9 6-4 7v11l-11 6-11-6V18zM9 17l11 5 11-5M9 23l11 5 11-5M20 22v12"/><path stroke="#efd995" d="m16 15 4-4 4 4-4 4z"/>';
        if(key==='F')glyph.innerHTML='<circle cx="25" cy="18" r="10" stroke-width="2"/><path stroke-width="2" d="M20 16q2-4 6-4M5 17l6-3M4 25l9-4M9 31l8-4"/>';
      }
      if(paperTouch){
        if(key==='F')glyph.innerHTML=eyeArt;
        if(key==='O')glyph.innerHTML='<path stroke-width="1.8" d="M6 13q-7 9 1 16t20 1m-5 0h6l-2 6M21 3l13 3-6 21-13-3zM27 8l-4 12m-3-9 9 2M5 14h7M3 20h7"/>';
        if(key==='X')glyph.innerHTML='<path stroke-width="2" d="M11 4h18v32H11zM15 10h10m-6-3v8l-3 4h9l-7 11m-2-4h9"/><path stroke="#ffdc82" d="m32 9 2 3 4 2-4 1-2 4-1-4-3-1 3-2z"/>';
      }
      if(vesselTouch){
        if(key==='F')glyph.innerHTML='<path d="M9 14h22l3 8q-2 8-14 8T6 22zM7 13q13-11 26 0zM10 15Q2 8 4 21l4 2m22-8q8-7 6 6l-4 2M14 29l-3 6m15-6 3 6M20 8V4" stroke-width="1.8"/>';
        if(key==='X')glyph.innerHTML='<path d="M3 16q10-2 17-7a12 12 0 1 1-5 12c0-10 17-11 17 0 0 7-11 8-11 1M2 23q9-1 13-4M5 30q5 0 10-3" stroke-width="1.9"/>';
      }
      if(document.body.classList.contains('qy-ternary')&&key==='K')glyph.innerHTML='<path d="M3 5l9 10 9-10m-9 10v6M12 4v11"/>';
      if(document.body.classList.contains('qy-disorder')){
        if(key==='K')glyph.innerHTML='<circle cx="20" cy="15" r="5.5" stroke-width="1.8" fill="currentColor" fill-opacity=".27"/><path d="M9 33q1-10 11-10t11 10zm11-31v4M4 14l6 2-5 4M36 14l-6 2 5 4" stroke-width="1.9"/>';
        if(key==='X')glyph.innerHTML='<path d="M14 22 26 8l10-4-4 10-14 12z" stroke-width="1.8" fill="currentColor" fill-opacity=".42"/><path d="m9 18 13 13M15 25l-9 9m-2-2 4 4M9 13q3-6 11-9M27 29q7-4 9-11" stroke-width="2"/>';
      }
      if(document.body.classList.contains('qy-gold-boy')&&key==='K')glyph.innerHTML='<path d="M12 3l3 7 7 2-7 3-3 6-3-6-7-3 7-2z M17 5l3-2"/>';
      if(document.body.classList.contains('qy-malachite')&&key==='Q')glyph.innerHTML='<path d="M5 19l7-3 7-13-5 3-8 13Z M6 13l5 4m-6 3 2 2"/>';
      if(document.body.classList.contains('qy-mountain-ape')&&key==='Q')glyph.innerHTML='<path d="M2 17l5-9 4 4 4-6 7 11z M6 5l2-2m7 0 2-2"/>';
      if(document.body.classList.contains('qy-fansheng')&&key==='K')glyph.innerHTML='<path d="M5 12l3 2V7l2-1 1 6V4l2-1 1 9 1-7 2 1 0 8 2-4 2 1-3 6-4 4-5-2z"/>';
      if(document.body.classList.contains('qy-taiyi-veil')&&key==='Q')glyph.innerHTML='<path d="M8 4l8 2-1 14-8-2z M11 8l2 2-2 2 2 2-2 2"/>';
      if(document.body.classList.contains('qy-silver-flame')){
        if(key==='F')glyph.innerHTML='<path d="M13 2c-3 5 5 8 5 14a6 6 0 1 1-12 0c0-3 2-5 4-6 0 3 1 4 2 4 4-2-1-7 1-12z"/>';
        if(key==='K')glyph.innerHTML='<path d="M3 9l6 4 3 6 3-6 6-4-4-2-5 4-5-4z"/>';
        if(key==='Q')glyph.innerHTML='<path d="M3 4v16m18-16v16M4 9h6l-2 3 2 3H4m16-6h-6l2 3-2 3h6"/>';
      }
      if(document.body.classList.contains('qy-blood-shadow')&&key==='Q')glyph.innerHTML='<path d="M4 16c5-1 5-8 14-10l-4 6 6-1-7 7-8 2 3-5z"/>';
      if(document.body.classList.contains('qy-concealment')){
        if(key==='F')glyph.innerHTML=eyeArt;else if(key==='K')glyph.innerHTML=inwardArt;else if(key==='X')glyph.innerHTML=rankArt;
      }
      if(key==='F'&&document.body.classList.contains('qy-low-arts-trial'))glyph.innerHTML=eyeArt;
      this.runes.push({root,key,ring:root.querySelector<SVGCircleElement>('.ink-time')!,time:root.querySelector<HTMLElement>('.ink-cd')!,caption:root.querySelector('small')!,glyph,art:glyph.innerHTML});
      action(root,key);
    }
    for(const [cmd] of buttons)action(ui.querySelector<HTMLElement>('[data-cmd="'+cmd+'"]')!,cmd);
    if(vialCard)action(vialCard,()=>!vialCard.hidden&&document.body.classList.contains('qy-green-vial')?this.lastFrame?.promptKey??null:null);
    else if(netCard)action(netCard,()=>!netCard.hidden&&document.body.classList.contains('qy-gold-net')?this.lastFrame?.promptKey??null:null);
    else if(formedCard)action(formedCard,()=>!formedCard.hidden&&document.body.classList.contains('qy-formed-sense')?this.lastFrame?.promptKey??null:null);
    else if(attachedCard)action(attachedCard,()=>!attachedCard.hidden&&document.body.classList.contains('qy-attached-beetle')?this.lastFrame?.promptKey??null:null);
    else if(vesselTouch||paperTouch||sightTouch||armorTouch)action(this.ref.interact,()=>this.lastFrame?.promptKey??null);
    else if(formalArts)this.bindFormalCard(this.ref.interact);
    else this.ref.interact.addEventListener('click',()=>{
      const key=this.lastFrame?.promptKey
      if(!this.hidden&&!this.mapOpen&&!this.faceActive&&key!==null)trigger(key??'F')
    });
    this.ref.face.addEventListener('click',()=>{if(!this.hidden&&!this.mapOpen&&!this.faceActive)face?.()});
    this.ref.map.addEventListener('click',()=>{if(atlas){if(!this.faceActive&&!this.hidden)atlas.toggle();}else this.expand(!this.mapOpen);});
    this.ref.legend.addEventListener('click',()=>this.closeMap());
    ui.addEventListener('pointerup',e=>{if(e.pointerType!=='touch')e.stopPropagation()});
    // Consume blank-area taps while the atlas is open. Never pass them through
    // to the camera canvas, which would take pointer lock and start a strike.
    ui.addEventListener('click',e=>{
      if(this.mapOpen&&(e.target===ui||e.target===ui.firstElementChild))this.closeMap();
    });
    this.offM=e=>{
      if(document.body.classList.contains('qy-survey-open')||document.querySelector('dialog.qy-lab[open]'))return;
      if(e.repeat||e.altKey||e.metaKey||e.ctrlKey||this.hidden||this.faceActive)return;
      if(atlas&&(e.code==='KeyM'||e.code==='Escape'&&atlas.active())){e.preventDefault();e.stopImmediatePropagation();atlas.toggle();return;}
      if(e.code==='KeyM'||e.code==='Escape'&&this.mapOpen){
        e.preventDefault();e.stopImmediatePropagation();
        this.expand(e.code!=='Escape'&&!this.mapOpen);
      }
    };
    window.addEventListener('keydown',this.offM,true);
  }
  private expand(on:boolean){
    this.mapOpen=on&&!this.faceActive&&!this.hidden;
    const wide=this.mapOpen;
    this.worldAtlas?.sync(wide);
    this.root.classList.toggle('ink-expanded',wide);
    setAttr(this.ref.map,'aria-expanded',String(wide));
    setAttr(this.ref.map,'aria-label',wide?'收起舆图':'展开舆图');
    if(wide&&document.pointerLockElement)document.exitPointerLock?.();
    this.map.invalidate();
    if(this.lastFrame)this.map.draw(this.lastFrame,wide);
  }
  // This one card is reused by several steps. Holding an old offer must not
  // confirm a new one, even if both use F. The story still checks contact.
  private bindFormalCard(el:HTMLElement){
    let held:{id:number;x:number;y:number}|undefined,clickReady=false,lastF:HUDFrame|null=null;
    const reset=()=>{held=undefined;clickReady=false};
    this.resetCard=reset;
    const read=()=>{
      const f=this.lastFrame;
      return !f?.prompt||f.promptKey===null||this.hidden||this.mapOpen||this.faceActive||!el.getClientRects().length?null:f.promptKey??'F';
    };
    const send=(key:Command|null)=>{
      if(!key||key==='F'&&lastF===this.lastFrame)return;
      if(key==='F')lastF=this.lastFrame;
      trigger(key);
    };
    el.addEventListener('pointerdown',e=>{
      reset();
      if(e.button===0&&read())held={id:e.pointerId,x:e.clientX,y:e.clientY};
    });
    el.addEventListener('pointercancel',e=>{if(held?.id===e.pointerId)reset()});
    el.addEventListener('pointerup',e=>{
      if(held?.id!==e.pointerId)return;
      const origin=held;reset();
      if(Math.hypot(e.clientX-origin.x,e.clientY-origin.y)>12||!el.contains(document.elementFromPoint(e.clientX,e.clientY)))return;
      const key=read();
      if(e.pointerType==='touch'&&key==='F')send(key);
      else clickReady=!!key; // retain ordinary mouse and Q/E click timing
    });
    el.addEventListener('click',e=>{
      const allowed=clickReady||e.detail===0&&!(e as PointerEvent).pointerType;
      clickReady=false;
      if(allowed)send(read());
    });
  }
  closeMap(){if(this.mapOpen)this.expand(false)}
  toggle(){
    this.hidden=!this.hidden;
    this.closeMap();this.root.hidden=this.hidden||this.faceActive;
  }
  notify(text:string){
    clearTimeout(this.timer);
    put(this.ref.note,text);
    this.ref.note.classList.add('ink-on');
    this.timer=window.setTimeout(()=>this.ref.note.classList.remove('ink-on'),2850);
  }
  private updateArt(frame:HUDFrame,ratio:number){
    const lowArts=document.body.classList.contains('qy-low-arts-trial');
    const sight=document.body.classList.contains('qy-spirit-drill');
    const arsenalCue=document.body.classList.contains('qy-combined-arsenal')&&frame.promptKey===null;
    const countedArsenal=document.body.classList.contains('qy-combined-nascent');
    for(const r of this.runes){
      const {root,key,time,ring,caption,glyph}=r;
      const interact=!!frame.prompt&&key===(frame.promptKey===undefined?'F':frame.promptKey);
      const cd=interact?0:Math.max(0,frame.cooldowns[key]||0);
      const charge=!lowArts&&!frame.concealTrial&&key==='F'&&(!frame.prompt||arsenalCue)&&frame.player.qi<frame.player.maxQi-.001;
      const duration=key==='B'&&sight?0.49:key==='Q'?2.4:key==='R'?16:key==='F'?10:key==='G'?1.10:key==='V'?11:key==='Z'?4.2:key==='Y'?2.8:key==='T'?1.4:key==='X'?2.75:.34;
      const timed=key==='Z'?frame.swordWard:key==='E'?frame.windStep:undefined;
      const thunderStock=key==='Q'?frame.thunderCharges:key==='T'?frame.wingCharges:key==='P'?frame.voiceCharges:key==='X'?frame.pinCharges:null;
      const recovery=(key==='Q'||key==='T')&&thunderStock!=null?frame.thunderRecovery:undefined;
      const value=timed?timed.progress:cd?1-bounded(cd,duration):charge?ratio:recovery&&thunderStock===0?recovery.progress:1;
      const restHint=recovery&&recovery.charges<recovery.capacity?(recovery.resting?'，回雷中 '+Math.ceil(recovery.seconds)+' 秒后补一格':'，落地离敌后静息回雷'):'';

      const option=timed??frame.practiceControls?.[key as PracticeCommand];
      // Standalone Q has no wing reminder or shared rail. Keep its stock
      // visible and reuse its caption for true recharge/settling status.
      // The wind-up and cooldown retain their own feedback.
      const refill=key==='Q'&&frame.wingCharges==null&&!this.mapOpen&&!cd&&option?.name!=='蓄雷中'&&
        recovery&&recovery.charges<recovery.capacity?thunderCue(recovery,frame.player.mode==='ground'):undefined;
      const restCaption=refill?(refill.seconds?'回雷 '+refill.seconds+'秒':refill.status):undefined;
      const wait=!!option?.reason||cd>0||charge||thunderStock===0||(key==='Q'&&frame.jadeRemaining===0)||(frame.silverEnergy!=null&&((key==='X'&&frame.silverEnergy<.37)||(key==='Y'&&frame.silverEnergy<.27)))||((key==='Y'||key==='K')&&frame.coldReady===0);
      const sixStock=key==='X'&&frame.sixLayers!=null?String(frame.sixLayers)+'/6':null;
      const jadeStock=key==='Q'&&frame.jadeRemaining!=null?Math.ceil(frame.jadeRemaining*100)+'%':null;
      const puppetCharge=frame.silverEnergy!=null&&(key==='X'||key==='Y')?Math.floor(frame.silverEnergy*100)+'%':null;
      const remaining=timed?timed.remaining:cd?(cd<1||key==='T'&&frame.wingCharges!=null)?(Math.ceil(cd*10)/10).toFixed(1):number(cd):charge?Math.floor(100*ratio)+'%':thunderStock!=null?(recovery?String(thunderStock)+'/'+recovery.capacity:String(thunderStock)):sixStock??jadeStock??puppetCharge??'';
      const mode=key==='E'&&frame.player.mode==='fly';
      root.classList.toggle('ink-used',wait);
      root.classList.toggle('ink-charged',frame.soulEquipped==null&&!lowArts&&!frame.concealTrial&&key==='F'&&!interact&&!wait);
      root.classList.toggle('ink-active',interact||mode||!!timed?.active);
      setAttr(root,'aria-disabled',String(wait));
      const trial=document.body.classList.contains('qy-arena');
      const canon=document.body.classList.contains('qy-canon');
      const tea=document.body.classList.contains('qy-tea-sense'),formed=document.body.classList.contains('qy-formed-sense'),fox=document.body.classList.contains('qy-fox-sense'),gold=document.body.classList.contains('qy-gold-talisman');
      const name=option?.name??(gold&&key==='F'?'试黑索':gold&&key==='X'?'亮金刚符':fox&&key==='F'?'细辨／收识':fox&&key==='K'?'探狐息':tea&&key==='F'?'收识':tea&&key==='K'?'静探':formed&&key==='F'?'切磋':formed&&key==='K'?'迎势':frame.northLightTrial&&key==='F'?'放环／重演':frame.northLightTrial&&key==='K'?'召环护行':frame.northLightTrial&&key==='Q'?'飞放巨环':frame.northLightTrial&&key==='X'?'验蓝珠':frame.fourMarkTrial&&key==='F'?'重演':frame.fourMarkTrial&&key==='K'?'化鹏／还形':frame.fourMarkTrial&&key==='Q'?'切印':frame.fourMarkTrial&&key==='X'?'合念':frame.pengTrial&&key==='F'?'重演':frame.pengTrial&&key==='K'?'化四翅鹏':frame.pengTrial&&key==='X'?'撒银翎':frame.peacockTrial&&key==='F'?'重演':frame.peacockTrial&&key==='K'?'化孔雀':frame.peacockTrial&&key==='Q'?'卷光浪':frame.peacockTrial&&key==='X'?'凝光丝':frame.palmCatchTrial&&key==='F'?'验手／察纹':frame.palmCatchTrial&&key==='K'?'亮空掌':frame.palmCatchTrial&&key==='X'?'合五指':frame.soulBellTrial&&key==='F'?'入演练':frame.soulBellTrial&&key==='K'?'抬元磁光':frame.soulBellTrial&&key==='X'?'灰光扫阵':frame.yinCocoonTrial&&key==='F'?'入／破':frame.yinCocoonTrial&&key==='K'?'吸魂光':frame.yinCocoonTrial&&key==='Q'?'风雷翅':frame.yinCocoonTrial&&key==='X'?'辟邪雷':frame.xingBeastTrial&&key==='F'?'入演练':frame.xingBeastTrial&&key==='Q'?'放兽环':frame.xingBeastTrial&&key==='X'?'观刑兽':frame.silverMoonTrial&&key==='F'?'进石室':frame.silverMoonTrial&&key==='K'?'请银月':frame.silverMoonTrial&&key==='Q'?'放三色':frame.silverMoonTrial&&key==='X'?'召虫群':frame.goldBroodTrial&&key==='F'?'入对峙':frame.goldBroodTrial&&key==='K'?'飞天盾':frame.goldBroodTrial&&key==='Q'?'放子刃':frame.goldBroodTrial&&key==='X'?'召子刃':frame.galeNineTrial&&key==='F'?'备九变':frame.galeNineTrial&&key==='K'?'展双翅':frame.galeNineTrial&&key==='Q'?'走短程':frame.galeNineTrial&&key==='X'?'走长程':frame.voidEyeGhostTrial&&key==='F'?'入试演':frame.voidEyeGhostTrial&&key==='K'?'感异动':frame.voidEyeGhostTrial&&key==='Q'?'破灭目':frame.voidEyeGhostTrial&&key==='X'?'散白影':frame.earthPrisonBrickTrial&&key==='F'?'取砖符':frame.earthPrisonBrickTrial&&key==='K'?'开土牢':frame.earthPrisonBrickTrial&&key==='Q'?'蓄／落':frame.earthPrisonBrickTrial&&key==='X'?'敛金砖':frame.linkedPuppetTrial&&key==='F'?'放傀儡':frame.linkedPuppetTrial&&key==='K'?'联念潜':frame.linkedPuppetTrial&&key==='Q'?'探青羽':frame.linkedPuppetTrial&&key==='X'?'回本体':frame.thoughtChainTrial&&key==='F'?'入试演':frame.thoughtChainTrial&&key==='K'?'勒银链':frame.thoughtChainTrial&&key==='Q'?'出念链':frame.thoughtChainTrial&&key==='X'?'观虫母':frame.goldBeetleTrioTrial&&key==='F'?'备三虫':frame.goldBeetleTrioTrial&&key==='Q'?'遣三虫':frame.goldBeetleTrioTrial&&key==='X'?'观雷兽':frame.darkBootsTrial&&key==='F'?'备身法':frame.darkBootsTrial&&key==='X'?'换乌靴':frame.darkBootsTrial&&key==='K'?'御风诀':frame.darkBootsTrial&&key==='Q'?'罗烟步':frame.phoenixRiftTrial&&key==='F'?'备破空':frame.phoenixRiftTrial&&key==='K'?'化彩凤':frame.phoenixRiftTrial&&key==='Q'?'扇翅遁':frame.phoenixRiftTrial&&key==='X'?'引虚掌':frame.wanlongWatchTrial&&key==='F'?'布灵珠':frame.wanlongWatchTrial&&key==='K'?'开合阵':frame.wanlongWatchTrial&&key==='Q'?'转银幕':frame.wanlongWatchTrial&&key==='X'?'验异动':frame.refinedVajraTrial&&key==='F'?'架灰幕':frame.refinedVajraTrial&&key==='K'?'运护体':frame.refinedVajraTrial&&key==='X'?'试黑芒':frame.lightningRiteTrial&&key==='F'?'备雷诀':frame.lightningRiteTrial&&key==='K'?'聚金雷':frame.lightningRiteTrial&&key==='Q'?'放金雷':frame.ninePalaceTrial&&key==='F'?'出银符':frame.ninePalaceTrial&&key==='Q'?'指送':frame.ninePalaceTrial&&key==='K'?'落银宫':frame.ninePalaceTrial&&key==='X'?'启符阵':frame.springLiTrial&&key==='F'?'埋青剑':frame.springLiTrial&&key==='Q'?'化青莲':frame.springLiTrial&&key==='K'?'转莲瓣':frame.springLiTrial&&key==='X'?'试阵':frame.frostSwarmTrial&&key==='F'?'放霜蚣':frame.frostSwarmTrial&&key==='K'?'布寒雾':frame.frostSwarmTrial&&key==='X'?'验阵':frame.qingpanTrial&&key==='F'?'起剑阵':frame.qingpanTrial&&key==='K'?'五色寒焰':frame.qingpanTrial&&key==='Q'?'催青蟠':frame.qingpanTrial&&key==='X'?'请白刃':frame.ternaryTrial&&key==='F'?'起三元演':frame.ternaryTrial&&key==='K'?'法相归一':frame.ternaryTrial&&key==='Q'?'出剑':frame.ternaryTrial&&key==='X'?'引真元':frame.goldBoyTrial&&key==='F'?'请金童':frame.goldBoyTrial&&key==='K'?'护血魄':frame.goldBoyTrial&&key==='Q'?'斩白幕':frame.goldBoyTrial&&key==='X'?'收袖传音':frame.malachiteTrial&&key==='F'?'起演':frame.malachiteTrial&&key==='Q'?'挥玄天剑':frame.malachiteTrial&&key==='X'?'换拦截':frame.apeTrial&&key==='F'?'惊蛰变':frame.apeTrial&&key==='Q'?'投双峰':frame.apeTrial&&key==='X'?'重摆双峰':frame.projectionTrial&&key==='F'?'显法相':frame.projectionTrial&&key==='K'?'金掌托刃':frame.projectionTrial&&key==='X'?'请练刃':frame.projectionTrial&&key==='Q'?'金焰化风':frame.taiyiTrial&&key==='E'?'起降':frame.taiyiTrial&&key==='F'?'回起点':frame.taiyiTrial&&key==='Q'?'化清符':frame.silverFlameTrial&&key==='F'?'引噬炎':frame.silverFlameTrial&&key==='K'?'收银焰':frame.silverFlameTrial&&key==='Q'?'验双壁':frame.bloodTrial&&key==='F'?'唤追影':frame.bloodTrial&&key==='Q'?'血影遁':frame.concealTrial&&key==='F'?'请天眼':frame.concealTrial&&key==='K'?'敛气术':frame.concealTrial&&key==='X'?'换筑基':frame.invertedTrial&&key==='F'?'布阵／登舟':frame.invertedTrial&&key==='E'?'白舟起飞':frame.invertedTrial&&key==='X'?'缓降／驱傀儡':frame.transitTrial&&key==='F'?'验石／月光':frame.transitTrial&&key==='X'?'催阵':frame.transitTrial&&key==='Q'?'持挪移令':frame.boatTrial&&key==='F'?'放舟／收舟':frame.boatTrial&&key==='E'?'起飞／顶禁':frame.boatTrial&&key==='Q'?'催舟':frame.boatTrial&&key==='X'?'缓降':frame.recastTrial&&key==='F'?'起演／复修':frame.recastTrial&&key==='Q'?'验真元':frame.recastTrial&&key==='X'?'散元／凝炼':frame.pageTrial&&key==='F'?'漂浮／接页':frame.pageTrial&&key==='Q'?'冰箭对照':frame.pageTrial&&key==='G'?'注剑芒':frame.solarTrial&&key==='F'?'引精火':frame.solarTrial&&key==='X'?'踏鼎冰阵':frame.solarTrial&&key==='Y'?'吐雪晶珠':frame.sixTrial&&key==='F'?'取天甲符':frame.sixTrial&&key==='X'?'聚灵六重':frame.sixTrial&&key==='Q'?'请练器来光':frame.jadeTrial&&key==='F'?'化尺／收符':frame.jadeTrial&&key==='X'?'注灵分尺':frame.jadeTrial&&key==='Q'?'推尺成潮':frame.descentTrial&&key==='F'?'开木匣':frame.descentTrial&&key==='X'?'降灵符':frame.descentTrial&&key==='Q'?'推碑验力':key==='Q'&&frame.serpentTrial?'双弧金蟒':key==='F'&&frame.serpentTrial?'升起练靶':key==='X'&&frame.silverTrial?'傀儡雷火弓':key==='Y'&&frame.silverTrial?'傀儡元罡盾':key==='F'&&frame.silverTrial?'换石／引光':key==='X'&&frame.fiveTrial?'催罡银环':key==='F'&&frame.fiveTrial?'启瓶／召回':key==='X'&&frame.magneticTrial?'明清辨山':key==='K'&&frame.magneticTrial?'探元磁山':key==='T'&&frame.magneticTrial?'运诀定息':key==='F'&&frame.magneticTrial?'触山验看':key==='X'&&frame.lotusTrial?'召八兽虚影':key==='F'&&frame.lotusTrial?'祭尺／落岩':key==='X'&&frame.disorderTrial?'催青竹真剑':key==='K'&&frame.disorderTrial?'失神刺':key==='F'&&frame.disorderTrial?'起练相持':key==='X'&&frame.secondSoulTrial?'五色合阵':key==='K'&&frame.secondSoulTrial?'探察乌光':key==='F'&&frame.secondSoulTrial?'启动试演':key==='X'&&frame.armorActive!=null?(frame.armorActive?'散甲归袋':'三色虫甲'):key==='F'&&frame.armorActive!=null?'发练习珠':key==='X'&&frame.recallTrial?'放乾蓝冰焰':key==='K'&&frame.recallTrial?'以神识收回':key==='F'&&frame.recallTrial?'准备冰焰':key==='X'&&frame.fanHeld!=null?'三色火凤':key==='Y'&&frame.fanHeld!=null?'三色火盾':key==='F'&&frame.fanHeld!=null?(frame.fanHeld?'陪练发珠':'持三焰扇'):key==='X'&&frame.puppetEnabled!=null?'驱动机关':key==='F'&&frame.puppetEnabled!=null?(frame.puppetEnabled?'收回机关':'分念控偶'):key==='X'&&frame.beetlesOut!=null?'驱噬金虫':key==='F'&&frame.beetlesOut!=null?(frame.beetlesOut?'回收虫群':'开启虫匣'):key==='K'&&document.body.classList.contains('qy-formed-sense')?'神识化形':key==='F'&&frame.coldReady!=null?'引寒／发棱':key==='K'&&frame.coldReady!=null?'紫焰绕指':key==='X'&&frame.coldReady!=null?'乾蓝冰焰':key==='Y'&&frame.coldReady!=null?'紫罗极火':key==='F'&&frame.vesselEquipped!=null?(frame.vesselEquipped?'收回鼎':'祭出鼎'):key==='X'&&frame.vesselEquipped!=null?'青丝缚器':key==='K'&&document.body.classList.contains('qy-azure-sight')?'明清灵眼':key==='F'&&frame.soulEquipped!=null?(frame.soulEquipped?'收回啼魂':'放出啼魂'):key==='X'&&document.body.classList.contains('qy-soul-trial')?'吸魂神光':key==='X'&&document.body.classList.contains('qy-gold-talisman')?'金刚符':canon&&key==='Q'?'火弹术':canon&&key==='E'?'御风诀':interact?'交互':mode?'收剑':trial&&key==='F'?'列剑':trial&&key==='Q'?'辟邪神雷':arts.find(a=>a[0]===key)![1]);
      // These are technique sizes, not a second ammo pool. Don't hide
      // near/far, cooldown, verification, cancel or recall instructions.
      const counted=countedArsenal&&!interact&&!wait&&frame.practiceControls?.V?.name==='布大庚阵'
        ? key==='F'&&!option?`列${schools.nascent.blades}剑`:key==='V'?`${daGeng.blades}剑布阵`:undefined
        :undefined;
      put(caption,counted??restCaption??(gold&&key==='X'?'贴符':frame.invertedTrial?(key==='F'?frame.invertedTrial.f:key==='X'?frame.invertedTrial.x:key==='E'?'起飞':name):frame.silverTrial&&name.startsWith('傀儡')?name.slice(2):name));put(time,remaining);
      setAttr(root,'title',option?.reason||refill?.detail||'');
      const accessible=counted??(key==='K'?(tea?'神识静探':formed?'神识化形 · 迎势':fox?'神识探狐息':name):name);
      setAttr(root,'aria-label',key+' '+accessible+(option?.reason&&!recovery?'，'+option.reason:cd?'，冷却'+remaining+'秒':charge?'，灵力'+remaining:thunderStock!=null?'，可用 '+thunderStock+' 次'+(recovery?'，容量 '+recovery.capacity+restHint:''):puppetCharge?'，共用灵石余 '+puppetCharge:jadeStock?'，符宝余威 '+jadeStock:sixStock?'，当前护罩 '+sixStock:''));
      if(key==='F'&&root.classList.contains('ink-context')!==interact){
        root.classList.toggle('ink-context',interact);
        glyph.innerHTML=sight||gold||frame.soulEquipped!=null||frame.vesselEquipped!=null||frame.practiceControls?.O!=null||frame.armorActive!=null?r.art:lowArts||fox||tea||formed||frame.concealTrial?eyeArt:interact?findArt:r.art;
      }
      const stroke=value.toFixed(3)+' 1';
      setAttr(ring,'stroke-dasharray',stroke);
    }
  }
  update(frame:HUDFrame){
    if(this.resetCard&&(this.hidden||this.mapOpen||frame.customizing||!this.lastFrame||frame.prompt!==this.lastFrame.prompt||
      frame.promptKey!==this.lastFrame.promptKey||frame.markers[0]?.id!==this.lastFrame.markers[0]?.id))this.resetCard(frame);
    // The old arrival toast can survive a fast T → Q. Refresh only a stale
    // numeric receipt, without retriggering it or erasing a refusal/impact.
    const pool=frame.thunderRecovery;
    if(pool&&pool.charges!==this.lastFrame?.thunderRecovery?.charges){
      const old=/^(?:雷遁落定|金雷竹剑) · 余雷 (\d+)$/.exec(this.ref.note.textContent??'');
      if(old&&Number(old[1])!==pool.charges)put(this.ref.note,'金雷竹剑 · 余雷 '+pool.charges);
    }
    this.lastFrame=frame;this.faceActive=frame.customizing;
    if(this.faceActive)this.closeMap();
    this.root.hidden=!!(this.hidden||this.faceActive);
    if(this.root.hidden)return;
    const {player:p,target,prompt}=frame,els=this.ref;
    this.map.draw(frame,this.mapOpen);
    put(els.inventory,'灵草 '+p.herbs+'　灵珠 '+p.pearls+'　灵石 '+p.stones);
    const qi=bounded(p.qi,p.maxQi),hp=bounded(p.health,p.maxHealth),sta=bounded(p.stamina,p.maxStamina);
    fill(els.hp.firstElementChild as HTMLElement,hp);fill(els.qi.firstElementChild as HTMLElement,qi);
    for(const [el,v,m] of [[els.hp,p.health,p.maxHealth],[els.qi,p.qi,p.maxQi]] as const){
      setAttr(el,'aria-valuenow',number(v));setAttr(el,'aria-valuemax',number(m));
    }
    put(els['HP-num'],'气血 '+number(p.health)+' / '+number(p.maxHealth));
    put(els['MP-num'],'灵力 '+number(p.qi)+' / '+number(p.maxQi));
    this.root.classList.toggle('ink-wounded',hp<.25);
    els.breath.classList.toggle('ink-spent',sta<.9999);
    els.breath.classList.toggle('ink-tired',sta<.23);
    setAttr(els.remain,'stroke-dasharray',sta.toFixed(3)+' 1');
    els.interact.hidden=!prompt;
    const shortcut=frame.promptKey===undefined?'F':frame.promptKey
    const badge=els.interact.firstChild as HTMLElement
    badge.hidden=shortcut===null;put(badge,shortcut??'')
    ;(els.interact as HTMLButtonElement).disabled=shortcut===null
    if(prompt){
      const head=shortcut?new RegExp('^(?:按\\s*)?[\\[【]?'+shortcut+'[\\]】]?\\s*[·：:｜|]?\\s*','i'):null
      put(els.interact.lastChild as HTMLElement,head?prompt.replace(head,''):prompt)
    }
    const ward=frame.swordWard,receipt=els['ward-contact'];
    receipt.hidden=!ward?.receipt;
    put(receipt,ward?.receipt??'');
    receipt.classList.toggle('ink-exposed',!!ward?.exposed);
    this.updateArt(frame,qi);
    const lit=!!target&&target.health>0;
    els.threat.hidden=!lit;
    if(target&&lit){
      put(els.enemy,(frame.pursuing?'追击 · ':'')+target.name+(target.kind==='boss'&&target.phase?'　·　'+(['','壹','贰','叁'][target.phase]??target.phase):''));
      const warn=bounded(target.telegraph);
      els.threat.classList.toggle('ink-warning',warn>0);
      fill(els.flesh.firstElementChild as HTMLElement,bounded(target.health,target.maxHealth));
      fill(els.break.firstElementChild as HTMLElement,bounded(target.posture,target.maxPosture||100));
      fill(els.signal,warn);
    }
  }
  dispose(){
    clearTimeout(this.timer);
    window.removeEventListener('keydown',this.offM,true);
    this.root.remove();
  }
}

