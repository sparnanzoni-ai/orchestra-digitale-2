import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {setImmediate as tick} from 'node:timers/promises';

class Element extends EventTarget {
 dataset={};
 children=[];
 append(...nodes){this.children.push(...nodes)}
 replaceChildren(){this.children=[]}
 setAttribute(){}
 add(option){this.append(option);this.value??=option.value}
}
const elements=new Map();
const get=id=>elements.get(id);
for(const [,id] of readFileSync('beta-midi/docente.html','utf8').matchAll(/ id="([^"]+)"/g))elements.set(id,new Element());
globalThis.document=Object.assign(new EventTarget(),{
 getElementById:get,querySelector:q=>get(q.slice(1)),createElement:()=>new Element(),createTextNode:t=>t
});
globalThis.Option=class {constructor(title,value){this.value=value}};
globalThis.location=new URL('https://example.test/beta-midi/docente.html');
let authenticated=false,socket;
globalThis.fetch=async url=>{
 const path=new URL(url,location).pathname;
 if(path==='/api/login')authenticated=true;
 if(path==='/api/logout')authenticated=false;
 if(path==='/api/catalogo')return Response.json(JSON.parse(readFileSync('beta-midi/brani/condivisi.json')));
 if(path.endsWith('catalogo.json'))return Response.json(JSON.parse(readFileSync('beta-midi/brani/catalogo.json')));
 return Response.json({configured:true,authenticated});
};
globalThis.WebSocket=class {
 static OPEN=1;
 readyState=1;
 constructor(){socket=this}
 send(raw){const m=JSON.parse(raw);if(m.type==='create'){this.onmessage({data:JSON.stringify({type:'created',code:'123456'})});return;}assert.equal(m.type,'select-song');assert.ok(m.song);}
 close(){this.readyState=3}
};
await import('../beta-midi/js/docente.js');
await import('../beta-midi/js/teacher-access.js');
await tick();
const root=get('teacher-access'),create=get('create-room');
assert.equal(create.disabled,true);
await root.children[0].onsubmit({preventDefault(){}});
await tick();
assert.equal(create.disabled,false);
create.dispatchEvent(new Event('click'));
socket.onopen();
assert.equal(get('room-code').textContent,'123456');
await root.children.at(-1).onclick();
await tick();
assert.equal(create.disabled,true);
assert.equal(socket.readyState,3);
assert.equal(get('room-code').textContent,'------');
elements.set('online-songs',new Element());
authenticated=true;
await import('data:text/javascript;base64,'+readFileSync('beta-midi/js/teacher-access.js').toString('base64'));
await tick();
assert.ok(get('online-songs').children.length);
console.log('Accesso, creazione stanza, uscita e repertorio simulati OK');
