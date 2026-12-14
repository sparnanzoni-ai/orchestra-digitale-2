import express from 'express';
import {createSupabaseStore} from './supabase-store.js';
import {randomBytes,timingSafeEqual,createHash} from 'node:crypto';
import {readFileSync,writeFileSync,renameSync,mkdirSync} from 'node:fs';
import {resolve,dirname} from 'node:path';
import {validateShared,makeShared} from '../beta-midi/js/shared-library.js';
export function mountTeacher(app,{password=process.env.TEACHER_PASSWORD,dataFile=resolve(process.env.DATA_DIR||'./data','condivisi.json'),seed=[],secure=process.env.NODE_ENV==='production'}={}){
 const db=process.env.SUPABASE_URL||process.env.SUPABASE_SECRET_KEY?createSupabaseStore({url:process.env.SUPABASE_URL,key:process.env.SUPABASE_SECRET_KEY,seed}):null;
 let queue=Promise.resolve();function serial(fn){const next=queue.then(fn);queue=next.catch(()=>{});return next;}
 const sessions=new Map(),attempts=new Map(),ttl=8*3600000;
 const digest=s=>createHash('sha256').update(s).digest();
 const token=req=>/\bod_teacher=([a-f0-9]{64})\b/.exec(req.headers.cookie||'')?.[1];
 function authenticated(req){const k=token(req),expiry=sessions.get(k);if(!expiry||expiry<Date.now()){sessions.delete(k);return false;}return true;}
 function auth(req,res,next){if(!authenticated(req))return res.status(401).json({error:'Accesso docente richiesto'});next();}
 function origin(req,res,next){const o=req.headers.origin;if(o){try{if(new URL(o).host!==req.headers.host)return res.sendStatus(403);}catch{return res.sendStatus(403);}}if(req.headers['sec-fetch-site']==='cross-site')return res.sendStatus(403);next();}
 async function get(){if(db)return db.get();try{return validateShared(JSON.parse(readFileSync(dataFile,'utf8')));}catch(e){if(e.code==='ENOENT')return seed;throw e;}}
 async function put(brani){if(db)return db.put(brani);const data={schemaVersion:1,brani:validateShared({schemaVersion:1,brani})},json=JSON.stringify(data);if(Buffer.byteLength(json)>5*1024*1024)throw Error('Catalogo troppo grande');mkdirSync(dirname(dataFile),{recursive:true});const tmp=dataFile+'.'+randomBytes(8).toString('hex');writeFileSync(tmp,json,{mode:0o600});renameSync(tmp,dataFile);return data;}
 const json=express.json({limit:'5mb'});app.use('/api',(_,res,next)=>{res.set('Cache-Control','no-store');next();});
 app.get('/api/status',(req,res)=>res.json({configured:typeof password==='string'&&password.length>=12,authenticated:authenticated(req)}));
 app.post('/api/login',origin,json,(req,res)=>{if(typeof password!=='string'||password.length<12)return res.status(503).json({error:'Password docente non configurata'});const now=Date.now();for(const [k,v] of attempts)if(v.until<now)attempts.delete(k);for(const [k,v] of sessions)if(v<now)sessions.delete(k);const ip=req.ip;let a=attempts.get(ip)||{count:0,until:now+15*60000};if(a.count>=5||(!attempts.has(ip)&&attempts.size>=10000))return res.status(429).json({error:'Troppi tentativi, riprova più tardi'});a.count++;attempts.set(ip,a);if(typeof req.body?.password!=='string'||!timingSafeEqual(digest(req.body.password),digest(password)))return res.status(401).json({error:'Password errata'});attempts.delete(ip);if(sessions.size>=1000)return res.sendStatus(503);sessions.delete(token(req));const k=randomBytes(32).toString('hex');sessions.set(k,now+ttl);res.cookie('od_teacher',k,{httpOnly:true,secure,sameSite:'strict',maxAge:ttl,path:'/'}).json({ok:true});});
 app.post('/api/logout',origin,(req,res)=>{sessions.delete(token(req));res.clearCookie('od_teacher',{httpOnly:true,secure,sameSite:'strict',path:'/'}).json({ok:true});});
 app.get('/api/storage',async(_,res)=>{try{await get();res.json({storage:db?'supabase':'local',ok:true});}catch{res.status(503).json({storage:db?'supabase':'local',ok:false});}});
 app.get('/api/catalogo',async(_,res)=>{try{res.json({schemaVersion:1,brani:await get()});}catch{res.status(500).json({error:'Archivio non leggibile'});}});
 app.post('/api/catalogo',origin,auth,json,async(req,res)=>{try{const local=req.body?.brani;if(!Array.isArray(local)||!local.length||local.some(s=>typeof s.id!=='string'||!/^local-midi-[a-zA-Z0-9-]+$/.test(s.id)))throw Error('Brani non validi');res.json(await serial(async()=>put(makeShared(local,await get()).brani)));}catch(e){res.status(400).json({error:String(e.message).slice(0,150)});}});
 app.delete('/api/catalogo/:id',origin,auth,async(req,res)=>{try{res.json(await serial(async()=>put((await get()).filter(s=>s.id!==req.params.id))));}catch(e){res.status(400).json({error:String(e.message).slice(0,150)});}});
 return {authenticated,getCatalog:get};
}
