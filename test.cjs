const path=require('path'),fs=require('fs'),assert=require('assert'),os=require('os')
const {createStore}=require('./app/core.cjs'),vault=require('./app/vault.cjs')
const base=fs.mkdtempSync(path.join(os.tmpdir(),'astra-test-')),a=vault.open(base,'Demo','demoTest79',true)
const calls=[]
const api={info:async()=>({}),invoke:async(d,c,id,q)=>{calls.push(q);return {sid:id||'native',answer:'answer'}},chat:async(slot,m)=>{calls.push(m);return 'api reply'}}
a.data.slots=[{name:'A',uuid:'1',type:'chatgpt'},{name:'B',uuid:'2',type:'api',key:'hidden-key'},{name:'C',uuid:'3',type:'api'}]
delete a.data.memberFormat
a.data.projects.main.messages.push([3,'legacy owner',null,1,'Demo'],[-1,'ok',null,1,null])
const st=createStore(a,api)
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
 a.lock()
 assert.throws(()=>vault.open(base,'Demo','wrong1234',false))
 const b=vault.open(base,'Demo','demoTest79',false)
 assert.equal(b.data.projects.main.notes[0].text,'shared info')
 assert(!fs.readFileSync(path.join(a.dir,'space.dat')).includes('hidden-key'))
 assert.equal(vault.open(base,'Demo2','demoTest79',true).data.projects.main.messages.length,0)
 console.log('PASS')
})()

