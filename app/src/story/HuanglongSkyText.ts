import type {SummitStory} from './HuanglongRules';
type SetText=(who:string,text:string,action?:string)=>void;
export function skyText(q:SummitStory,set:SetText){
 const t=q.elapsed;
 if(q.stage==='fogGate'){
  if(!q.page)set('稍后 · 雾海外','高瘦法士挟着一团青光，靠近黑袍人，问道：“天哭先生，现在动手么？”','听他回答 · F');
  else set('黑袍人','“等等。有人要出来了。”话音落下，山下的雾海忽然翻涌。','随众出阵 · F');
 }else if(q.stage==='flight'){
  set('七道遁光','韩立、陆姓修士、马姓老者、谷双蒲在前。冲虚子与两名天台谷修士跟在后面。');
 }else if(!q.page){
  set('韩立 · 心念','那黑袍人身上的阴气，怎么有些像玄骨上人？仔细看去，又不太一样。','抬头 · F');
 }else if(q.page===1){
  set('慕兰阵前',t<2.85?'群中一人身缠怪蟒，忽然裹在一团烈火里，朝下飞来。':'火球停在上方五六十丈处。隔了这么远，热浪仍扑面而来。','听他开口 · F');
 }else{
  set('拜火部大上师 · 窟耀','我叫窟耀。诸位既已出阵，这一场是单打，还是一起上？','执图迎战 · F');
 }
}
