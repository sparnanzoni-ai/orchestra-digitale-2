// Node.js 20+; npm install; npm start. Serve only public application files.
import express from 'express';
import {orchestraPart,orchestraParts} from '../beta-midi/js/orchestra-roles.js';
import {mountTeacher} from './teacher-api.js';
import {WebSocketServer} from 'ws';
import {readFileSync} from 'node:fs';
import {randomInt,randomUUID} from 'node:crypto';
import {fileURLToPath} from 'node:url';
const app=express(), root=fileURLToPath(new URL('../',import.meta.url));
for(const file of ['index.html','docente.html','studente.html'])app.get('/'+file,(_,res)=>res.sendFile(root+file));
app.get('/',(_,res)=>res.sendFile(root+'index.html'));
for(const dir of ['css','js','brani'])app.use('/'+dir,express.static(root+dir,{dotfiles:'deny'}));
const teacher=mountTeacher(app,{seed:JSON.parse(readFileSync(root+'beta-midi/brani/condivisi.json','utf8')).brani});
app.use('/beta-midi',express.static(root+'beta-midi',{dotfiles:'deny'}));
const server=app.listen(process.env.PORT||8080,'0.0.0.0');
const wss=new WebSocketServer({server,path:'/orchestra',maxPayload:8192});
const rooms=new Map();
const catalog=JSON.parse(readFileSync(root+'beta-midi/brani/catalogo.json','utf8')).brani;
const heartbeat=setInterval(()=>{for(const ws of wss.clients){if(ws.alive===false){ws.terminate();continue;}ws.alive=false;ws.ping();}},15000);wss.on('close',()=>clearInterval(heartbeat));
const send=(ws,data)=>{if(ws.readyState===1)ws.send(JSON.stringify(data));};
function finish(r){if(!r.running)return;clearTimeout(r.deadline);r.deadline=null;r.running=false;for(const p of r.players.values()){send(p.ws,{type:'finished',ready:p.ready});}send(r.host,{type:'finished'});roster(r);}
function maybeFinish(r){if(r.running&&[...r.players.values()].every(p=>p.resultReceived))finish(r);}
function roster(r){const players=[...r.players.values()].map(p=>({id:p.id,name:p.name,ready:p.ready,part:p.part}));send(r.host,{type:'roster',players});}
function leave(ws){const r=rooms.get(ws.room);if(!r)return;if(r.host===ws){clearTimeout(r.deadline);rooms.delete(ws.room);for(const p of r.players.values()){send(p.ws,{type:'closed'});p.ws.room=null;}}else{r.players.delete(ws);roster(r);maybeFinish(r);}ws.room=null;}
wss.on('connection',(ws,req)=>{ws.teacher=teacher.authenticated(req);ws.alive=true;ws.on('pong',()=>{ws.alive=true;});ws.on('error',()=>{});ws.on('close',()=>leave(ws));ws.on('message',async raw=>{try{const m=JSON.parse(raw.toString());if(!m||typeof m!=='object')return;
if(m.type==='ping'){send(ws,{type:'pong',client:m.client,server:Date.now()});return;}
if(m.type==='create'){if(!ws.teacher)throw Error('Accesso docente richiesto');if(rooms.size>=100)throw Error('Limite stanze');leave(ws);let code;do{code=String(randomInt(100000,1000000));}while(rooms.has(code));rooms.set(code,{host:ws,players:new Map(),running:false,selected:null,revision:0});ws.room=code;send(ws,{type:'created',code});return;}
if(m.type==='join'){const code=String(m.code),r=rooms.get(code);if(!r||r.running||r.players.size>=40||r.host===ws)throw Error('Stanza non disponibile');leave(ws);const p={ws,id:randomUUID(),name:String(m.name||'Ospite').trim().slice(0,40)||'Ospite',ready:false,part:'role-melody'};r.players.set(ws,p);ws.room=code;send(ws,{type:'joined',code,id:p.id});send(ws,{type:'assigned',part:p.part});roster(r);return;}
const r=rooms.get(ws.room);if(!r)return;
if(m.type==='leave'){leave(ws);return;}
if(r.host===ws){if(m.type==='select-song'&&!r.running){r.selected=String(m.song);r.revision++;for(const p of r.players.values()){if(p.part!=='role-melody'){p.part='role-melody';p.ready=false;send(p.ws,{type:'assigned',part:p.part});}}roster(r);return;}
if(m.type==='assign-all-melody'&&!r.running){r.revision++;for(const p of r.players.values()){if(p.part!=='role-melody'){p.part='role-melody';p.ready=false;send(p.ws,{type:'assigned',part:p.part});}}roster(r);return;}
if(m.type==='assign'&&!r.running){const p=[...r.players.values()].find(p=>p.id===m.id);if(p&&p.part!==m.part){p.part=String(m.part).slice(0,80);r.revision++;p.ready=false;send(p.ws,{type:'assigned',part:p.part});roster(r);}}
if(m.type==='start'&&!r.running){if(!r.players.size||[...r.players.values()].some(p=>!p.ready))throw Error('Attendi tutti gli studenti');const revision=r.revision;const song=catalog.find(s=>s.id===m.song)||(await teacher.getCatalog()).find(s=>s.id===m.song);if(!song||[...r.players.values()].some(p=>!orchestraPart(song,p.part)))throw Error('Brano o parti non validi');if(r.revision!==revision||r.running||rooms.get(ws.room)!==r||!r.players.size||[...r.players.values()].some(p=>!p.ready||!orchestraPart(song,p.part)))throw Error('Stanza modificata: riprova');const at=Date.now()+5000;r.running=true;r.song=song;r.runId=randomUUID();for(const p of r.players.values())p.resultReceived=false;for(const p of r.players.values())send(p.ws,{type:'start',at,runId:r.runId,song:String(m.song),part:p.part,rate:1});send(ws,{type:'started',at});const duration=Math.max(0,...[...r.players.values()].map(p=>orchestraPart(song,p.part).notes.reduce((end,n)=>Math.max(end,n.beat+n.duration),0)))*60/song.bpm;const currentRun=r.runId;r.deadline=setTimeout(()=>{if(r.running&&r.runId===currentRun){for(const p of r.players.values())if(!p.resultReceived)p.ready=false;finish(r);}},Math.min(2147483647,Math.ceil(5000+duration*1000+15000)));}
if(m.type==='stop'){r.revision++;clearTimeout(r.deadline);r.deadline=null;r.running=false;for(const p of r.players.values()){send(p.ws,{type:'stop',ready:p.ready});}roster(r);}return;}
const p=r.players.get(ws);if(!p)return;if(m.type==='ready'&&!r.running){p.ready=Boolean(m.ready)&&!!p.part;roster(r);}if(m.type==='result'&&r.running&&m.runId===r.runId&&!p.resultReceived){const d=m.result,total=orchestraPart(r.song,p.part).notes.length;if(!d||d.total!==total||![d.hit,d.miss,d.wrong].every(x=>Number.isSafeInteger(x)&&x>=0)||d.hit+d.miss!==total||d.wrong>100000)throw Error('Risultato non valido');p.resultReceived=true;send(r.host,{type:'result',id:p.id,result:{hit:d.hit,miss:d.miss,total,wrong:d.wrong}});maybeFinish(r);}
}catch(e){send(ws,{type:'error',message:String(e.message).slice(0,150)});}});});
