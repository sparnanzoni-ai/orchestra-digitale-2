export function parseMidi(buffer){
 const a=new Uint8Array(buffer),v=new DataView(buffer);let p=0;
 const need=n=>{if(p+n>a.length)throw Error('MIDI incompleto');};
 const byte=()=>{need(1);return a[p++];};
 const u16=()=>{need(2);const x=v.getUint16(p);p+=2;return x;};
 const u32=()=>{need(4);const x=v.getUint32(p);p+=4;return x;};
 const tag=()=>String.fromCharCode(byte(),byte(),byte(),byte());
 if(tag()!=='MThd')throw Error('File MIDI non valido');
 const h=u32();if(h<6)throw Error('Header non valido');need(h);const he=p+h,format=u16(),tracks=u16(),ppqn=u16();p=he;
 if(format>1||!ppqn||(ppqn&32768)||tracks>128)throw Error('Supportati MIDI tipo 0/1 con PPQN');
 const tempos=[{tick:0,us:500000}],parts=[];
 for(let t=0;t<tracks;t++){
  if(tag()!=='MTrk')throw Error('Traccia non valida');const size=u32();need(size);const end=p+size;
  let tick=0,run=0,name='';const active=new Map(),channels=new Map();
  const b=()=>{if(p>=end)throw Error('Traccia incompleta');return byte();};
  const vlq=()=>{let x=0;for(let i=0;i<4;i++){const z=b();x=x*128+(z&127);if(!(z&128))return x;}throw Error('Delta non valido');};
  while(p<end){tick+=vlq();let s=b();if(s<128){if(!run)throw Error('Running status non valido');p--;s=run;}
   if(s===255){run=0;const type=b(),n=vlq();if(p+n>end)throw Error('Metaevento incompleto');if(type===81&&n===3){const us=a[p]*65536+a[p+1]*256+a[p+2];if(us)tempos.push({tick,us});}if(type===3)name=new TextDecoder().decode(a.slice(p,p+n));p+=n;if(type===47)break;continue;}
   if(s===240||s===247){run=0;const n=vlq();if(p+n>end)throw Error('SysEx incompleto');p+=n;continue;}
   if(s>=240)throw Error('Evento non supportato');run=s;const k=s&240,ch=s&15,d=b(),e=k===192||k===208?0:b();if(d>127||e>127)throw Error('Dati non validi');
   if(ch===9||(k!==128&&k!==144))continue;const key=ch+':'+d;let q=active.get(key);if(!q){q=[];active.set(key,q);}
   if(k===144&&e>0){q.push(tick);continue;}if(!q.length)continue;const start=q.shift();if(tick<=start)continue;
   if(!channels.has(ch))channels.set(ch,[]);channels.get(ch).push({midi:d,start,end:tick});
  }
  p=end;for(const [ch,notes] of channels)parts.push({id:t+'-'+ch,name:(name.trim()||'Traccia '+(t+1))+' · Canale '+(ch+1),notes});
 }
 tempos.sort((x,y)=>x.tick-y.tick);let sec=0,prev=0,us=500000;
 for(const x of tempos){sec+=(x.tick-prev)*us/1e6/ppqn;x.sec=sec;prev=x.tick;us=x.us;}
 function time(t){let l=0,r=tempos.length;while(l+1<r){const m=(l+r)>>1;if(tempos[m].tick<=t)l=m;else r=m;}const x=tempos[l];return x.sec+(t-x.tick)*x.us/1e6/ppqn;}
 const bpm=60000000/tempos.filter(x=>x.tick===0).at(-1).us;
 if(!parts.length)throw Error('Nessuna nota melodica completa');if(parts.reduce((s,p)=>s+p.notes.length,0)>20000)throw Error('Brano troppo grande');
 return {bpm,parts:parts.map(p=>({...p,notes:p.notes.map(n=>({midi:n.midi,beat:time(n.start)*bpm/60,duration:(time(n.end)-time(n.start))*bpm/60})).sort((a,b)=>a.beat-b.beat)}))};
}
export function fitNotes(notes,octave=0,fold=false){
 const low=Math.min(...notes.map(n=>n.midi)),high=Math.max(...notes.map(n=>n.midi));
 const shifts=Array.from({length:23},(_,i)=>(i-11)*12).filter(s=>low+s>=60&&high+s<=83).sort((a,b)=>Math.abs(a)-Math.abs(b));
 const shift=(shifts[0]??Math.round((71.5-(low+high)/2)/12)*12)+octave*12;
 return notes.map(n=>{let m=n.midi+shift;if(fold){while(m<60)m+=12;while(m>83)m-=12;}if(m<60||m>83)throw Error('Estensione oltre due ottave: abilita adattamento individuale o cambia ottava');return {...n,midi:m};});
}
