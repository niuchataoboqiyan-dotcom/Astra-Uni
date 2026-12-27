const {JSDOM}=require('jsdom'),fs=require('fs'),assert=require('node:assert/strict')
const data={slots:['Red','Green','Blue'].map((name,i)=>({name,uuid:String(i),type:'api',model:'m'})),projects:{main:{name:'Demo',messages:[]}},drafts:{},user:'Demo',trail:false}
const dir=fs.mkdtempSync(require('path').join(require('os').tmpdir(),'astra-dom-'))
const store=require('../app/core.cjs').createStore({data,dir,save(){}},{chat:async s=>s.name==='Red'?'@Green hello':'OK'})
const w=new JSDOM(fs.readFileSync('app/index.html','utf8').replace(/<style[^>]*>[\s\S]*?<\/style>/g,''),{runScripts:'outside-only',pretendToBeVisual:true}).window
w.matchMedia=()=>({matches:true,addEventListener(){}})
w.HTMLCanvasElement.prototype.getContext=()=>({setTransform(){},clearRect(){}})
w.HTMLDialogElement.prototype.showModal=function(){this.open=true}
w.HTMLDialogElement.prototype.close=function(){this.open=false}
w.astra={locale:{lang:process.argv[2]||'zh-CN',dictionary:require('../app/en.json')},windows:true,call:async(m,p)=>{if(m==='desktopState')return {supported:false};if(m==='resumeUI')return store.describe();if(m==='request')return store.request(p.route,p.obj);if(m==='editAgent'){store.lib.edit(p);return store.describe()}throw Error(m)}}
const $=id=>w.document.getElementById(id),wait=()=>new Promise(r=>setTimeout(r,35))
w.applyMotion=()=>{}
w.baked=Array(4).fill('icon.png')
w.HTMLElement.prototype.scrollIntoView=()=>{}
w.eval(['vendor/marked.min','vendor/purify.min','preferences','workspace','studio'].map(n=>fs.readFileSync('app/'+n+'.js','utf8')).join('\n;')+'\n;'+fs.readFileSync('app/ui.js','utf8')+'\n;window.St=Studio')
;(async()=>{
await wait()
assert.equal($('title').textContent,'Demo')
$('studio').click()
assert($('panel').open)
const c=$('panel').querySelectorAll('input[type=checkbox]')
assert.equal(c.length,7)
c[2].checked=false
$('panel').querySelector('.strong').click();await wait()
assert.deepEqual([...data.projects.main.policy.members],['0','1'])
assert(!$('quick').textContent.includes('Blue'))
$('box').value='test';$('send').click();await wait()
assert($('pulse').textContent.includes('Green'))
$('pulse').querySelector('.strong').click();await wait()
assert(data.projects.main.messages.some(m=>m[1]==='OK'))
w.St.agent()
$('panel').querySelector('input').value='Purple'
$('panel').querySelector('.strong').click();await wait()
assert.equal(data.slots[3].name,'Purple')
assert.equal(data.slots[3].accountId,'0')
let created
w.St.project('Second',id=>created=id)
const checks=$('panel').querySelectorAll('input[type=checkbox]')
checks[0].checked=false
$('panel').querySelector('.strong').click();await wait()
assert.equal(data.projects[created].name,'Second')
assert.equal(data.projects[created].policy.members.length,3)
assert(!data.projects[created].policy.members.includes('0'))
console.log('PASS UI',w.astra.locale.lang)
})().catch(e=>{console.error(e);process.exitCode=1}).finally(()=>{w.close();fs.rmSync(dir,{recursive:true,force:true})})

