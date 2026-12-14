import {fetchShared} from './shared-library.js?v=1';
import {bindMidi} from './midi-ui.js?v=shared1';
// Catalog format: beat and duration in quarter-note units; swing maps subdivisions.
export function compilePart(song,part){
 if(!Number.isFinite(song.bpm)||song.bpm<=0)throw new Error('BPM non valido');
 const swing=song.swing??.5;if(!Number.isFinite(swing)||swing<.5||swing>=1)throw new Error('Swing non valido');
 const warp=b=>{const whole=Math.floor(b),f=b-whole;return whole+(f<=.5?f*2*swing:swing+(f-.5)*2*(1-swing));};
 const seconds=b=>warp(b)*60/song.bpm;
 if(!Array.isArray(part.notes)||!part.notes.length)throw new Error('Parte vuota');
 const notes=part.notes.map(n=>{if(!Number.isInteger(n.midi)||n.midi<60||n.midi>83||!Number.isFinite(n.beat)||n.beat<0||!Number.isFinite(n.duration)||n.duration<=0)throw new Error('Nota non valida');return {midi:n.midi,start:seconds(n.beat),duration:seconds(n.beat+n.duration)-seconds(n.beat)};}).sort((a,b)=>a.start-b.start);
 return {title:song.title+' — '+part.name,notes,bpm:song.bpm,key:song.key};
}
export async function bindCatalog(roll){
 const songs=document.querySelector('#song-select'),parts=document.querySelector('#part-select'),info=document.querySelector('#song-info');
 try{const response=await fetch(new URL('../brani/catalogo.json',import.meta.url));if(!response.ok)throw new Error('HTTP '+response.status);const data=await response.json();if(data.schemaVersion!==1||!Array.isArray(data.brani)||!data.brani.length)throw new Error('Catalogo non valido');
 const entries=[...data.brani];let shared=[];try{shared=await fetchShared();}catch(e){const msg=document.querySelector('#shared-status');if(msg)msg.textContent='Repertorio online non disponibile: '+e.message;}entries.push(...shared.filter(s=>!entries.some(x=>x.id===s.id)));for(const s of entries)songs.add(new Option((s.id.startsWith('shared-')?'[Docente] ':'')+s.title,s.id));const sharedStatus=document.querySelector('#shared-status');if(sharedStatus&&!sharedStatus.textContent)sharedStatus.textContent='Repertorio online: '+shared.length+' brani.';
 function current(){return entries.find(s=>s.id===songs.value);}
 function load(){try{const s=current(),p=s.parts.find(p=>p.id===parts.value);roll.setSong(compilePart(s,p));info.textContent=s.bpm+' BPM · '+s.key+(s.swing>.5?' · Swing':'');}catch(e){info.textContent='Errore: '+e.message;}}
 function selectSong(){const s=current();parts.replaceChildren();for(const p of s.parts)parts.add(new Option(p.name,p.id));load();}
 songs.addEventListener('change',selectSong);parts.addEventListener('change',load);songs.disabled=false;parts.disabled=false;selectSong();
 bindMidi({entries,songs,add(s,select){entries.push(s);songs.add(new Option(s.title,s.id));if(select){songs.value=s.id;selectSong();}},remove(id){const i=entries.findIndex(s=>s.id===id);if(i>=0)entries.splice(i,1);[...songs.options].find(o=>o.value===id)?.remove();songs.selectedIndex=0;selectSong();}});
 }catch(e){info.textContent='Catalogo non disponibile: '+e.message+' · Rimane disponibile l’esercizio dimostrativo.';}
}
