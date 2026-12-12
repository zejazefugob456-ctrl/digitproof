const g=require('./extension/guard'),d=require('./extension/core');
const rows=[['订单号','反馈','数量']];
for(let i=0;i<10000;i++)rows.push([String(202612120000000000n+BigInt(i)),'订单延迟 '+i,String(i%8)]);
const raw=rows.map(x=>x.join(',')).join('\n'),times=[];
for(let i=0;i<7;i++){
 const t=performance.now(),r=d.parse(raw),a=d.inspect(r),s=g.start(r,1);
 const answer=JSON.stringify(s.entries.map(([k,v])=>[k,v,'物流']).reverse());
 const out=g.restore(s,answer);
 if(out.length!==10001||a.groups.length!==10)throw Error('mismatch');
 times.push(+(performance.now()-t).toFixed(2));
}
console.log(JSON.stringify({ms:times,median:[...times].sort((a,b)=>a-b)[3]}));
