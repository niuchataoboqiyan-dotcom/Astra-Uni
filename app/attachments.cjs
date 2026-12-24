const {inflateRawSync}=require('node:zlib')
const PDFParser=require('pdf2json')
const {DOMParser}=require('@xmldom/xmldom')

const MAX_ATTACHMENTS=5,MAX_FILE_BYTES=10*1024*1024,MAX_TOTAL_BYTES=20*1024*1024
const MAX_ARCHIVE_BYTES=30*1024*1024,MAX_ARCHIVE_ENTRIES=2048,MAX_TEXT_CHARS=50000
const types={
 '.png':['image/png','image'],'.jpg':['image/jpeg','image'],'.jpeg':['image/jpeg','image'],'.webp':['image/webp','image'],
 '.pdf':['application/pdf','pdf'],
 '.docx':['application/vnd.openxmlformats-officedocument.wordprocessingml.document','office'],
 '.xlsx':['application/vnd.openxmlformats-officedocument.spreadsheetml.sheet','office'],
 '.pptx':['application/vnd.openxmlformats-officedocument.presentationml.presentation','office'],
 '.txt':['text/plain','text'],'.md':['text/markdown','text'],'.csv':['text/csv','text'],'.json':['application/json','text']
}
const namespaces={word:'http://schemas.openxmlformats.org/wordprocessingml/2006/main',drawing:'http://schemas.openxmlformats.org/drawingml/2006/main',sheet:'http://schemas.openxmlformats.org/spreadsheetml/2006/main'}
const tr=text=>global.astraT?.(text)??text

function fail(message,status=422){const error=Error(tr(message));error.status=status;throw error}
function parseXml(xml){
 if(/<!DOCTYPE\b/i.test(xml))fail('附件压缩包格式无效')
 try{return new DOMParser({onError:()=>{throw Error('Invalid XML')}}).parseFromString(xml,'application/xml')}
 catch{fail('附件压缩包格式无效')}
}
function elements(node,namespace,name){return Array.from(node.getElementsByTagNameNS(namespace,name))}
function paragraphText(document,namespace){
 return elements(document,namespace,'p').map(paragraph=>elements(paragraph,namespace,'t').map(node=>node.textContent||'').join('')).filter(Boolean).join('\n')
}
function findEndRecord(buffer){
 if(buffer.length<22)fail('附件压缩包格式无效')
 const start=Math.max(0,buffer.length-65557)
 for(let offset=buffer.length-22;offset>=start;offset--){
  if(buffer.readUInt32LE(offset)===0x06054b50&&offset+22+buffer.readUInt16LE(offset+20)===buffer.length)return offset
 }
 fail('附件压缩包格式无效')
}
function zipEntries(buffer){
 const end=findEndRecord(buffer),count=buffer.readUInt16LE(end+10),centralSize=buffer.readUInt32LE(end+12),centralOffset=buffer.readUInt32LE(end+16)
 if(buffer.readUInt16LE(end+4)!==0||buffer.readUInt16LE(end+6)!==0||buffer.readUInt16LE(end+8)!==count||count===0xffff||count>MAX_ARCHIVE_ENTRIES||centralSize===0xffffffff||centralOffset===0xffffffff||centralOffset+centralSize>end)fail('附件压缩包格式无效')
 const entries=new Map()
 let offset=centralOffset,total=0
 for(let n=0;n<count;n++){
  if(offset+46>buffer.length||buffer.readUInt32LE(offset)!==0x02014b50)fail('附件压缩包格式无效')
  const flags=buffer.readUInt16LE(offset+8),method=buffer.readUInt16LE(offset+10),compressed=buffer.readUInt32LE(offset+20),size=buffer.readUInt32LE(offset+24)
  const nameLength=buffer.readUInt16LE(offset+28),extraLength=buffer.readUInt16LE(offset+30),commentLength=buffer.readUInt16LE(offset+32),localOffset=buffer.readUInt32LE(offset+42)
  const endOffset=offset+46+nameLength+extraLength+commentLength
  if(endOffset>buffer.length||flags&1||![0,8].includes(method)||compressed===0xffffffff||size===0xffffffff||localOffset===0xffffffff)fail('附件压缩包格式无效')
  const name=buffer.toString('utf8',offset+46,offset+46+nameLength)
  if(!name||name.startsWith('/')||name.includes('\\')||name.split('/').includes('..')||entries.has(name))fail('附件压缩包格式无效')
  total+=size
  if(total>MAX_ARCHIVE_BYTES)fail('附件解压后过大')
  if(!name.endsWith('/'))entries.set(name,{method,compressed,size,localOffset})
  offset=endOffset
 }
 if(offset!==centralOffset+centralSize)fail('附件压缩包格式无效')
 return entries
}
function readZipEntry(buffer,entry){
 const offset=entry.localOffset
 if(offset+30>buffer.length||buffer.readUInt32LE(offset)!==0x04034b50)fail('附件压缩包格式无效')
 const nameLength=buffer.readUInt16LE(offset+26),extraLength=buffer.readUInt16LE(offset+28),start=offset+30+nameLength+extraLength,end=start+entry.compressed
 if(end>buffer.length)fail('附件压缩包格式无效')
 const packed=buffer.subarray(start,end)
 let data
 try{data=entry.method===0?packed:inflateRawSync(packed,{maxOutputLength:Math.max(1,entry.size+1)})}
 catch{fail('附件压缩包格式无效')}
 if(data.length!==entry.size||data.length>MAX_ARCHIVE_BYTES)fail('附件压缩包格式无效')
 return data.toString('utf8')
}
function sortedByNumber(names){
 return names.sort((a,b)=>Number(a.match(/\d+/)?.[0]||0)-Number(b.match(/\d+/)?.[0]||0))
}
function extractOffice(buffer,ext){
 const entries=zipEntries(buffer),names=[...entries.keys()]
 const required=ext==='.docx'?'word/document.xml':ext==='.xlsx'?'xl/workbook.xml':'ppt/presentation.xml'
 if(!names.includes('[Content_Types].xml')||!names.includes(required))fail('Office 文件内容与扩展名不匹配')
 const parts=[]
 if(ext==='.docx'){
  for(const name of names.filter(n=>/^word\/(?:document|header\d+|footer\d+|footnotes|endnotes)\.xml$/.test(n)).sort()){
   parts.push(paragraphText(parseXml(readZipEntry(buffer,entries.get(name))),namespaces.word))
  }
 }else if(ext==='.pptx'){
  for(const name of sortedByNumber(names.filter(n=>/^ppt\/slides\/slide\d+\.xml$/.test(n)))){
   const text=paragraphText(parseXml(readZipEntry(buffer,entries.get(name))),namespaces.drawing)
   if(text)parts.push(text)
  }
 }else{
  const sharedEntry=entries.get('xl/sharedStrings.xml')
  const shared=sharedEntry?elements(parseXml(readZipEntry(buffer,sharedEntry)),namespaces.sheet,'si').map(item=>elements(item,namespaces.sheet,'t').map(node=>node.textContent||'').join('')):[]
  for(const name of sortedByNumber(names.filter(n=>/^xl\/worksheets\/sheet\d+\.xml$/.test(n)))){
   const document=parseXml(readZipEntry(buffer,entries.get(name))),cells=[]
   for(const cell of elements(document,namespaces.sheet,'c')){
    const ref=cell.getAttribute('r')||'',kind=cell.getAttribute('t'),value=elements(cell,namespaces.sheet,'v')[0]?.textContent
    let text=kind==='inlineStr'?elements(cell,namespaces.sheet,'t').map(node=>node.textContent||'').join(''):value||''
    if(kind==='s'){const index=Number(text);text=Number.isInteger(index)?shared[index]??'':''}
    if(text)cells.push((ref?ref+': ':'')+text)
   }
   if(cells.length)parts.push(cells.join('\n'))
  }
 }
 const text=parts.filter(Boolean).join('\n\n')
 if(!text)fail('文件中没有可读取的文字')
 return text
}
function extractPdf(buffer){
 return new Promise((resolve,reject)=>{
  const parser=new PDFParser(null,0)
  const timer=setTimeout(()=>{const error=Error(tr('PDF 解析超时'));error.status=422;parser.destroy();reject(error)},30000)
  const done=(error,text)=>{
   clearTimeout(timer)
   if(error){if(!error.status)error.status=422;reject(error)}
   else if(!text.trim()){const failure=Error(tr('文件中没有可读取的文字'));failure.status=422;reject(failure)}
   else resolve(text)
  }
  parser.once('pdfParser_dataError',()=>done(Error(tr('PDF 文件无法读取'))))
  parser.once('pdfParser_dataReady',data=>{
   try{
    const pages=data?.Pages||[]
    if(pages.length>100){done(Error(tr('PDF 页数超过支持上限')));return}
    const text=pages.flatMap(page=>(page.Texts||[]).map(item=>(item.R||[]).map(run=>{
     try{return decodeURIComponent(run.T)}catch{return run.T}
    }).join(''))).join('\n')
    done(null,text)
   }catch{done(Error(tr('PDF 文件无法读取')))}
  })
  try{parser.parseBuffer(buffer)}catch{done(Error(tr('PDF 文件无法读取')))}
 })
}
function safeName(name,ext){
 let clean=String(name||'').replace(/[\\/\x00-\x1f\x7f]/g,'_').trim()
 if(clean.length>120)clean=clean.slice(0,120-(ext?.length||0))+(ext||'')
 return clean||('attachment'+ext)
}
async function normalizeAttachments(input){
 if(input==null)return []
 if(!Array.isArray(input)||input.length>MAX_ATTACHMENTS)fail('每条消息最多添加 5 个附件',413)
 const result=[]
 let total=0
 for(const item of input){
  if(!item||typeof item.name!=='string'||typeof item.data!=='string')fail('附件无法读取，请重新选择文件')
  const ext=item.name.replace(/[\\/\x00-\x1f\x7f]/g,'_').toLowerCase().match(/\.[^.]+$/)?.[0],format=types[ext]
  if(!format)fail('不支持此文件类型')
  const comma=item.data.indexOf(',')
  if(!item.data.startsWith('data:')||comma<0)fail('附件无法读取，请重新选择文件')
  const encoded=item.data.slice(comma+1)
  if(encoded.length>Math.ceil(MAX_FILE_BYTES*4/3)+4)fail('附件过大：每个文件最多 10 MiB，单条消息最多 20 MiB',413)
  const buffer=Buffer.from(encoded,'base64')
  if(!encoded||buffer.toString('base64')!==encoded)fail('附件无法读取，请重新选择文件')
  if(buffer.length>MAX_FILE_BYTES)fail('附件过大：每个文件最多 10 MiB，单条消息最多 20 MiB',413)
  total+=buffer.length
  if(total>MAX_TOTAL_BYTES)fail('附件过大：每个文件最多 10 MiB，单条消息最多 20 MiB',413)
  let text
  if(format[1]==='image'){
   const valid=ext==='.png'?buffer.subarray(0,8).equals(Buffer.from([137,80,78,71,13,10,26,10])):
    ext==='.jpg'||ext==='.jpeg'?buffer[0]===0xff&&buffer[1]===0xd8&&buffer[2]===0xff:
    buffer.toString('ascii',0,4)==='RIFF'&&buffer.toString('ascii',8,12)==='WEBP'
   if(!valid)fail('图片内容无效或格式不受支持')
  }else if(format[1]==='pdf'){
   if(buffer.toString('ascii',0,Math.min(buffer.length,1024)).indexOf('%PDF-')<0)fail('PDF 文件无法读取')
   text=await extractPdf(buffer)
  }else if(format[1]==='office')text=extractOffice(buffer,ext)
  else{
   try{text=new TextDecoder('utf-8',{fatal:true}).decode(buffer).replace(/^\uFEFF/,'')}
   catch{fail('文本文件不是有效的 UTF-8 编码')}
   if(text.includes('\u0000'))fail('文本文件不是有效的 UTF-8 编码')
   if(!text.trim())fail('文件中没有可读取的文字')
  }
  if(text&&text.length>MAX_TEXT_CHARS)text=text.slice(0,MAX_TEXT_CHARS)+'\n[内容已截断]'
  result.push({name:safeName(item.name,ext),type:format[1]==='image'?'image':'document',mime:format[0],size:buffer.length,data:buffer.toString('base64'),...(text?{text}:{})})
 }
 return result
}

module.exports={normalizeAttachments,MAX_ATTACHMENTS,MAX_FILE_BYTES,MAX_TOTAL_BYTES}
