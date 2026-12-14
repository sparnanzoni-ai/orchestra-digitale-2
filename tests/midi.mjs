import {parseMidi,fitNotes} from '../js/midi-parser.js';
const midi=new Uint8Array([77,84,104,100,0,0,0,6,0,0,0,1,1,224,77,84,114,107,0,0,0,13,0,144,60,100,131,96,128,60,0,0,255,47,0]);
const x=parseMidi(midi.buffer);
if(x.bpm!==120||x.parts[0].notes[0].duration!==1)throw Error('Tempo/durata');
if(fitNotes([{midi:48}])[0].midi!==60)throw Error('Ottava');
let rejected=false;try{fitNotes([{midi:36},{midi:84}]);}catch{rejected=true;}if(!rejected)throw Error('Estensione');
if(fitNotes([{midi:36},{midi:84}],0,true).some(n=>n.midi<60||n.midi>83))throw Error('Adattamento');
console.log('Test MIDI OK');
