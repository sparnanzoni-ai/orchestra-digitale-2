// Piano roll prototype. Song times are seconds; MIDI matches the virtual keyboard.
export const demo={title:'Esercizio di prova',notes:[60,62,64,65,67,67,69,67,65,64,62,60].map((midi,i)=>({midi,start:i*.75,duration:i===11?1.2:.55}))};
export function bindRoll(root,song=demo){
 const canvas=document.querySelector('#roll'),g=canvas.getContext('2d'),start=document.querySelector('#roll-start'),pause=document.querySelector('#roll-pause'),reset=document.querySelector('#roll-reset'),status=document.querySelector('#roll-status');
 const lead=3, held=new Set();let tolerance=.22, rate=1, mode='training';let notes=[],state='idle',position=-lead,origin=0,frame=0,wrong=0;
 const keys=new Map([...root.querySelectorAll('.key')].map(k=>[Number(k.dataset.midi),k]));
 function prepare(){notes=song.notes.map(n=>({...n,start:n.start/rate,duration:n.duration/rate,result:null}));wrong=0;position=-lead;status.textContent='Pronto: '+song.title;}
 const end=()=>Math.max(0,...notes.map(n=>n.start+n.duration))+tolerance;
 function clock(){return state==='running'?(performance.now()-origin)/1000:position;}
 function draw(){const rect=canvas.getBoundingClientRect(),dpr=Math.min(window.devicePixelRatio||1,2),w=rect.width,h=rect.height;if(!w||!h)return;if(canvas.width!==Math.round(w*dpr)||canvas.height!==Math.round(h*dpr)){canvas.width=Math.round(w*dpr);canvas.height=Math.round(h*dpr);}g.setTransform(dpr,0,0,dpr,0,0);g.clearRect(0,0,w,h);g.fillStyle='#101827';g.fillRect(0,0,w,h);const base=root.getBoundingClientRect(),scale=(h-5)/lead;for(const k of keys.values()){if(!k.classList.contains('white'))continue;const x=k.getBoundingClientRect().left-base.left;g.strokeStyle='#29394d';g.beginPath();g.moveTo(x,0);g.lineTo(x,h);g.stroke();}for(const n of notes){const k=keys.get(n.midi);if(!k)continue;const b=k.getBoundingClientRect(),bottom=h-5-(n.start-position)*scale,top=bottom-n.duration*scale;if(bottom<0||top>h)continue;const width=Math.max(4,b.width*(k.classList.contains('black')?.85:.7)),x=b.left-base.left+(b.width-width)/2;g.fillStyle=n.result==='hit'?'#65d6a5':n.result==='miss'?'#ed7979':'#79aaff';g.fillRect(x,top,width,Math.max(3,bottom-top));}g.fillStyle='#f9d56e';g.fillRect(0,h-5,w,3);}
 function update(){const hit=notes.filter(n=>n.result==='hit').length,miss=notes.filter(n=>n.result==='miss').length;status.textContent='Corrette: '+hit+' · Mancate: '+miss+' · Errori: '+wrong;}
 function tick(){if(state!=='running')return;position=clock();for(const n of notes)if(!n.result&&position>n.start+tolerance)n.result='miss';update();draw();if(position>=end()){state='finished';root.dispatchEvent(new CustomEvent('rollfinish',{detail:{title:song.title,mode,rate,total:notes.length,hit:notes.filter(n=>n.result==='hit').length,miss:notes.filter(n=>n.result==='miss').length,wrong}}));start.disabled=false;pause.disabled=true;status.textContent+=' · Esercizio terminato';return;}frame=requestAnimationFrame(tick);}
 function stopFrame(){cancelAnimationFrame(frame);}
 start.addEventListener('click',()=>{if(state==='running')return;if(state!=='paused')prepare();origin=performance.now()-position*1000;state='running';start.textContent='Avvia';start.disabled=true;pause.disabled=false;tick();});
 pause.addEventListener('click',()=>{if(state!=='running')return;position=clock();state='paused';stopFrame();start.disabled=false;pause.disabled=true;start.textContent='Riprendi';draw();});
 reset.addEventListener('click',()=>{stopFrame();state='idle';prepare();start.disabled=false;start.textContent='Avvia';pause.disabled=true;draw();});
 root.addEventListener('noteon',e=>{const midi=e.detail.midi;held.add(midi);if(state!=='running')return;const t=clock(),candidate=notes.filter(n=>!n.result&&n.midi===midi&&Math.abs(n.start-t)<=tolerance).sort((a,b)=>Math.abs(a.start-t)-Math.abs(b.start-t))[0];if(candidate)candidate.result='hit';else if(t>=-tolerance)wrong++;update();draw();});
 root.addEventListener('noteoff',e=>held.delete(e.detail.midi));
 document.addEventListener('visibilitychange',()=>{if(document.hidden&&state==='running')pause.click();});
 if(typeof ResizeObserver==='function')new ResizeObserver(draw).observe(canvas);else window.addEventListener('resize',draw);
 prepare();draw();
 return {setSong(next){reset.click();song=next;prepare();draw();},configure(options){rate=options.rate;mode=options.mode;tolerance=mode==='training'?.35:.22;reset.click();}};
}
