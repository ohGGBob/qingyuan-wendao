import { MentalSound } from './MentalSound';
import { DeferredRoomImpulse } from './DeferredRoomImpulse';
import { RetreatSceneSound, type RetreatSoundCue } from './RetreatSceneSound';

const between=(n:number,lo:number,hi:number)=>Math.min(hi,Math.max(lo,n));
const jitter=(n:number)=>1+(Math.random()*2-1)*n;
const floorGain=0.00005;
const rootD=146.8324;
const hz=(semitones:number)=>rootD * 2 ** (semitones/12);

// Original D-yu phrases. The gaps leave space for the river and the wind.
const phrases=[
  [[0,7],[1,10],[1.5,12],[3,15],[5,12],[5.5,7],[7.5,3]],
  [[0,0],[1.5,7],[2,10],[4,12],[5,19],[6,15],[7,12]],
  [[0,15],[1,12],[2.5,7],[3,5],[4.5,3],[6,7],[7,0]],
] as const;

class Ensemble {
  readonly master:GainNode;
  private readonly scoreDirect:GainNode;
  private readonly scoreReverbSend:GainNode;
  private readonly strings:GainNode;
  private readonly drums:GainNode;
  private readonly effects:GainNode;
  private readonly openAir:GainNode;
  private readonly space:ConvolverNode;
  private readonly room:DeferredRoomImpulse;
  private readonly hiss:AudioBuffer;
  private readonly mental:MentalSound;
  private readonly retreat:RetreatSceneSound;
  private readonly air:ReturnType<Ensemble['bed']>;
  private readonly slip:ReturnType<Ensemble['bed']>;
  private readonly stream:ReturnType<Ensemble['bed']>;
  private readonly voices=new Set<AudioScheduledSourceNode>();
  private readonly plucks=new Map<number,AudioBuffer>();
  private readonly cooldown=new Map<string,number>();
  private nextPhrase=0;
  private phrase=0;
  private phraseStart=0;
  private noteIndex=0;
  private nextBeat=0;
  private beat=0;
  private battle=false;
  private previousStep=0;
  private stepSide=1;
  private updatedAt=-1;
  private nextChime=0;
  private chimeNote=0;
  private scoreReplaced=false;
  private retreatFocus:'none'|'hush'|'reveal'='none';

  constructor(private readonly ctx:AudioContext){
    const c=ctx,limiter=c.createDynamicsCompressor();
    limiter.threshold.value=-16;limiter.knee.value=14;limiter.ratio.value=5.5;
    limiter.attack.value=.004;limiter.release.value=.19;
    limiter.connect(c.destination);
    this.master=this.gain(limiter,0);
    this.effects=this.gain(this.master,.83);
    this.openAir=this.gain(this.master,1);
    this.scoreDirect=this.gain(this.master,1);
    this.strings=this.gain(this.scoreDirect,.61);
    this.drums=this.gain(this.scoreDirect,0);
    // A sparse early field followed by dark stereophonic decay. The direct
    // effects bus stays separate so deflection cues retain a sharp attack.
    this.space=c.createConvolver();
    this.scoreReverbSend=this.gain(this.space,1);
    this.room=new DeferredRoomImpulse(c,this.space);
    this.space.connect(this.gain(this.master,.63));
    this.hiss=c.createBuffer(1,Math.ceil(c.sampleRate*2.9),c.sampleRate);
    const noise=this.hiss.getChannelData(0);
    let seed=(Math.random()*0xffffffff)|1;
    for(let i=0;i<noise.length;i++){
      seed^=seed<<13;seed^=seed>>>17;seed^=seed<<5;
      noise[i]=(seed>>>0)/0x80000000-1;
    }
    this.mental=new MentalSound(c,this.effects,this.hiss);
    this.retreat=new RetreatSceneSound(c,this.effects,this.hiss);
    this.air=this.bed('lowpass',175,.72,0);
    this.slip=this.bed('bandpass',580,.91,.87);
    this.stream=this.bed('bandpass',1820,.83,1.56);
    this.restart();
  }

  private gain(to:AudioNode,volume:number){
    const g=this.ctx.createGain();g.gain.value=volume;g.connect(to);return g;
  }
  private route(to:AudioNode,level:number,pan=0,send=.32){
    const node=this.ctx.createStereoPanner();
    node.pan.value=between(pan,-1,1);
    node.connect(to);
    if(send>0)node.connect(this.gain(to===this.strings||to===this.drums?this.scoreReverbSend:this.space,send));
    return this.gain(node,level);
  }
  private bed(type:BiquadFilterType,hz:number,q:number,offset:number){
    const src=this.ctx.createBufferSource();
    src.buffer=this.hiss;src.loop=true;
    const eq=this.ctx.createBiquadFilter();eq.type=type;eq.frequency.value=hz;eq.Q.value=q;
    const level=this.gain(this.openAir,0);
    src.connect(eq);eq.connect(level);src.start(0,offset);
    return {src,eq,level};
  }
  private run(src:AudioScheduledSourceNode,t:number,duration:number,offset=0){
    if(this.voices.size>=104){src.disconnect();return}
    this.voices.add(src);
    src.onended=()=>{src.disconnect();this.voices.delete(src)};
    if('buffer' in src)(src as AudioBufferSourceNode).start(t,offset);
    else src.start(t);
    src.stop(t+duration+.012);
  }
  private envelope(to:AudioNode,t:number,len:number,volume:number,rise:number){
    const g=this.gain(to,0);
    g.gain.setValueAtTime(0,t);
    g.gain.linearRampToValueAtTime(Math.max(floorGain,volume),t+rise);
    g.gain.exponentialRampToValueAtTime(floorGain,t+len);
    g.gain.linearRampToValueAtTime(0,t+len+.009);
    return g;
  }
  private tone(to:AudioNode,t:number,hz:number,end:number,len:number,g:number,rise=.004,type:OscillatorType='sine'){
    const src=this.ctx.createOscillator();
    src.type=type;src.frequency.setValueAtTime(hz,t);
    src.frequency.exponentialRampToValueAtTime(end,t+Math.min(.24,len*.81));
    src.connect(this.envelope(to,t,len,g,rise));this.run(src,t,len);
  }
  private wash(to:AudioNode,t:number,hz:number,end:number,len:number,g:number,q=.93,rise=.005){
    const src=this.ctx.createBufferSource(),eq=this.ctx.createBiquadFilter();
    src.buffer=this.hiss;src.loop=true;
    eq.type='bandpass';eq.Q.value=q;eq.frequency.setValueAtTime(hz,t);
    eq.frequency.exponentialRampToValueAtTime(end,t+len*.81);
    src.connect(eq);eq.connect(this.envelope(to,t,len,g,rise));
    this.run(src,t,len,Math.random()*2);
  }
  private zither(to:AudioNode,t:number,key:number,amp:number,pan:number){
    let sample=this.plucks.get(key);
    if(!sample){
      const rate=this.ctx.sampleRate;
      sample=this.ctx.createBuffer(1,Math.ceil(rate*2.84),rate);
      const taps=sample.getChannelData(0),delay=rate/hz(key)-.5,
            size=Math.floor(delay),frac=delay-size;
      let prev=0;
      // Fractional string delay, including the half-sample group delay of
      // the bridge. A low-pass loop darkens each reflected pluck over time.
      for(let i=0;i<size;i++){prev=.39*prev+.61*(Math.random()*2-1);taps[i]=prev}
      let dc=0;
      for(let i=0;i<size;i++)dc+=taps[i]/size;
      for(let i=0;i<size;i++)taps[i]-=dc;
      prev=0;
      const loss=Math.exp(-1.98/hz(key));
      for(let i=size;i<taps.length;i++){
        const j=i-size,read=taps[j]*(1-frac)+(j>0?taps[j-1]*frac:0);
        taps[i]=.5*(read+prev)*loss;prev=read;
      }
      this.plucks.set(key,sample);
    }
    const src=this.ctx.createBufferSource();src.buffer=sample;
    src.playbackRate.setValueAtTime(1.009,t);src.playbackRate.exponentialRampToValueAtTime(1,t+.082);
    const out=this.route(to,amp,pan,.78);
    src.connect(this.envelope(out,t,2.7,.8,.002));this.run(src,t,2.7);
    this.tone(out,t,hz(key)*1.004,hz(key),2.48,.146,.011);
  }
  private flute(t:number,key:number){
    const out=this.route(this.strings,.105,-.27,.9),freq=hz(key),time=2.57;
    const carrier=this.ctx.createOscillator(),vibrato=this.ctx.createOscillator();
    const cents=this.ctx.createGain();cents.gain.value=0;
    cents.gain.setTargetAtTime(7,t+.37,.3);
    vibrato.frequency.value=4.87;vibrato.connect(cents);cents.connect(carrier.detune);
    carrier.frequency.setValueAtTime(freq*.966,t);
    carrier.frequency.exponentialRampToValueAtTime(freq,t+.136);
    const g=this.gain(out,0);
    g.gain.setValueAtTime(0,t);g.gain.linearRampToValueAtTime(.71,t+.21);
    g.gain.linearRampToValueAtTime(.48,t+1.02);g.gain.exponentialRampToValueAtTime(floorGain,t+time);
    carrier.connect(g);this.run(carrier,t,time);this.run(vibrato,t,time);
    this.wash(out,t,1100,2180,time,.33,1.2,.21);
    this.tone(out,t+.034,freq*1.988,freq*2,1.93,.13,.27);
  }
  private music(t:number,combat:boolean){
    if(combat!==this.battle){
      this.battle=combat;
      this.strings.gain.setTargetAtTime(combat?.105:.61,t,combat?.28:.82);
      this.drums.gain.setTargetAtTime(combat?.82:0,t,combat?.095:.36);
      this.beat=0;this.nextBeat=t+.01;
      if(!combat)this.nextPhrase=t+.63;
    }
    if(combat){
      if(this.nextBeat>t+.14)return;
      const k=this.beat++%16,b=Math.max(t+.002,this.nextBeat);
      this.nextBeat=b+.265;
      if(k===0||k===3||k===6||k===8||k===10||k===15){
        const deep=k===0||k===8,hz=deep?57:85;
        this.tone(this.drums,b,hz*2.83,hz,deep?.67:.325,deep?.284:.139,.003);
        this.tone(this.drums,b,hz*3,hz*1.72,.27,.063,.004,'triangle');
        this.wash(this.drums,b,1700,472,.104,.229);
      }
      if(k%2===0||k===13)this.wash(this.drums,b,3535,1880,.108,.104,1.38);
      return;
    }
    if(t>=this.nextPhrase){
      this.phraseStart=t+.02;
      this.phrase=(this.phrase+1)%phrases.length;
      this.nextPhrase=t+9.7+Math.random()*3.4;
      this.noteIndex=0;
    }
    const seq=phrases[this.phrase],note=seq[this.noteIndex];
    if(!note)return;
    const nt=this.phraseStart+note[0]*.776;
    if(nt>t+.14)return;
    this.noteIndex++;
    if(nt<t-.3)return;
    this.zither(this.strings,Math.max(nt,t+.001),note[1],.38*jitter(.17),this.noteIndex%2?.22:-.11);
    if(this.noteIndex===4)this.flute(Math.max(nt,t+.001)+.16,note[1]+12);
  }
  private teaChime(t:number,state:SoundFrame){
    const here=state.listener;
    if(!here||state.flying||state.combat)return;
    const dx=-7.92-here.x,dz=554.6-here.z,dy=54.6-here.y,distance=Math.hypot(dx,dy,dz);
    if(distance>25||t<this.nextChime)return;
    this.nextChime=t+4.1+(this.chimeNote%4)*.84;
    const strength=Math.max(0,1-distance/25)**1.6;
    const pan=between((dx*Math.cos(here.yaw)+dz*Math.sin(here.yaw))/Math.max(3,distance),-1,1);
    const tone=hz([22,29,27,24,22][this.chimeNote++%5]);
    const bell=this.route(this.effects,.44*strength,pan,.62);
    this.tone(bell,t+.012,tone,tone*.999,1.32,.081,.006);
    this.tone(bell,t+.014,tone*2.753,tone*2.747,.69,.035,.003);
    this.tone(bell,t+.022,tone*4.08,tone*4.075,.35,.015,.003);
  }
  update(dt:number,state:SoundFrame){
    const t=this.ctx.currentTime;
    if(t-this.updatedAt<.028&&dt<.04)return;
    this.updatedAt=t;
    const v=between(Number.isFinite(state.speed)?state.speed:0,0,84);
    const gust=state.flying?between(.18+v/62,0,1):between(v/105,0,.16);
    const lake=state.surface==='water'?(state.flying?.43:1):0;
    this.air.level.gain.setTargetAtTime(.078+.37*gust,t,.25);
    this.air.eq.frequency.setTargetAtTime(116+210*gust,t,.31);
    this.slip.level.gain.setTargetAtTime(.009+.104*gust*gust,t,.125);
    this.slip.eq.frequency.setTargetAtTime(440+1280*gust,t,.2);
    this.stream.level.gain.setTargetAtTime(lake*(.026+.009*Math.sin(t*1.1)),t,.43);
    this.stream.eq.frequency.setTargetAtTime(1580+202*Math.sin(t*1.6),t,.39);
    this.music(t,state.combat);
    if(this.retreatFocus!=='hush')this.teaChime(t,state);
  }

  play(name:string,volume:number){
    if(this.mental.play(name,volume))return;
    if(!Number.isFinite(volume)||volume<=0)return;
    const t=this.ctx.currentTime+.002;
    const k=name.toLowerCase(),isStep=k.startsWith('step');
    if(k==='hill-hiss'&&this.ctx.state!=='running')return;
    const key=isStep?'step':k,limit=k==='hill-hiss'?1.1:isStep?.103:k==='hit'?.035:k==='parry'?.08:.06;
    if(t-(this.cooldown.get(key)??-10)<limit)return;
    if(this.voices.size>86&&k!=='parry')return;
    this.cooldown.set(key,t);
    const amp=between(volume,.003,1.6);
    const sign=isStep?(this.stepSide*=-1):0;
    const out=this.route(this.effects,amp,sign*.14,isStep?.12:.35);
    const p=jitter(.069);
    if(isStep){
      const impact=between(.385/(t-this.previousStep+.065),.65,1.34);
      this.previousStep=t;
      this.tone(out,t,128*p,52,.154,.092*impact);
      if(k==='step-water'){
        this.wash(out,t,531,2900,.19,.32*impact);
        this.wash(out,t+.067,3170,738,.26,.15,1.36,.029);
        for(let i=0;i<3;i++){
          const f=430*(i+1)*p;
          this.tone(out,t+.04+i*.035,f,f*1.67,.079,.039/(i+1));
        }
      }else if(k==='step-stone'){
        this.wash(out,t,2350,620,.097,.149*impact);
        this.tone(out,t+.003,732*p,305,.08,.029,.001,'triangle');
        this.wash(out,t+.048,1350,240,.1,.119);
      }else if(k==='step-wood'){
        // Short box resonance of the guest lodge, below the stone tap.
        this.wash(out,t,985*p,410,.059,.083*impact);
        this.tone(out,t+.003,248*p,166,.112,.066*impact,.002,'triangle');
        this.tone(out,t+.012,451*p,318,.067,.021,.003);
      }else if(k==='step-reed'){
        // The woven mat damps the timber ring; keep the soft sole transient.
        this.wash(out,t+.006,785*p,288,.071,.074*impact);
      }else{
        this.wash(out,t,1080*p,362,.149,.173*impact);
        this.wash(out,t+.021,4830*p,1780,.183,.111,.72,.023);
      }
      return;
    }
    if(k==='puppet-wood'){
      this.tone(out,t,755*p,302,.071,.17,.001,'triangle');
      this.wash(out,t+.012,1840,350,.100,.22,.95,.018);
      this.tone(out,t+.031,1184*p,718,.053,.072,.002,'triangle');
      return;
    }
    const chime=(freq:number,duration:number,g:number,offset=0)=>
      this.tone(out,t+offset,freq,freq*.998,duration,g,.001);
    if(k==='five-bottle'){
      this.tone(out,t,137*p,63,.46,.23,.048,'triangle');
      for(let i=0;i<5;i++)this.wash(out,t+i*.063,442+i*48,270,.16,.091/(1+i*.15),.84,.025);
      return;
    }
    if(k==='five-silver-rings'){
      for(let i=0;i<5;i++)chime([681,849,1029,820,1248][i]*p,.21,.119/(1+i*.13),i*.037);
      this.wash(out,t+.014,1410,570,.22,.09);
      return;
    }
    if(k==='silver-bow'){
      this.tone(out,t,499*p,153,.083,.21,.002,'triangle');
      for(let i=0;i<3;i++)this.wash(out,t+.018+i*.027,1988+i*321,810,.14,.146/(1+i*.21),1.03,.003);
      return;
    }
    if(k==='conceal-eye'){this.wash(out,t,1952,776,.43,.14,.93,.03);chime(728*p,.28,.10,.045);return;}
    if(k==='conceal-gather'){this.tone(out,t,354*p,195,.31,.15,.079,'sine');this.wash(out,t+.033,824,321,.26,.078,.84,.041);return;}
    if(k==='conceal-seen'){chime(1034*p,.14,.16);this.tone(out,t+.047,466*p,220,.15,.093,.013,'triangle');return;}
    if(k==='conceal-rank'){chime(638*p,.27,.11);chime(952*p,.25,.087,.08);return;}
    if(k==='inverse-flag'){chime(752*p,.19,.11);chime(1160*p,.21,.075,.04);return;}
    if(k==='inverse-cave'){this.wash(out,t,530,197,.52,.14,.83,.035);this.tone(out,t+.12,110*p,73,.31,.073,.041,'triangle');return;}
    if(k==='inverse-fold'){for(let j=0;j<5;j++)chime([546,695,830,1031,615][j]*p,.38,.12/(1+j*.13),j*.082);this.wash(out,t,1019,342,.55,.13,.91,.1);return;}
    if(k==='inverse-bolt'){this.wash(out,t,2110,1137,.12,.17,.9,.004);this.tone(out,t+.013,388*p,179,.11,.099,.014,'triangle');return;}
    if(k==='inverse-guard'){this.tone(out,t,2180*p,1018,.07,.16,.007,'square');chime(1408*p,.22,.11,.019);this.wash(out,t,3176,1637,.12,.12);return;}
    if(k==='transit-inlay'){chime(578*p,.21,.13);this.wash(out,t+.012,714,290,.12,.10);return;}
    if(k==='transit-flicker'){this.tone(out,t,181*p,66,.45,.17,.062,'triangle');chime(855*p,.18,.084,.094);return;}
    if(k==='transit-link'){this.tone(out,t,124*p,319,.57,.22,.12,'sine');chime(526*p,.38,.091,.091);chime(789*p,.29,.08,.21);return;}
    if(k==='transit-arrive'){this.wash(out,t,1208,310,.49,.16,.84,.028);return;}
    if(k==='transit-moon'){chime(888*p,.30,.12);chime(1332*p,.23,.085,.064);return;}
    if(k==='transit-break'){this.tone(out,t,129*p,59,.18,.17,.013,'triangle');this.wash(out,t+.027,1720,404,.28,.15);return;}
    if(k==='wind-skiff-open'){chime(682*p,.26,.12);chime(876*p,.32,.10,.07);this.wash(out,t+.024,1206,452,.33,.11,.82,.057);return;}
    if(k==='wind-skiff-surge'){this.wash(out,t+.017,1910,630,.55,.19,.76,.124);return;}
    if(k==='wind-skiff-ward'){this.tone(out,t,172*p,68,.45,.17,.048,'triangle');this.wash(out,t+.043,907,303,.31,.13,.83,.022);return;}
    if(k==='wind-skiff-touch'){this.tone(out,t,128*p,69,.19,.24,.009,'triangle');this.wash(out,t+.008,710,257,.16,.10);return;}
    if(k==='wind-skiff-stow'){chime(970*p,.24,.12);chime(684*p,.24,.10,.05);return;}
    if(k==='recast-release'){this.wash(out,t,666,260,.62,.16,.76,.090);return;}
    if(k==='recast-compress'){this.tone(out,t,240*p,371,.46,.15,.15,'sine');chime(631*p,.20,.10,.16);return;}
    if(k==='recast-return'){chime(457*p,.39,.13);chime(684*p,.43,.095,.13);chime(914*p,.36,.08,.22);return;}
    if(k==='recast-probe'){chime(502*p,.24,.14);this.wash(out,t+.012,990,382,.15,.09);return;}
    if(k==='gold-page-ice'){this.wash(out,t+.007,1728,735,.13,.15,.93,.007);chime(887*p,.24,.09);return;}
    if(k==='gold-page-charge'){chime(1076*p,.20,.11);chime(1421*p,.19,.08,.037);return;}
    if(k==='gold-page-reflect'){this.wash(out,t+.006,2988,590,.15,.15,.91,.007);chime(1629*p,.26,.12,.03);return;}
    if(k==='gold-page-glyphs'){for(let i=0;i<5;i++)chime([781,937,1181,1490,1967][i]*p,.26,.08,i*.071);return;}
    if(k==='palm-crystal-needle'){chime(2667*p,.135,.098);this.wash(out,t+.024,2123,1217,.204,.12,.91,.025);return;}
    if(k==='palm-iron-contact'){this.tone(out,t,1964*p,712,.079,.23,.012,'triangle');chime(2860*p,.147,.084,.011);return;}
    if(k==='palm-mountain-mark'){chime(894*p,.33,.11);chime(1435*p,.42,.078,.13);return;}
    if(k==='soul-bell-toll'){
      const pressure=between(amp,.35,.86),base=(171+amp*70)*p;
      for(const [j,ratio] of [1,2.08,2.82,4.24,5.17].entries())
        this.tone(out,t+j*.006,base*ratio,base*ratio*.994,.37+j*.051,.23/(1+j*.77),.025+j*.009,j===1?'triangle':'sine');
      this.wash(out,t+.028,530+pressure*181,188,.29,.087,.81,.065);return;
    }
    if(k==='soul-bell-threads'){
      this.wash(out,t,1409,248,.59,.12,.67,.087);
      this.tone(out,t+.06,141*p,91,.41,.12,.059,'triangle');return;
    }
    if(k==='soul-bell-captured'){
      this.wash(out,t,1701,217,.47,.21,.64,.034);
      for(let j=0;j<4;j++)this.tone(out,t+j*.049,(144-j*15)*p,55,.38,.13/(1+j*.28),.065,'triangle');
      return;
    }
    if(k==='soul-bell-sealed'){
      this.tone(out,t,99*p,62,.23,.29,.016,'triangle');this.wash(out,t+.022,654,198,.26,.10,.89,.012);return;
    }
    if(k==='xing-sleeve-cry'){
      this.tone(out,t,528*p,282*p,.19,.145,.026,'triangle');
      this.tone(out,t+.12,792*p,511*p,.19,.081,.025,'sine');
      this.wash(out,t+.04,1323,480,.32,.142,.97,.027);return;
    }
    if(k==='xing-beast-growl'){
      this.tone(out,t,105*p,46,.48,.178,.026,'triangle');
      this.wash(out,t+.069,641*p,178,.36,.195,.66,.029);
      this.wash(out,t+.24,244,112,.37,.122,.85,.041);return;
    }
    if(k==='xing-red-chain'){
      this.wash(out,t,2560,732,.22,.138,.98,.013);
      for(let i=0;i<4;i++)chime([811,1246,979,1532][i]*p,.21,.091/(1+i*.11),i*.048);
      this.tone(out,t+.16,178*p,79,.25,.084,.012,'triangle');return;
    }
    if(k==='solar-lure'){
      this.tone(out,t,722*p,1183,.22,.13,.061,'triangle');
      this.tone(out,t+.13,1275*p,899,.24,.095,.033,'sine');return;
    }
    if(k==='solar-cauldron'){
      this.tone(out,t,190*p,67,.43,.20,.017,'triangle');
      this.wash(out,t+.021,2270,839,.36,.18,.83,.016);return;
    }
    if(k==='solar-pearl'){
      chime(1407*p,.29,.16);chime(2031*p,.39,.106,.04);
      this.wash(out,t+.11,1525,739,.27,.11);return;
    }
    if(k==='solar-silver-move'){
      this.wash(out,t,3071,1168,.105,.18,.915,.003);
      chime(1631*p,.19,.10,.029);return;
    }
    if(k==='six-ambient'){
      for(let i=0;i<6;i++)chime([401,502,601,716,803,902][i]*p,.34,.117/(1+i*.122),i*.064);
      this.wash(out,t+.018,873,420,.22,.077);return;
    }
    if(k==='six-crack'){
      this.wash(out,t+.006,2861,1270,.11,.19,.92,.005);
      this.tone(out,t,436*p,212,.18,.15,.012,'triangle');return;
    }
    if(k==='jade-ruler'||k==='jade-return'){
      const rise=k==='jade-ruler';
      chime((rise?918:1097)*p,.22,.135);
      chime((rise?1396:831)*p,.26,.145,.04);
      this.wash(out,t+.022,rise?1230:1730,611,.17,.15,.95,.025);return;
    }
    if(k==='jade-wave'){
      for(let i=0;i<6;i++)this.wash(out,t+.035*i,940+i*178,580+i*39,.23,.12,.9,.015);
      this.tone(out,t,176*p,75,.44,.16,.057,'triangle');return;
    }
    if(k==='descent-jiao'){
      this.tone(out,t,196*p,317,.25,.16,.11,'triangle');
      this.tone(out,t+.09,392*p,231,.44,.14,.049,'sine');
      this.tone(out,t+.216,136*p,57,.32,.21,.031,'triangle');
      this.wash(out,t+.04,1290,471,.41,.13,.87,.042);
      return;
    }
    if(k==='serpent-braid'){
      this.wash(out,t,2915,1150,.10,.23,.91,.004);
      this.wash(out,t+.043,3192,1250,.14,.19,1.18,.005);
      this.tone(out,t+.056,172*p,67,.37,.25,.021,'triangle');
      this.wash(out,t+.124,814,568,.28,.16,.92,.033);
      return;
    }
    if(k==='three-flames-phoenix'){
      this.tone(out,t,624,1443,.135,.26,.012,'triangle');
      this.tone(out,t+.105,1243,805,.21,.21,.031,'sine');
      this.wash(out,t,2010,880,.29,.18);
      return;
    }
    if(k==='three-flames-shield'){chime(436,.24,.16);chime(653,.37,.15,.041);chime(872,.37,.11,.087);return;}
    if(k.startsWith('wedding-')){
      const beat=+k.slice('wedding-'.length),notes=[392,493.88,440,329.63];
      const f=notes[beat];
      if(f){
        const length=beat===3?.62:.32;
        this.tone(out,t,f*.958,f,length,.28,.053,'triangle');
        this.tone(out,t+.015,f*2.01,f*2,length*.73,.075,.045,'sine');
        if(beat===0||beat===3){
          this.tone(out,t,198*p,87,.26,.22,.007,'sine');
          this.wash(out,t,712,430,.22,.094);
        }
      }
      return;
    }
    switch(k){
      case 'ward-approach':{
        for(let i=0;i<4;i++){
          const t0=t+i*.239+(i%2)*.026,g=(.095+.043*i);
          this.tone(out,t0,156,71,.127,g,.003,'triangle');
          this.wash(out,t0+.002,1732,402,.068,g*.78);
        }
        break;
      }
      case 'paper-pierce':{
        this.wash(out,t,2730,1160,.073,.24,1.3,.002);
        this.wash(out,t+.011,4120,1950,.058,.085);
        break;
      }
      case 'ring-stone':{
        chime(1684*p,.191,.14);chime(3202*p,.084,.044,.001);
        chime(1491*p,.111,.062,.073);this.wash(out,t,1680,560,.046,.095);
        break;
      }
      case 'censer-wake':{
        this.tone(out,t,214,212,.418,.115,.048,'sine');
        this.tone(out,t+.034,556,553,.27,.044,.02,'sine');
        this.wash(out,t,894,1020,.25,.048,.92,.052);
        break;
      }
      case 'censer-ebb':{
        this.tone(out,t,337,163,1.02,.11,.029,'sine');
        this.tone(out,t+.035,647,569,.43,.037,.022,'sine');
        this.wash(out,t,389,178,.51,.074,1.12,.069);
        break;
      }
      case 'siege-drum':{
        // Distant hide drum: round low impact, soft overtones, no point
        // panning through the veil. Authored from oscillators and noise.
        this.tone(out,t,78,47,.44,.32,.015,'sine');
        this.tone(out,t+.007,145,82,.31,.148,.017,'triangle');
        this.wash(out,t+.006,418,159,.30,.18,1.30,.020);
        break;
      }
      case 'siege-roar':{
        // A separate travelling bellow, after the drums. Neither audio
        // delivery nor enabled sound is required for scene progression.
        this.tone(out,t,96,53,1.22,.26,.10,'sine');
        this.tone(out,t+.04,158,94,1.07,.112,.115,'sawtooth');
        this.wash(out,t+.03,520,182,1.16,.31,.97,.12);
        this.wash(out,t+.12,1070,372,.66,.108,1.42,.081);
        break;
      }
      case 'hill-hiss':{
        // A dry intake and a thinner exhale. Original filtered noise,
        // no oscillator pitch, streamed asset or additional context.
        this.wash(out,t,1870,3640,.46,.29,2.10,.096);
        this.wash(out,t+.25,3520,2530,.57,.22,1.58,.064);
        this.wash(out,t+.29,5900,4470,.40,.075,1.13,.108);
        break;
      }
      case 'hill-bell':{
        this.tone(out,t,212,211.8,2.93,.25,.006,'sine');
        this.tone(out,t+.012,524,523.5,1.7,.145,.014,'sine');
        this.tone(out,t+.027,941,939.8,.99,.061,.013,'sine');
        this.tone(out,t+.011,1543,1539.4,.72,.028,.01,'sine');
        this.wash(out,t+.02,724,580,.49,.034);
        break;
      }
      case 'ward-wax-flick':{
        this.wash(out,t,1790,606,.18,.22,1.2,.02);
        this.tone(out,t+.013,437,182,.135,.073,.012,'sine');
        break;
      }
      case 'ward-table-ash':{
        this.wash(out,t,825,246,.25,.24,.86,.006);
        this.tone(out,t,132,59,.16,.092,.004,'triangle');
        for(let i=0;i<6;i++)this.wash(out,t+.026+.035*i,2134-190*i,653-29*i,.05+.014*i,.087/(1+i*.32),1.42);
        break;
      }
      case 'ward-wine-ceramic':{
        this.tone(out,t,1900,1320,.052,.075,.004);
        this.tone(out,t+.019,1090,740,.092,.055,.004);break;
      }
      case 'ward-bird-whistle':{
        this.wash(out,t,2210,1420,.57,.039,1.2,.04);
        this.tone(out,t,1060,1550,.238,.13,.046);
        this.tone(out,t+.156,1550,1270,.22,.115,.042);
        this.tone(out,t+.316,1270,1810,.345,.105,.044);break;
      }
      case 'ward-bird-note-1':case 'ward-bird-note-2':{
        const f=k.endsWith('1')?1:.87;
        this.tone(out,t,2710*f,3860*f,.072,.09,.008);
        this.tone(out,t+.046,3720*f,2320*f,.084,.071,.009);break;
      }
      case 'ward-knock-single':{
        this.tone(out,t,318*p,103,.117,.26,.001,'triangle');
        this.wash(out,t,630,250,.072,.24);
        break;
      }
      case 'ward-knock':{
        this.tone(out,t,318*p,103,.117,.26,.001,'triangle');this.wash(out,t,630,250,.072,.24);
        this.tone(out,t+.195,295*p,102,.11,.18,.001,'triangle');this.wash(out,t+.196,540,235,.064,.19);
        break;
      }
      case 'ward-letter':{
        this.wash(out,t,2253,879,.18,.17,1.1,.013);this.wash(out,t+.105,1895,470,.27,.11,.92,.017);
        break;
      }
      case 'ledger-hush':{
        this.wash(out,t,598,244,.65,.097,.82,.22);
        this.wash(out,t+.32,827,277,.76,.092,.83,.11);
        break;
      }
      case 'hoof':{
        this.tone(out,t,138*p,56,.157,.239,.015,'triangle');
        this.wash(out,t+.006,1370*p,641,.094,.24);
        this.wash(out,t+.053,699,323,.16,.127);
        break;
      }
      case 'slash':case 'slash1':case 'slash2':case 'slash3':{
        const stage=k==='slash2'?1.19:k==='slash3'?.71:1;
        this.wash(out,t,723*stage,5100*p,.147,.48,1.08,.029);
        this.wash(out,t+.052,3110*p,239,.27,.314);
        this.tone(out,t+.031,998*p,201*stage,.237,.055,.024);
        break;
      }
      case 'hit':case 'hurt':case 'block':
        this.tone(out,t,173*p,47,.267,.294,.002,'triangle');
        this.wash(out,t,2110*p,277,.189,.465);
        if(k==='block'){chime(869,.31,.11);chime(2507,.177,.039)}
        else if(k==='hurt')this.wash(out,t+.033,494,106,.32,.27);
        break;
      case 'parry':
        // Inharmonic split partials leave a clear bronze after-ring.
        this.wash(out,t,7370,1780,.102,.62);
        this.tone(out,t,264,77,.23,.28,.002);
        chime(1007,1.72,.192);chime(1012,1.63,.111);
        chime(2464,1.17,.092,.002);chime(3697,.735,.063,.003);
        chime(5639,.316,.043,.005);
        break;
      case 'thunder':case 'lightning':
        this.wash(out,t,5290,871,.278,.65,.58);
        this.tone(out,t,169,47,1.08,.353,.003,'triangle');
        this.wash(out,t+.035,490,78,1.51,.782,.66,.027);
        for(let i=0;i<6;i++){
          const a=t+.027+i*.036+Math.random()*.035;
          this.wash(out,a,6950*jitter(.31),2190,.093,.34,1.2,.001);
          this.tone(out,a,1140*jitter(.45),134,.072,.059,.001,'sawtooth');
        }
        break;
      case 'ultimate':case 'array':
        this.tone(out,t,112,493,.59,.181,.131);
        this.wash(out,t,273,3821,.717,.53,.63,.207);
        for(let i=0;i<12;i++){
          const a=t+.151+i*.074;
          const blade=this.route(this.effects,.52*amp,Math.sin(i*Math.PI/6)*.78,.32);
          this.tone(blade,a,1230+i*81,451,.252,.124,.003);
          this.wash(blade,a,4900,840,.179,.32);
        }
        this.tone(out,t+1.01,143,55,.762,.285);
        this.wash(out,t+1,770,112,.729,.491);
        break;
      case 'plunge':case 'quake':
        this.tone(out,t,153,39,1.26,.431,.007);
        this.wash(out,t,1827,199,.89,.69);
        this.wash(out,t+.093,302,63,1.84,.58);
        break;
      case 'heal':case 'bottle':
        this.wash(out,t,713,3542,1.57,.18,.93,.28);
        for(const [i,n] of [12,15,19,22,24].entries())chime(hz(n),1.61,.089,i*.116);
        break;
      case 'jump':case 'dash':case 'soar':case 'fly':case 'dodge':
        this.wash(out,t,193,2438,.239,.37,1.21,.036);
        this.wash(out,t+.064,2010,175,.431,.284);
        if(k==='soar'||k==='fly')this.tone(out,t+.034,447,925,.81,.079,.096);
        break;
      case 'land':
        this.wash(out,t,811,139,.237,.271);
        this.tone(out,t,154,64,.197,.148);
        break;
      case 'lock':case 'pickup':case 'pearl':case 'herb':
        chime(880,.309,.083);if(k!=='lock')chime(1174.66,.601,.059,.085);
        break;
      case 'waypoint':case 'chest':case 'victory':
        for(const [i,n] of [0,7,12,15,19,24].entries()){
          this.zither(this.effects,t+i*(k==='victory'?.21:.092),n,.53*amp,(i-2.5)*.138);
        }
        this.wash(out,t,388,1978,1.94,.236,.93,.21);
        break;
    }
  }

  restart(){
    this.room.resume();
    const t=this.ctx.currentTime;
    this.nextPhrase=t+.32;this.noteIndex=phrases[this.phrase].length;
    this.nextBeat=t+.006;this.updatedAt=-1;
    this.master.gain.cancelScheduledValues(t);this.master.gain.setTargetAtTime(.74,t,.095);
  }
  private mixRetreat(){
    const t=this.ctx.currentTime,focus=this.retreatFocus;
    const score=this.scoreReplaced?.035:focus==='hush'?.055:focus==='reveal'?.45:1;
    const air=focus==='hush'?.29:1;
    // A user-selected recording is left at its authored level. This dip only
    // shapes the game's own background accompaniment and environmental bed.
    for(const bus of [this.scoreDirect,this.scoreReverbSend])
      bus.gain.setTargetAtTime(score,t,score<1?.13:.22);
    this.openAir.gain.setTargetAtTime(air,t,.16);
  }
  duckScore(active:boolean){
    this.scoreReplaced=active;this.mixRetreat();
  }
  retreatCue(cue:RetreatSoundCue|null){
    const local=cue?.phaseElapsed??0;
    const focus=cue?.phase==='manifest'&&local>.29&&local<3.14?'hush':
      cue?.phase==='manifest'&&local>=3.14&&local<7.6?'reveal':'none';
    if(focus!==this.retreatFocus){this.retreatFocus=focus;this.mixRetreat();}
    this.retreat.sync(cue);
  }
  quiet(){
    this.room.pause();
    this.mental.quiet();
    this.retreat.pause();
    const t=this.ctx.currentTime;
    this.master.gain.cancelScheduledValues(t);this.master.gain.setTargetAtTime(0,t,.017);
    for(const v of this.voices){try{v.stop(t+.088)}catch{/* already stopped */}}
  }
  dispose(){
    this.quiet();
    for(const bed of [this.air,this.slip,this.stream]){bed.src.stop();bed.src.disconnect()}
    this.room.dispose();this.openAir.disconnect();this.master.disconnect();this.scoreDirect.disconnect();this.scoreReverbSend.disconnect();this.space.disconnect();this.plucks.clear();
  }
}

export type SoundFrame={
  speed:number;
  flying:boolean;
  combat:boolean;
  surface:'grass'|'stone'|'water';
  listener?:{x:number;y:number;z:number;yaw:number};
};

/** All samples and room acoustics are synthesized after a user gesture. */
export class Soundscape {
  private context?:AudioContext;
  private band?:Ensemble;
  private pending=false;
  private silent=false;
  private paused=false;
  private scoreDucked=false;
  private disposed=false;
  private suspendTimer?:number;
  private readonly onVisibility=()=>this.pause(document.hidden||!document.hasFocus());
  private readonly onBlur=()=>this.pause(true);
  private readonly onFocus=()=>this.pause(document.hidden);

  constructor(){
    document.addEventListener('visibilitychange',this.onVisibility);
    window.addEventListener('blur',this.onBlur);
    window.addEventListener('focus',this.onFocus);
    window.addEventListener('pagehide',this.onBlur);
    window.addEventListener('pageshow',this.onFocus);
  }

  unlock():void{
    if(this.disposed||this.silent||document.hidden)return;
    this.paused=false;
    if(!this.context){
      const Audio=window.AudioContext||(window as Window&{webkitAudioContext?:typeof AudioContext}).webkitAudioContext;
      if(!Audio)return;
      try{
        const context=new Audio({latencyHint:'interactive'});
        this.context=context;
        this.band=new Ensemble(context);
        if(this.scoreDucked)this.band.duckScore(true);
      }catch{
        this.context?.close().catch(()=>{});this.context=undefined;return;
      }
    }
    this.resume();
  }

  private resume(){
    const c=this.context;
    if(!c||this.pending||this.disposed||this.paused||this.silent||c.state==='closed')return;
    window.clearTimeout(this.suspendTimer);
    if(c.state==='running')return;
    this.pending=true;
    c.resume().then(()=>{
      if(!this.paused&&!this.silent&&!this.disposed)this.band?.restart();
    }).catch(()=>{}).finally(()=>{this.pending=false});
  }
  private pause(flag:boolean){
    if(this.disposed||flag===this.paused)return;
    this.paused=flag;this.sync();
  }
  setMuted(value:boolean):void{
    if(this.silent===value)return;
    this.silent=value;this.sync();
  }
  setSceneScoreActive(active:boolean):void{
    if(this.disposed||active===this.scoreDucked)return;
    this.scoreDucked=active;this.band?.duckScore(active);
  }
  setRetreatCue(cue:RetreatSoundCue|null):void{
    if(!this.silent&&!this.paused&&this.context?.state==='running')this.band?.retreatCue(cue);
  }
  private sync(){
    window.clearTimeout(this.suspendTimer);
    if(!this.context)return;
    if(this.paused||this.silent){
      this.band?.quiet();
      this.suspendTimer=window.setTimeout(()=>{
        if(this.paused||this.silent)this.context?.suspend().catch(()=>{});
      },110);
    }else{this.band?.restart();this.resume()}
  }
  update(dt:number,state:SoundFrame):void{
    if(!this.silent&&!this.paused&&this.context?.state==='running')this.band?.update(dt,state);
  }
  play(name:string,volume=1):void{
    if(!this.silent&&!this.paused)this.band?.play(name,volume);
  }
  dispose():void{
    if(this.disposed)return;
    this.disposed=true;
    document.removeEventListener('visibilitychange',this.onVisibility);
    window.removeEventListener('blur',this.onBlur);
    window.removeEventListener('focus',this.onFocus);
    window.removeEventListener('pagehide',this.onBlur);
    window.removeEventListener('pageshow',this.onFocus);
    window.clearTimeout(this.suspendTimer);
    this.band?.dispose();this.band=undefined;
    this.context?.close().catch(()=>{});this.context=undefined;
  }
}

