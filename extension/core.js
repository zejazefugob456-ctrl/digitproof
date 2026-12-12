'use strict';
const DP=(()=>{
function fail(s){throw new Error(s)}
function parse(raw, sep){
  raw=raw.replace(/^\uFEFF/,'');
  if(!raw.trim())fail('请输入带表头的 CSV 或 TSV');
  if(raw.length>4000000)fail('超过 400 万字符');
  if(/[\x00-\x08\x0B\x0C\x0E-\x1F\uFFFE\uFFFF]/u.test(raw))fail('发现不支持的控制字符');
  if(!sep)sep=/\t/.test(raw.split(/\r?\n/,1)[0])?'\t':',';
  let rows=[],row=[],v='',quoted=false,closed=false,count=0;
  function field(){
    if(v.length>32767)fail('单元格超过 32,767 字符');
    if(++count>150000||row.length>=512)fail('最多 15 万格和 512 列');
    row.push(v);v='';closed=false;
  }
  function finish(){
    field();
    if(rows.length&&row.length!==rows[0].length)fail('第 '+(rows.length+1)+' 条记录列数不一致');
    rows.push(row);row=[];
  }
  for(let i=0;i<raw.length;i++){
    let ch=raw[i];
    if(quoted){
      if(ch!=='"')v+=ch;
      else if(raw[i+1]==='"'){v+='"';i++}
      else{quoted=false;closed=true}
    }else if(ch===sep)field();
    else if(ch==='\r'||ch==='\n'){finish();if(ch==='\r'&&raw[i+1]==='\n')i++}
    else if(closed)fail('引号后出现多余内容');
    else if(ch==='"'){if(v)fail('字段中有未转义的引号');quoted=true}
    else v+=ch;
  }
  if(quoted)fail('引号没有闭合');
  if(row.length||closed||v)finish();
  if(rows.length<2)fail('至少需要表头和一行数据');
  return rows;
}
function project(s){
  if(!/^\d+$/.test(s))return s;
  const n=s.replace(/^0+(?=\d)/,'');
  return n.slice(0,15).padEnd(n.length,'0');
}
function inspect(rows){
  const groups=[],warnings=[],stats=[];
  rows[0].forEach((header,c)=>{
    const buckets=new Map();let changes=0;
    for(let r=1;r<rows.length;r++){
      let s=rows[r][c],k=project(s),reason='';
      if(/^\d+$/.test(s)){
        if(!buckets.has(k))buckets.set(k,new Map());
        const ids=buckets.get(k);
        if(!ids.has(s))ids.set(s,[]);
        ids.get(s).push(r+1);
        if(k!==s){reason='数字化改写';changes++}
        else if(s.length>15)reason='超长整数';
      }else if(/^\s*[=+@-]/.test(s))reason='公式式前缀';
      else if(/^\d{1,4}[-/]\d{1,2}([-/]\d{1,4})?$/.test(s))reason='日期外观';
      else if(/^\d+(\.\d+)?e[+-]?\d+$/i.test(s))reason='科学计数外观';
      if(reason)warnings.push({row:r+1,col:c+1,header,original:s,preview:k,reason});
    }
    let collisions=0;
    for(const [preview,values] of buckets)if(values.size>1){
      collisions++;groups.push({col:c+1,header,preview,items:Array.from(values,([value,rows])=>({value,rows}))});
    }
    stats.push({header,changes,collisions});
  });
  return {groups,warnings,stats};
}
const enc=new TextEncoder(),dec=new TextDecoder('utf-8',{fatal:true});
const table=Array.from({length:256},(_,i)=>{
  for(let j=0;j<8;j++)i=(i>>>1)^((i&1)?0xedb88320:0);return i>>>0;
});
function crc(bytes){let n=-1;for(let x of bytes)n=(n>>>8)^table[(n^x)&255];return (~n)>>>0}
function cat(...parts){
  const a=new Uint8Array(parts.reduce((s,b)=>s+b.length,0));let pos=0;
  for(const b of parts){a.set(b,pos);pos+=b.length}return a;
}
const u16=n=>Uint8Array.of(n,n>>>8),u32=n=>cat(u16(n),u16(n>>>16));
function zip(files){
  const local=[],index=[];let offset=0;
  for(const [name,body] of Object.entries(files)){
    let k=enc.encode(name),v=enc.encode(body);
    const h=cat(u16(20),u16(0),u16(0),u16(0),u16(33),u32(crc(v)),u32(v.length),u32(v.length),u16(k.length),u16(0));
    let part=cat(u32(0x04034b50),h,k,v);
    index.push(cat(u32(0x02014b50),u16(20),h,new Uint8Array(10),u32(offset),k));
    local.push(part);offset+=part.length;
  }
  const dir=cat(...index);
  return cat(...local,dir,u32(0x06054b50),u32(0),u16(index.length),u16(index.length),u32(dir.length),u32(offset),u16(0));
}
function col(i){let k='';for(i++;i;i=Math.floor((i-1)/26))k=String.fromCharCode(65+(i-1)%26)+k;return k}
function esc(s){return s.replace(/_x[\da-f]{4}_/ig,v=>'_x005F_'+v.slice(1)).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('\r','&#13;')}
function xlsx(rows){
  const root='http://schemas.openxmlformats.org/',rel=root+'officeDocument/2006/relationships',ns=root+'spreadsheetml/2006/main';
  const relationship=(type,target)=>'<Relationships xmlns="'+root+'package/2006/relationships"><Relationship Id="rId1" Type="'+rel+'/'+type+'" Target="'+target+'"/></Relationships>';
  const ct='application/vnd.openxmlformats-officedocument.spreadsheetml.';
  const sheet=rows.map((row,r)=>'<row r="'+(r+1)+'">'+row.map((s,c)=>'<c r="'+col(c)+(r+1)+'" t="inlineStr"><is><t xml:space="preserve">'+esc(s)+'</t></is></c>').join('')+'</row>').join('');
  return zip({
    '[Content_Types].xml':'<Types xmlns="'+root+'package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="'+ct+'sheet.main+xml"/><Override PartName="/xl/worksheets/sheet1.xml" ContentType="'+ct+'worksheet+xml"/></Types>',
    '_rels/.rels':relationship('officeDocument','xl/workbook.xml'),
    'xl/workbook.xml':'<workbook xmlns="'+ns+'" xmlns:r="'+rel+'"><sheets><sheet name="Original" sheetId="1" r:id="rId1"/></sheets></workbook>',
    'xl/_rels/workbook.xml.rels':relationship('worksheet','worksheets/sheet1.xml'),
    'xl/worksheets/sheet1.xml':'<worksheet xmlns="'+ns+'"><sheetViews><sheetView workbookViewId="0"><pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews><cols><col min="1" max="'+rows[0].length+'" width="28" customWidth="1"/></cols><sheetData>'+sheet+'</sheetData><autoFilter ref="A1:'+col(rows[0].length-1)+rows.length+'"/></worksheet>'
  });
}
function verify(bytes,rows){
  const view=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength);
  let p=0,found=false,checked=0;
  while(view.getUint32(p,true)===0x04034b50){
    let n=view.getUint16(p+26,true),size=view.getUint32(p+18,true);
    let name=dec.decode(bytes.subarray(p+30,p+30+n));p+=30+n;
    let data=bytes.subarray(p,p+size);
    if(crc(data)!==view.getUint32(p-n-16,true))fail('CRC 校验失败');
    p+=size;
    if(name!=='xl/worksheets/sheet1.xml')continue;
    const xml=new DOMParser().parseFromString(dec.decode(data),'application/xml');
    if(xml.querySelector('parsererror,f'))fail('工作表结构异常');
    let cells=xml.getElementsByTagName('c');
    for(let r=0;r<rows.length;r++)for(let c=0;c<rows[r].length;c++){
      const node=cells[checked++],pos=col(c)+(r+1);
      if(!node||node.getAttribute('r')!==pos||node.getAttribute('t')!=='inlineStr'||node.textContent.replace(/_x005F_(?=x[\da-f]{4}_)/ig,'_')!==rows[r][c])fail('读回差异 '+pos);
    }
    if(cells.length!==checked)fail('单元格数量不符');found=true;
  }
  if(!found||view.getUint32(p,true)!==0x02014b50||view.getUint32(bytes.length-22,true)!==0x06054b50)fail('缺失工作表或目录');
  return checked;
}
return {parse,project,inspect,xlsx,verify,col};
})();
if(typeof module!=='undefined')module.exports=DP;
