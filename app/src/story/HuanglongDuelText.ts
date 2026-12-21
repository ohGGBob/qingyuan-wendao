import {truceText} from './HuanglongTruceText';
import type {SummitStory} from './HuanglongRules';
import {firstRush,finalRush,type SealFlow} from './HuanglongSealFlow';
import {canopyGlimmer} from './HuanglongSealCanopy';
import {kuVolleyAt,maFeedCutEnd} from './HuanglongSealReply';
import {openingEye,pennantTime,pennantMeet} from './HuanglongDuelRules';
import type {WindCounter} from './HuanglongWindCounter';
import type {HuanglongSilverAim} from './HuanglongSilverAim';
type Subtitle=(who:string,text:string,action?:string)=>void;
export function duelText(q:SummitStory,set:Subtitle,wind?:WindCounter,touch=false,seal?:SealFlow,aim?:HuanglongSilverAim,canCall=false){
 if(q.stage==='draw'||q.stage==='accept')return truceText(q,set);
 const t=q.elapsed;
 if(q.stage==='wind'&&!q.page){
  const who='马道友 · 太玄八卦图';
  if(!wind||wind.phase==='prepare')return set('稍后 · 火海之中','马道友双手结印。执掌白风，先卷左焰，再扫右焰。','翻图起风');
  if(wind.phase==='ready'){
   const state=aim?.state(q);
   const steer=touch?'用左侧摇杆':'用 WASD';
   if(state==='ready')return set(who,'准星已稳在窟耀身上，银虹不指向火蛟。','发银虹 · F');
   if(state==='settle')return set(who,'已对准窟耀。松开方向，等风势站稳。','松手稳势');
   return set(who,'火势已退。'+steer+'把准星移到窟耀身上，不要瞄上方的火蛟。','对准窟耀');
  }
  if(wind.count===2)return set(who,'两翼的火势都退了。松手，让风柱回正。','收风 · 松手');
  const left=wind.target==='left',way=left?'左':'右';
  const move=touch?'在屏幕左半边向'+way+'滑住':'按住 '+(left?'A':'D');
  const action=left?'向左卷火':'向右卷火';
  const warning=wind.phase==='missed'?'漏过了，火浪又卷回来！':wind.phase==='caught'?'左焰已退，转向右侧！':way+'侧火浪逼近。';
  if(wind.lane===wind.target)return set(who,'白风已迎上'+way+'焰，保持方向，等火浪卷入。',wind.braced?'风火相接':'稳住白风');
  set(who,warning+move+'，用白风兜住它。',action);
 }else if(q.stage==='wind'){
  set('风柱之中',t<.94?'一道银虹绕过火蛟，直取窟耀。':'窟耀扬手抛出赤红飞刀。两道光在半空纠缠，谁也没能再进一寸。','看窟耀起幡 · F');
 }else if(q.stage==='cloud'){
  if(!q.page){
   if(t<pennantMeet)return set('窟耀 · 祭幡','窟耀手中两面赤幡迎风而长，两股火柱朝蛟首上方汇去。','等双焰会合');
   return set('窟耀 · 引蛟',canCall?'两股火柱已经合在一处。趁火云聚起，吐息催动火蛟。':'看清两面幡旗的火柱在蛟首上方会合。',canCall?'吐息引蛟 · F':'看清双焰');
  }
  const flight=pennantTime(t,q.page);
  set(flight<3.05?'窟耀 · 引蛟':'韩立 · 观战',flight<1.98?'一缕红色精气从窟耀口中飞向蛟首。':
   flight<3.05?'火蛟受了精气，摇头长吟，直钻进火云。':'云中再看不见蛟影，火云却在缩小。用韩立的清明灵眼细看。','清明灵眼 · J');
 }else if(!q.page){
  set('韩立 · 灵眼',t<openingEye?'韩立双眼微眯，眸底蓝光一闪。':t<openingEye+2.66?
   '原来它躲在云里，正大口吞着火云！':'火云消尽。蛟身暴涨，巨口里一双长牙露了出来。','看向马道友 · F');
 }else{
  if(!seal||t<canopyGlimmer)return set('马姓老者',t<1.03?'风火散尽，老者双手扣住卷轴，迎着巨蛟抬头。':'卷轴脱手，化作霞光，没入高处。','看卷轴升天');
  if(t<kuVolleyAt)return set('太玄八卦图','五色霞光垂落。蛟口的赤芒只让巨图稍顿。','看阵图落下');
  if(t<firstRush)return set('窟耀 · 双掌','窟耀扬手，火球打在图底，阵图未被撼动。','阵图仍在落下');
  if(t<finalRush){
   const right=seal.side>0,way=right?'右':'左';
   const aim=touch?'左侧摇杆向'+way+'推到底':'按住 '+(right?'D':'A');
   const title='太玄八卦图 · 困敌';
   if(seal.struckSide===seal.side)return set(title,right?'右侧火光被逼回。留意左翼！':'左侧火光被逼回。窟耀开始强催火灵。','反震');
   const heading=right?(t<maFeedCutEnd?'窟耀与火蛟都已入阵。马道友盘坐持阵。':'马道友继续供阵，右侧红焰逼近。'):'红焰转向左侧！';
   set(title,heading+'可'+aim+'，让白光截住红焰。',seal.lane===seal.target?'守住阵壁':'向'+way+'移阵');
  }else{
   set('火灵 · 破阵',seal.sinceBurst<0?'窟耀不惜损耗火灵元力，强冲阵壁！':'阵图被冲破，窟耀脱困。两人的气息都弱了下去。',seal.cleared?'看残卷 · F':seal.sinceBurst<0?'阵图将破':'阵图已破');
  }
 }
}
