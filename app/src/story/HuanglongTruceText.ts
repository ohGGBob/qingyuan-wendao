import type {SummitStory} from './HuanglongRules';
import {secondDemand} from './HuanglongTruceRules';
type Subtitle=(who:string,text:string,action?:string)=>void;

export function truceText(q:SummitStory,set:Subtitle){
 const t=q.elapsed;
 if(q.stage==='draw'){
  if(q.page===0){
   if(t<1.92)set('稍后 · 残卷','八卦图落回手中时，绢上已是千百个破洞。马道友看了许久，终究还是收了起来。','望向高处 · F');
   else set('窟耀',t<2.72?'蛟背一沉。窟耀也伤了元气，仍不肯退。':'他一踏蛟首，周身又腾起一层烈焰。','望向高处 · F');
  }else if(q.page===1){
   set('高瘦法士','窟上师，且慢！二位都已损耗不轻。这一阵，算作平手可好？','听天南答复 · F');
  }else if(q.page===2){
   if(t<1.04)set('天南阵前','陆姓修士转过头，和谷双蒲对视了一眼。','看双方退回 · F');
   else set('陆姓修士','也好。马道友，回来吧。','看双方退回 · F');
  }else{
   set('首战 · 平手',t<1.54?'马姓老者收回目光，飞身退回同伴身旁。':
    t<3.75?'窟耀收了足下火蛟，随后也飞回高处。':'陆姓修士低声宽慰了几句，马道友的脸色这才缓和下来。','再看阵前 · F');
  }
 }else if(!q.page){
  if(t<1.13)set('慕兰阵中','黑袍人凑近高瘦法士，低声说了几句。','主动请战 · F');
  else if(t<secondDemand.line)set('两阵之间','黑袍人独自飘落，停在刚才风火交击的地方。','主动请战 · F');
  else if(t<secondDemand.reaction)set('黑袍人','这一场要分生死，谁也休想再叫停。','主动请战 · F');
  else if(t<secondDemand.consider)set('天南阵前','陆道友和谷双蒲闻言变色，却都没有出阵。','主动请战 · F');
  else set('天南阵前','先前已有两名元婴修士死在这类陌生法士手里，两人都不敢轻易应战。','主动请战 · F');
 }else if(q.page===1){
  if(t<.98)set('韩立','这一场，我去。','化青光出阵 · F');
  else set('陆姓修士','韩道友，务必小心。有变故，我们三人会接应你。','化青光出阵 · F');
 }else{
  if(t<=2.98)set('韩立','他只是一笑。青光从衣襟间亮起，转眼间冲天而起。','青光升空');
  else set('阵前 · 应战','韩立在黑袍人对面停下。两人隔空而立。','看向阵中 · F');
 }
}

export function truceSense({stage,page,elapsed:t}:SummitStory){
 if(stage==='draw'){
  if(!page)return t<1.92?'图上灵气已弱':t<2.72?'赤气伏在蛟首':'火势复起，气息却已见疲';
  if(page===3)return t<1.54?'两股气息渐远':t<3.81?'热流回卷，火气渐散':'两边气息各归本阵';
  return '两股灵力俱疲';
 }
 if(!page)return t<1.13?'两阵间余波未平':t<secondDemand.line?'一缕阴气正往下落':'阴气逼近，来路难辨';
 if(page===1)return '对面阴气沉沉，来历不明';
 return t<.49?'青光渐起':t<2.43?'风声扑面，阴气愈近':'阴气就在面前，来历难辨';
}
