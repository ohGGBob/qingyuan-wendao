import type {SummitStory} from './HuanglongRules';
import {inhaleEnd,noteIn,standSeconds} from './HuanglongQuietRules';
import type {Vector3} from 'three';
type SetText=(who:string,text:string,action?:string)=>void;
export function quietText(q:SummitStory,p:Vector3,near:boolean,touch:boolean,set:SetText){
 const t=q.elapsed;
 if(q.route){
  const r=q.route,back=r.returning;
  if(back&&t<standSeconds){set('韩立','他敛去青光，起身往殿里去。');return}
  const goal=back?'进殿听报':'凝神入定';
  const label=back?r.room?'出静室':r.stair?'沿阶下楼':'回议事厅':
    r.room?'静室就在前面':r.stair?'沿阶上楼':'往西阶去';
  const guide=touch?'向上推住摇杆，松手停步。':'按住 W 沿路走，松手停步。';
  set(label,near?(back?'殿里比方才多了几张陌生面孔。':'已经到了二楼。在蒲团前坐下。'):guide,
    near?goal+' · F':'↑ '+r.distance(p).toFixed(1)+' 米');
  return;
 }
 switch(q.stage){
  case 'attune':set('二楼静室','韩立闭目盘坐，十指结印。','运诀 · F');break;
  case 'fire':
   if(!q.page)set('紫罗极火','乾蓝冰焰与六翼霜蚣的寒气相融，凝成掌间这一小团紫火。','听银月说 · F');
   else set('银月 · 心声','主人，你看这火，比我头回见时又厉害了。','收火 · F');
   break;
  case 'recall':
   if(!q.page)set('韩立',t<inhaleEnd?'一呼一吸间，紫焰收作一线。':'可惜只能炼出这么一点。若能打开虚天鼎……','听下去 · F');
   else set('银月 · 心声','那件通天灵宝的本事，只怕比我说的还要大。','侧耳 · F');
   break;
  case 'message':
   if(q.page)set('白光传讯','白光绕了一匝，又从东窗飞了出去。');
   else if(t<noteIn)set('东窗','窗外忽然闪过一道白光。');
   else set('李缨宁 · 传音','韩师伯，马前辈他们回来了！慕兰人就快到了，请速来大殿。','听罢 · F');
   break;
  case 'council':
   if(!q.page)set('议事厅','谷双蒲和陆姓修士早已在场。马姓老者带回一名锦袍修士。','看清来人 · F');
   else if(q.page===1)set('锦袍修士','那人脸色苍白，背脊微驼。慕容兄弟和两名陌生的结丹修士在一旁静听。','看向身侧 · F');
   else set('李缨宁','众人面色凝重。缨宁一见韩立，转过头来，微微一笑。','望向山外 · F');
   break;
 }
}
