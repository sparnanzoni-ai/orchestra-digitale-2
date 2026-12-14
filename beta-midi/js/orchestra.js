import {orchestraPart,roleLabel} from './orchestra-roles.js?v=1';
import {fetchShared} from './shared-library.js?v=backend1';
import {compilePart} from './catalogo.js';
import {unlock,allNotesOff} from './audio.js';
export function bindOrchestra(root,roll){
 const $=id=>document.getElementById(id),join=$('join-room'),leave=$('leave-room'),ready=$('room-ready'),status=$('join-status'),code=$('join-code');
 let ws=null,joined=false,assigned=null,running=false,offset=null,best=Infinity,timer=0,probe=0,entries=null,runId=null,samples=[];
 const send=m=>{if(ws?.readyState===WebSocket.OPEN)ws.send(JSON.stringify(m));};
 const controls=['listen-all','listen-part','roll-start','roll-pause','roll-reset','song-select','part-select','practice-speed','practice-mode','player-name'];
 function lock(on){for(const id of controls)$(id).disabled=on;join.disabled=on;code.disabled=on;leave.disabled=!on;ready.disabled=!on||!assigned||running||offset===null||!entries;}
 function cleanup(){clearTimeout(timer);clearInterval(probe);running=false;joined=false;assigned=null;offset=null;best=Infinity;samples=[];runId=null;roll.stopRemote();allNotesOff();lock(false);$('roll-pause').disabled=true;$('practice-mode').dispatchEvent(new Event('change'));$('song-select').dispatchEvent(new Event('change'));}
 async function load(){const res=await fetch(new URL('../brani/catalogo.json',import.meta.url));if(!res.ok)throw Error('Catalogo non disponibile');entries=[...(await res.json()).brani,...await fetchShared()];}
 const catalog=load().catch(e=>{status.textContent=e.message;});
 join.addEventListener('click',()=>{if(!/^\d{6}$/.test(code.value.trim())){status.textContent='Inserisci un codice di sei cifre.';return;}if(ws)return;join.disabled=true;status.textContent='Connessione…';const endpoint=new URL('/orchestra',location.href);endpoint.protocol=location.protocol==='https:'?'wss:':'ws:';try{ws=new WebSocket(endpoint);}catch{join.disabled=false;status.textContent='Server non disponibile';return;}const socket=ws;
 socket.onopen=()=>{send({type:'join',code:code.value.trim(),name:$('player-name').value.trim()||'Ospite'});const ping=()=>send({type:'ping',client:Date.now()});ping();probe=setInterval(ping,1500);};
 socket.onmessage=async e=>{if(socket!==ws)return;try{const m=JSON.parse(e.data);switch(m.type){
 case 'joined':joined=true;roll.stopRemote();lock(true);status.textContent='Stanza '+m.code+' · Attendi la parte assegnata.';break;
 case 'pong':{const now=Date.now(),rtt=now-m.client;if(rtt>=0&&rtt<2000){samples.push({rtt,offset:m.server-(m.client+now)/2});if(samples.length>8)samples.shift();const sample=[...samples].sort((a,b)=>a.rtt-b.rtt)[0];best=sample.rtt;offset=sample.offset;}if(joined)lock(true);break;}
 case 'assigned':assigned=m.part;ready.textContent='Sono pronto';status.textContent='Parte assegnata: '+roleLabel(assigned);await catalog;if(joined)lock(true);break;
 case 'start':{if(!joined)break;await catalog;if(socket!==ws||!joined)break;const song=entries?.find(s=>s.id===m.song),part=song&&orchestraPart(song,m.part);if(!part||offset===null)throw Error('Parte o sincronizzazione non disponibile');running=true;runId=m.runId;lock(true);const localAt=m.at-offset;if(localAt<Date.now()+300){status.textContent='Avvio ricevuto troppo tardi: riconnettiti per la prossima prova.';socket.close();break;}roll.startRemote(compilePart(song,part),localAt);status.textContent='Esecuzione sincronizzata · '+song.title+' — '+part.name;break;}
 case 'finished':running=false;runId=null;roll.stopRemote();allNotesOff();ready.textContent=m.ready?'Pronto ✓':'Sono pronto';lock(true);status.textContent=m.ready?'Prova conclusa. Pronto per la prossima.':'Prova conclusa. Premi Sono pronto.';break;
 case 'stop':running=false;runId=null;roll.stopRemote();allNotesOff();ready.textContent=m.ready?'Pronto ✓':'Sono pronto';lock(true);status.textContent=m.ready?'Esecuzione arrestata. Pronto per ripartire.':'Esecuzione arrestata. Premi Sono pronto.';break;
 case 'closed':socket.close();break;
 case 'error':status.textContent=m.message;if(!joined)socket.close();break;
 }}catch(err){status.textContent='Errore: '+err.message;}};
 socket.onerror=()=>{status.textContent='Server non raggiungibile.';};socket.onclose=()=>{if(socket!==ws)return;ws=null;cleanup();status.textContent='Disconnesso dalla stanza.';};
 });
 ready.addEventListener('click',async()=>{try{if(!joined||running||!assigned||offset===null||!entries)return;const ok=await unlock();if(!ok)throw Error('Audio non attivo');if(!joined||running)return;send({type:'ready',ready:true});ready.textContent='Pronto ✓';status.textContent='Pronto: attendi il docente.';}catch(e){status.textContent=e.message;}});
 leave.addEventListener('click',()=>{send({type:'leave'});ws?.close();});
 root.addEventListener('rollfinish',e=>{if(joined&&running){send({type:'result',runId,result:e.detail});status.textContent='Risultato inviato. Attendi il docente.';lock(true);}});
 document.addEventListener('visibilitychange',()=>{if(!document.hidden&&joined&&!running&&ready.textContent==='Pronto ✓')status.textContent='Pronto: attendi il docente.';});
}
