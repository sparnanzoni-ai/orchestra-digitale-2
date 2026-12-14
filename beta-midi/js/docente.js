import {orchestraParts,orchestraPart} from './orchestra-roles.js?v=1';
import {sortSongs,songLabel} from './difficulty.js?v=1';
import {fetchShared} from './shared-library.js?v=backend1';
import {makeScores,musicalScore,finalScore,exportScores} from './valutazione.js';
const $=id=>document.getElementById(id);
const create=$('create-room'), start=$('start-room'), stop=$('stop-room'), close=$('close-room'), song=$('room-song'), body=$('players'), status=$('room-status');
let ws=null, code=null, running=false, pending=false, players=[], songs=[], results=new Map();
const scores=makeScores();let participants=new Map(),runTitle='';
const rows=()=>[...participants.values()].map(p=>({p,r:results.get(p.id),delta:scores.delta(p.id)}));
const send=m=>{if(ws?.readyState===WebSocket.OPEN)ws.send(JSON.stringify(m));};
const signedIn=()=>$('teacher-access').dataset.authenticated==='true';
function showReady(){
 status.textContent=signedIn()?'Catalogo pronto. Crea una stanza.':'Per creare una stanza accedi come docente.';
}
document.addEventListener('teacher-access-change',()=>{
 if(!signedIn()&&ws){ws.close();ws=null;code=null;pending=false;running=false;players=[];}
 if(songs.length&&!code&&!pending)showReady();
 render();
});
function render(){
 const active=!!code;create.disabled=!signedIn()||active||pending||!songs.length;close.disabled=!active;stop.disabled=!active||!running; song.disabled=!active||running||pending;$('assign-all').disabled=!active||running||pending;
 const current=songs.find(s=>s.id===song.value);start.disabled=!active||running||pending||!current||!players.length||players.some(p=>!p.ready||!orchestraPart(current,p.part));
 $('room-code').textContent=code||'------';$('ready-count').textContent=players.filter(p=>p.ready).length+' / '+players.length+' pronti';
 $('export-scores').disabled=!participants.size;const ranks=rows().filter(x=>x.r).sort((a,b)=>finalScore(b.r,b.delta)-finalScore(a.r,a.delta));$('ranking').replaceChildren();for(const x of ranks){const li=document.createElement('li');li.textContent=x.p.name+' — '+finalScore(x.r,x.delta)+' punti';$('ranking').append(li);}
 body.replaceChildren();for(const p of [...new Map([...participants,...players.map(p=>[p.id,p])]).values()]){const tr=document.createElement('tr');const cell=v=>{const td=document.createElement('td');td.textContent=v;tr.append(td);return td;};cell(p.name);cell(!players.some(x=>x.id===p.id)?'Disconnesso':p.ready?'Pronto':'In attesa');const td=cell('');const select=document.createElement('select');select.setAttribute('aria-label','Parte di '+p.name);select.add(new Option('Seleziona parte',''));for(const part of current?orchestraParts(current):[])select.add(new Option(part.name,part.id));select.value=p.part||'';select.disabled=running||pending||!players.some(x=>x.id===p.id);select.addEventListener('change',()=>{if(select.value)send({type:'assign',id:p.id,part:select.value});else render();});td.append(select);const v=results.get(p.id);cell(v? v.hit+'/'+v.total+' corrette · '+v.wrong+' errori':'—');cell(v?musicalScore(v)+'%':'—');cell(String(scores.delta(p.id)));cell(v?finalScore(v,scores.delta(p.id))+' / 100':'—');const actions=cell('');for(const [label,n] of [['−5',-5],['+5',5],['Annulla',0]]){const b=document.createElement('button');b.type='button';b.textContent=label;b.setAttribute('aria-label',label+' '+p.name);b.disabled=!participants.has(p.id)||(n===0&&!scores.canUndo(p.id));b.onclick=()=>{if(n)scores.add(p.id,n);else scores.undo(p.id);render();};actions.append(b);}body.append(tr);}
}
function assignAll(){send({type:'assign-all-melody'});}
create.addEventListener('click',()=>{pending=true;render();status.textContent='Connessione…';const endpoint=new URL('/orchestra',location.href);endpoint.protocol=location.protocol==='https:'?'wss:':'ws:';try{ws=new WebSocket(endpoint);}catch{pending=false;status.textContent='Server non disponibile';render();return;}const socket=ws;socket.onopen=()=>socket===ws&&send({type:'create'});socket.onmessage=e=>{if(socket!==ws)return;let m;try{m=JSON.parse(e.data);}catch{return;}switch(m.type){case 'created':participants.clear();results.clear();scores.clear();code=m.code;pending=false;status.textContent='Stanza aperta. Melodia assegnata automaticamente a tutti.';send({type:'select-song',song:song.value});break;case 'roster':players=m.players;break;case 'started':participants=new Map(players.map(p=>[p.id,{...p}]));runTitle=songs.find(s=>s.id===song.value)?.title||'';results.clear();scores.clear();running=true;pending=false;status.textContent='Avvio programmato dal server tra circa 5 secondi.';break;case 'finished':running=false;pending=false;status.textContent='Prova conclusa. Esporta i risultati oppure avvia una nuova sfida.';break;case 'result':if(m.result&&Number.isFinite(m.result.hit)&&Number.isFinite(m.result.total)&&Number.isFinite(m.result.wrong))results.set(m.id,m.result);break;case 'error':pending=false;status.textContent=m.message;break;}render();};socket.onerror=()=>{status.textContent='Connessione non riuscita: avvia il server Orchestra Digitale.';};socket.onclose=()=>{if(socket!==ws)return;code=null;running=false;pending=false;players=[];status.textContent='Connessione chiusa.';render();};});
song.addEventListener('change',()=>{send({type:'select-song',song:song.value});render();});$('assign-all').addEventListener('click',()=>{if(code&&!running&&!pending)assignAll();});
start.addEventListener('click',()=>{pending=true;send({type:'start',song:song.value});render();});stop.addEventListener('click',()=>{send({type:'stop'});running=false;pending=false;status.textContent='Sessione arrestata. Puoi avviare una nuova sfida.';render();});close.addEventListener('click',()=>{send({type:'leave'});ws?.close();});
$('export-scores').addEventListener('click',()=>exportScores(rows(),runTitle));
try{const response=await fetch(new URL('../brani/catalogo.json',import.meta.url));if(!response.ok)throw Error('HTTP '+response.status);songs=[...(await response.json()).brani,...await fetchShared()];songs=sortSongs(songs);for(const s of songs)song.add(new Option(songLabel(s),s.id));showReady();}catch(e){status.textContent='Catalogo non disponibile: '+e.message;}render();
