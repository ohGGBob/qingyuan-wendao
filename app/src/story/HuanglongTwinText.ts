import type {TwinFlightFrame} from './HuanglongTwinMotion';
import type {TwinStage} from './HuanglongTwinRules';
type Setter=(who:string,line:string,action:string)=>void;
export function twinText(stage:TwinStage,page:number,elapsed:number,play:TwinFlightFrame|undefined,touch:boolean,finished:boolean,set:Setter){
 if(stage==='siegeDrive'){
  if(!page)set('乐上师 · 金圈','她把手一扬。金光掠过雾沿，朝巨犀的蓝角飞去。','看巨犀冲阵 · F');
  else if(page===1)set('阵前 · 巨犀',elapsed<2.57?'巨犀先奔入绿雾。法士还没有越过它。':
   '残余禁制接连亮起：火、冰、雷和土刺没能挡下巨犀。它冲到第一个无雾的空地。','看首处空地 · F');
  else set('稍后 · 首处无雾处','部分法士在巨犀之后跟进。画面切到雾海里的守阵一侧。','转看慕容兄弟 · F');
 }else if(stage==='twinRole'){
  set('操控切换 · 慕容兄弟','这一段由你给两柄银戈引路。走位、引戈时机是试游玩法，不是在替韩立施法。','接手双戈 · F');
 }else if(stage==='twinFlight'){
  const steer=touch?'横推左侧摇杆':'按 A 或 D';
  if(play?.phase==='reset')set('慕容兄弟','这次没让两戈绕开截光。收住手，等下一道起势。','交戈落雷 · Q');
  else if(play?.phase==='rush')set('两道银光','已从截光侧方掠过！放开操控，两戈正提速移到巨犀头顶。','交戈落雷 · Q');
  else if(play?.phase==='poised')set('慕容兄弟',play.settled?'两戈已到巨犀头顶。现在交击。':'松开移动，把两戈稳在头顶两侧。','交戈落雷 · Q');
  else set('雾中引戈','红、蓝截光迎面而来。'+steer+'，让两戈向同一侧弧绕，再等它们掠过。','交戈落雷 · Q');
 }else if(finished){
  set('银戈合击','两柄银戈于半空互击，粗弧落在巨犀头上。这个选段到落雷为止。','重看开篇 · F');
 }else set('银戈合击','两戈交叉，银光在巨犀头顶聚拢。','看银雷落下');
}
