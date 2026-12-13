const root=document.querySelector('#keyboard');
const status=document.querySelector('#keyboard-status');
const names=['Do','Do♯','Re','Re♯','Mi','Fa','Fa♯','Sol','Sol♯','La','La♯','Si'];
const codes=['KeyZ','KeyS','KeyX','KeyD','KeyC','KeyV','KeyG','KeyB','KeyH','KeyN','KeyJ','KeyM','KeyQ','Digit2','KeyW','Digit3','KeyE','KeyR','Digit5','KeyT','Digit6','KeyY','Digit7','KeyU'];
const labels=['Z','S','X','D','C','V','G','B','H','N','J','M','Q','2','W','3','E','R','5','T','6','Y','7','U'];
const buttons=new Map(), active=new Map(), counts=new Map();
let whites=0;
for(let i=0;i<24;i++){
 const midi=60+i, pitch=i%12, black=[1,3,6,8,10].includes(pitch);
 const b=document.createElement('button');b.type='button';b.className='key '+(black?'black':'white');b.dataset.midi=midi;
 const name=names[pitch]+(4+Math.floor(i/12));b.setAttribute('aria-label',name+'; tasto '+labels[i]);b.setAttribute('aria-pressed','false');
 b.innerHTML='<small><span class="note-name">'+names[pitch]+'</span><span class="pc-key">'+labels[i]+'</span></small>';
 if(black)b.style.left=(whites/14*100)+'%';else whites++;
 root.append(b);buttons.set(midi,b);
}
function display(){status.textContent=counts.size?'Note attive: '+[...counts.keys()].map(n=>names[n%12]+(Math.floor(n/12)-1)).join(', '):'Nessuna nota premuta';}
function press(id,midi){if(active.has(id))return;active.set(id,midi);let c=counts.get(midi)||0;counts.set(midi,c+1);if(!c){buttons.get(midi).classList.add('active');buttons.get(midi).setAttribute('aria-pressed','true');root.dispatchEvent(new CustomEvent('noteon',{detail:{midi}}));}display();}
function release(id){if(!active.has(id))return;const midi=active.get(id);active.delete(id);const c=counts.get(midi)-1;if(c)counts.set(midi,c);else{counts.delete(midi);buttons.get(midi).classList.remove('active');buttons.get(midi).setAttribute('aria-pressed','false');root.dispatchEvent(new CustomEvent('noteoff',{detail:{midi}}));}display();}
function releaseAll(){for(const id of [...active.keys()])release(id);}
root.addEventListener('pointerdown',e=>{const b=e.target.closest('.key');if(!b||e.button!==0)return;e.preventDefault();root.setPointerCapture(e.pointerId);press('p'+e.pointerId,Number(b.dataset.midi));});
root.addEventListener('pointermove',e=>{const id='p'+e.pointerId;if(!root.hasPointerCapture(e.pointerId))return;const b=document.elementFromPoint(e.clientX,e.clientY)?.closest('.key');const midi=b&&root.contains(b)?Number(b.dataset.midi):null;if(active.get(id)===midi)return;release(id);if(midi!==null)press(id,midi);});
for(const event of ['pointerup','pointercancel','lostpointercapture'])root.addEventListener(event,e=>release('p'+e.pointerId));
for(const event of ['contextmenu','selectstart','dragstart'])root.addEventListener(event,e=>e.preventDefault());
window.addEventListener('keydown',e=>{const i=codes.indexOf(e.code);if(i<0||e.ctrlKey||e.altKey||e.metaKey||e.target.matches('input,textarea,select,[contenteditable]'))return;e.preventDefault();press('k'+e.code,60+i);});
window.addEventListener('keyup',e=>release('k'+e.code));
root.addEventListener('keydown',e=>{if(!['Space','Enter'].includes(e.code)||!e.target.matches('.key'))return;e.preventDefault();press('a'+e.code,Number(e.target.dataset.midi));});
window.addEventListener('keyup',e=>release('a'+e.code));
window.addEventListener('blur',releaseAll);document.addEventListener('visibilitychange',()=>{if(document.hidden)releaseAll();});display();
for(const [id,cls] of [['show-notes','hide-notes'],['show-pc-keys','hide-pc-keys']]){const toggle=document.getElementById(id);if(!toggle)continue;try{const saved=localStorage.getItem('orchestra2.'+id);if(saved!==null)toggle.checked=saved==='true';}catch{}const apply=()=>{root.classList.toggle(cls,!toggle.checked);try{localStorage.setItem('orchestra2.'+id,String(toggle.checked));}catch{}};toggle.addEventListener('change',apply);apply();}
