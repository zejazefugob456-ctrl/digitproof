'use strict';
const el=id=>document.getElementById(id);
const demo='订单号,反馈,数量\n001,快递还没有到,1\n1,申请退款,2\n202612120000001234,补开发票,1\n202612120000001239,外箱破损,3';
let rows,session,output;
function say(s,err=false){el('status').textContent=s;el('status').className=err?'fail':''}
function bind(id,fn){el(id).onclick=async()=>{try{await fn()}catch(e){say(e.message,true)}}}
function clearOutput(){output=null;el('export').disabled=true;el('result').replaceChildren()}
function clearTask(){clearOutput();session=null;el('prompt').value=el('answer').value='';el('task').hidden=true}
function reset(){clearTask();rows=null;for(const k of ['stats','risks','column'])el(k).replaceChildren();say('输入已变化，请重新检查')}
function scan(){
 reset();rows=DP.parse(el('source').value);const {groups,warnings}=DP.inspect(rows);
 el('stats').textContent=(rows.length-1)+' 行　 /　'+groups.length+' 组潜在撞号　 /　'+warnings.length+' 格需注意';
 for(const g of groups.slice(0,8)){
  const card=document.createElement('div');
  card.textContent=g.header+'　'+g.items.slice(0,4).map(x=>x.value+'（第 '+x.rows.slice(0,3).join(',')+' 行）').join('  +  ')+'　→　'+g.preview;
  el('risks').append(card);
 }
 if(warnings.length){
  const det=document.createElement('details'),sum=document.createElement('summary');sum.textContent='查看风险明细（前 100 项）';det.append(sum);
  for(const w of warnings.slice(0,100)){let p=document.createElement('p');p.textContent=DP.col(w.col-1)+w.row+' · '+w.reason+' · '+w.original.slice(0,100);det.append(p)}
  el('risks').append(det);
 }
 el('column').add(new Option('选择允许分享的一列',''));
 rows[0].forEach((h,i)=>el('column').add(new Option(DP.col(i)+' · '+h+'　/　'+Guard.classify(rows,i),i)));
 say('已检查 · 请确认分享列');
}
function save(data){
 if(!data)throw Error('请先核对数据');
 const b=DP.xlsx(data),n=DP.verify(b,data);
 const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([b],{type:'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'}));
 a.download='DigitProof.xlsx';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),30000);say('读回一致 · '+n+' 格已核验');
}
el('labels').oninput=clearTask;el('source').oninput=reset;el('column').onchange=clearTask;el('answer').oninput=clearOutput;
el('file').onchange=async e=>{
 const file=e.target.files[0];if(!file)return;
 reset();el('source').value='';
 try{if(file.size>12000000)throw Error('文件超过 12 MB');
 el('source').value=new TextDecoder('utf-8',{fatal:true}).decode(await file.arrayBuffer());scan()}
 catch(e){say('请检查 UTF-8 文件 · '+e.message,true)}
};
bind('demo',()=>{el('source').value=demo;scan()});bind('scan',scan);
bind('original',()=>save(rows));
bind('create',()=>{
 clearTask();if(!rows||!el('column').value)throw Error('请先选择分享列');
 session=Guard.start(rows,+el('column').value,el('labels').value);el('prompt').value=session.prompt;
 el('task').hidden=false;el('task').scrollIntoView();say('请确认正文已脱敏，再复制');
});
bind('copy',async()=>{await navigator.clipboard.writeText(session.prompt);say('已复制 · 只包含任务、正文和随机键')});
function simulate(bad){
 if(bad&&session.entries.length<2)throw Error("至少两条数据才能模拟重复");
 clearOutput();const a=session.entries.map(([k,v])=>[k,v,/票/.test(v)?'开票':/快递|外箱/.test(v)?'物流':/退款/.test(v)?'售后':'其他']).reverse();
 for(const item of a)if(!session.labels.includes(item[2]))item[2]=session.labels[0];
 if(bad)a[a.length-1]=a[0];el('answer').value=JSON.stringify(a,null,1);say('这是模拟返回，未调用模型');
}
bind('bad',()=>simulate(true));bind('good',()=>simulate(false));
bind('check',()=>{
 clearOutput();output=Guard.restore(session,el('answer').value);
 const table=document.createElement('table');
 for(const row of output){const tr=table.insertRow();for(const val of row)tr.insertCell().textContent=val}
 el('result').append(table);el('export').disabled=false;say('已按原表顺序还原 · 请人工检查分类');
});
bind('export',()=>save(output));
el('source').value=demo;scan();
