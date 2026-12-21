import * as T from 'three';
import { CharacterSculptor } from '../character/CharacterSculptor';
import { STORY_LOCATIONS, type WorldBuilder } from '../world/WorldBuilder';
import type { MapMarker, Player } from '../types';

type Spot=(typeof STORY_LOCATIONS)[number];
type Id=Spot['id'];
type Clue=Exclude<Id,'tea'>;
type Choice='return'|'share';
type Commission='asked'|'carrying'|'delivered';
type Save={met:boolean;clues:Clue[];choice?:Choice;lamp?:Commission};
const key='qingyuan-valley-story-2';
const people={
  tea:{name:'阿岚',role:'青溪镇 · 茶摊掌柜'},
  mill:{name:'老阮',role:'风磨村 · 磨坊匠'},
  ferry:{name:'沈苇',role:'白石渡 · 渡船人'},
  watch:{name:'闻照',role:'望烽站 · 守灯人'}
};
const clues:Record<Clue,{title:string;line:string;detail:string}> = {
  mill:{title:'磨盘下的铜签',line:'枫叶逆风不是头一回。石殿那群人上山时，也有三日吹南风。铜签挡住了磨盘，我本以为是哪家孩子丢的。',detail:'铜签刻着石殿的封脉图。被截住的灵水原本会流经风磨村。'},
  ferry:{title:'渡船人交出的旧帛',line:'前些天，我替石殿运过药。后来河浅得撑不动船，他们又来买走了所有盐。你看看这张账，不像在给死人祭祀。',detail:'旧帛记载药材都送往石殿后面的避寒旧村。'},
  watch:{title:'守灯人抄下的阵图',line:'是我点的烽。北面的村子太冷，南面却快没水了。水可以分，名字不必刻在谁的功德碑上。',detail:'阵图标出了两股水脉的分岔：既能恢复旧渠，也能分引给两地。'}
};
interface Resident { spot:Spot; actor:CharacterSculptor; anchor:T.Vector3; idleHeading:number }
export class ValleyStory {
  private state:Save={met:false,clues:[]};
  private folk:Resident[]=[];
  private readonly pane=document.createElement('section');
  private readonly logButton=document.createElement('button');
  private previous:HTMLElement|null=null;
  private talk:Id|null=null;
  private journal=false;
  private page=0;
  private mood=0;
  private stamps:T.Object3D[]=[];
  private lookPoint=new T.Vector3();
  private readonly parcel=new T.Group();
  private readonly lamp=new T.Group();
  private favorTalk=false;
  private lastSpeaker:Id|null=null;
  constructor(scene:T.Scene,world:WorldBuilder,private onModal:(v:boolean)=>void,private onNotice:(s:string)=>void){
    try{const raw=JSON.parse(localStorage.getItem(key)||'{}');
      this.state={met:raw.met===true,clues:[...new Set<Clue>((Array.isArray(raw.clues)?raw.clues:[]).filter((v:unknown)=>v==='mill'||v==='ferry'||v==='watch'))],choice:raw.choice==='return'||raw.choice==='share'?raw.choice:undefined,lamp:raw.lamp==='asked'||raw.lamp==='carrying'||raw.lamp==='delivered'?raw.lamp:undefined};
    }catch{}
    STORY_LOCATIONS.forEach((spot,i)=>{
      const actor=new CharacterSculptor(), anchor=new T.Vector3(spot.x,world.ground(spot.x,spot.z,spot.id==='tea'?52.5:Infinity),spot.z);
      actor.apply({...actor.params,height:[-.25,.15,-.15,.42][i],robe:[2,1,0,2][i],hair:[1,1,2,0][i],width:[-.36,.48,-.19,.10][i],chin:[.21,-.58,.06,.28][i],brow:[.17,-.09,.38,.22][i],nose:[-.18,.48,-.1,.39][i],warm:[.15,.42,-.16,.28][i],hairColor:['#2a191d','#555057','#171f29','#202329'][i]});
      actor.parts.sword.visible=false;actor.parts.sky.visible=false;actor.parts.scabbard.visible=false;
      actor.root.position.copy(anchor);actor.root.rotation.y=i*.66;
      this.folk.push({spot,actor,anchor,idleHeading:i*.66});scene.add(actor.root);
    });
    // A reopened channel is visible after the decision, even on reload.
    // Only the shared-channel ending also repairs the light at the border shrine.
    const glyph=new T.TorusGeometry(.60,.023,7,38).rotateX(Math.PI/2);
    const awake=new T.MeshBasicMaterial({color:new T.Color(.27,1.85,1.26),toneMapped:false});
    for(const id of ['tea','watch'] as const){
      const spot=STORY_LOCATIONS.find(v=>v.id===id)!;
      const k=new T.Mesh(glyph,awake);k.name='修复后的引水阵 · '+id;
      k.position.set(spot.x-1.82,world.ground(spot.x-1.82,spot.z+1.4,id==='tea'?52.5:Infinity)+.03,spot.z+1.4);
      scene.add(k);this.stamps.push(k);
    }
    // The commission object is anchored on the pier, not in the dialogue.
    // The same lamp model later hangs lit at the northern gate.
    const x=945.3,z=248.2;
    this.parcel.name='未寄出的灯 · 码头包裹';this.parcel.position.set(x,world.ground(x,z)+.17,z);scene.add(this.parcel);
    this.lamp.name='未寄出的灯 · 望烽站挂灯';this.lamp.position.set(62.85,world.ground(62.85,-1056)+1.87,-1056);scene.add(this.lamp);
    for(const [group,lit] of [[this.parcel,false],[this.lamp,true]] as const){
      const base=new T.MeshStandardMaterial({color:0x704127,roughness:.79});
      const paper=new T.MeshStandardMaterial({color:lit?0xe5a459:0xa58157,emissive:lit?0xff8a45:0,emissiveIntensity:lit?1.2:0,roughness:.89});
      for(const y of [-.19,.19]){
        const cap=new T.Mesh(new T.CylinderGeometry(.153,.172,.047,8),base);cap.position.y=y;group.add(cap);
      }
      group.add(new T.Mesh(new T.CylinderGeometry(.127,.146,.38,8),paper));
      for(let j=0;j<4;j++){
        const a=j*Math.PI*.5+.785;
        const rib=new T.Mesh(new T.CylinderGeometry(.012,.012,.365,5),base);rib.position.set(Math.cos(a)*.146,0,Math.sin(a)*.146);group.add(rib);
      }
    }
    this.paintOutcome();
    this.pane.className='qy-story';this.pane.hidden=true;this.pane.setAttribute('aria-label','青溪见闻');
    this.logButton.className='qy-journal-key';this.logButton.type='button';this.logButton.textContent='见闻 · J';
    this.logButton.addEventListener('click',()=>window.dispatchEvent(new CustomEvent('qingyuan-action',{detail:'KeyJ'})));
    (document.querySelector('.ink-safe')??document.body).append(this.logButton);
    document.body.append(this.pane);
    const announced=(e:KeyboardEvent)=>{if(this.active&&e.code==='KeyM'){e.preventDefault();e.stopImmediatePropagation();}};
    window.addEventListener('keydown',announced,true);
  }
  get active(){return this.talk!==null||this.journal}
  get outcome(){return this.state.choice}
  get lampStage(){return this.state.lamp}
  subject(){
    if(!this.talk)return null;
    const n=this.folk.find(r=>r.spot.id===this.talk);
    return n?this.lookPoint.copy(n.anchor).add(new T.Vector3(0,1.48,0)):null;
  }
  private paintOutcome(){
    this.stamps[0].visible=!!this.state.choice;
    this.stamps[1].visible=this.state.choice==='share';
    this.lamp.visible=this.state.lamp==='delivered';
    this.parcel.visible=this.state.lamp==='asked';
  }
  private save(){try{localStorage.setItem(key,JSON.stringify(this.state))}catch{}}
  private near(p:Player){
    if(p.mode==='fly'||p.mode==='plunge')return undefined;
    return this.folk.find(x=>x.anchor.distanceTo(p.position)<3.5);
  }
  private atParcel(p:Player){
    return this.state.lamp==='asked'&&p.mode==='ground'&&this.parcel.position.distanceToSquared(p.position)<5.76;
  }
  prompt(p:Player){
    if(this.atParcel(p))return '取下灯笼 · 未寄出的灯';
    const n=this.near(p);
    return n?'交谈 · '+people[n.spot.id].name:'';
  }
  markers():MapMarker[]{
    const pins:MapMarker[]=STORY_LOCATIONS.map(s=>({id:'story-'+s.id,x:s.x,z:s.z,label:s.name,kind:'story',active:s.id==='tea'?this.state.met:this.state.clues.includes(s.id)}));
    if(this.state.lamp==='asked')pins.push({id:'favor-pier',x:this.parcel.position.x,z:this.parcel.position.z,label:'未寄出的灯 · 渡口栈桥',kind:'story'});
    return pins;
  }
  update(t:number,p:Player,dt=1/60){
    if(this.talk!==this.lastSpeaker){this.mood=0;this.lastSpeaker=this.talk}
    this.mood+=dt;
    this.folk.forEach(({actor,anchor,idleHeading,spot},i)=>{
      const d=anchor.distanceToSquared(p.position);
      if(d>110**2)return;
      actor.animateDetail(t+i*.93,.09);
      actor.parts.body.rotation.z=Math.sin(t*1.2+i)*.018;
      const speaking=spot.id===this.talk;
      actor.parts.head.rotation.x=Math.sin(t*.72+i)*.038+(speaking?-.065*Math.sin(this.mood*3.1):0);
      const a=actor.parts.arms[1];
      a.arm.rotation.x=speaking?-.15-.11*Math.sin(this.mood*2.96):.026*Math.sin(t*.9+i);
      a.elbow.rotation.x=speaking?-.38+.09*Math.sin(this.mood*2.37):-.06;
      actor.root.rotation.y=d<8**2?Math.atan2(anchor.x-p.position.x,anchor.z-p.position.z):idleHeading;
    });
  }
  hideButton(hide:boolean){this.logButton.hidden=hide||this.active;}
  interact(p:Player){
    if(this.atParcel(p)){this.state.lamp='carrying';this.save();this.paintOutcome();this.onNotice('见闻更新 · 带灯笼去望烽站');return true}
    const n=this.near(p); if(!n)return false;
    this.talk=n.spot.id;this.page=0;this.favorTalk=false;this.show();return true;
  }
  toggleJournal(){
    if(this.active){this.close();return}
    this.journal=true;this.show();
  }
  close(){
    if(!this.active)return;
    this.talk=null;this.journal=false;this.pane.hidden=true;this.onModal(false);
    this.previous?.focus({preventScroll:true});this.previous=null;
  }
  next(){
    if(this.journal){this.close();return}
    if(!this.talk)return;
    if(this.talk==='tea'&&this.state.clues.length>=2&&!this.state.choice&&this.page===0){
      this.page++;this.render();return;
    }
    if(this.talk==='tea'){
      if(!this.state.met){this.state.met=true;this.save();this.onNotice('见闻已记 · 《逆水的枫叶》');}
    }else if(!this.state.clues.includes(this.talk)){
      const clue=this.talk;this.state.clues.push(clue);this.save();this.onNotice('见闻所得 · '+clues[clue].title);
    }
    this.close();
  }
  private show(){
    this.previous=document.activeElement instanceof HTMLElement?document.activeElement:null;
    this.onModal(true);this.render();
  }
  private choose(choice:Choice){
    this.state.met=true;this.state.choice=choice;this.save();this.paintOutcome();
    this.onNotice(choice==='share'?'《逆水的枫叶》 · 分渠':'《逆水的枫叶》 · 归渠');
    this.page=0;this.render();
  }
  private render(){
    const text=(tag:string,copy:string)=>{const e=document.createElement(tag);e.textContent=copy;return e};
    const action=(copy:string,fn:()=>void)=>{const b=document.createElement('button');b.type='button';b.textContent=copy;b.onclick=fn;return b};
    this.pane.replaceChildren();this.pane.hidden=false;
    this.pane.classList.toggle('journal',this.journal);
    const row=document.createElement('div');row.className='qy-story-actions';
    if(this.journal){
      this.pane.append(text('small','青溪镇 · 行旅札记'),text('h2','逆水的枫叶'));
      const notes=this.state.choice?(this.state.choice==='share'?'你选择分渠，让南北两岸共用灵水。':'你选择先恢复青溪旧渠，再由渡船人给北村运药。')
        :this.state.clues.length>=2?'线索足以查明断流缘由。可以回镇找阿岚，也可以继续调查。'
        :'青溪的枫叶在逆水而行。西麓风磨村、东岭白石渡和北境望烽站都有人知道一些事，去哪边随你。';
      this.pane.append(text('p',notes));
      const list=document.createElement('ul');
      for(const n of this.state.clues){const item=text('li',clues[n].title+'：'+clues[n].detail);list.append(item);}
      if(this.state.lamp){
        const note=this.state.lamp==='asked'?'沈苇把灯笼搁在白石渡栈桥尽头，路过可以取。'
          :this.state.lamp==='carrying'?'已取下灯笼。去望烽站交给闻照，不必先解决断流。'
          :'闻照已把灯挂在望烽站门边。现在入夜也有人能认出回站的路。';
        this.pane.append(text('h3','未寄出的灯'),text('p',note));
      }
      this.pane.append(list);row.append(action('收起札记',()=>this.close()));
    }else if(this.talk){
      const speaker=people[this.talk];
      this.pane.append(text('small',speaker.role),text('h2',speaker.name));
      if(this.favorTalk&&this.talk==='ferry'){
        this.pane.append(text('p','闻照上次来喝酒，灯落在我船上。北风成天响，他总拿旧灯罩着走。我换了新纸，搁在栈桥尽头。你若往北，替我带一下，不急。'));
        row.append(action('顺路带上',()=>{this.state.lamp='asked';this.save();this.paintOutcome();this.onNotice('新见闻 · 未寄出的灯');this.close()}),action('改日再说',()=>this.close()));
      }else if(this.favorTalk&&this.talk==='watch'){
        this.pane.append(text('p','新纸上还有一道指印。沈苇做灯时总捻不住纸……我把它挂外边，他从渡口回来，远远就能看到。'));
        row.append(action('挂到站门外',()=>{this.state.lamp='delivered';this.save();this.paintOutcome();this.onNotice('见闻完结 · 未寄出的灯');this.close()}),action('暂别',()=>this.close()));
      }else if(this.talk!=='tea'){
        const answer=this.talk==='watch'?(this.state.choice==='share'?'北渠已经听得见水声。这盏灯我明早就熄，省下油给医馆。':'北渠没开。沈苇的药到了半船，我会拿剩下的灯油换柴。')
          :this.talk==='ferry'?(this.state.choice==='share'?'两道水都不算深，好在船走得动。阿岚留了茶，她让我别先记在账上。':'水来了。我先卸米，再把药麻包往前挪一挪。碰见阿岚，替我谢她那壶茶。')
          :(this.state.choice==='share'?'磨盘终于转了，慢些也不妨。我叫北边送来两袋新谷，头一袋不收钱。':'槽是满了，磨坊开工。要帮我留一捧面给渡口药船吗？');
        this.pane.append(text('p',this.state.choice?answer:clues[this.talk].line));
        row.append(action(this.state.clues.includes(this.talk)||this.state.choice?'告辞':'收下线索',()=>this.state.choice?this.close():this.next()));
        if(this.talk==='ferry'&&!this.state.lamp)row.append(action('问问栈桥上的灯',()=>{this.favorTalk=true;this.render()}));
        if(this.talk==='watch'&&this.state.lamp==='carrying')row.append(action('递上沈苇的灯',()=>{this.favorTalk=true;this.render()}));
      }else if(this.state.choice){
        this.pane.append(text('p',this.state.choice==='share'?'沈苇把第二支渠口打开了。北边今早捎来半篮干药，说今年开春要自己种。你喝茶，我去替他摆个空篮。':'旧渠通了。沈苇说等到水够深，第一船不载茶，给北边送药。你再坐会儿吧。'));
        row.append(action('告辞',()=>this.close()));
      }else if(this.state.clues.length>=2&&this.page>0){
        this.pane.append(text('p','南岸盼水种茶，北岸等药过冬。阵图能开两道渠，可两边都只得一半。也可以先开旧渠，再借渡船往北送药。换作是你呢？'));
        row.append(action('按阵图分渠',()=>this.choose('share')),action('归还旧渠，由渡船送药',()=>this.choose('return')));
      }else{
        const line=this.state.clues.length>=2?'你带回的东西对得上。断流不是天灾，有人拿水脉温养北面的药田。先别忙着找人问罪，帮我想想怎么收拾。'
          :this.state.met?'我只知道石殿的人上次来时，把船都包了。西麓磨坊、东岭白石渡、北境烽站，起码有两处有人见过。'
          :'客官，先喝口热茶。奇怪，今早溪里的枫叶都倒着走，水倒是一寸寸地浅了。我原想给北岸送药，可渡船已经搁住了。';
        this.pane.append(text('p',line));row.append(action(this.state.clues.length>=2?'听她说完':'记下此事',()=>this.next()));
      }
    }
    this.pane.append(row);
    row.querySelector('button')?.focus({preventScroll:true});
  }
}
