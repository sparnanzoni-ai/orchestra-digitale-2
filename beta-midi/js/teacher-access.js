const root=document.querySelector('#teacher-access'),list=document.querySelector('#online-songs');
async function api(path,method='GET',body){const r=await fetch('/api/'+path,{method,cache:'no-store',headers:body?{'Content-Type':'application/json'}:{},body:body?JSON.stringify(body):undefined});if(!r.headers.get('content-type')?.includes('application/json'))throw Error('Backend non ancora ospitato');const d=await r.json();if(!r.ok)throw Error(d.error||'Operazione non riuscita');return d;}
function notifyAccess(ok){
 root.dataset.authenticated=String(ok);
 document.dispatchEvent(new Event('teacher-access-change'));
}
async function render(){
 root.replaceChildren();
 list?.replaceChildren();
 if(!list && location.hostname==='sparnanzoni-ai.github.io'){
  const link=document.createElement('a');
  link.href='https://orchestra-digitale-2.onrender.com/beta-midi/docente.html';
  link.textContent='Apri l’area docente su Render';
  root.append('Per creare una stanza usa il server Orchestra Digitale. ',link);
  notifyAccess(false);
  return;
 }
 try{const state=await api('status');
 notifyAccess(state.configured && state.authenticated);if(!state.configured)throw Error('Password docente non configurata sul server');if(!state.authenticated){const form=document.createElement('form'),p=document.createElement('input'),b=document.createElement('button');p.type='password';p.placeholder='Password docente';p.required=true;p.autocomplete='current-password';p.setAttribute('aria-label','Password docente');b.textContent='Accedi';form.append(p,b);form.onsubmit=async e=>{e.preventDefault();try{await api('login','POST',{password:p.value});p.value='';render();}catch(e){alert(e.message);}};root.append(form);return;}const b=document.createElement('button');b.textContent='Esci';b.onclick=async()=>{try{await api('logout','POST');render();}catch(e){alert(e.message);}};root.append('Docente autenticato. ',b);if(list){const d=await api('catalogo');for(const s of d.brani){const li=document.createElement('li'),del=document.createElement('button');li.append(document.createTextNode(s.title+' '));del.textContent='Rimuovi dal catalogo online';del.onclick=async()=>{if(confirm('Rimuovere '+s.title+'?')){try{await api('catalogo/'+encodeURIComponent(s.id),'DELETE');render();}catch(e){alert(e.message);}}};li.append(del);list.append(li);}}}catch(e){notifyAccess(false);root.textContent=e.message;}}
if(root){render();document.addEventListener('catalog-updated',render);}
