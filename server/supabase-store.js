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
 let migrationDone=false;
 async function migrate(){
  if(migrationDone)return;
  const addition=seed.find(s=>s.id==='shared-astro-del-ciel-v1');if(!addition){migrationDone=true;return;}
  for(let i=0;i<5;i++){
   const rows=await call('GET','id=eq.catalogo-v1&select=dati');if(!Array.isArray(rows)||!rows.length)return;
   const old=rows[0].dati;if(old.astroMigration===true){migrationDone=true;return;}
   const current=validate(old);if(!current.brani.some(s=>s.id===addition.id))current.brani.push(addition);
   const data={...validate(current),astroMigration:true};if(Buffer.byteLength(JSON.stringify(data))>5*1024*1024)throw Error('Catalogo troppo grande');
   // Use updated_at for compare-and-swap instead of a potentially large JSON URL.
   const fresh=await call('GET','id=eq.catalogo-v1&select=dati,updated_at');if(!Array.isArray(fresh)||!fresh.length||!fresh[0].updated_at)throw Error('Versione archivio non disponibile');
   if(JSON.stringify(fresh[0].dati)!==JSON.stringify(old))continue;
   const q=new URLSearchParams({id:'eq.catalogo-v1',updated_at:'eq.'+fresh[0].updated_at}).toString();
   const updated=await call('PATCH',q,{dati:data,updated_at:new Date().toISOString()},'return=representation');if(Array.isArray(updated)&&updated.length){migrationDone=true;return;}
  }throw Error('Archivio in aggiornamento: riprova');
 }
 async function get(){
  const rows=await call('GET','id=eq.catalogo-v1&select=dati');
  if(!Array.isArray(rows))throw Error('Risposta database non valida');
  if(rows.length){await migrate();if(!seed.some(s=>s.id==='shared-astro-del-ciel-v1'))return validate(rows[0].dati).brani;const latest=await call('GET','id=eq.catalogo-v1&select=dati');if(!Array.isArray(latest)||!latest.length)throw Error('Archivio non leggibile');return validate(latest[0].dati).brani;}
  const data=validate({schemaVersion:1,brani:seed});
  await call('POST','on_conflict=id',{id,titolo:'Repertorio comune',dati:{...data,...(seed.some(s=>s.id==='shared-astro-del-ciel-v1')?{astroMigration:true}:{})}},'resolution=ignore-duplicates,return=minimal');
  const saved=await call('GET','id=eq.catalogo-v1&select=dati');
  if(!Array.isArray(saved)||!saved.length)throw Error('Inizializzazione archivio non riuscita');
  return validate(saved[0].dati).brani;
 }
 async function put(brani){
  const data=validate({schemaVersion:1,brani});
  if(Buffer.byteLength(JSON.stringify(data))>5*1024*1024)throw Error('Catalogo troppo grande');
  await call('POST','on_conflict=id',{id,titolo:'Repertorio comune',dati:{...data,...(seed.some(s=>s.id==='shared-astro-del-ciel-v1')?{astroMigration:true}:{})},updated_at:new Date().toISOString()},'resolution=merge-duplicates,return=minimal');return data;
 }
 return {get,put};
}
