import {isPursuit} from './HuanglongPursuitRules';
import {pursuitText} from './HuanglongPursuitText';
import type {LotusAimFrame} from './HuanglongLotusAim';
import type {LotusStage} from './HuanglongLotusRules';
type Say=(actor:string,line:string,action:string)=>void;
export function lotusText(q:{stage:LotusStage;page:number;elapsed:number},done:boolean,a:LotusAimFrame|undefined,touch:boolean,set:Say){
 const {stage,page,elapsed:t}=q;
 if(isPursuit(stage)){pursuitText(stage,t,done,a,touch,set);return}
 if(stage==='lotusEntry'){
  if(!page)set('另处 · 雾中的青珠','绿衫法士祭起青珠。青丝散作疾风，拨开了眼前的一片雾。','看雾后的人 · F');
  else if(page===1)set('乐上师','韩立早已等在雾后。她先探看四周，这才认出上方那团金云也是他的灵虫。','看她如何应战 · F');
  else set('阵中 · 白缎与木鼎','她身前浮出白缎，手心又托起一只淡黄木鼎。下一幕转到白莲已经凝成以后。','稍后 · F');
  return;
 }
 if(stage==='lotusLead'){
  set('稍后 · 白莲已凝','她把法力凝成白莲，木鼎仍在掌中。','引阴魔斩 · F');return;
 }
 const walk=touch?'推左杆':'按 A/D';
 if(stage==='lotusAim'){
  const movement=a?.phase==='ready'?'右臂阴气已聚稳。沿对准的方向挥出。':
    a?.phase==='settle'?'方向已经对了，松开移动把右臂稳住。':'右臂在聚气。'+walk+'，让指示线落在白莲上。';
  set('韩立 · 右臂聚阴',movement,'阴魔斩 · G');
 }else if(stage==='lotusCut'){
  set(t<.74?'黑红月片':'白莲幻影',t<.74?'光片掠向白莲。对面的法士吐出一口白气。':
   '光片虽然切进莲影，却在里面越来越慢，终于被困住了。','换千重峰 · F');
 }else if(stage==='lotusAimPeak'){
  const movement=a?.phase==='ready'?'黑峰的落点已对准旧莲影。抛起古宝。':
    a?.phase==='settle'?'松开移动，稳住峰的落点。':'让峰的落点落在旧莲影，不追人物。'+walk+'可微调。';
  set('韩立 · 祭古宝',movement,'千重峰 · X');
 }else{
  set('千重峰',t<1.40?'掌中黑物越涨越大，向莲影上空升去。':t<3.08?'她与白莲、木鼎一起借风离开，原处只剩淡淡的莲影。':'千重峰压碎的只是残影。她已经遁到了另一侧！','追上白莲 · F');
 }
}
