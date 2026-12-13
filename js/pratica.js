const storageKey='orchestra2.results.v1';
export function bindPractice(root,roll){
 const name=document.querySelector('#player-name'),speed=document.querySelector('#practice-speed'),mode=document.querySelector('#practice-mode'),summary=document.querySelector('#practice-summary'),history=document.querySelector('#practice-history'),storage=document.querySelector('#storage-status');
 let records=[];try{const data=JSON.parse(localStorage.getItem(storageKey)||'[]');if(Array.isArray(data))records=data.filter(x=>x&&typeof x.title==='string'&&Number.isFinite(x.score)).slice(0,30);}catch{storage.textContent='Archivio locale non disponibile.';}
 function render(){history.replaceChildren();for(const x of records){const li=document.createElement('li');li.textContent=x.name+' · '+x.title+' · '+x.score+'% · '+Math.round(x.rate*100)+'% velocità · '+new Date(x.date).toLocaleString('it-IT');history.append(li);}}
 function configure(){roll.configure({rate:Number(speed.value),mode:mode.value});summary.textContent='';}
 speed.addEventListener('change',configure);mode.addEventListener('change',configure);
 for(const id of ['roll-reset','song-select','part-select'])document.querySelector('#'+id).addEventListener(id==='roll-reset'?'click':'change',()=>{summary.textContent='';});
 root.addEventListener('rollfinish',e=>{const d=e.detail,score=Math.round(100*d.hit/Math.max(1,d.total+d.wrong));const player=name.value.trim()||'Ospite';summary.textContent=player+' — Precisione: '+score+'% · '+d.hit+'/'+d.total+' note corrette · '+d.miss+' mancate · '+d.wrong+' errori aggiuntivi.';if(d.mode!=='assessment')return;records.unshift({...d,name:player,score,date:new Date().toISOString()});records=records.slice(0,30);try{localStorage.setItem(storageKey,JSON.stringify(records));storage.textContent='Risultato salvato su questo dispositivo.';}catch{storage.textContent='Risultato disponibile solo in questa sessione.';}render();});
 document.querySelector('#clear-history').addEventListener('click',()=>{if(!confirm('Eliminare tutti i risultati locali?'))return;records=[];try{localStorage.removeItem(storageKey);storage.textContent='Archivio cancellato.';}catch{storage.textContent='Impossibile cancellare l’archivio persistente.';}render();});
 configure();render();
}
