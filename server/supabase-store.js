import {validateShared} from '../beta-midi/js/shared-library.js';
// A single versioned catalog row makes replacement atomic, including deletions.
export function createSupabaseStore({url,key,seed=[],request=fetch}){
 if(!url||!key)throw Error('Configurazione Supabase incompleta');
 const base=new URL(url);if(base.protocol!=='https:'||!base.hostname.endsWith('.supabase.co')||base.username||base.password)throw Error('URL Supabase non valido');
 const endpoint=new URL('/rest/v1/repertorio',base);
 const id='catalogo-v1';
 const validate=data=>({schemaVersion:1,brani:validateShared(data)});
 async function call(method,query,body,prefer){
  const u=new URL(endpoint);u.search=query;
  const headers={apikey:key,'Content-Type':'application/json'};if(prefer)headers.Prefer=prefer;
  let r;try{r=await request(u,{method,headers,body:body===undefined?undefined:JSON.stringify(body),signal:AbortSignal.timeout(15000),redirect:'error'});}catch{throw Error('Database non raggiungibile');}
  if(!r.ok)throw Error('Database non disponibile (HTTP '+r.status+')');
  return r.status===204?null:await r.json().catch(()=>null);
 }
 const additions=seed.filter(s=>s.id==='shared-astro-del-ciel-v1'||s.id.endsWith('-natale-v1')||s.id.endsWith('-natale-v2')||s.id.endsWith('-natale-v3')||s.id.endsWith('-natale-v4')||s.id.endsWith('-natale-v5')||s.id.endsWith('-natale-v6'));
 const marker='natale2026v6';
 async function get(){
  for(let i=0;i<6;i++){
   const rows=await call('GET','id=eq.catalogo-v1&select=dati,updated_at');
   if(!Array.isArray(rows))throw Error('Risposta database non valida');
   if(!rows.length){
    const data={...validate({schemaVersion:1,brani:seed}),astroMigration:true,natale2026v1:true,natale2026v2:true,natale2026v3:true,natale2026v4:true,natale2026v5:true,[marker]:true};
    await call('POST','on_conflict=id',{id,titolo:'Repertorio comune',dati:data},'resolution=ignore-duplicates,return=minimal');continue;
   }
   const row=rows[0],old=row.dati,current=validate(old);
   if(!additions.length||old[marker]===true)return current.brani;
   for(const song of additions){
    if(song.id==='shared-astro-del-ciel-v1'&&old.astroMigration===true)continue;
    if(song.id.endsWith('-natale-v1')&&old.natale2026v1===true)continue;
    if(song.id.endsWith('-natale-v2')&&old.natale2026v2===true)continue;
    if(song.id.endsWith('-natale-v3')&&old.natale2026v3===true)continue;
    if(song.id.endsWith('-natale-v4')&&old.natale2026v4===true)continue;
    if(song.id.endsWith('-natale-v5')&&old.natale2026v5===true)continue;
    if(current.brani.length===100)return validate(old).brani;
    if(!current.brani.some(s=>s.id===song.id))current.brani.push(song);
   }
   const data={...validate(current),astroMigration:true,natale2026v1:true,natale2026v2:true,natale2026v3:true,natale2026v4:true,natale2026v5:true,[marker]:true};
   if(Buffer.byteLength(JSON.stringify(data))>5*1024*1024)throw Error('Catalogo troppo grande');
   if(!row.updated_at)throw Error('Versione archivio non disponibile');
   const q=new URLSearchParams({id:'eq.catalogo-v1',updated_at:'eq.'+row.updated_at}).toString();
   const updated=await call('PATCH',q,{dati:data,updated_at:new Date().toISOString()},'return=representation');
   if(Array.isArray(updated)&&updated.length)return validate(updated[0].dati).brani;
  }throw Error('Archivio in aggiornamento: riprova');
 }
 async function put(brani){
  const data=validate({schemaVersion:1,brani});
  if(Buffer.byteLength(JSON.stringify(data))>5*1024*1024)throw Error('Catalogo troppo grande');
  await call('POST','on_conflict=id',{id,titolo:'Repertorio comune',dati:{...data,astroMigration:true,natale2026v1:true,natale2026v2:true,natale2026v3:true,natale2026v4:true,natale2026v5:true,[marker]:true},updated_at:new Date().toISOString()},'resolution=merge-duplicates,return=minimal');return data;
 }
 return {get,put};
}
