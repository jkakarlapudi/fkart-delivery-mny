export const HEAD = ['Person','Date Sent','Amount Sent (INR)','Date Received','Amount Received (INR)','Net (INR)','Status','Note'];
export function netOf(it){ return it.received ? Number(it.received)-Number(it.sent) : null; }
export function csvEscape(v){ v=String(v??''); return /[",\n]/.test(v) ? '"'+v.replace(/"/g,'""')+'"' : v; }
export function buildCSV(items){
  const totalSent=items.reduce((s,i)=>s+Number(i.sent||0),0);
  const totalRecv=items.filter(i=>i.received).reduce((s,i)=>s+Number(i.received||0),0);
  const totalProfit=items.filter(i=>i.received).reduce((s,i)=>s+netOf(i),0);
  const rows=items.map(it=>[it.person,it.sentDate,it.sent,it.recvDate||'',it.received||'',netOf(it)??'',it.received?'Completed':'Pending',it.note||'']);
  return [HEAD,...rows,['TOTAL','',totalSent,'',totalRecv,totalProfit,'','']].map(r=>r.map(csvEscape).join(',')).join('\n')+'\n';
}
export function parseCSVLine(line){
  const out=[]; let cur='',q=false;
  for(let i=0;i<line.length;i++){ const c=line[i];
    if(q){ if(c==='"'){ if(line[i+1]==='"'){cur+='"';i++;} else q=false; } else cur+=c; }
    else if(c==='"') q=true;
    else if(c===','){ out.push(cur); cur=''; }
    else cur+=c;
  }
  out.push(cur); return out;
}
export function parseCSV(text){
  const lines=String(text||'').split(/\r?\n/).filter(l=>l.trim());
  if(lines.length<2) return [];
  const head=parseCSVLine(lines[0]).map(h=>h.trim().toLowerCase());
  const idx=n=>head.findIndex(h=>h.includes(n));
  const iP=idx('person'), iSD=idx('date sent'), iS=idx('amount sent'), iRD=idx('date received'), iR=idx('amount received'), iN=idx('note');
  if(iP<0||iS<0) return [];
  const items=[];
  lines.slice(1).forEach((line,n)=>{
    const c=parseCSVLine(line);
    if((c[iP]||'').trim().toUpperCase()==='TOTAL') return;
    const sent=Number((c[iS]||'').replace(/[^0-9.-]/g,''));
    if(!c[iP]||!sent) return;
    const recvRaw=(c[iR]||'').replace(/[^0-9.-]/g,'');
    items.push({id:String(n+1)+'-'+(c[iSD]||'')+'-'+c[iP].trim(), person:c[iP].trim(), sentDate:c[iSD]||'', sent, received:recvRaw?Number(recvRaw):null, recvDate:c[iRD]||null, note:iN>=0?c[iN]:''});
  });
  return items;
}
