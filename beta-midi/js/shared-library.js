export function validateShared(data){
 if(data?.schemaVersion!==1||!Array.isArray(data.brani)||data.brani.length>100)throw Error('Catalogo condiviso non valido');
 const ids=new Set();return data.brani.map(s=>{
 if(typeof s.id!=='string'||!/^shared-[a-zA-Z0-9-]+$/.test(s.id)||ids.has(s.id)||typeof s.title!=='string'||!s.title.trim()||s.title.length>100||!Number.isFinite(s.bpm)||s.bpm<=0||s.bpm>10000||!Array.isArray(s.parts)||!s.parts.length||s.parts.length>128)throw Error('Brano condiviso non valido');
 ids.add(s.id);const parts=new Set();let count=0;for(const p of s.parts){if(typeof p.id!=='string'||parts.has(p.id)||typeof p.name!=='string'||!Array.isArray(p.notes)||!p.notes.length)throw Error('Parte non valida');parts.add(p.id);count+=p.notes.length;if(count>20000)throw Error('Troppe note');for(const n of p.notes){if(!Number.isInteger(n.midi)||n.midi<60||n.midi>83||!Number.isFinite(n.beat)||n.beat<0||!Number.isFinite(n.duration)||n.duration<=0||n.beat+n.duration>100000)throw Error('Nota non valida');}}
 if(s.swing!==undefined&&(!Number.isFinite(s.swing)||s.swing<.5||s.swing>=1))throw Error('Swing non valido');return s;
 });
}
export async function fetchShared(){let r=await fetch(new URL('/api/catalogo',location.href),{cache:'no-store'});if(r.status===404||!r.headers.get('content-type')?.includes('application/json'))r=await fetch(new URL('../brani/condivisi.json',import.meta.url),{cache:'no-store'});if(!r.ok)throw Error('HTTP '+r.status);return validateShared(await r.json());}
export function makeShared(local,existing=[]){const result=[...existing],ids=new Set(result.map(s=>s.id));for(const song of local){const id='shared-'+song.id.replace(/^local-midi-/,'').replace(/[^a-zA-Z0-9-]/g,'-');const item={...song,id};const i=result.findIndex(s=>s.id===id);if(i>=0)result[i]=item;else result.push(item);}return {schemaVersion:1,brani:validateShared({schemaVersion:1,brani:result})};}
