// Difficulty of the principal melodic part, not of the entire ensemble.
export function difficulty(song){
 const p=song.parts.find(p=>/melod/i.test(p.name))||song.parts[0],n=[...p.notes].sort((a,b)=>a.beat-b.beat);
 const span=Math.max(...n.map(x=>x.midi))-Math.min(...n.map(x=>x.midi));
 const fast=n.filter(x=>x.duration*60/song.bpm<.43).length/n.length;
 const chromatic=n.filter(x=>[1,3,6,8,10].includes(x.midi%12)).length/n.length;
 const leaps=n.slice(1).filter((x,i)=>Math.abs(x.midi-n[i].midi)>4).length/Math.max(1,n.length-1);
 const simultaneous=n.slice(1).some((x,i)=>x.beat===n[i].beat);
 const score=span*.28+fast*8+chromatic*5+leaps*5+Math.min(n.length,100)*.022+Math.max(0,song.bpm-85)*.025+(song.swing>.5?2:0)+(simultaneous?4:0);
 return {score,level:score<4?'Facile':score<7?'Intermedio':'Avanzato'};
}
export function sortSongs(songs){return [...songs].sort((a,b)=>difficulty(a).score-difficulty(b).score||a.title.localeCompare(b.title,'it'));}
export function songLabel(s){return difficulty(s).level+' · '+s.title;}
