export const musicalScore=r=>r?Math.round(100*r.hit/Math.max(1,r.total+r.wrong)):null;
export const finalScore=(r,delta=0)=>r?Math.max(0,Math.min(100,musicalScore(r)+delta)):null;
export function makeScores(){
 const changes=new Map();
 return {clear(){changes.clear();},delta(id){return (changes.get(id)||[]).reduce((a,b)=>a+b,0);},add(id,n){const list=changes.get(id)||[];list.push(n);changes.set(id,list);},undo(id){changes.get(id)?.pop();},canUndo(id){return !!changes.get(id)?.length;}};
}
function field(v){let s=String(v??'');if(/^[\s]*[=+@-]/.test(s)&&typeof v!=='number')s="'"+s;return '"'+s.replaceAll('"','""')+'"';}
export function exportScores(rows,title){const data=[['Alunno','Parte','Brano','Note corrette','Note totali','Mancate','Errori','Punteggio musicale','Bonus/Penalità','Punteggio finale'],...rows.map(({p,r,delta})=>[p.name,p.part,title,r?.hit,r?.total,r?.miss,r?.wrong,musicalScore(r),delta,finalScore(r,delta)])];const blob=new Blob(['\ufeff'+data.map(row=>row.map(field).join(';')).join('\r\n')],{type:'text/csv;charset=utf-8'});const url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download='orchestra-risultati.csv';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);}
