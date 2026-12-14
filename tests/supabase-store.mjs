import assert from 'node:assert/strict';
import {createSupabaseStore} from '../server/supabase-store.js';
const song={id:'shared-test',title:'Test',bpm:80,parts:[{id:'m',name:'Melodia',notes:[{midi:60,beat:0,duration:1}]}]};
let row=null,fail=false;
const request=async(u,o)=>{assert.equal(o.headers.apikey,'fake-test-key');if(fail)return new Response('',{status:503});if(o.method==='GET')return Response.json(row?[{dati:row.dati,updated_at:row.updated_at}]:[]);const body=JSON.parse(o.body);if(o.method==='PATCH'){row={...row,...body};return Response.json([row]);}if(!row||o.headers.Prefer.includes('merge-duplicates'))row={...body,updated_at:body.updated_at||'2026-12-14T00:00:00Z'};return new Response(null,{status:204});};
const opts={url:'https://test.supabase.co',key:'fake-test-key',seed:[song],request};
const s=createSupabaseStore(opts);assert.deepEqual(await s.get(),[song]);await s.put([]);assert.deepEqual(await createSupabaseStore(opts).get(),[]);await s.put([song]);assert.deepEqual(await createSupabaseStore(opts).get(),[song]);fail=true;await assert.rejects(s.get(),/Database/);await assert.rejects(s.put([]),/Database/);fail=false;assert.deepEqual(await s.get(),[song]);console.log('Persistenza simulata OK');

const extra={...song,id:'shared-test-natale-v1'};
row={dati:{schemaVersion:1,brani:[song],astroMigration:true},updated_at:'2026-12-14T00:00:00Z'};
const migrated=createSupabaseStore({...opts,seed:[song,extra]});assert.deepEqual(await migrated.get(),[song,extra]);await migrated.put([song]);assert.deepEqual(await createSupabaseStore({...opts,seed:[song,extra]}).get(),[song]);console.log('Migrazione senza duplicati e senza ripristino dei brani eliminati OK');

const extra2={...song,id:'shared-test-natale-v2'};
row={dati:{schemaVersion:1,brani:[song],astroMigration:true,natale2026v1:true},updated_at:'2026-12-14T00:00:00Z'};
const next=createSupabaseStore({...opts,seed:[song,extra,extra2]});assert.deepEqual(await next.get(),[song,extra2]);await next.put([song]);assert.deepEqual(await createSupabaseStore({...opts,seed:[song,extra,extra2]}).get(),[song]);

const v3={...song,id:'shared-test-natale-v3'},v4={...song,id:'shared-test-natale-v4'};
row={dati:{schemaVersion:1,brani:[song],natale2026v3:true},updated_at:'2026-12-14T01:00:00Z'};
const upgrade=createSupabaseStore({...opts,seed:[song,v3,v4]});
assert.deepEqual(await upgrade.get(),[song,v4]);
assert.deepEqual(await upgrade.get(),[song,v4]);
await upgrade.put([song]);
assert.deepEqual(await upgrade.get(),[song]);
