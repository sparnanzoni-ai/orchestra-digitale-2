import assert from 'node:assert/strict';
import {createSupabaseStore} from '../server/supabase-store.js';
const song={id:'shared-test',title:'Test',bpm:80,parts:[{id:'m',name:'Melodia',notes:[{midi:60,beat:0,duration:1}]}]};
let row=null,fail=false;
const request=async(u,o)=>{assert.equal(o.headers.apikey,'fake-test-key');if(fail)return new Response('',{status:503});if(o.method==='GET')return Response.json(row?[{dati:row.dati}]:[]);const body=JSON.parse(o.body);if(!row||o.headers.Prefer.includes('merge-duplicates'))row=body;return new Response(null,{status:204});};
const opts={url:'https://test.supabase.co',key:'fake-test-key',seed:[song],request};
const s=createSupabaseStore(opts);assert.deepEqual(await s.get(),[song]);await s.put([]);assert.deepEqual(await createSupabaseStore(opts).get(),[]);await s.put([song]);assert.deepEqual(await createSupabaseStore(opts).get(),[song]);fail=true;await assert.rejects(s.get(),/Database/);await assert.rejects(s.put([]),/Database/);fail=false;assert.deepEqual(await s.get(),[song]);console.log('Persistenza simulata OK');
