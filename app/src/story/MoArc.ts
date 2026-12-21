import * as T from 'three';
import type {CanonPlace} from '../world/CanonRegion';
import type {WorldBuilder} from '../world/WorldBuilder';
export const moPlaces:CanonPlace[]=[
 {id:'moReturn',name:'神手谷 · 药堂门前',actor:'墨大夫',x:45,z:561},
 {id:'deadline',name:'神手谷 · 药堂',actor:'墨大夫',x:45,z:561},
 {id:'exchange',name:'七玄门 · 后山僻径',actor:'厉飞雨',x:14,z:582},
 {id:'learnMoves',name:'神手谷 · 林间',actor:'厉飞雨带来的剑法',x:51,z:545},
 {id:'lastPreparations',name:'神手谷 · 弟子房',actor:'案边的行囊',x:54,z:554},
 {id:'moDuel',name:'神手谷 · 堂前',actor:'墨大夫',x:43,z:556},
 {id:'binding',name:'神手谷 · 堂前',actor:'定神符',x:43,z:556},
 {id:'soulMo',name:'神手谷 · 堂前',actor:'识海 · 第一团光',x:43,z:556},
 {id:'soulYu',name:'神手谷 · 堂前',actor:'识海 · 第二团光',x:43,z:556},
 {id:'awake',name:'神手谷 · 堂前',actor:'醒来',x:43,z:556},
];
export const moDialogue=[
 '他又回到了谷里，开口先问口诀练到了哪一步。你想试探他的来意，他却要你先留在堂前。',
 '墨大夫掌握着解药。他不愿说明自己的真正计划，只用期限逼你继续练功。你只能先稳住他，再设法留几手准备。',
 '厉飞雨知道你救过他，愿意帮你在门中打听。你要找的不是大开大合的刀法，而是体力不占优势也能习得的本事。',
 '这套眨眼剑法并不靠强横内力取胜。先记下剑法和相配的罗烟步，再在这里把步子练熟。它们仍是凡俗武功。',
 '日子近了，药堂不再是可以随意出入的地方。把几样随身物都带上，去见墨大夫。你不知道他还藏着什么。',
 '墨大夫用了魔银手，你靠罗烟步避开来势。一时抢到空当，也没有揭开他最后那张底牌。',
 '黄符一动，身体竟不听使唤。他逼近过来，你无法靠再挥一剑来脱身，念头却还没有失去知觉。',
 '神识中第一团异光扑来。守住自己的念头，别放任外来的意志占去身体。',
 '另一团神念随后闯入。等双方的气息再分开，方能辨出是余子童。不能在这里把身体让给它。',
 '你终于醒来。闯入识海的外来神念已经落败，事情才告一段落。回想起来，墨大夫教给你的口诀，根本不是寻常武功。'
];
export const moButtons=['去药堂','暂且应下','托他打听剑法','留下步法','去堂前见他','下一步','意识转沉','稳住神识','夺回主动','起身'];
// Local dramatic controls, intentionally not a general real-world sword lesson.
export type Reply='避势'|'进击'|'守神';
const paths:Record<string,readonly Reply[]>={moDuel:['避势','进击','避势'],soulMo:['守神','避势'],soulYu:['避势','守神']};
export function challengeFor(id:string){return paths[id]??[]}
export function answerChoice(id:string,index:number,action:Reply){return challengeFor(id)[index]===action?index+1:Math.max(0,index-1);}
export class MoArcProps {
 private readonly root=new T.Group();
 private readonly pulse=new T.Group();
 private readonly lights:T.MeshBasicMaterial[]=[];
 constructor(scene:T.Scene,world:WorldBuilder){
  this.root.name='神手谷 · 对决意象';
  this.root.position.set(43,world.ground(43,556),556);
  scene.add(this.root);this.root.add(this.pulse);
  for(let i=0;i<3;i++){
    const col=[new T.Color(2.30,.44,.29),new T.Color(.37,1.82,1.35),new T.Color(.85,.47,1.47)][i];
    const m=new T.MeshBasicMaterial({color:col,transparent:true,opacity:.71,toneMapped:false,depthWrite:false});this.lights.push(m);
    const mesh=new T.Mesh(new T.SphereGeometry(.18-i*.029,14,8),m);
    mesh.position.set((i-1)*.38,1.12+Math.sin(i*.78)*.24,0);this.pulse.add(mesh);
  }
  this.root.visible=false;
 }
 update(stage:number,t:number,focus:number){
  this.root.visible=stage>=25&&stage<=29;
  if(!this.root.visible)return;
  this.pulse.rotation.y=t*.83;
  this.pulse.scale.setScalar(.67+Math.sin(t*2)*.09+focus*.16);
  this.pulse.position.y=.04*Math.sin(t*2.5);
  this.lights.forEach((m,i)=>m.opacity=i===0?.75-focus*.17:i===1?.52+focus*.14:.36+Math.sin(t*3+i)*.21);
 }
}
