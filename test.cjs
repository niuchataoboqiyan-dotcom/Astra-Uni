const path=require('path'),fs=require('fs'),assert=require('assert'),os=require('os')
const {createStore}=require('./app/core.cjs'),vault=require('./app/vault.cjs'),{normalizeAttachments}=require('./app/attachments.cjs')
const base=fs.mkdtempSync(path.join(os.tmpdir(),'astra-test-')),a=vault.open(base,'Demo','demoTest79',true)
const calls=[]
function makeZip(files){
 const local=[],central=[]
 let offset=0
 for(const [name,value] of Object.entries(files)){
  const filename=Buffer.from(name),data=Buffer.from(value),header=Buffer.alloc(30)
  header.writeUInt32LE(0x04034b50,0);header.writeUInt16LE(20,4);header.writeUInt16LE(0x800,6);header.writeUInt16LE(0,8)
  header.writeUInt32LE(data.length,18);header.writeUInt32LE(data.length,22);header.writeUInt16LE(filename.length,26)
  local.push(header,filename,data)
  const record=Buffer.alloc(46)
  record.writeUInt32LE(0x02014b50,0);record.writeUInt16LE(20,4);record.writeUInt16LE(20,6);record.writeUInt16LE(0x800,8)
  record.writeUInt16LE(0,10);record.writeUInt32LE(data.length,20);record.writeUInt32LE(data.length,24)
  record.writeUInt16LE(filename.length,28);record.writeUInt32LE(offset,42);central.push(record,filename)
  offset+=header.length+filename.length+data.length
 }
 const directory=Buffer.concat(central),end=Buffer.alloc(22)
 end.writeUInt32LE(0x06054b50,0);end.writeUInt16LE(Object.keys(files).length,8);end.writeUInt16LE(Object.keys(files).length,10)
 end.writeUInt32LE(directory.length,12);end.writeUInt32LE(offset,16)
 return Buffer.concat([...local,directory,end])
}
function makePdf(text){
 const content='BT /F1 18 Tf 72 72 Td ('+text+') Tj ET'
 const objects=['<< /Type /Catalog /Pages 2 0 R >>','<< /Type /Pages /Kids [3 0 R] /Count 1 >>','<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Resources << /Font << /F1 5 0 R >> >> /Contents 4 0 R >>','<< /Length '+Buffer.byteLength(content)+' >>\nstream\n'+content+'\nendstream','<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>']
 let pdf='%PDF-1.4\n';const offsets=[0]
 for(let i=0;i<objects.length;i++){offsets.push(Buffer.byteLength(pdf));pdf+=(i+1)+' 0 obj\n'+objects[i]+'\nendobj\n'}
 const xref=Buffer.byteLength(pdf)
 pdf+='xref\n0 '+(objects.length+1)+'\n0000000000 65535 f \n'+offsets.slice(1).map(n=>String(n).padStart(10,'0')+' 00000 n \n').join('')+'trailer\n<< /Size '+(objects.length+1)+' /Root 1 0 R >>\nstartxref\n'+xref+'\n%%EOF'
 return Buffer.from(pdf)
}
const api={info:async()=>({}),invoke:async(d,c,id,q)=>{calls.push(q);return {sid:id||'native',answer:'answer'}},chat:async(slot,m)=>{calls.push(m);return 'api reply'}}
a.data.slots=[{name:'A',uuid:'1',type:'chatgpt'},{name:'B',uuid:'2',type:'api',key:'hidden-key'},{name:'C',uuid:'3',type:'api'}]
delete a.data.memberFormat
a.data.projects.main.messages.push([3,'legacy owner',null,1,'Demo'],[-1,'ok',null,1,null])
const st=createStore(a,api)
a.data.projects.main.policy={delegate:'allow',mention:'allow'}
async function run(text,props={},id='main'){
 const r=await st.request('/send',{id,text,...props})
 assert.equal(r.status,200);await st.queues.get(id)
}
;(async()=>{
 await run('private text')
 assert.equal(calls.length,1)
 await st.request('/note',{id:'main',text:'shared info'})
 await run('@B hello')
 assert(!JSON.stringify(calls[1]).includes('private text'))
 assert(JSON.stringify(calls[1]).includes('shared info'))
 await run('@everyone hello')
 assert.equal(calls.length,5)
 await run('start',{team:true});assert.equal(calls.length,9)
 await run('互查');assert.equal(calls.length,12)
 let r=await st.request('/create',{id:'main',text:'Second'})
 await run('@B hi',{},r.data.id)
 assert(!JSON.stringify(calls.at(-1)).includes('shared info'))
 assert.equal((await st.request('/projects/'+r.data.id)).data.messages.length,4)
 for(const action of ['save','pin']){
  assert.equal((await st.request('/organize',{id:r.data.id,index:0,action})).status,200)
 }
 assert((await st.request('/workspace',{kind:'saved'})).data.some(x=>x.id===r.data.id&&x.i===0))
 assert.equal((await st.request('/projects/'+r.data.id)).data.pin,0)
 const change=action=>st.request('/organize',{id:r.data.id,action})
 assert.equal((await st.request('/delete',{id:r.data.id,text:'Second',count:4})).status,403)
 for(const action of ['archive','restore','trash','restore','trash']){
  assert.equal((await change(action)).status,200)
  assert.equal(a.data.projects[r.data.id].state,action==='restore'?'':action)
  assert.equal(a.data.projects[r.data.id].messages.length,4)
 }
 assert(!(await st.request('/workspace',{kind:'saved'})).data.some(x=>x.id===r.data.id))
 assert.equal((await st.request('/delete',{id:r.data.id,text:'Second',count:3})).status,423)
 assert.equal((await st.request('/delete',{id:r.data.id,text:'Second',count:4})).status,200)
 assert.equal(a.data.projects.main.messages[0][0],'owner')
 for(let i=3;i<7;i++)st.slots.push({name:'AI'+i,uuid:String(i),type:'api',avatar:7})
 calls.length=0
 await run('@AI3 hello')
 assert.equal(calls.length,1)
 const log=a.data.projects.main.messages
 assert.equal(log.at(-2)[0],3);assert.equal(log.at(-2)[5],7);assert.equal(log.at(-4)[0],'owner')
 await run('@everyone hi')
 assert.equal(calls.length,8)
 st.slots[1]=null
 await run('@所有人 hi')
 assert.equal(calls.length,14)
 await run('team',{team:true})
 assert.equal(calls.length,21)
 await run('互查')
 assert.equal(calls.length,27)
 assert.equal(log.at(-1)[1],'本轮讨论结束')
 const png=Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+aA3sAAAAASUVORK5CYII=','base64')
 const imageData='data:image/png;base64,'+png.toString('base64')
 const documents=[
  {name:'guide.docx',data:'data:application/zip;base64,'+makeZip({'[Content_Types].xml':'<Types/>','word/document.xml':'<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:p><w:r><w:t>Hello &amp; document</w:t></w:r></w:p></w:document>'}).toString('base64')},
  {name:'table.xlsx',data:'data:application/zip;base64,'+makeZip({'[Content_Types].xml':'<Types/>','xl/workbook.xml':'<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"/>','xl/sharedStrings.xml':'<sst xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><si><t>Sales</t></si></sst>','xl/worksheets/sheet1.xml':'<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><sheetData><row><c r="A1" t="s"><v>0</v></c><c r="B1" t="inlineStr"><is><t>42</t></is></c></row></sheetData></worksheet>'}).toString('base64')},
  {name:'slides.pptx',data:'data:application/zip;base64,'+makeZip({'[Content_Types].xml':'<Types/>','ppt/presentation.xml':'<presentation/>','ppt/slides/slide1.xml':'<p:sld xmlns:p="http://schemas.openxmlformats.org/presentationml/2006/main" xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main"><a:p><a:r><a:t>Slide text</a:t></a:r></a:p></p:sld>'}).toString('base64')}
 ]
 const normalized=await normalizeAttachments([...documents,{name:'report.pdf',data:'data:application/pdf;base64,'+makePdf('PDF attachment test').toString('base64')}])
 assert(normalized[0].text.includes('Hello & document'))
 assert(normalized[1].text.includes('A1: Sales')&&normalized[1].text.includes('B1: 42'))
 assert(normalized[2].text.includes('Slide text'))
 assert(normalized[3].text.includes('PDF attachment test'))
 const dtd='<!DOCTYPE root [<!ENTITY value "unsafe">]><w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:p><w:r><w:t>&value;</w:t></w:r></w:p></w:document>'
 await assert.rejects(()=>normalizeAttachments([{name:'dtd.docx',data:'data:application/zip;base64,'+makeZip({'[Content_Types].xml':'<Types/>','word/document.xml':dtd}).toString('base64')}]))
 await assert.rejects(()=>normalizeAttachments([{name:'bad.exe',data:'data:application/octet-stream;base64,AQ=='}]))
 await assert.rejects(()=>normalizeAttachments(Array.from({length:6},()=>({name:'x.txt',data:'data:text/plain;base64,eA=='}))),error=>error.status===413)
 await assert.rejects(()=>normalizeAttachments([{name:'large.txt',data:'data:text/plain;base64,'+'A'.repeat(14000000)}]),error=>error.status===413)
 const attachmentSpace=vault.open(base,'AttachDemo','attachTest79',true)
 attachmentSpace.data.slots=[{name:'Vision',uuid:'1',type:'api',key:'key',model:'vision',base:'https://example.com/v1'},{name:'Codex',uuid:'2',type:'chatgpt'}]
 const sent={api:[],codex:[],paths:[]}
 const attachmentStore=createStore(attachmentSpace,{info:async()=>({}),chat:async(slot,messages)=>{sent.api.push(messages);return 'vision reply'},invoke:async(dir,cwd,id,prompt,images)=>{sent.codex.push(prompt);sent.paths.push(...images);assert.equal(fs.readFileSync(images[0]).toString('base64'),png.toString('base64'));return {sid:'codex-session',answer:'codex reply'}}})
 const imageAndDoc=[{name:'proof.png',data:imageData},documents[0]]
 let result=await attachmentStore.request('/send',{id:'main',text:'@Vision describe this',attachments:imageAndDoc})
 assert.equal(result.status,200);await attachmentStore.queues.get('main')
 const request=sent.api[0].at(-1)
 assert(Array.isArray(request.content)&&request.content.some(part=>part.type==='image_url'&&part.image_url.url.startsWith('data:image/png;base64,')))
 assert(request.content[0].text.includes('Hello & document'))
 assert.equal(attachmentSpace.data.projects.main.messages[0][7][0].name,'proof.png')
 result=await attachmentStore.request('/send',{id:'main',text:'',attachments:[documents[0]]})
 assert.equal(result.status,200);await attachmentStore.queues.get('main')
 assert(sent.api[1].at(-1).content.includes('请查看附件并说明内容。'))
 result=await attachmentStore.request('/send',{id:'main',text:'@Codex inspect',attachments:[{name:'proof.png',data:imageData}]})
 assert.equal(result.status,200);await attachmentStore.queues.get('main')
 assert.equal(sent.codex.length,1);assert.equal(sent.paths.length,1);assert(!fs.existsSync(sent.paths[0]))
 const beforeInvalid=attachmentSpace.data.projects.main.messages.length
 result=await attachmentStore.request('/send',{id:'main',text:'bad file',attachments:[{name:'malware.exe',data:'data:application/octet-stream;base64,AQ=='}]})
 assert.equal(result.status,422);assert.equal(attachmentSpace.data.projects.main.messages.length,beforeInvalid)
 assert(!fs.readFileSync(path.join(attachmentSpace.dir,'space.dat')).includes(Buffer.from(png.toString('base64'))))
 attachmentSpace.lock()
 a.lock()
 assert.throws(()=>vault.open(base,'Demo','wrong1234',false))
 const b=vault.open(base,'Demo','demoTest79',false)
 assert.equal(b.data.projects.main.notes[0].text,'shared info')
 assert(!fs.readFileSync(path.join(a.dir,'space.dat')).includes('hidden-key'))
 assert.equal(vault.open(base,'Demo2','demoTest79',true).data.projects.main.messages.length,0)
 fs.rmSync(base,{recursive:true,force:true})
 console.log('PASS')
})()
