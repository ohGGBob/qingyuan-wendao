import {xiActions,xiAction,xiBeats,xiFields,hasXiState,isDetail,isLandmark,isThought,isBriefLeaf,type XiState,type XiAction,type XiReceipt} from './WardXiRules';
import type {Witness,WineProof} from './WardAfterWineRules';
import {isRecollection,witnessFirst,type Recollection,type WitnessFirst} from './WardBargainRules';
import type {MoReturnProof} from './WardReturnRules';
import type {FragrantTone} from './WardFragrantPillsRules';
export const canonSaveKey='qingyuan-canon-mortal-1';
/** Story milestones are explicit and cannot be advanced by visits out of order. */
export const canonSources={
 catalog:'https://www.webnovel.com/book/22305390000123802/catalog',
 trial:'https://www.webnovel.com/ru/book/22305390000123802/95801049434208381',
 examine:'https://www.webnovel.com/tr/book/22305390000123802/95801049434306685',
 find:'https://www.webnovel.com/book/22305390000123802/95801049434372221',
 light:'https://www.webnovel.com/zh/book/22305390000123802/95801049434486909',
 sword:'https://www.webnovel.com/book/22305390000123802/95801186872604799'
};
export const storyBeats=[
 ['山边小村','回家和韩父交谈，准备离开山村。'],
 ['青牛镇','到青牛镇见韩三叔，随七玄门的车队入山。'],
 ['炼骨崖','在崖下见考核弟子，再走到崖上。'],
 ['未及崖顶','到崖上木棚见七玄门弟子。原著考核结果固定。'],
 ['神手谷','到药圃旁的正堂见墨大夫。'],
 ['无名口诀','在谷内练功，不必走同一条路。'],
 ['入门弟子','带着练功成果回见墨大夫。'],
 ['象甲功','到石坪见张铁。象甲功是张铁所修。'],
 ['神秘瓶子','沿谷口附近的小路寻找泥土里的异物。'],
 ['异象起','回屋等夜色，查看瓶子的异常。'],
 ['神秘液','再查看瓶中是否出现了变化。'],
 ['谷中潜修','回到弟子房，在书案处继续就学。原著此处跳过四年。'],
 ['小算盘与厉师兄','沿山路去七玄门练武场，在场边看门内比试。'],
 ['抽髓丸','循后山僻径，避开人群，察看厉飞雨的情况。'],
 ['止痛药','回药堂拿备好的药。药只缓痛，不能逆转抽髓丸的代价。'],
 ['守口如瓶','把药给后山的厉飞雨。'],
 ['试验痕迹','去神手谷林边检查绿液试验遗留的痕迹。'],
 ['插柳成','查看谷中的柳枝。'],
 ['催药生','在药圃观察绿液催长草木的结果。'],
 ['配灵药','把收下的药材带回药案。'],
 ['墨回谷','去药堂门前，墨大夫已回到神手谷。'],
 ['尸虫丸','在药堂听墨大夫提出的期限与条件。'],
 ['私下交易','到后山僻径再找厉飞雨。'],
 ['眨眼剑法','在林间温习眨眼剑法与罗烟步。'],
 ['万事具备','带上随身之物，准备去堂前。'],
 ['魔银手对罗烟步','应对墨大夫的攻势；交手后仍要面对定神符。'],
 ['定神符','查看堂前发生的异变。'],
 ['光球之战 · 墨居仁','守住自己的识海。'],
 ['光球之战 · 余子童','第二团光来了，守住神识。'],
 ['身醒敌亡','醒来查看闯入者已退的迹象。'],
 ['三大铁则','回到堂前，记下初识修仙者后了解到的规矩。'],
 ['初见真容','去岩屋查探与张铁有关的迹象。'],
 ['曲魂','给岩屋中的随从取名曲魂。'],
 ['韩神医','回到神手谷药堂，整理墨大夫的遗留。'],
 ['火弹术','查看书页末尾，学习低阶火弹术。'],
 ['试练火弹','在试练石附近按 Q，让火弹实际命中。'],
 ['处置伤势','回药堂处理厉飞雨的事。'],
 ['御风诀','到谷口研习脚下御风的口诀。'],
 ['试练御风','按 E 后实际走至少六米，再回谷口复盘。'],
 ['山门火起','在谷口辨清烟迹。谈判地不在七玄门内。'],
 ['找厉飞雨','去彩霞山的背风小径，先找到负伤的厉飞雨。'],
 ['赶往落日峰','沿西径或东径认完三组路标，去落日峰外坪。'],
 ['死契血斗','上外坪见王绝楚，弄清血斗的缘由。'],
 ['金光罩','到落日峰场边观察：金罩护身，灰光不是长剑。'],
 ['驱物术 · 剑符','等灰芒掠近，按 F 以驱物术收取；接下来再收好剑符。'],
 ['金罩前','按 E 以御风诀近身，再按 F 出声。'],
 ['金罩已撤','趁金光消失按 Q；错过空当时可近前按 F 再试。'],
 ['三件遗留物','收取金罩符、黑令牌和秦氏族谱。'],
 ['死斗余波','野狼帮退散，在外坪与厉飞雨交谈。'],
 ['背后交易','不去公开会面；先到堂外见王门主。'],
 ['下山回村','沿山路走回五里沟；家乡没有传送阵。'],
 ['村中的喜乐','回到村口，循远处喜乐找到韩家院子附近。'],
 ['远看小妹出嫁','到树边或篱侧停一停，远望院门，别打断婚礼。'],
 ['悄悄离开','沿原路走出村口，不去与家人相认。'],
 ['前往岚州','从村外官道南行。三个月的旅程略过，接续从嘉元城的小舟上开始。'],
 ['嘉元城 · 小舟抵埠','从船头走过跳板到河埠转角。'],
 ['岸边的孙二狗','沿木埠上岸。四平帮的孙二狗在一边候活，先听听脚夫的行规。'],
 ['码头上的黑熊','看另一边的铁拳会。今天轮到黑熊接活，脚夫正往曲魂这边来。'],
 ['一人抬不动','去岸上的货棚试分担包袱，等两位脚夫搭手再继续。'],
 ['顺岸走向巷口','包袱已抬起来了。跟着脚夫沿岸走，看看他们先把你领去哪里。'],
 ['黑水巷口','两位脚夫停在巷口。近前看发生了什么。'],
 ['曲魂护路','等曲魂跟上，在巷口按 F 发出护身信号。两次交手不能用后期法术绕过。'],
 ['巷中问话','等交手完全结束，向孙二狗探问城中底细。'],
 ['墨府线索','到岸巷交接处问孙二狗惊蛟会的事。'],
 ['惊蛟会的变故','孙二狗等着回话。问清惊蛟会怎么衰落，和那个先一步登门的人是谁。'],
 ['去南陵街','到河埠北边的城门，沿路前往香家酒楼。'],
 ['南陵街 · 午时','沿街找香家酒楼，从楼梯上二层临街窗前。'],
 ['香家酒楼 · 凝望','走到临街窗口的空位附近，按 F 坐下来。'],
 ['墨玉珠归府','蓝衣客已经离席。在临街窗前按 F，留意街上传来的声音。'],
 ['夜访之前','已望见墨玉珠归府。下楼回街口，等到入夜再探墨府。'],
 ['南陵街 · 灯下','墨府正门闭着，沿东巷走到侧墙外，再伺机进院。'],
 ['药园夜色','沿内园小路先辨认药草。'],
 ['廊外亮窗','可沿池桥、月洞门或东岸走到小楼外，再选外阶或两级落脚点上二楼。'],
 ['隔窗听声','在二层暗廊停步，别隔墙或在一层按过。'],
 ['纹龙戒 · 暗夜登门','听明白暗舵的旧事，从亮窗投信物。确认对方认出，再上暗门通报。'],
 ['严氏读信','两戒纹样已经相合。退到近旁听严氏问话。'],
 ['廊下脚步','已回答严氏所问。走到花厅西侧，等来客进门。'],
 ['花厅辞出','走下木阶，沿西园月径跟上彩环。不必穿过池水。'],
 ['月下萦香丸','彩环先收下瓷瓶，请你跟她去西厢歇脚。沿路亲自走过去。'],
 ['清晨来客','两人已离开西厢。和燕歌沿西园小路穿过月洞，到树荫处。'],
 ['树荫闲话','两人已缓过方才的尴尬。沿西园小路与燕歌一起回昨夜的小楼。'],
 ['门开见素衣','韩立已在门口见到四位师母的素衣。只是怀疑她们猜到了什么，尚未入座问话。'],
 ['花厅白烛','小几化灰后，韩立在西案看见两支白烛，嗅到极淡的气味。烛中究竟是什么，还没有证实。'],
 ['花厅言和','韩立与严氏都愿先谈。面向严氏在单椅前停稳，再按 F 听她问话。'],
 ['暖阳宝玉未交','韩立开口求玉，严氏没有应允，寒毒未解。面向严氏，在花厅单椅前停稳，再按 F 议路。'],
 ['两条路未说尽','暖阳宝玉未交，寒毒未解。韩立提出护送墨府远离岚州，众人尚未答复；他刚起身，第二条路尚未说出。站在原来的单椅前，停步按 F。'],
 ['明早以前','韩立只答应出手一次、只对付一家，让严氏明早答复。两家尚未选定，寒毒未解，宝玉也没有交付。现在亲自下楼，循园路从墨府正门离开。'],
 ['辞出墨府','你已走下小楼，从墨府正门到了南陵街。是否有人跟踪，尚未查清；客栈中的消息也没有听到。沿街走到前埕，停步回看，再看侧街，然后步行回自己落脚的客栈。'],
 ['走回客栈','韩立沿路留意尾随，并未发现有人跟着。从街上亲自走进自己的客栈；孙二狗还没把消息说出口。先等他迎过来，在门内按 F 叫他跟进屋，再走去床边。'],
 ['客栈异闻','孙二狗转述了嘉元城外修仙者聚会的传闻。韩立问及何时、何处；眼下还未得到地点，没有确认凡人成仙的传言。回床边听孙二狗怎么答。'],
 ['四平帮之议','孙二狗只听出聚会似在近日，不知确切时间和地点。韩立提议让他接手四平帮，孙二狗已愿意。尚未派曲魂、未交引魂钟，也未取得聚会地点。'],
 ['引魂钟交予孙二狗','韩立轻叩隔屋三次，曲魂闻声进来。韩立把引魂钟亲手交给孙二狗，钟仍随孙二狗，不是玩家装备。二人还没有离开，云翅鸟尚未唤回，孙也未正式上任。'],
 ['孙二狗与曲魂离开客栈','韩立嘱孙二狗届时接手四平帮，把目击人安然带来。孙二狗带着引魂钟先走，曲魂紧随出门。尚未唤云翅鸟，也没得到新的消息。'],
 ['云翅鸟飞出客栈','孙二狗和曲魂先离了屋。韩立吹哨，引云翅鸟从窗飞入落肩，喂一颗黄栗丸，再嘱它跟住孙二狗：若见他想逃出城才来回报。鸟已从原窗飞出，尚未有回音。'],
 ['潇湘院 · 沈三喝止','在嘉元城西的潇湘院，无名小厮入房上了酒菜。钱进刚拿起酒壶，沈三便出声喝止；酒尚未入口，小厮也还未具名。面向门停稳，按 F 接着看。'],
 ['潇湘院 · 掩门','沈三盘问过小厮，范沮却不以为意。小厮领赏后带上了门。沿门边走到檐下，按 F 听门内的动静。'],
 ['檐下 · 身份揭晓','小厮正是韩立。沈重山与三大护法已死。沿街走回原先落脚的客栈，到榻边按 F 歇息。'],
 ['西城 · 新帮主','一夜过去，孙二狗接掌四平帮。引魂钟仍在他手里，修仙者聚会的地点还没问到。依照昨约，沿街从正门再进墨府。'],
 ['再入墨府 · 上小楼','韩立已从正门进府，沿石路过池桥，登西侧楼梯，回原来议事的二层花厅。进门站稳，按 F 会面。'],
 ['墨府 · 再开昨议','韩立见了墨凤舞，刘氏重新开口。严氏选第二条路，却要变动条件；韩立仍只肯出手一次。在二楼花厅原处面向严氏，按 F 回答她的问题。'],
 ['墨府 · 只肯出手一次','严氏拿婚事换两家，韩立已经回绝。仍在花厅原处面向严氏，按 F 听她说出那一个名字。'],
 ['墨府 · 往西侧灯案','韩立只答应对付独霸山庄的欧阳飞天，请严氏备好马匹和画像。先去花厅西边亮着灯的小案前，面朝灯案站稳，按 F 要个保证。'],
 ['墨府 · 严氏作保','严氏第一个服下药丸。韩立转向其余几位夫人，她们尚未表态。马和画像还没送到，韩立未出发，暖阳宝玉未交，寒毒仍在。在二楼西灯案停稳，面向灯案按 F。'],
 ['墨府 · 阶下留步','严氏拦住了李氏，独自作保。韩立收回瓷瓶，约明日此时来取画像。转身出花厅，沿回廊往西走，下两段石阶。走过最后一级，在阶前平地停步按 F。'],
 ['墨府 · 明日之约','凤舞想抄录父亲的医道心得。韩立答应明日再来时带上遗稿和药方。玉珠临去那一眼，韩立没看懂。医稿还没交，马和画像也未取，暖阳宝玉未交，寒毒仍在。沿来路出墨府正门，回客栈。'],
 ...xiBeats
] as const;
export const realms=['凡人','炼气','筑基','结丹','元婴','化神','炼虚','合体','大乘','渡劫'] as const;
export const trainingModes=['stone','garden'] as const;
export type TrainingMode=typeof trainingModes[number];
export const audienceBookmarks=['consider','ring-known','at-door','invited','compare','letter','delivered'] as const;
export type AudienceBookmark=typeof audienceBookmarks[number];
export function audienceBookmark(candidate:unknown):AudienceBookmark{
 return typeof candidate==='string'&&(audienceBookmarks as readonly string[]).includes(candidate)?candidate as AudienceBookmark:'consider';
}
export type CanonState=XiState&{beat:number;practice:number;vial:boolean;night:boolean;drop:boolean;route:TrainingMode[];audience?:AudienceBookmark;inquiryAnswer?:WardAnswer;fragrantTone?:FragrantTone;walkedWithYan?:true;metMorningPair?:true;sawMourning?:true;noticedCandles?:true;returnedToParley?:true;heardJadeRefusal?:true;heardWardTerms?:true;declaredSecondRoute?:true;agreedGiveOneDay?:true;walkedMainGate?:true;checkedStreet?:true;reachedOwnInn?:true;heardSunReport?:true;rumorOnly?:true;heardMeetingUncertain?:true;sunAgreed?:true;knockedForQuHun?:true;bellGivenToSun?:true;sunLeftInn?:true;quHunFollowed?:true;cloudBirdSent?:true;xiangWineHalted?:true;xiangFirst?:Witness;xiangIdentityKnown?:true;sunSucceeded?:true;enteredMoAgain?:true;heardNewTerms?:true;bargainFirst?:WitnessFirst;declinedMatch?:true;onlyOuyang?:true;heardWuOrigin?:true;yanFirst?:true;yanAlone?:true;bottleReclaimed?:true;returnTomorrow?:true;fengwuMemory?:Recollection;promisedNotes?:true;silentFarewell?:true};
export const wardAnswers=['初入山门','为何来访'] as const;
export type WardAnswer=typeof wardAnswers[number];
const fragrantAnswer=(v:unknown):v is FragrantTone=>v==='speak'||v==='lookAway';
export type CanonAction=XiAction|'leave'|'town'|'trial'|'trialResult'|'teach'|'train'|'exam'|'iron'|'bottle'|'night'|'drop'|'years'|'watchDuel'|'consult'|'relief'|'promise'|'evidence'|'willow'|'grow'|'brew'|'moReturn'|'deadline'|'exchange'|'learnMoves'|'lastPreparations'|'moDuel'|'binding'|'soulMo'|'soulYu'|'awake'|'principles'|'recognize'|'quhun'|'returnToClinic'|'fireStudy'|'fireTrial'|'treatment'|'windStudy'|'windTrial'|'borderNews'|'findFeiyu'|'reachSunset'|'acceptDuel'|'witnessShell'|'catchTalisman'|'offerReturn'|'strikeOpening'|'collectSpoils'|'duelAftermath'|'privateTrade'|'takeRoadHome'|'hearWedding'|'watchWedding'|'leaveVillageQuietly'|'charterDock'|'moorBoat'|'meetDockhands'|'hearRivals'|'hireLoaders'|'followDockhands'|'noticeLane'|'signalQuHun'|'hearBrokerAfter'|'askAboutMo'|'hearCityPowers'|'goSouth'|'reachLookout'|'observeGuest'|'hearRiders'|'restForNight'|'enterMoGarden'|'noticeMedicinalBeds'|'reachShadow'|'listenAtLattice'|'finishAudience'|'attestInquiry'|'walkOutWithCaihuan'|'followCaihuanWithGift'|'walkWithYan'|'finishMorningGarden'|'seeMourningAtDoor'|'noticeWhiteCandles'|'agreeToParley'|'hearJadeRefusal'|'hearWardTerms'|'hearWardSecondRoute'|'leaveWardFront'|'reachOwnInn'|'hearSunHearsay'|'settleSunAccord'|'entrustSunBell'|'seeSunQuitInn'|'sendCloudBird'|'witnessXiangHalt'|'seeXiangDoubt'|'waitUnderEaves'|'restAfterXiang'|'returnMoByFrontGate'|'openDawnParley'|'declineMoMatch'|'settleOneRival'|'takeYanSurety'|'reclaimSurety'|'promiseFengwuNotes';
export const canonOrder:CanonAction[]=['leave','town','trial','trialResult','teach','train','exam','iron','bottle','night','drop','years','watchDuel','consult','relief','promise','evidence','willow','grow','brew','moReturn','deadline','exchange','learnMoves','lastPreparations','moDuel','binding','soulMo','soulYu','awake','principles','recognize','quhun','returnToClinic','fireStudy','fireTrial','treatment','windStudy','windTrial','borderNews','findFeiyu','reachSunset','acceptDuel','witnessShell','catchTalisman','offerReturn','strikeOpening','collectSpoils','duelAftermath','privateTrade','takeRoadHome','hearWedding','watchWedding','leaveVillageQuietly','charterDock','moorBoat','meetDockhands','hearRivals','hireLoaders','followDockhands','noticeLane','signalQuHun','hearBrokerAfter','askAboutMo','hearCityPowers','goSouth','reachLookout','observeGuest','hearRiders','restForNight','enterMoGarden','noticeMedicinalBeds','reachShadow','listenAtLattice','finishAudience','attestInquiry','walkOutWithCaihuan','followCaihuanWithGift','walkWithYan','finishMorningGarden','seeMourningAtDoor','noticeWhiteCandles','agreeToParley','hearJadeRefusal','hearWardTerms','hearWardSecondRoute','leaveWardFront','reachOwnInn','hearSunHearsay','settleSunAccord','entrustSunBell','seeSunQuitInn','sendCloudBird','witnessXiangHalt','seeXiangDoubt','waitUnderEaves','restAfterXiang','returnMoByFrontGate','openDawnParley','declineMoMatch','settleOneRival','takeYanSurety','reclaimSurety','promiseFengwuNotes',...xiActions];
const nightAt=(beat:number)=>beat===10||beat===11||beat>=70&&beat<79;
const empty=():CanonState=>({beat:0,practice:0,vial:false,night:false,drop:false,route:[]});
export function parseCanon(input:unknown):CanonState{
 if(!input||typeof input!=='object')return empty();
 const a=input as Partial<CanonState>;
 const beat=typeof a.beat==='number'&&Number.isFinite(a.beat)?Math.min(canonOrder.length,Math.max(0,Math.floor(a.beat))):0;
 const practice=beat>5?3:beat<5?0:Math.max(0,Math.min(3,Math.floor(Number(a.practice)||0)));
 const route=beat>=5&&Array.isArray(a.route)?a.route.filter(v=>v==='stone'||v==='garden').slice(0,3):[];
 let audience=beat===74?audienceBookmark(a.audience):'consider';
 if(audience==='delivered')audience='letter';
 const inquiryAnswer=beat>=76&&wardAnswers.includes(a.inquiryAnswer as WardAnswer)?a.inquiryAnswer:undefined;
 const fragrantTone=beat>=78&&fragrantAnswer(a.fragrantTone)?a.fragrantTone:undefined;
 return {beat,practice,vial:beat>=9,night:nightAt(beat),drop:beat>=11,route,...(audience!=='consider'?{audience}:{}),...(inquiryAnswer?{inquiryAnswer}:{}),...(fragrantTone?{fragrantTone}:{}),...(beat>=79&&a.walkedWithYan===true?{walkedWithYan:true}:{}),...(beat>=80&&a.metMorningPair===true?{metMorningPair:true}:{}),...(beat>=81&&a.sawMourning===true?{sawMourning:true}:{}),...(beat>=82&&a.noticedCandles===true?{noticedCandles:true}:{}),...(beat>=83&&a.returnedToParley===true?{returnedToParley:true}:{}),...(beat>=84&&a.heardJadeRefusal===true?{heardJadeRefusal:true}:{}),...(beat>=85&&a.heardWardTerms===true?{heardWardTerms:true}:{}),...(beat>=86&&a.declaredSecondRoute===true&&a.agreedGiveOneDay===true?{declaredSecondRoute:true,agreedGiveOneDay:true}:{}),...(beat>=87&&a.walkedMainGate===true?{walkedMainGate:true}:{}),...(beat>=88&&a.checkedStreet===true&&a.reachedOwnInn===true?{checkedStreet:true,reachedOwnInn:true}:{}),...(beat>=89&&a.heardSunReport===true&&a.rumorOnly===true?{heardSunReport:true,rumorOnly:true}:{}),...(beat>=90&&a.heardMeetingUncertain===true&&a.sunAgreed===true?{heardMeetingUncertain:true,sunAgreed:true}:{}),...(beat>=91&&a.knockedForQuHun===true&&a.bellGivenToSun===true?{knockedForQuHun:true,bellGivenToSun:true}:{}),...(beat>=92&&a.sunLeftInn===true&&a.quHunFollowed===true?{sunLeftInn:true,quHunFollowed:true}:{}),...(beat>=93&&a.cloudBirdSent===true?{cloudBirdSent:true}:{}),...(beat>=94&&a.xiangWineHalted===true?{xiangWineHalted:true}:{}),...(beat>=95&&(a.xiangFirst==="shen"||a.xiangFirst==="fan")?{xiangFirst:a.xiangFirst}:{}),...(beat>=96&&a.xiangIdentityKnown===true?{xiangIdentityKnown:true}:{}),...(beat>=97&&a.sunSucceeded===true?{sunSucceeded:true}:{}),...(beat>=98&&a.enteredMoAgain===true?{enteredMoAgain:true}:{}),...(beat>=99&&a.heardNewTerms===true?{heardNewTerms:true}:{}),
  ...(beat>=100&&witnessFirst(a.bargainFirst)&&a.declinedMatch===true?{bargainFirst:a.bargainFirst,declinedMatch:true}:{}),
  ...(beat>=101&&a.onlyOuyang===true&&a.heardWuOrigin===true?{onlyOuyang:true,heardWuOrigin:true}:{}),
  ...(beat>=102&&a.yanFirst===true?{yanFirst:true}:{}),
  ...(beat>=103&&a.yanAlone===true&&a.bottleReclaimed===true&&a.returnTomorrow===true?{yanAlone:true,bottleReclaimed:true,returnTomorrow:true}:{}),
  ...(beat>=104&&isRecollection(a.fengwuMemory)&&a.promisedNotes===true&&a.silentFarewell===true?{fengwuMemory:a.fengwuMemory,promisedNotes:true,silentFarewell:true}:{}),...xiFields(beat,a)};
}
/** Typed receipts keep this detour out of the old positional action interface. */
export function advanceXi(s:CanonState,r:XiReceipt):CanonState{
 if(!r||r.part!==s.beat||s.silentFarewell!==true||!isRecollection(s.fengwuMemory)||s.promisedNotes!==true||
  s.yanAlone!==true||s.returnTomorrow!==true||s.bottleReclaimed!==true||!hasXiState(s.beat,s))return s;
 if(r.part===104&&r.outbound===true)return {...s,beat:105,walkedOutAgain:true};
 if(r.part===105&&r.metOutside===true&&r.walkedIn===true)return {...s,beat:106,greetedAtLodging:true};
 if(r.part===106&&r.seated===true&&r.heard===true&&r.asked===true&&isDetail(r.detail))
  return {...s,beat:107,heardEyewitness:true,xiDetail:r.detail,askedWhenWhere:true};
 if(r.part===107&&r.seated===true&&r.heard===true&&r.travel==='bird'&&r.both===true&&isLandmark(r.first)&&r.at==='westOfGuanggui')
  return {...s,beat:108,heardTainan:true,byBird:true,mountainLocated:true,landmarkFirst:r.first};
 if(r.part===108&&r.seated===true&&r.deputy==='xi'&&r.bottleTo==='sun'&&r.accepted===true&&r.taken===true)
  return {...s,beat:109,deputyInstructed:true,sunReceivedRemedy:true,sunTookRemedy:true};
 if(r.part===109&&r.seated===true&&r.keeper==='sun'&&r.caution===true&&r.consent===true&&r.walkedOut===true&&r.alone===true)
  return {...s,beat:110,quWithSun:true,sunWarned:true,guestsGone:true};
 if(r.part===110&&r.alone===true&&r.both===true&&isThought(r.first)&&r.nightPassed===true&&r.sunrise===true)
  return {...s,beat:111,firstThought:r.first,waitedForDawn:true};
 if(r.part===111&&r.announced===true&&r.walkedIn===true)
  return {...s,beat:112,returnedForBriefing:true};
 if(r.part===112&&r.speaker==='yan'&&isBriefLeaf(r.first)&&r.house===true&&r.man===true&&r.horseReady===true)
  return {...s,beat:113,firstBriefLeaf:r.first,heardBothReports:true,horsePrepared:true};
 if(r.part===113&&r.outbound===true)return {...s,beat:114,leftToFindHorse:true};
 if(r.part===114&&r.onFoot===true&&r.grasped===true&&r.lifted===true&&!s.tookReins)return {...s,tookReins:true};
 return s;
}
/** Reins are a remembered gesture, not another chapter, mount or item.
 * A read-only/older storage or competing departure is not a successful write. */
export function rememberReins(storage:Pick<Storage,'getItem'|'setItem'>,before:CanonState,r:Extract<XiReceipt,{part:114}>){
 if(before.beat!==114)return null;
 try{
  const stored=readCanonSave(storage);
  if(JSON.stringify(stored)!==JSON.stringify(parseCanon(before)))return null;
  if(stored.tookReins)return stored;
  const end=advanceXi(stored,r);
  if(end===stored||!end.tookReins)return null;
  storage.setItem(canonSaveKey,JSON.stringify(end));
  const back=readCanonSave(storage);
  return JSON.stringify(back)===JSON.stringify(parseCanon(end))?back:null;
 }catch{return null;}
}
export function advanceAfterWine(s:CanonState,r:WineProof):CanonState{
 if(!r||r.part!==s.beat||!s.cloudBirdSent||!s.xiangWineHalted)return s;
 if(r.part===94&&r.questioned===true&&r.leftRoom===true&&(r.first==='shen'||r.first==='fan'))return {...s,beat:95,xiangFirst:r.first};
 if(s.xiangFirst!=='shen'&&s.xiangFirst!=='fan')return s;
 if(r.part===95&&r.waited===true&&r.identityKnown===true)return {...s,beat:96,xiangIdentityKnown:true};
 if(r.part===96&&s.xiangIdentityKnown===true&&r.rested===true&&r.successionKnown===true)return {...s,beat:97,sunSucceeded:true};
 return s;
}
export function advanceWardReturn(s:CanonState,r:MoReturnProof):CanonState{
 if(!r||r.part!==s.beat||s.sunSucceeded!==true||s.xiangIdentityKnown!==true||s.walkedMainGate!==true)return s;
 if(r.part===97&&r.crossedFrontGate===true)return {...s,beat:98,enteredMoAgain:true};
 if(r.part===98&&s.enteredMoAgain===true&&r.metFengwu===true&&r.heardLiu===true&&r.heardYanRequest===true)return {...s,beat:99,heardNewTerms:true};
 if(s.enteredMoAgain!==true||s.heardNewTerms!==true)return s;
 if(r.part===99&&witnessFirst(r.first)&&r.sawBoth===true&&r.declinedMatch===true)return {...s,beat:100,bargainFirst:r.first,declinedMatch:true};
 if(!witnessFirst(s.bargainFirst)||s.declinedMatch!==true)return s;
 if(r.part===100&&r.onlyOuyang===true&&r.heardWuOrigin===true&&r.askedForSurety===true)return {...s,beat:101,onlyOuyang:true,heardWuOrigin:true};
 if(r.part===101&&s.onlyOuyang===true&&s.heardWuOrigin===true&&r.atLamp===true&&r.bottleSet===true&&r.yanFirst===true)return {...s,beat:102,yanFirst:true};
 if(s.onlyOuyang!==true||s.heardWuOrigin!==true||s.yanFirst!==true)return s;
 if(r.part===102&&r.liStopped===true&&r.yanAlone===true&&r.bottleReclaimed===true&&r.returnTomorrow===true)return {...s,beat:103,yanAlone:true,bottleReclaimed:true,returnTomorrow:true};
 if(r.part===103&&s.yanAlone===true&&s.bottleReclaimed===true&&s.returnTomorrow===true&&r.atFoot===true&&isRecollection(r.memory)&&r.heardFengwu===true&&r.promisedNotes===true&&r.silentFarewell===true)
  return {...s,beat:104,fengwuMemory:r.memory,promisedNotes:true,silentFarewell:true};
 return s;
}
export function advanceCanon(s:CanonState,a:CanonAction,route?:TrainingMode,inquiry?:WardAnswer,fragrant?:FragrantTone,morning?:'leftGuestWing'|'resumedWithYan'|'glimpsedMourning'|'perceivedCandleScent'|'walkedBackToTalk'|'heardYanRefuseJade'|'stoodBeforeSecondRoute',parting?:{heardWardTerms:true;declaredSecondRoute:true;agreedGiveOneDay:true},walked?:{walkedMainGate:true},inn?:{walkedMainGate:true;checkedStreet:true;reachedOwnInn:true},news?:{heardSunReport:true;rumorOnly:true},accord?:{heardMeetingUncertain:true;sunAgreed:true},bell?:{knockedForQuHun:true;bellGivenToSun:true},exit?:{sunLeftInn:true;quHunFollowed:true},bird?:{flewAway:true},court?:{halted:true;drank:false}):CanonState{
 if(xiAction(a)||a==='seeXiangDoubt'||a==='waitUnderEaves'||a==='restAfterXiang'||a==='returnMoByFrontGate'||a==='openDawnParley'||a==='declineMoMatch'||a==='settleOneRival'||a==='takeYanSurety'||a==='reclaimSurety'||a==='promiseFengwuNotes')return s;
 if(a!==canonOrder[s.beat]||(a==='finishAudience'&&s.audience!=='delivered'))return s;
 if(a==='finishAudience'){const {audience:_,...done}=s;return {...done,beat:s.beat+1};}
 if(a==='attestInquiry')return inquiry&&wardAnswers.includes(inquiry)?{...s,beat:s.beat+1,inquiryAnswer:inquiry}:s;
 if(a==='followCaihuanWithGift')return fragrantAnswer(fragrant)?{...s,beat:s.beat+1,fragrantTone:fragrant}:s;
 if(a==='walkWithYan')return morning==='leftGuestWing'?{...s,beat:s.beat+1,night:false,walkedWithYan:true}:s;
 if(a==='finishMorningGarden')return morning==='resumedWithYan'&&s.walkedWithYan?{...s,beat:s.beat+1,metMorningPair:true}:s;
 if(a==='seeMourningAtDoor')return morning==='glimpsedMourning'&&s.metMorningPair&&s.walkedWithYan?{...s,beat:s.beat+1,sawMourning:true}:s;
 if(a==='noticeWhiteCandles')return morning==='perceivedCandleScent'&&s.sawMourning&&s.metMorningPair&&s.walkedWithYan?{...s,beat:s.beat+1,noticedCandles:true}:s;
 if(a==='agreeToParley')return morning==='walkedBackToTalk'&&s.noticedCandles&&s.sawMourning&&s.metMorningPair&&s.walkedWithYan?{...s,beat:s.beat+1,returnedToParley:true}:s;
 if(a==='hearJadeRefusal')return morning==='heardYanRefuseJade'&&s.returnedToParley&&s.noticedCandles&&s.sawMourning&&s.metMorningPair&&s.walkedWithYan?{...s,beat:s.beat+1,heardJadeRefusal:true}:s;
 if(a==='witnessXiangHalt')return s.cloudBirdSent&&court?.halted===true&&court.drank===false?{...s,beat:s.beat+1,xiangWineHalted:true}:s;
 if(a==='sendCloudBird')return s.bellGivenToSun&&s.sunLeftInn&&s.quHunFollowed&&bird?.flewAway===true?{...s,beat:s.beat+1,cloudBirdSent:true}:s;
 if(a==='seeSunQuitInn')return s.bellGivenToSun&&s.knockedForQuHun&&exit?.sunLeftInn===true&&exit.quHunFollowed===true?{...s,beat:s.beat+1,sunLeftInn:true,quHunFollowed:true}:s;
 if(a==='entrustSunBell')return s.heardMeetingUncertain&&s.sunAgreed&&bell?.knockedForQuHun===true&&bell.bellGivenToSun===true?{...s,beat:s.beat+1,knockedForQuHun:true,bellGivenToSun:true}:s;
 if(a==='settleSunAccord')return s.reachedOwnInn&&s.heardSunReport&&s.rumorOnly&&accord?.heardMeetingUncertain===true&&accord.sunAgreed===true?{...s,beat:s.beat+1,heardMeetingUncertain:true,sunAgreed:true}:s;
 if(a==='hearSunHearsay')return s.reachedOwnInn&&s.checkedStreet&&news?.heardSunReport===true&&news.rumorOnly===true?{...s,beat:s.beat+1,heardSunReport:true,rumorOnly:true}:s;
 if(a==='reachOwnInn')return s.walkedMainGate&&inn?.walkedMainGate===true&&inn.checkedStreet===true&&inn.reachedOwnInn===true?{...s,beat:s.beat+1,checkedStreet:true,reachedOwnInn:true}:s;
 if(a==='leaveWardFront')return s.heardWardTerms&&s.declaredSecondRoute&&s.agreedGiveOneDay&&walked?.walkedMainGate===true?{...s,beat:s.beat+1,walkedMainGate:true}:s;
 if(a==='hearWardSecondRoute')return s.heardWardTerms&&s.heardJadeRefusal&&parting?.heardWardTerms===true&&parting.declaredSecondRoute===true&&parting.agreedGiveOneDay===true?{...s,beat:s.beat+1,declaredSecondRoute:true,agreedGiveOneDay:true}:s;
 if(a==='hearWardTerms')return morning==='stoodBeforeSecondRoute'&&s.heardJadeRefusal&&s.returnedToParley&&s.noticedCandles&&s.sawMourning&&s.metMorningPair&&s.walkedWithYan?{...s,beat:s.beat+1,heardWardTerms:true}:s;
 if(a==='train'){
  if(!route)return s;
  const practice=Math.min(3,s.practice+1);
  return {...s,practice,route:[...s.route,route],beat:practice===3?6:5};
 }
 return {...s,beat:s.beat+1,vial:s.vial||a==='bottle',night:nightAt(s.beat+1),drop:s.drop||a==='drop'};
}
export function canonStatus(s:CanonState){return s.practice===0?'凡人':s.beat<7?'初感真气 · 无名口诀':'炼气入门 · 尚无御剑法器'}
/**
 * No implicit grant on reaching an arbitrary experience level.
 * This playable chapter has only ordinary traversal and interactions.
 * Later acts must introduce one verified milestone each when implemented.
 */
export function allowedCanonAbility(key:string,s:CanonState){
 return (s.beat>=35&&key==='KeyQ')||(s.beat>=38&&key==='KeyE')||(s.beat>=24&&(key==='ShiftLeft'||key==='ShiftRight'))||key==='KeyF'||key==='Space'||key==='KeyH'||key==='KeyJ'||key==='KeyM';
}

export function readCanonSave(storage:Pick<Storage,'getItem'>){
  try{
    const raw=JSON.parse(storage.getItem(canonSaveKey)||'null');
    if(!raw||!Number.isSafeInteger(raw.beat)||raw.beat<0||raw.beat>canonOrder.length)return empty();
    // parseCanon normalizes old training records. Before switching whole world
    // regions check the original fields, not the normalized defaults. Keep a
    // valid pre-port departure save compatible, including repeated training.
    const departure=canonOrder.indexOf('charterDock');
    if(departure>=0&&raw.beat>=departure){
      if(raw.practice!==3||!Array.isArray(raw.route)||raw.route.length!==3||
        !raw.route.every((v:unknown)=>v==='stone'||v==='garden')||
        raw.vial!==true||raw.drop!==true||raw.night!==nightAt(raw.beat))return empty();
    }
    if(raw.beat>=76&&!wardAnswers.includes(raw.inquiryAnswer))return empty();
    if(raw.beat>=78&&!fragrantAnswer(raw.fragrantTone))return empty();
    if(raw.beat>=79&&raw.walkedWithYan!==true)return empty();
    if(raw.beat>=80&&raw.metMorningPair!==true)return empty();
    if(raw.beat>=81&&raw.sawMourning!==true)return empty();
    if(raw.beat>=82&&raw.noticedCandles!==true)return empty();
    if(raw.beat>=83&&raw.returnedToParley!==true)return empty();
    if(raw.beat>=84&&raw.heardJadeRefusal!==true)return empty();
    if(raw.beat>=85&&raw.heardWardTerms!==true)return empty();
    if(raw.beat>=86&&(raw.declaredSecondRoute!==true||raw.agreedGiveOneDay!==true))return empty();
    if(raw.beat>=87&&raw.walkedMainGate!==true)return empty();
    if(raw.beat>=88&&(raw.checkedStreet!==true||raw.reachedOwnInn!==true))return empty();
    if(raw.beat>=89&&(raw.heardSunReport!==true||raw.rumorOnly!==true))return empty();
    if(raw.beat>=90&&(raw.heardMeetingUncertain!==true||raw.sunAgreed!==true))return empty();
    if(raw.beat>=91&&(raw.knockedForQuHun!==true||raw.bellGivenToSun!==true))return empty();
    if(raw.beat>=92&&(raw.sunLeftInn!==true||raw.quHunFollowed!==true))return empty();
    if(raw.beat>=93&&raw.cloudBirdSent!==true)return empty();
    if(raw.beat>=94&&raw.xiangWineHalted!==true)return empty();
    if(raw.beat>=95&&raw.xiangFirst!=='shen'&&raw.xiangFirst!=='fan')return empty();
    if(raw.beat>=96&&raw.xiangIdentityKnown!==true)return empty();
    if(raw.beat>=97&&raw.sunSucceeded!==true)return empty();
    if(raw.beat>=98&&raw.enteredMoAgain!==true)return empty();
    if(raw.beat>=99&&raw.heardNewTerms!==true)return empty();
    if(raw.beat>=100&&(!witnessFirst(raw.bargainFirst)||raw.declinedMatch!==true))return empty();
    if(raw.beat>=101&&(raw.onlyOuyang!==true||raw.heardWuOrigin!==true))return empty();
    if(raw.beat>=102&&raw.yanFirst!==true)return empty();
    if(raw.beat>=103&&(raw.yanAlone!==true||raw.bottleReclaimed!==true||raw.returnTomorrow!==true))return empty();
    if(raw.beat>=104&&(!isRecollection(raw.fengwuMemory)||raw.promisedNotes!==true||raw.silentFarewell!==true))return empty();
    if(!hasXiState(raw.beat,raw))return empty();
    return parseCanon(raw);
  }catch{}
  return parseCanon(null);
}
