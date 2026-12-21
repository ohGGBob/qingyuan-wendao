import {venomAt} from './HuanglongVenomBreach';
import type {Counter} from './HuanglongLightningRules';
type Subtitle=(who:string,text:string,action?:string)=>void;

export function affixText(q:Counter,ready:boolean,set:Subtitle){
 const {stage:id,page,elapsed:t}=q;
 const cue=(action:string,watch:string)=>ready?action:watch;
 if(id==='witness'){
  if(!page)set('稍后 · 殿外','银幕内雷火交织。谷长老竟是慕兰的奸细，这话传到御灵宗，单凭一面之词，谁肯信？',cue('说说你的主意 · F','殿外商议'));
  else if(page===1)set('韩立','三人各有师门，难道会串通起来陷害御灵宗？再把探来的消息一并送回去，真伪自可查明。',cue('听陆道友说 · F','韩立陈词'));
  else if(page===2){
   if(t<.63)set('陆姓修士','韩道友说得有理。我这里，还有一样东西。',cue('听马道友说 · F','陆道友答话'));
   else set('陆姓修士','方才那番问答，我已用秘术记在这枚玉简里了。',cue('听马道友说 · F','陆道友答话'));
  }else set('马姓老者','这下便有凭据了。可惜卜道友重伤闭关，不然又多一位见证人。',cue('继续商议 · F','马老答话'));
  return;
 }
 if(id==='hiss'){
  if(t<.43)set('殿外','三人又低声商量了几句。',cue('转向银幕 · F','低声商议'));
  else set('殿外','银幕里忽然响起一阵嘶嘶声。三人对望一眼，一时都没再说话。',cue('转向银幕 · F','罩内异响'));
  return;
 }
 if(id==='claw'){
  if(t<.54)set('银幕之前','陆道友刚要有所动作，雷火深处闪过一抹绿光。',cue('看陆道友施诀 · F','绿光乍现'));
  else if(t<1.37)set('银幕之前','一只绿爪从雷火中探出，接连击在光壁上！',cue('看陆道友施诀 · F','绿爪连击'));
  else set('陆姓修士','方才连一道涟漪也没有……他哪来的余力，竟能撼动整座禁制？',cue('看陆道友施诀 · F','余波未平'));
  return;
 }
 if(!page){
  if(t<1.32)set('殿外','陆道友神情一凛，双手掐诀。',cue('看清罩内 · F','陆道友掐诀'));
  else set('殿外','白光没入银幕。里面的雷声陡然一断，火光也随之熄灭。',cue('看清罩内 · F','雷火止息'));
 }else if(t<.47)set('殿外','雷火散去，三人向罩内望去。','雷火渐散');
 else if(t>=venomAt.spit)set('银幕之内','蛇怪吐出一道紫黑毒涎，正扑向银幕。','毒涎奔袭');
 else set('银幕之内','马、陆倒吸一口冷气。谷双蒲已不见踪迹，立在那里的，竟是一头半人半妖的蛇怪。',cue('稍后 · F','身形渐明'));
}
