// Didactic transformations, applied only to a newly imported copy.
export function simplifyNotes(input,{level='original',octaves=2,minDuration=0,from=0,to=Infinity}={}){
 let notes=input.filter(n=>n.beat<to&&n.beat+n.duration>from).map(n=>({...n,beat:Math.max(n.beat,from)-from,duration:Math.min(n.beat+n.duration,to)-Math.max(n.beat,from)})).filter(n=>n.duration>0);
 const minimum=Math.max(minDuration,level==='base'?.25:0);
 notes=notes.filter(n=>n.duration>=minimum);
 if(!notes.length)throw Error('Nessuna nota nella sezione o con la durata scelta');
 notes.sort((a,b)=>a.beat-b.beat||b.midi-a.midi);
 if(level==='base'||level==='intermediate'){
  const mono=[];for(const n of notes){const prev=mono.at(-1);if(prev&&Math.abs(prev.beat-n.beat)<.00001)continue;if(prev&&prev.beat+prev.duration>n.beat)prev.duration=n.beat-prev.beat;mono.push({...n});}notes=mono;
 }
 if(level==='base'){
  notes=notes.map(n=>({...n,beat:Math.round(n.beat*2)/2,duration:Math.max(.5,Math.round(n.duration*2)/2)}));
  const mono=[];for(const n of notes){const prev=mono.at(-1);if(prev&&n.beat===prev.beat){if(n.midi>prev.midi)mono[mono.length-1]=n;continue;}if(prev&&prev.beat+prev.duration>n.beat)prev.duration=n.beat-prev.beat;mono.push(n);}notes=mono;
 }
 if(level==='advanced'){
  const groups=new Map();for(const n of notes){const key=n.beat.toFixed(5);if(!groups.has(key))groups.set(key,[]);groups.get(key).push(n);}
  notes=[...groups.values()].flatMap(g=>g.sort((a,b)=>b.midi-a.midi).slice(0,3));
 }
 if(octaves===1||level==='base')notes=notes.map(n=>({...n,midi:60+((n.midi-60)%12+12)%12}));
 return notes.sort((a,b)=>a.beat-b.beat);
}
