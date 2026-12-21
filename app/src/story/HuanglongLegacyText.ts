import type {Counter} from './HuanglongLightningRules';
type Subtitle=(who:string,text:string,action?:string)=>void;

export function legacyText(q:Counter,ready:boolean,set:Subtitle){
 const {stage:id,page,elapsed:t}=q;
 const cue=(action:string,watch:string)=>ready?action:watch;
 if(id==='wisp'){
  if(t<.46)set('稍后 · 大殿内','一团金芒裹住了蛇怪的元婴。',cue('摄起遗物 · F','金芒合拢'));
  else if(t<2.19)set('大殿内','只余一缕青烟。连瞬移的机会都没能等到。',cue('摄起遗物 · F','青烟渐散'));
  else set('马、陆二人','陆道友半晌没合上嘴。马老者握着戒尺，一言不发。',cue('摄起遗物 · F','二人愕然'));
 }else if(id==='lift'){
  // Seeing the two items is necessary, but is not yet permission to scan.
  // Point the player to K on the very frame the action becomes available.
  if(ready)set('韩立','两物悬在掌上。用神识略扫一眼。','神识略扫 · K');
  else set('韩立','韩立抬起一只手。地上的储物袋和蓝色飞叉应声而起。','摄物中');
 }else if(id==='verify'){
  set('韩立',t<1.10?'神识从掌上两物掠过。':'韩立收回神识，望向陆道友。',cue('抛给陆道友 · F','神识掠过'));
 }else if(id==='handback'){
  if(!page)set('殿中',t<1.18?'韩立手腕一翻。':'陆道友接住了飞叉和储物袋。',cue('交代去向 · F','两物易手'));
  else if(page===1)set('韩立','这件法宝，还有袋里的东西，烦请陆道友原封交回御灵宗，免得再生枝节。',cue('听他答复 · F','韩立嘱托'));
  else if(page===2)set('陆姓修士','好，就照韩兄说的办。',cue('看向马道友 · F','陆道友应下'));
  else set('马姓老者',t<.92?'马老者欲言又止。':'他有些尴尬地收起戒尺。',cue('向二人辞行 · F','马老迟疑'));
 }else if(id==='farewell'){
  if(!page)set('韩立','我先回去歇一歇。法士若再来，遣人唤我便是。',cue('听他回话 · F','韩立辞行'));
  else if(t<1.11)set('陆姓修士','韩兄放心去吧。我和马道友守在这里。',cue('走出大殿 · F','陆道友作答'));
  else set('韩立','韩立微微一笑，向二人拱了拱手。',cue('走出大殿 · F','韩立拱手'));
 }else if(id==='leave'){
  set('韩立 · 心念',t<2.59?'方才若不出手，只怕那蛇怪已经走脱了。':'动用了乾蓝冰焰和辟邪神雷又如何？如今元婴已成，倒不必再事事藏拙。',
   ready?'再望黄龙山 · F':'步出大殿');
 }
}
