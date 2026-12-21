import type {SummitStory} from './HuanglongRules';
import type {BlackDuelFrame} from './HuanglongBlackDuel';
import {netShadeGather,netShadeBreath} from './HuanglongNetShade';
type Subtitle=(who:string,text:string,action?:string)=>void;

// In the first exchange EACH new warning locks onto the player's current
// position. The second exchange targets the first stance instead.
function firstNet(set:Subtitle,play:BlackDuelFrame|undefined,touch:boolean,retry:NetCue['retry']){
 const who='稍后 · 两阵之间';
 const move=touch?'推左侧摇杆横移':'按 A 或 D 横移';
 const release=touch?'松开摇杆':'松开方向键';
 switch(play?.phase){
  case 'warning':
   if(retry){
    const dir=retry.side<0?'左':'右';
    if(retry.release)return set(who,'已离开金线。'+release+'，原地等反震过去。','松手稳住');
    const inward=touch?'把左侧摇杆向'+dir+'推':'按 '+(retry.side<0?'A':'D')+' 向'+dir+'横移';
    return set(who,'金线追到外沿了，再往外走也躲不开。'+inward+'。','向'+dir+'横移');
   }
   return set(who,(play.attempt>1?'金线又瞄准了脚下！':'金线瞄准了脚下。')+move+'，到线外一侧的青弧上'+release+'。','横移避震');
  case 'lash':
   return set(who,'反震已到，别再穿过金线。','反震中');
  case 'recover':
   return set(who,'被反震击中。下一道金线会追到脚下，亮起后再横移。','准备换位');
  case 'settling':
   return set(who,'已避开反震。'+release+'，稳住电弧。','稳住电弧');
  case 'ready':
   return set(who,'电弧稳住了。招式亮起时，摇开雷网重新兜住黑丝。','震网重结 · Q');
  default:
   return set(who,'金网已成，黑丝四散觅隙。金线亮起后再横移。走位是试游改编。','等待金线');
 }
}

type NetCue={live:boolean;holding:boolean;footing?:{side:-1|1;onSide:boolean};retry?:{side:-1|1;release:boolean}};
function secondNet(set:Subtitle,play:BlackDuelFrame|undefined,touch:boolean,cue:NetCue|undefined){
 const who='韩立';
 // Proof from the camera and both palms can still be pending after the
 // motion reaches 'ready'. Use the same live guard as the cast button.
 if(cue?.live)return set(who,'电弧已稳。'+(touch?'轻点亮起的招式，再催神雷。':'按 Q 再催神雷，压住阴气。'),'再催神雷 · Q');
 const f=cue?.footing;
 if(!f||play?.stage!=='surge'||play.phase==='off')
  return set(who,'等反震金线亮起，再横移离开原来的站位。','等待金线');
 const dir=f.side<0?'左':'右',side=dir+'侧青弧';
 const move=touch?'把左侧摇杆向'+dir+'横推':'按 '+(f.side<0?'A':'D')+' 向'+dir+'横移';
 const release=touch?'松开摇杆':'松开方向键';
 if(play.phase==='recover')
  return set(who,'反震打散了电弧。等下一道金线亮起，'+(f.onSide?'留在':'再横移到')+side+'。','等下一道金线');
 if(play.phase==='lash')
  return set(who,'反震正经过。'+(f.onSide?'留在'+side+'，不要跨回金线。':'别硬穿金线，下一轮再走'+side+'。'),'反震中');
 if(!f.onSide)
  return set(who,(play.attempt>1?'金线再次亮起。':'金线锁住了原来那一侧。')+move+'，到'+side+'。','向'+dir+'横移');
 if(cue.holding)
  return set(who,'已到'+side+'。'+release+'，让电弧稳住。','松手稳弧');
 if(play.phase==='warning')
  return set(who,'留在'+side+'，先等反震经过。','等待反震');
 return set(who,'留在'+side+'，等电弧稳住，招式才会亮。','等电弧稳住');
}

// 732 opens with the net already present. Do not invent the absent
// opening exchange, identify the shade, or show the later snake here.
export function lightningText(q:SummitStory,set:Subtitle,play?:BlackDuelFrame,touch=false,cue?:NetCue,returnLive=false){
 const t=q.elapsed;
 switch(q.stage){
  case 'net':return firstNet(set,play,touch,cue?.retry);
  case 'surge':
   if(t<.80)set('辟邪神雷','金网应手炸开，弹回的电弧交错织成了更密的一张网。','金弧重结');
   else if(t<netShadeGather)set('辟邪神雷','黑丝撞上收紧的电弧，烧出黑烟。余丝退回网心。','收紧金网');
   else if(t<netShadeBreath)set('金网之内','退回来的黑丝聚出一具小小的墨色形影。','待阴气显形');
   else if(t<3.04||play?.phase==='holding')
    set('金网之内','网心的墨影畏缩着张口，吐出阴气层层护住自己。','待阴气显形');
   else secondNet(set,play,touch,cue);
   break;
  case 'flare':
   if(t<2.1)set('辟邪神雷','两道金弧陡然粗了一截。雷声滚过，阵中再无动静。','雷鸣未歇');
   else if(t<3.6)set('韩立','金光回卷，带来一只乌黑的储物袋。','收回金弧');
   else{
    // The bag shot is already visible, but the original scene gate may
    // still be collecting its proof. Speak the control only once live.
    const prompt=returnLive?(touch?'轻点亮起的按钮归阵。':'按 F 归阵。'):'';
    set('韩立','韩立托住储物袋，抬眼往高处一扫。'+prompt,returnLive?'化青虹归阵 · F':'稍候归阵');
   }
   break;
  case 'home':
   if(t<2.58)set('青虹归阵','青光一闪，韩立已往天南众人身旁飞去。','飞回本阵');
   else if(t<3.72)set('天南阵中','话音仿佛还在耳边，这一阵竟已经结束了。陆、马二人一时怔住。','望向高处');
   else set('慕兰阵中',t<4.77?'高瘦法士和窟耀相顾无言。':'两位上师耳边，忽然响起极轻的传音。',t>5.15?'转看山中 · F':'凝神');
 }
}

export function lightningSense({stage,elapsed:t}:SummitStory){
 if(stage==='net')return '金弧之内，阴气四散';
 if(stage==='surge')return t<.82?'金光乍分，旋即再合':t<1.84?'阴气触网，散作黑烟':t<2.95?'黑丝退向一处':'阴气层层环绕';
 if(stage==='flare')return t<1.4?'雷光愈盛，阴气正弱':t<2.10?'雷声未歇，阴气已散':t<3.6?'金弧正向掌中卷回':'掌中只剩一点余热';
 return t<2.58?'一缕青光掠向下方':'上方动静未明';
}
