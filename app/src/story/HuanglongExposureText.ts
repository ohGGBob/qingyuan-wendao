import type {Counter} from './HuanglongLightningRules';
type Subtitle=(who:string,text:string,action?:string)=>void;

export function chamberText(q:Counter,complete:boolean,set:Subtitle){
 const {stage:id,page,elapsed:t}=q;
 // The inactive button describes this beat; its key appears only with
 // the existing evidence gate, never from the subtitle clock alone.
 const cue=(action:string,watch:string)=>complete?action:watch;
 if(id==='decoy'){
  if(t<1.03)set('稍后 · 山顶大殿','“怎么没有？分明见他把令牌放进去了……”',cue('看向殿门 · F','袋口轻抖'));
  else set('山顶大殿','那人又将袋口朝下抖了抖。白光一过，地上只有几件粗劣的法器和零星灵石。',cue('看向殿门 · F','杂物落地'));
  return;
 }
 if(id==='green'){
  if(t<.59)set('山顶大殿','那人脸色骤变，一道绿光直奔殿门。',cue('看他如何脱身 · F','绿光掠出'));
  else set('山顶大殿','殿中响起一声长叹。四壁银光纷起，层层罩住门前的绿光。',cue('看他如何脱身 · F','银幕合拢'));
  return;
 }
 if(id==='beast'){
  set('银幕之内',t<1.32?'他一拍腰间，黑甲小兽脱袋而出，直扑前方。':'一声闷响，灵兽倒飞回去。那银幕竟连动也没动。',cue('再看银幕 · F',t<1.32?'灵兽扑出':'银幕未动'));
  return;
 }
 if(id==='azure'){
  if(t<1.24)set('银幕之内','他一咬牙，口中飞出一柄蓝叉，顷刻与遁光合为一体。',cue('听殿中人说话 · F','蓝叉合虹'));
  else if(t<2.61)set('银幕之内','粗大的蓝虹才撞上银幕，就被弹回了数丈。',cue('听殿中人说话 · F','蓝虹倒卷'));
  else set('银幕之内','蓝光在地面上方打了个旋，险些跌了下去。',cue('听殿中人说话 · F','蓝光回旋'));
  return;
 }
 if(!page)set('殿中人声','谷兄，别再试了。整座黄龙山的阵心就在这里，你偏偏闯进了这座大殿。',cue('辨认被困之人 · F','殿中人声'));
 else if(page===1)set('谷双蒲','果然，你还活着。刚才倒下的那个……是九国盟炼制的血肉傀儡？',cue('看向殿外 · F','谷双蒲答话'));
 else if(t<.91)set('大殿门外','一线白光在门外亮起。','白光渐明');
 else set('陆姓修士','不错。刚才与你照面的，是我操纵的替身。没想到连谷兄也未能看破。',cue('看殿外 · F','陆道友答话'));
}
