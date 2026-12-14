// Independent demonstration audio: never emits keyboard or assessment events.
export function previewEvents(song,partId,compile,rate=1){
 if(!Number.isFinite(rate)||rate<=0)throw Error('Velocità non valida');
 const parts=partId?song.parts.filter(p=>p.id===partId):song.parts;
 if(!parts.length)throw Error('Parte non disponibile');
 return parts.flatMap(p=>compile(song,p).notes.map(n=>({...n,start:n.start/rate,duration:n.duration/rate,voice:/bass/i.test(p.name)?'bass':/accord|armon|accomp/i.test(p.name)?'harmony':'melody'}))).sort((a,b)=>a.start-b.start);
}
export function bindPreview({current,part,compile,roll}){
 const $=id=>document.getElementById(id),all=$('listen-all'),one=$('listen-part'),stopButton=$('listen-stop'),status=$('listen-status');
 let active=null;
 function stop(message=''){const a=active;active=null;if(a){clearInterval(a.timer);a.ctx.close().catch(()=>{});}stopButton.disabled=true;if(message)status.textContent=message;}
 async function play(single){
  stop();try{
   if(all.disabled||one.disabled)return;
   const song=current(),rate=Number($('practice-speed').value),events=previewEvents(song,single?part():null,compile,rate);
   if(!events.length)throw Error('Nessuna nota');
   const C=window.AudioContext||window.webkitAudioContext;if(!C)throw Error('Audio non disponibile');
   roll.stopPreviewPractice();const ctx=new C(),a={ctx,timer:0};active=a;stopButton.disabled=false;await ctx.resume();if(active!==a)return;if(ctx.state!=='running')throw Error('Audio sospeso');
   const master=ctx.createGain(),compressor=ctx.createDynamicsCompressor();master.gain.value=Number($('volume').value);master.connect(compressor);compressor.connect(ctx.destination);
   a.master=master;const origin=ctx.currentTime+.12,end=events.reduce((m,n)=>Math.max(m,n.start+n.duration),0);let i=0;
   function schedule(n){const t=origin+n.start,d=n.duration,f=440*2**((n.midi-69)/12),o=ctx.createOscillator(),g=ctx.createGain();o.type=n.voice==='melody'?'triangle':'sine';o.frequency.value=f;const amp=n.voice==='melody'?.11:n.voice==='bass'?.10:.045;g.gain.setValueAtTime(.0001,t);g.gain.linearRampToValueAtTime(amp,t+Math.min(.025,d/3));g.gain.setValueAtTime(amp*.65,t+d);g.gain.exponentialRampToValueAtTime(.0001,t+d+.07);o.connect(g);g.connect(master);o.start(t);o.stop(t+d+.08);o.onended=()=>{o.disconnect();g.disconnect();};}
   function tick(){if(active!==a)return;try{while(i<events.length&&origin+events[i].start<ctx.currentTime+.25){const n=events[i++];if(origin+n.start>=ctx.currentTime-.05)schedule(n);}const elapsed=Math.max(0,ctx.currentTime-origin);status.textContent=(single?'Ascolto parte':'Ascolto orchestra')+' · '+Math.floor(elapsed)+' / '+Math.ceil(end)+' s';if(elapsed>=end+.1)stop('Ascolto terminato');}catch(e){stop('Errore audio: '+e.message);}}
   tick();if(active===a)a.timer=setInterval(tick,35);
  }catch(e){stop('Ascolto non riuscito: '+e.message);}
 }
 all.onclick=()=>play(false);one.onclick=()=>play(true);stopButton.onclick=()=>stop('Ascolto interrotto');
 for(const id of ['song-select','part-select','practice-speed','practice-mode','roll-start','roll-reset','join-room'])$(id).addEventListener(id.startsWith('roll-')||id==='join-room'?'click':'change',()=>stop(),true);
 $('volume').addEventListener('input',()=>{if(active?.master)active.master.gain.setTargetAtTime(Number($('volume').value),active.ctx.currentTime,.025);});
 document.addEventListener('visibilitychange',()=>{if(document.hidden)stop();});
 window.addEventListener('pagehide',()=>stop());
 all.disabled=false;one.disabled=false;
 return {stop};
}
