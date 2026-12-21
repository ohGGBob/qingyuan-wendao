import {clashText,isClash} from './HuanglongLampClashRules';
import type { LotusAimFrame } from './HuanglongLotusAim';
import {bellText,isBell} from './HuanglongBellRules';
import type { PursuitStage } from './HuanglongPursuitRules';

export function pursuitText(stage:PursuitStage,t:number,done:boolean,frame:LotusAimFrame|undefined,touch:boolean,
 set:(voice:string,line:string,action:string)=>void){
 if(isClash(stage))return clashText(stage,t,done,frame,touch,set);
 if(stage==='lotusMelt'&&t>=7.16)return set('铜灯 · 银钟熔落','银汁散去，乐上师的空手又伸向灯芯。韩立看见了。','看第二朵灯花 · F');
 if(isBell(stage))return bellText(stage,t,done,frame,touch,set);
 const go=(side:-1|1)=>touch?(side===1?'向右推左杆':'向左推左杆'):(side===1?'按住 D':'按住 A');
 const place=(hint:string,cast:string)=>frame?.phase==='ready'?cast:
  frame?.phase==='settle'?'到位了。松开移动，稳住一瞬。':hint;
 switch(stage){
  case 'lotusPursue':
   set('韩立 · 转指追剑',place('她在右侧！'+go(1)+'，把困在旧影里的月刃和飞剑转向白莲。','月刃已脱困。剑随指走，别再撞向空处。'),'催剑 · G');break;
  case 'lotusBlink':
   set('韩立 · 风雷翅',t<.85?'蓝盾收回。巨手松开冻住的雪雕，化作黑光追去。':
    place((touch?'往任一侧推左杆':'按住 A 或 D')+'，选一侧雷遁，避开当面的剑路。','侧面已留出空隙。趁冰焰正盛，近身破罩！'),'雷遁近身 · X');break;
  case 'lotusRecoil':
   set(t<1.3?'乾蓝冰焰':t<3.1?'白莲反震':'虫甲受创',
    t<.92?'乐上师这次没躲。白莲一沉，竟没入了她的头顶。':
    t<1.53?'蓝焰按碎木鼎的护罩。一片白瓣挡在掌前。':
    t<3.08?'韩立倒飞出去，随即赶到的群剑也让莲瓣弹开了。':
    '胸前一阵剧痛。袍下的三色虫甲，已经凹裂。','查看虫甲 · F');break;
  case 'lotusMend':
   set('韩立 · 以手拂甲',place(!frame?.depth?go(-1)+'，从裂缝左端起手。':
     '沿甲片从左向右拂过。'+go(1)+'，让青光扫至末端。','裂缝已合。收回青光，看看她手里多了什么。'),'收势 · G');break;
  case 'lotusGather':
   set(t<1.82?'乐上师 · 铜灯':'韩立 · 诱敌',
    t<1.82?'她手中多了盏青铜油灯，锈迹斑斑。韩立认不出它的来历。':
     t<3.18?'先把散落在外的法宝收回来。':'银弧一闪，韩立已提起冰雕。雾里还有一处可用。','携雕入雾 · F');break;
  case 'lotusFlight':
   set('雾中 · 雷遁与风遁',place(!frame?.depth?'她已踏莲追来。'+go(-1)+'，携冰雕从左侧雾隙切入。':
    '风声又近了。'+go(1)+'，绕过右侧雾壁后停住。','就是这里。停下遁光，用掌心的金弧震碎冰雕。'),'金弧碎冰 · X');break;
  case 'lotusShards':
   set(t<1.34?'金弧 · 雪雕碎裂':'雾散 · 悬冰',
    t<1.34?'冰与雪雕一同碎开。风声已到身后。':'乐上师踏莲驱雾。奇怪，空中的蓝色冰屑竟一片都不落。','看冰中白光 · F');break;
  case 'lotusSweep':
   set('韩立 · 试截器灵',place((t<.27?'她抬起空手，指向空中的冰屑。':'碎冰里冒出白光。')+go(-1)+'，将掌中青霞对准白光。','白光要脱离冰屑了。试用青霞卷住它。'),'放出青霞 · G');break;
  case 'lotusReturn':
   set(t<1.85?'青霞落空':'雪雕与白缎',
    t<1.85?'慢了一步。青霞卷过碎冰，乳白灵光已奔回乐上师身前。':
     t<3.54?'白光又凝成雪雕。它还活着，却已不如先前有精神。':
      '雪雕翻身上冲，化作一条白缎，飘回她身上隐去了。','看向铜灯 · F');break;
  case 'lotusLamp':
   if(t>=2.38)set('灯芯 · 婴火','她没有回答。灯芯上慢慢亮起一点青光。','翻掌取阵器 · F');
   else set('韩立 · 铜灯何来',t<1.33?'她既知雾中另有布置，为何还敢追来？韩立问起她手里的古灯。':'她没有作答，一团婴火直扑灯芯。','看向灯芯');
 }
}
