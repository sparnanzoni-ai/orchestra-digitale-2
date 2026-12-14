// Shared role definitions: server scoring and student playback use identical notes.
function combine(parts){
 const unique=new Map();for(const p of parts)for(const n of p.notes){const k=n.midi+':'+n.beat;const old=unique.get(k);if(!old||n.duration>old.duration)unique.set(k,{...n});}
 return [...unique.values()].sort((a,b)=>a.beat-b.beat||a.midi-b.midi);
}
export function orchestraParts(song){
 const parts=song.parts,melody=parts.find(p=>/melod/i.test(p.id+' '+p.name))||parts[0];
 const others=parts.filter(p=>p!==melody);
 const result=[{...melody,id:'role-melody',name:'Melodia'}];
 if(others.length){result.push({id:'role-accompaniment',name:'Accompagnamento',notes:combine(others)},{id:'role-full',name:'Completa (melodia + accompagnamento)',notes:combine(parts)});}
 return result;
}
export function orchestraPart(song,id){return orchestraParts(song).find(p=>p.id===id)||song.parts.find(p=>p.id===id);}
export function roleLabel(id){return {'role-melody':'Melodia','role-accompaniment':'Accompagnamento','role-full':'Completa'}[id]||id;}
