// Node.js 20+; npm install; npm start. Serve only public application files.
import express from 'express';
import {WebSocketServer} from 'ws';
import {randomInt,randomUUID} from 'node:crypto';
import {fileURLToPath} from 'node:url';
const app=express(), root=fileURLToPath(new URL('../',import.meta.url));
for(const file of ['index.html','docente.html','studente.html'])app.get('/'+file,(_,res)=>res.sendFile(root+file));
app.get('/',(_,res)=>res.sendFile(root+'index.html'));
for(const dir of ['css','js','brani'])app.use('/'+dir,express.static(root+dir,{dotfiles:'deny'}));
const server=app.listen(process.env.PORT||8080,'0.0.0.0');
const wss=new WebSocketServer({server,path:'/orchestra',maxPayload:8192});
const rooms=new Map();
const send=(ws,data)=>{if(ws.readyState===1)ws.send(JSON.stringify(data));};
function roster(r){const players=[...r.players.values()].map(p=>({id:p.id,name:p.name,ready:p.ready,part:p.part}));send(r.host,{type:'roster',players});}
function leave(ws){const r=rooms.get(ws.room);if(!r)return;if(r.host===ws){rooms.delete(ws.room);for(const p of r.players.values()){send(p.ws,{type:'closed'});p.ws.room=null;}}else{r.players.delete(ws);roster(r);}ws.room=null;}
wss.on('connection',ws=>{ws.on('error',()=>{});ws.on('close',()=>leave(ws));ws.on('message',raw=>{try{const m=JSON.parse(raw.toString());if(!m||typeof m!=='object')return;
if(m.type==='ping'){send(ws,{type:'pong',client:m.client,server:Date.now()});return;}
if(m.type==='create'){if(rooms.size>=100)throw Error('Limite stanze');leave(ws);let code;do{code=String(randomInt(100000,1000000));}while(rooms.has(code));rooms.set(code,{host:ws,players:new Map(),running:false});ws.room=code;send(ws,{type:'created',code});return;}
if(m.type==='join'){const code=String(m.code),r=rooms.get(code);if(!r||r.running||r.players.size>=40||r.host===ws)throw Error('Stanza non disponibile');leave(ws);const p={ws,id:randomUUID(),name:String(m.name||'Ospite').trim().slice(0,40)||'Ospite',ready:false,part:null};r.players.set(ws,p);ws.room=code;send(ws,{type:'joined',code,id:p.id});roster(r);return;}
const r=rooms.get(ws.room);if(!r)return;
if(m.type==='leave'){leave(ws);return;}
if(r.host===ws){if(m.type==='assign'&&!r.running){const p=[...r.players.values()].find(p=>p.id===m.id);if(p){p.part=String(m.part).slice(0,80);p.ready=false;send(p.ws,{type:'assigned',part:p.part});roster(r);}}
if(m.type==='start'&&!r.running){if(!r.players.size||[...r.players.values()].some(p=>!p.ready))throw Error('Attendi tutti gli studenti');const at=Date.now()+5000;r.running=true;for(const p of r.players.values())send(p.ws,{type:'start',at,song:String(m.song),part:p.part,rate:1});send(ws,{type:'started',at});}
if(m.type==='stop'){r.running=false;for(const p of r.players.values()){p.ready=false;send(p.ws,{type:'stop'});}roster(r);}return;}
const p=r.players.get(ws);if(!p)return;if(m.type==='ready'&&!r.running){p.ready=Boolean(m.ready);roster(r);}if(m.type==='result'&&r.running){send(r.host,{type:'result',id:p.id,result:m.result});}
}catch(e){send(ws,{type:'error',message:String(e.message).slice(0,150)});}});});
