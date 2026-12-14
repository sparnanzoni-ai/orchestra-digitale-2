import {simplifyNotes} from '../beta-midi/js/midi-simplify.js';
const n=[{midi:60,beat:0,duration:1},{midi:67,beat:0,duration:1},{midi:84,beat:.75,duration:.25},{midi:64,beat:2,duration:1}];
const m=simplifyNotes(n,{level:'intermediate'});if(m.length!==3||m[0].midi!==67||m[0].duration!==.75)throw Error('Monofonia');
if(simplifyNotes(n,{level:'base'}).some(x=>x.midi<60||x.midi>71))throw Error('Ottava');
const s=simplifyNotes(n,{from:2,to:3});if(s.length!==1||s[0].beat!==0)throw Error('Sezione');
if(simplifyNotes(n,{level:'original'}).length!==4)throw Error('Originale');
console.log('Test adattamento OK');