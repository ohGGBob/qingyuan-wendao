import { originalForTrial } from './techniqueLedger'
import { scenarioEntries, scenarioRealms, type ScenarioEntry } from './scenarioLab'
const normalize=(input:string)=>input.normalize('NFKC').toLowerCase().replace(/金丹/g,'结丹').replace(/威压/g,'灵压').replace(/大衍决/g,'大衍诀').replace(/风雷翼/g,'风雷翅')
const strip=(input:string)=>normalize(input).replace(/[\s·、，,()（）]+/g,'')
const realmToken=new Set<string>(scenarioRealms)
const soulRealm=new RegExp('^('+scenarioRealms.join('|')+')\\s*(?:期\\s*)?的?(?=\\s*啼魂)')
// Only the conflicting thunder/wing commands use explicit per-scenario bindings.
// Q is not universally thunder: in the ghost-king excerpt Q moves and X strikes.
const thunderNames=['辟邪神雷','辟邪雷','神雷'] as const
const wingBlink=['风雷翅','雷遁'] as const
const splitThunder={q:thunderNames,t:wingBlink}
type TrialBindings=Readonly<Partial<Record<string,readonly string[]>>>
const questBindings:Readonly<Partial<Record<string,TrialBindings>>>={
 'core-arsenal':splitThunder,'nascent-arsenal':splitThunder,'bixie-thunder-test':splitThunder,
 'core-combat':{q:thunderNames},'nascent-combat':{q:thunderNames},
 'thunder-serpent-test':{q:thunderNames},'wind-thunder-test':{t:wingBlink},
 'yin-soul-cocoon-test':{q:wingBlink,x:thunderNames},
 'gale-nine-folds-test':{k:['风雷翅']},
 'lightning-rite-test':{k:thunderNames,q:thunderNames},
}
const scopedNames=new Set<string>([...thunderNames,...wingBlink])
const index=scenarioEntries.filter(e=>e.status==='implemented'&&(e.profile||e.drill)).map(e=>{
 const original=originalForTrial(e.id)
 const soul=original.find(it=>it.category==='灵兽'&&it.name.includes('啼魂'))
 return {
  entry:e, title:strip(e.title), realm:strip(e.realm),
  sense:original.some(it=>it.category==='神识'),
  pressure:original.some(it=>it.id==='nascent-spirit-pressure'),
  soulChapter:soul?.chapter,
  supporting:strip([e.reason,...original.flatMap(it=>[it.name,it.category,'第'+it.chapter+'章',it.evidence])].join(' · ')),
 }
})
/** Only actually playable rehearsals, never a promise of canon coverage. */
export function searchAbilities(input:string):ScenarioEntry[]{
 // Player wording, not a rewrite of titles or quoted evidence.
 const query=normalize(input.trim().slice(0,36))
   // Natural phrases can include punctuation, a key label and an action verb.
   .replace(/[\s·・、，,()（）:：]+/g,' ')
   // Players also call this 神识外发. Use the same lookup, not a different ability.
   .replace(/神识\s*外发/g,'神识外放')
   .replace(/外发(?=\s*神识)/g,'外放')
   .replace(/(结丹|元婴)\s*(?:期\s*)?的?(?=\s*(?:[ku](?:\s*键)?\s*)?(?:(?:外放|放出|释放)\s*)?(?:神识|灵压)|\s*$)/g,'$1 ')
   .replace(/([ku])(?:\s*键)?(?=\s*(?:(?:外放|放出|释放)\s*)?(?:神识|灵压))/g,'$1 ')
   .replace(/(神识|灵压)\s*([ku])(?:\s*键)?\s*$/,'$1 $2')
   .replace(/(?:放出|外放|释放)\s*(神识|灵压)/g,'$1')
   .replace(/啼魂兽/g,'啼魂')
   .replace(soulRealm,'$1 ')
   .replace(/无魂草靶/g,'无魂 草靶')
 const keys=query.split(/\s+/).map(strip).filter(Boolean)
 // A technique name shared by several uses opens its introductory trial,
 // while the realm or the particular action still finds the later use.
 const primer=keys.length===1&&keys[0]==='大衍诀'?'puppet-trial':null
 if(!keys.length)return []
 // Shared exercises mention both keys. Don't let that make K a pressure shortcut
 // (or U a sense shortcut) when the player is explicitly looking for one technique.
 if((keys.includes('k')!==keys.includes('u'))&&(keys.includes('神识')!==keys.includes('灵压'))&&keys.includes('k')!==keys.includes('神识'))return []
 // For an unqualified technique name, introduce the earliest actual use.
 const soulFamily=keys.length===1&&keys[0]==='啼魂'
 if(soulFamily)return index.filter(x=>x.soulChapter!=null)
   .sort((a,b)=>(a.soulChapter??0)-(b.soulChapter??0)).map(x=>x.entry)
 const commands=keys.filter(key=>/^[kqtx]$/.test(key))
 const namedArt=keys.filter(key=>scopedNames.has(key))
 const soleCommand=commands.length===1&&namedArt.length>0?commands[0]:null
 return index.flatMap((x,pos)=>{
  const bindings=soleCommand?questBindings[x.entry.id]:undefined
  if(soleCommand&&bindings&&!namedArt.every(art=>bindings[soleCommand]?.includes(art)))return []
  let score=0
  for(const key of keys){
   if(bindings&&(key===soleCommand||namedArt.includes(key))){
    score+=x.title.includes(key)?9:2
    continue
   }
   // A negation in a description ("不是…威压") does not grant the ability.
   if((key==='灵压'&&!x.pressure)||(key==='神识'&&!x.sense)||(key.includes('啼魂')&&x.soulChapter==null))return []
   if(realmToken.has(key)){if(x.realm!==key)return [];score+=4}
   else if(x.title.includes(key))score+=9
   else if(x.supporting.includes(key))score+=2
   else return []
  }
  return [{entry:x.entry,score:score+(x.entry.id===primer?3:0),pos}]
 }).sort((a,b)=>(b.score-a.score)||(a.pos-b.pos)).map(x=>x.entry)
}
