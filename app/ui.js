const {lang,dictionary}=window.astra.locale
const tr=text=>lang==='en'?(dictionary[text]??text):text
const call=async(...args)=>{
 const result=await window.astra.call(...args)
 if(result?.error)result.error=tr(result.error).replace(/^API 返回 (\d+)(?:，.*)?$/,lang==='en'?'API returned $1. Check provider/model compatibility and usage limits.':result.error)
 return result
}
function translateNote(value){
 for(const [zh,en] of Object.entries(dictionary)){
 if(value===zh||value===en)return tr(zh)
 }
 return value
}
document.documentElement.lang=lang
const walker=document.createTreeWalker(document.body,NodeFilter.SHOW_TEXT)
while(walker.nextNode()){
 const node=walker.currentNode
 const t=node.data.trim()
 if(t&&dictionary[t])node.data=node.data.replace(t,tr(t))
}
for(const el of document.querySelectorAll('[title],[aria-label],[placeholder]')){
 for(const key of ['title','aria-label','placeholder'])if(el.hasAttribute(key))el.setAttribute(key,tr(el.getAttribute(key)))
}
let activeProject
for(const el of document.querySelectorAll('.locale')){
 el.textContent=lang==='en'?'◎  简体中文':'◎  English'
 el.onclick=async()=>{
 const r=await call('language',{lang:lang==='en'?'zh-CN':'en',id:activeProject})
 if(r.error)alert(r.error);else location.reload()
 }
}
const $=id=>document.getElementById(id)
$('device').hidden=!window.astra.windows
$('device').textContent=lang==='en'?'Open Windows workspace':'打开本机工作区'
$('device').onclick=async()=>{const r=await call('device');if(r.error){$('authErr').textContent=r.error;return}location.reload()}
let creating=true,setupIndex=0,profile,provider='chatgpt',locked=false
function toggleAuth(){
 $('welcome').textContent=creating?tr('创建本机账号'):tr('欢迎回来')
 $('lead').textContent=creating?tr('在这台电脑上单独保存你的项目和对话。'):tr('输入本机账号和密码，继续你的项目。')
 $('repeat').hidden=!creating
 $('pass').autocomplete=creating?'new-password':'current-password'
 $('pass2').autocomplete='new-password'
 $('enter').textContent=creating?tr('创建账号'):tr('登录')
 $('flip').textContent=creating?tr('已有本机账号？登录'):tr('首次使用？创建本机账号')
 $('authErr').textContent=''
}
$('flip').onclick=()=>{creating=!creating;toggleAuth()}
$('auth').onsubmit=async e=>{
 e.preventDefault()
 if(creating&&$('pass2').value!==$('pass').value){$('authErr').textContent=tr('两次输入的密码不一致');return}
 $('enter').disabled=true
 const r=await call('auth',{user:$('user').value,pass:$('pass').value,create:creating})
 $('enter').disabled=false
 if(r.error){$('authErr').textContent=r.error;return}
 $('auth').reset();$('gate').hidden=true;document.body.classList.remove('locked')
 profile=r;boot(r)
 if(!r.slots.some(Boolean))settings()
}
$('signout').onclick=async()=>{const r=await call('logout');if(r.error)alert(r.error);else location.reload()}
function choose(type){
 provider=type
 $('gpt').classList.toggle('pick',type==='chatgpt');$('api').classList.toggle('pick',type==='api')
 $('apiFields').hidden=type!=='api';$('gptTip').hidden=type==='api'
 $('bind').textContent=type==='api'?tr('测试并保存'):tr('在浏览器登录 ChatGPT')
}
$('gpt').onclick=()=>{choose('chatgpt')};$('api').onclick=()=>choose('api')
const colors=['#0c7583','#aa501f','#6746b8','#986000','#275ca3','#ae3c69','#357747','#874695','#974f21']
const faces=[0,1,2,4,5,6,7,8]
function paint(el,n){
 const face=n??0
 el.style.setProperty('--c',colors[face])
 const img=document.createElement('img')
 img.src=window.baked[1+face%3]
 img.alt=''
 img.className='portrait'
 img.style.filter='hue-rotate('+Math.floor(face/3)*80+'deg)'
 el.prepend(img)
}
let addAgain=false,picked=0,restart=false,cancelled=false
function pickFace(id){
 picked=id
 Array.from($('faces').children).forEach((btn,j)=>btn.setAttribute('aria-pressed',String(faces[j]===id)))
}
faces.forEach((n,j)=>{
 const btn=nodeTop('button',$('faces'));btn.type='button'
 btn.title=tr('头像')+' '+(j+1);btn.setAttribute('aria-label',btn.title)
 paint(btn,n);btn.onclick=()=>pickFace(n)
})
function roster(){
 $('roster').replaceChildren()
 $('reuse').hidden=!profile.accounts.length
 $('reuse').onclick=()=>Studio.agent()

 profile.slots.forEach((s,index)=>{
 if(!s)return
 const line=nodeTop('div',$('roster'));paint(line,s.avatar)
 const name=nodeTop('span',line,s.name)
 nodeTop('small',name,(s.type==='api'?s.model:'ChatGPT'))
 const edit=nodeTop('button',line,tr('编辑'))
 edit.onclick=()=>Studio.agent(index)
 const btn=nodeTop('button',line,tr('移除'))
 btn.onclick=async()=>{
 if(locked||!confirm(tr('移除')+' '+s.name+'? '+tr('保留账号和聊天记录')))return
 locked=true;const r=await call('unlink',{i:index});locked=false
 if(r.error){$('linkErr').textContent=r.error;return}
 profile=r;updateTeam();settings()
 }
 })
}
function settings(added=''){
 setupIndex=profile.slots.length
 $('linkErr').classList.toggle('success',!!added)
 $('linkErr').textContent=added?'✓ '+added+tr(' 已连接。'):''
 $('link').reset();$('waiting').hidden=true;$('connections').hidden=false
 $('memberHeading').textContent=tr(added?'已连接的成员':'添加成员')
 $('link').hidden=!!added
 $('moreMember').textContent=added?tr('＋ 添加新成员'):tr('连接并继续添加')
 $('privacy').open=false
 roster()
 const defaults=[tr('星澜'),tr('琥珀'),tr('夜羽'),'Vega','Iris','Echo','Orion','Lyra']
 let index=0
 while(profile.slots.some(s=>s?.name.toLowerCase()===(defaults[index]||'AI-'+(index+1)).toLowerCase()))index++
 $('alias').value=defaults[index]||'AI-'+(index+1)
 pickFace(faces.find(n=>!profile.slots.some(s=>s?.avatar===n))??faces[index%faces.length])
 $('vendor').onchange();choose('chatgpt')
 if(!$('settings').open)$('settings').showModal()
 $('settings').scrollTop=0
 $('roster').scrollTop=$('roster').scrollHeight
}
$('moreMember').onclick=()=>{
 if($('link').hidden)settings()
 else{addAgain=true;$('link').requestSubmit();addAgain=false}
}
function nodeTop(tag,parent,text=''){const el=document.createElement(tag);el.textContent=text;parent.append(el);return el}
$('prefs').onclick=()=>settings()
$('done').onclick=()=>{if(!locked){$('secret').value='';$('settings').close()}}
$('settings').oncancel=e=>{if(locked)e.preventDefault();else $('secret').value=''}
$('cancelLogin').onclick=()=>{cancelled=true;restart=false;call('cancel')}
$('retryLogin').onclick=()=>{restart=true;call('cancel')}
$('link').onsubmit=async e=>{
 e.preventDefault()
 if(locked)return
 const again=addAgain;const p={avatar:picked,i:setupIndex,type:provider,name:$('alias').value}
 if(provider==='api'){
 Object.assign(p,{model:$('model').value,base:$('base').value,key:$('secret').value})
 if(!p.base.startsWith('https://')){$('linkErr').textContent=tr('请填写完整的 HTTPS 基础地址。');return}
 }
 locked=true;$('secret').value='';cancelled=false
 $('link').hidden=true;$('connections').hidden=true;$('waiting').hidden=false
 $('done').hidden=true;$('privacy').hidden=true
 $('linkErr').textContent='';$('linkErr').classList.remove('success')
 $('memberHeading').textContent=provider==='api'?'API Key':'ChatGPT'
 $('waitIcon').replaceChildren();paint($('waitIcon'),picked)
 $('waitName').textContent=tr(provider==='api'?'正在测试 ':'正在连接 ')+p.name+'…'
 $('waitTip').textContent=tr(provider==='api'?'正在验证服务商和模型。':'请在浏览器中登录 ChatGPT 并同意授权。完成后回到这里即可。')
 $('retryLogin').hidden=$('cancelLogin').hidden=provider==='api'
 let r
 do{restart=false;r=await call('connect',p)}while(restart&&r.error)
 locked=false;$('waiting').hidden=true;$('connections').hidden=false
 $('done').hidden=false;$('privacy').hidden=false
 if(r.error){
 $('memberHeading').textContent=tr('添加成员');$('link').hidden=false
 $('linkErr').textContent=cancelled?tr('你已取消登录。'):r.error;return
 }
 profile=r;updateTeam();settings(again?'':p.name);if(again){$('linkErr').classList.add('success');$('linkErr').textContent='✓ '+p.name+tr(' 已连接。')}
}
function edit(title,text,shared=false){
 return new Promise(resolve=>{
 $('question').textContent=title
 const v=$('value'),m=$('modal')
 v.value=text;v.rows=shared?9:2;v.maxLength=shared?2000:50;v.required=!shared
 m.returnValue='cancel';m.onclose=()=>resolve(m.returnValue==='ok'?v.value.trim():null)
 m.showModal();v.focus();v.select()
 })
}
async function fetchLocal(route,options){
 const r=await call('request',{route,obj:options?.body?JSON.parse(options.body):{}})
 return {status:r.status,ok:r.status===200,error:r.error,json:async()=>r.data}
}
$('vendor').onchange=()=>{
 $('base').value=$('vendor').value;$('urlField').hidden=!!$('vendor').value
 $('secret').value='';$('model').value='';$('models').replaceChildren()
}
$('modelsBtn').onclick=async()=>{
 const b=$('modelsBtn');b.disabled=true
 const r=await call('models',{base:$('base').value,key:$('secret').value})
 b.disabled=false
 if(r.error){$('linkErr').textContent=r.error;return}
 $('models').replaceChildren()
 for(const id of r.models)nodeTop('option',$('models')).value=id
 $('model').value=r.models.find(id=>/^(deepseek-chat|deepseek-v4-flash|gpt-4o-mini|gemini-.*flash)$/.test(id))||(r.models.length===1?r.models[0]:'');$('model').focus()
 $('linkErr').textContent=tr('已获取模型列表，请选择支持对话的模型。')
}
let updateTeam
function boot(info){
Preferences.init(info.preferences)
const localStorage={removeItem(key){delete this[key]}}
let needsNotes=true,notes=[],needsDraft=true
function view(book){
 $('book').hidden=!book; $('feed').hidden=book;document.querySelector('footer').hidden=book
 $('shared').classList.toggle('current',book);$('conversation').classList.toggle('current',!book)
 if(!book)resize()
}
$('conversation').onclick=()=>view(false)
$('shared').onclick=()=>view(true)
async function mutateNote(old,body='',source=tr('手动添加')){
 const id=pid,project=$('title').textContent
 const text=await edit(project+' · '+(old?tr('编辑共识'):tr('添加项目共识')),body,true)
 if(!text)return
 if(text.length>2000)return alert(tr('请精简到 2000 个字以内。'))
 await noteAction(id,{text,source,entry:old?.id})
}
async function noteAction(id,change){
 const r=await fetchLocal('/note',{body:JSON.stringify({id,...change})})
 if(!r.ok)return alert(tr('共识总长度最多 6000 字，请精简后保存。'))
 if(id===pid)await refresh()
}
$('addNote').onclick=()=>mutateNote(null)
function renderNotes(arr){
 notes=arr
 $('scope').textContent='✦　'+$('title').textContent
 $('shared').textContent=tr('项目共识')+(arr.length?' · '+arr.length:'')
 $('entries').replaceChildren()
 if(!arr.length)node('p',$('entries'),tr('还没有共识。可以手动添加，也可以在聊天中点「加入项目共识」。'))
 for(const n of arr){
 const article=node('article',$('entries')),head=node('div',article,'','split')
 node('small',head,n.source+' · '+new Date(n.at*1000).toLocaleString(lang))
 node('button',head,tr('编辑')).onclick=()=>mutateNote(n,n.text,n.source)
 node('button',head,tr('删除')).onclick=()=>{if(confirm(tr('从当前项目共识移除这条结论？')))noteAction(pid,{remove:n.id})}
 node('div',article,n.text)
 }
}
const feed=$('feed'),box=$('box'),names=info.names.slice()
function avatar(el,i,face){paint(el,face??profile.slots[i]?.avatar??0)}
let count=0,busy=false
function node(tag,parent,txt='',cls=''){const n=document.createElement(tag);n.className=cls;n.textContent=txt;parent.append(n);return n}
function needsQuote(data,ref,index){
 if(!Number.isInteger(ref)||ref<0||ref>=index||data[ref][0]!=='owner')return false
 // Status entries do not break a run of owner messages.
 for(const step of [-1,1]){
  let n=ref+step
  while(n>=0&&n<index&&data[n][0]===-1)n+=step
  if(n>=0&&n<index&&data[n][0]==='owner')return true
 }
 return false
}
function render(data){
if(count===data.length)return
const end=!count||feed.scrollHeight-feed.scrollTop-feed.clientHeight<100
for(let k=count;k<data.length;k++){
const [i,b,r,t,author,face,,attachments]=data[k]
if(t&&(!k||new Date(t*1000).toDateString()!==new Date(data[k-1][3]*1000).toDateString()))node('div',feed,new Date(t*1000).toLocaleDateString(lang)+'　'+new Date(t*1000).toLocaleTimeString(lang,{hour:'2-digit',minute:'2-digit',hour12:false}),'day')
if(i<0){node('div',feed,translateNote(b),'note');continue}
const row=node('div',feed,'',i==='owner'?'mine own':'msg');row.id='m'+k;row.style.setProperty('--c',colors[face??0])
if(i==='owner')node('i',row,Array.from(author||profile.user)[0].toUpperCase(),'person');else {const av=node('span',row,'','av');avatar(av,i,face)}const wrap=node('div',row,'','wrap'),label=node('label',wrap,author||names[i])
node('time',label,t?new Date(t*1000).toLocaleTimeString(lang,{hour:'2-digit',minute:'2-digit',hour12:false}):tr('历史记录'))
label.className='author';label.querySelector('time').className='time';const bubble=node('article',wrap)
if(Number.isInteger(r)&&r>=0&&r<k&&data[r]){const q=node('blockquote',bubble,(data[r][4]||names[data[r][0]])+'  ·  '+data[r][1]);q.classList.toggle('optionalQuote',!needsQuote(data,r,k));q.onclick=()=>{const m=$('m'+r);m.scrollIntoView({behavior:'smooth',block:'center'});m.classList.add('flash');setTimeout(()=>m.classList.remove('flash'),1600)}}
Workspace.markdown(bubble,b)
renderMessageAttachments(bubble,attachments)
const saveNote=node('button',wrap,tr('＋ 加入项目共识'),'remember')
Workspace.actions(wrap,k,data)
saveNote.onclick=async()=>{
 const chosen=window.getSelection()
 const text=chosen&&bubble.contains(chosen.anchorNode)&&bubble.contains(chosen.focusNode)?chosen.toString().trim():''
 await mutateNote(null,text||b,author||names[i])
}

}
const first=!count;count=data.length;if(end&&(first||Preferences.value.scroll))feed.scrollTop=feed.scrollHeight;if(first){
 const last=feed.lastElementChild
 const settle=()=>{if(last&&last===feed.lastElementChild&&!feed.hidden)feed.scrollTop=feed.scrollHeight}
 requestAnimationFrame(settle)
 const timer=setTimeout(settle,350)
 feed.addEventListener('wheel',()=>clearTimeout(timer),{once:true,passive:true})
}
}
let currentPolicy=null,policyKey='',pid=info.pid||'main',seq=0,rec=null,signature=''
const mobile=()=>innerWidth<=960,err=$('err'),mic=$('mic')
document.body.classList.toggle('hide',mobile()||Preferences.value.collapsed)
$('toggle').onclick=()=>document.body.classList.toggle('hide')
document.querySelector('main').addEventListener('click',e=>{if(mobile()&&!e.target.closest('#toggle'))document.body.classList.add('hide')})
function resize(){box.style.height='auto';box.style.height=box.scrollHeight+'px'}
box.oninput=()=>{call('request',{route:'/draft',obj:{id:pid,text:box.value}});localStorage['draft:'+pid]=box.value;resize();suggest()}
function select(id){
 if(id!==pid){pendingAttachments=[];renderPendingAttachments()}
 activeProject=id;policyKey='';$('pulse').hidden=true
 needsNotes=true;view(false);notes=[];$('entries').replaceChildren();$('shared').textContent=tr("项目共识");
 $('mode').value='chat'
 closeList()
 if(rec){const r=rec;finish();r.abort()}
 needsDraft=true;localStorage.project=pid=id;signature='';count=0;if(feed.contains($('sky')))document.querySelector('aside h1').after($('sky'));feed.replaceChildren();err.textContent=''
 box.value=localStorage['draft:'+pid]||'';resize()
 if(mobile())document.body.classList.add('hide')
 refresh()
}
async function refresh(){
 const n=++seq
 try{
 const res=await fetchLocal('/projects/'+encodeURIComponent(pid));if(!res.ok)throw Error()
 const d=await res.json();if(n!==seq)return
 if(d.id!==pid)return select(d.id)
 if(policyKey!==JSON.stringify(d.policy)){currentPolicy=d.policy;policyKey=JSON.stringify(d.policy);updateTeam()}
 Studio.pulse(d)

 if(needsDraft){if(!box.value)box.value=d.draft||'';needsDraft=false;resize()}
 const order=Preferences.value.order
 if(order==='recent')d.projects.sort((a,b)=>b[3]-a[3])
 if(order==='name')d.projects.sort((a,b)=>a[1].localeCompare(b[1],lang,{numeric:true,sensitivity:'base'}))
 const key=JSON.stringify(d.projects)
 if(key!==signature){
 signature=key;$('projects').replaceChildren()
 const groups=new Map()
 for(const [id,name,len,,group] of d.projects){
 const parent=group?(groups.get(group)||(()=>{const block=node('div',$('projects'),'','folderGroup');node('strong',block,group);groups.set(group,block);return block})()):$('projects')
 const row=node('div',parent,'',id===pid?'project active':'project')
 const btn=node('button',row,name,id===pid?'active':len>Number(localStorage['seen:'+id]||0)?'unread':'')
 const more=node('button',row,'⋯','more')
 more.title=name+tr(' 的项目操作')
 more.onclick=e=>{e.stopPropagation();const r=more.getBoundingClientRect();action={id,name,len};menu.hidden=false;menu.style.left=Math.max(5,r.right-144)+'px';menu.style.top=(r.bottom+110<innerHeight?r.bottom:r.top-105)+'px'}
 const text=node('span',document.createDocumentFragment(),name);btn.replaceChildren(text);btn.insertAdjacentHTML('afterbegin',["<svg viewBox=\"0 0 24 24\"><path d=\"M3 17V6q0-2 2-2h14q2 0 2 2v10q0 2-2 2H9l-6 4z\" style=\"stroke-width:1.65\"></path></svg>", "<svg viewBox=\"0 0 24 24\"><path d=\"M2 6q0-2 2-2h5l3 3h8q2 0 2 2v9q0 2-2 2H4q-2 0-2-2z\" style=\"stroke-width:1.65\"></path></svg>"][id===pid?0:1]);btn.dataset.project=id;btn.title=name;btn.onclick=()=>select(id)
 if(id===pid){$('title').textContent=document.title=name;$('scope').textContent='✦　'+name;localStorage['seen:'+id]=len}
 }}
 if(needsNotes||JSON.stringify(notes)!==JSON.stringify(d.notes)){renderNotes(d.notes);needsNotes=false}
 render(d.messages);Workspace.update(d)
 $('state').textContent=d.live?(d.live.pending.length?tr('待确认'):d.live.paused?tr('已暂停'):tr('讨论中')):tr('已连接')
 const projectButton=$('projects').querySelector('.project.active>button')
 if(projectButton)projectButton.title=d.live?$('state').textContent:$('title').textContent
 for(const row of $('projects').querySelectorAll('.project')){
 const btn=row.firstElementChild
 const flag=d.activity?.[btn.dataset.project]
 btn.dataset.activity=flag?tr(flag):''
 }
 }catch{if(n===seq)$('state').textContent=tr('连接中断')}
}
async function post(action,id,text,count,attachments){
 const request={group:$('mode').value==='group',id,text,count,team:$('mode').value==='team',check:$('mode').value==='check'}
 if(attachments)request.attachments=attachments
 const res=await fetchLocal('/'+action,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(request)})
 if(!res.ok)throw Error(res.error|| (res.status===412?tr('请先连接一位 AI'):res.status===423?tr('项目仍在处理任务或记录已更新，请稍后重试'):res.status===409?tr('已有同名项目'):res.status===413?tr('附件过大：每个文件最多 10 MiB，单条消息最多 20 MiB'):tr('操作未确认，请检查连接或输入长度')))
 return (await res.json()).id
}
const menu=$('actions')
let action
$('collapse').onclick=()=>document.body.classList.add('hide')
document.addEventListener('click',()=>menu.hidden=true)
document.addEventListener('keydown',e=>{if(e.key==='Escape')menu.hidden=true})
document.querySelector('aside').onscroll=()=>menu.hidden=true
window.onresize=()=>menu.hidden=true
$('create').title=lang==='en'?'Shift + click to name and configure':'按住 Shift 点击可先命名并配置成员'
for(const a of ['create','rename','remove'])$(a).onclick=async event=>{
 menu.hidden=true
 const {id,name,len}=a==='create'?{id:pid,name:''}:action
 try{
 if(a==='remove'){
 if(!confirm(lang==='en'?'Move project to trash?':'将项目移至回收站？可在项目管理中恢复。'))return
 const result=await call('request',{route:'/organize',obj:{id,action:'trash'}})
 if(result.status!==200)return alert(lang==='en'?'Finish pending tasks first.':'请先结束任务和待跟进事项。')
 if(pid===id)select(result.data.id);else refresh()
 return
 }
 if(a==='create'&&!event.shiftKey&&!Preferences.value.setup){
  const button=$('create')
  button.disabled=true
  try{
   const names=new Set(Array.from($('projects').querySelectorAll('.project'),row=>row.firstElementChild.title))
   const base=lang==='en'?'New project':'新项目'
   let title=base
   for(let n=2;names.has(title);n++)title=base+' '+n
   const next=await post('create',id,title)
   if(!$('filter').hidden)$('search').click()
   select(next)
   box.focus()
  }finally{button.disabled=false}
  return
 }
 const text=await edit(a==='create'?tr('新项目名称'):tr('修改项目名称'),name)
 if(!text||text===name)return
 if(text.length>50)return alert(tr('项目名称最多 50 个字'))
 if(a==='create'&&profile.slots.some(Boolean))return Studio.project(text,select)
 const result=await post(a,id,text)
 if(a==='create')select(result);else refresh()
 }catch(e){alert(e.message)}
}
const list=$('mentions'),members=[]
let choices=[],cursor=0,atStart=0
function closeList(){list.hidden=true;choices=[];box.setAttribute('aria-expanded','false')}
function place(name,start,end){
 if(rec)return
 box.setRangeText('@'+name+' ',start,end,'end')
 box.focus();box.oninput();closeList()
}
function highlight(){
 Array.from(list.children).forEach((el,i)=>{el.classList.toggle('chosen',i===cursor);el.setAttribute('aria-selected',i===cursor)})
 list.children[cursor]?.scrollIntoView({block:'nearest'})
}
function suggest(){
 closeList()
 if(rec||box.selectionStart!==box.selectionEnd)return
 const end=box.selectionStart,m=box.value.slice(0,end).match(/(?<![a-zA-Z0-9_.])[@＠]([\p{L}\p{N}_-]*)$/u)
 if(!m)return
 choices=members.filter(n=>n.toLowerCase().startsWith(m[1].toLowerCase()))
 if(!choices.length||choices.some(n=>n.toLowerCase()===m[1].toLowerCase()))return closeList()
 atStart=end-m[0].length;cursor=0;list.replaceChildren()
 for(const name of choices){
 const btn=node('button',list,'@'+name)
 btn.setAttribute('role','option');btn.onmousedown=e=>e.preventDefault()
 btn.onclick=()=>place(name,atStart,end)
 }
 list.hidden=false;box.setAttribute('aria-expanded','true');highlight()
}
box.setAttribute('aria-controls','mentions');box.setAttribute('aria-autocomplete','list')
box.onclick=suggest
document.addEventListener('pointerdown',e=>{if(e.target!==box&&!list.contains(e.target))closeList()})
$('quick').onclick=e=>{
 const btn=e.target.closest('button')
 if(btn){if(!list.hidden)place(btn.textContent.slice(1),atStart,box.selectionStart);else place(btn.textContent.slice(1),0,0)}
}
function finish(){rec=null;mic.classList.remove('on');mic.title=tr('中文听写');box.readOnly=false;$('send').disabled=false;box.focus()}
mic.onclick=()=>{box.focus();err.textContent=window.astra.mac?tr('请按 macOS 的听写快捷键，默认可尝试连按两次 Fn。文字确认后再发送。'):tr('按 Win + H 开始 Windows 听写，确认文字后再发送。')}
let pendingAttachments=[],readingFiles=false,sending=false
function renderMessageAttachments(container,files){
 if(!Array.isArray(files)||!files.length)return
 const group=node('div',container,'','message-attachments')
 for(const file of files){
  if(file?.type==='image'&&['image/png','image/jpeg','image/webp'].includes(file.mime)&&typeof file.data==='string'){
   const img=node('img',group);img.alt=file.name||tr('图片附件');img.loading='lazy';img.decoding='async';img.src='data:'+file.mime+';base64,'+file.data
  }else if(file?.type==='document'&&typeof file.name==='string'){
   const card=node('div',group,'','attachment-file');node('span',card,'▤ '+file.name);node('small',card,Math.max(1,Math.ceil((file.size||0)/1024))+' KB')
  }
 }
}
function renderPendingAttachments(){
 const list=$('attachment-list');list.replaceChildren();list.hidden=!pendingAttachments.length
 pendingAttachments.forEach((file,index)=>{
  const chip=node('div',list,'','attachment-chip')
  if(/^data:image\/(?:png|jpeg|webp);base64,/.test(file.data)){const img=node('img',chip);img.src=file.data;img.alt=''}
  const name=node('span',chip,file.name)
  name.title=file.name
  const remove=node('button',chip,'×','attachment-remove');remove.type='button';remove.title=tr('移除附件');remove.setAttribute('aria-label',remove.title)
  remove.onclick=()=>{pendingAttachments.splice(index,1);renderPendingAttachments()}
 })
}
async function addFiles(source){
 if(readingFiles||sending)return
 const projectAtPick=pid,files=Array.from(source||[])
 if(!files.length)return
 const size=files.reduce((sum,file)=>sum+file.size,0)+pendingAttachments.reduce((sum,file)=>sum+file.size,0)
 if(files.length+pendingAttachments.length>5){err.textContent=tr('每条消息最多添加 5 个附件');return}
 if(files.some(file=>file.size>10*1024*1024)||size>20*1024*1024){err.textContent=tr('附件过大：每个文件最多 10 MiB，单条消息最多 20 MiB');return}
 readingFiles=true;$('attach').disabled=true;$('file-input').disabled=true;$('send').disabled=true
 try{
  const selected=await Promise.all(files.map(file=>new Promise((resolve,reject)=>{
   const reader=new FileReader()
   reader.onerror=()=>reject(Error(tr('附件无法读取，请重新选择文件')))
   reader.onload=()=>typeof reader.result==='string'?resolve({name:file.name,size:file.size,data:reader.result}):reject(Error(tr('附件无法读取，请重新选择文件')))
   reader.readAsDataURL(file)
  })))
  if(pid!==projectAtPick)return
  pendingAttachments.push(...selected);renderPendingAttachments();err.textContent=''
 }catch(error){err.textContent=error.message}
 finally{readingFiles=false;$('attach').disabled=false;$('file-input').disabled=false;$('file-input').value='';$('send').disabled=false}
}
$('attach').onclick=()=>$('file-input').click()
$('file-input').onchange=e=>{const files=Array.from(e.target.files);e.target.value='';addFiles(files)}
box.addEventListener('paste',e=>{
 const files=Array.from(e.clipboardData?.items||[]).filter(item=>item.kind==='file').map(item=>item.getAsFile()).filter(Boolean)
 if(files.length){e.preventDefault();addFiles(files)}
})
async function send(){
 const id=pid,q=box.value.trim(),files=pendingAttachments.slice();if((!q&&!files.length)||rec||readingFiles||sending||$('send').disabled)return;if(!profile.slots.some(Boolean))return Studio.project()
 if(q.length>4000){err.textContent=tr('单条消息最多 4000 字，请分段发送');return}
 sending=true;$('send').disabled=true;$('attach').disabled=true;$('mic').disabled=true;box.readOnly=true;err.textContent=''
 try{await post('send',id,q,undefined,files);pendingAttachments=[];renderPendingAttachments();if(id===pid&&$('mode').value!=='group')$('mode').value='chat'
 if((localStorage['draft:'+id]||'').trim()===q)localStorage.removeItem('draft:'+id)
 if(id===pid){if(box.value.trim()===q)box.value='';box.oninput();feed.scrollTop=feed.scrollHeight;await refresh()}
 }catch(e){err.textContent=e.message}finally{sending=false;$('send').disabled=false;$('attach').disabled=false;$('mic').disabled=false;box.readOnly=false;box.focus()}
}
$('send').onclick=send;box.onkeydown=e=>{
 if(e.isComposing||e.keyCode===229)return
 if(!list.hidden){
 if(['ArrowDown','ArrowUp'].includes(e.key)){e.preventDefault();cursor=(cursor+(e.key==='ArrowDown'?1:-1)+choices.length)%choices.length;highlight();return}
 if(e.key==='Tab'||(e.key==='Enter'&&!e.shiftKey)){e.preventDefault();place(choices[cursor],atStart,box.selectionStart);return}
 closeList()
 }
 if(e.key==='Enter'&&!e.shiftKey&&(Preferences.value.send==='enter'||e.ctrlKey||e.metaKey)){e.preventDefault();send()}
}
async function syncQuota(force=false){
 if($('reload').disabled)return
 $('reload').disabled=true
 $('stamp').textContent=tr('同步中…')
 try{
 const res=await fetchLocal(force?'/quota/refresh':'/quota')
 if(!res.ok)throw Error()
 const {rows,at}=await res.json()
 const opened=Array.from($('limits').children,x=>x.open)
 $('limits').replaceChildren()
 rows.forEach((row,i)=>{
 if(row==='empty'||!profile.slots[i])return;const det=node('details',$('limits'));det.open=!!opened[i]
 const title=node('summary',det,'','qrow')
 const cell=node('div',title);avatar(cell,i);node('span',cell,names[i],'agent-name').title=names[i]
 const info=node('div',det,'','reset');if(row==='api'){node('span',title,'API');info.textContent=tr('额度请到服务商后台查看');return}
 for(const key of [300,10080]){
 const [left,t]=row?.[key]||[]
 const v=node('span',title,left==null?'—':left+'%')
 v.classList.toggle('missing',left==null);v.classList.toggle('low',left!=null&&left<=15)
 v.style.setProperty('--pct',(left||0)+'%')
 v.style.setProperty('--ink',left<=15?'#ff606e':colors[profile.slots[i].avatar])
 node('div',info,(key===300?tr('5 小时'):tr('每周'))+' · '+(t?new Date(t*1000).toLocaleString(lang,{month:'numeric',day:'numeric',hour:'2-digit',minute:'2-digit'})+tr(' 重置'):tr('未获取重置时间')))
 }
 if(!row)node('div',info,tr('查询失败，请检查登录'))
 })
 $('stamp').textContent=new Date(at*1000).toLocaleTimeString(lang)+tr(' 更新 · ')+(rows.some(x=>!x)?tr('部分查询失败'):tr('点击查看重置时间'))
 }catch{$('stamp').textContent=tr('同步失败，数据可能已过期')}
 finally{$('reload').disabled=false}
}
$('reload').onclick=()=>syncQuota(true)
updateTeam=()=>{
 names.splice(0,names.length,...profile.names)
 const included=i=>profile.slots[i]&&(!currentPolicy?.members||currentPolicy.members.includes(profile.slots[i].uuid))
 const linked=names.filter((_,i)=>included(i))
 members.splice(0,members.length,...linked,tr('所有人'))
 $('quick').replaceChildren()
 profile.slots.forEach((slot,i)=>{if(included(i))avatar(node('button',$('quick'),'@'+slot.name),i)})
 if(linked.length>1)node('button',$('quick'),'@'+tr('所有人'))
 const summary=$('title').nextElementSibling
 summary.textContent=linked.map((n,i)=>i?n:n+' · '+tr('主 Agent')).join('　·　');summary.title=summary.textContent
 $('prefs').textContent=profile.slots.some(Boolean)?tr('管理成员')+' · '+profile.slots.filter(Boolean).length:tr('＋　连接 AI')
 iceTrail(profile.trail);$('userName').textContent=profile.user;$('initial').textContent=Array.from(profile.user)[0]||'•';$('accountBtn').title=profile.user
 for(const opt of $('mode').options)opt.disabled=opt.value!=='chat'&&(!currentPolicy?.discover||(opt.value==='team'&&(linked.length<3||currentPolicy.delegate==='deny')))
 $('modes').hidden=!linked.length;$('mode').value='chat'
 box.placeholder=linked.length?tr('发给 ')+linked[0]+tr('，或 @ 指定成员…'):tr('先在左侧连接你的 AI…')
 $('quota').hidden=!profile.slots.some(Boolean)
 syncQuota()
}
Studio.init({get:()=>({id:pid,policy:currentPolicy,profile}),refresh,changed:r=>{profile=r;updateTeam();roster();refresh()}})
Workspace.init({pid:()=>pid,select,refresh,edit,addFiles})
updateTeam();setInterval(()=>syncQuota(),120000)
select(pid);setInterval(refresh,1000)
}

call('resumeUI').then(r=>{
 if(r?.names){profile=r;$('gate').hidden=true;document.body.classList.remove('locked');boot(r)}
 else {creating=false;toggleAuth()}
})

﻿function accountOpen(open){
 const panel=$('accountPanel')
 if(open){
  panel.hidden=false
  placeAccount()
  if(!panel.matches(':popover-open'))panel.showPopover()
  panel.scrollTop=0
 }else{
  if(panel.matches(':popover-open'))panel.hidePopover()
  panel.hidden=true
 }
 $('accountBtn').setAttribute('aria-expanded',String(open))
}
function placeAccount(){
 const r=$('accountBtn').getBoundingClientRect(),p=$('accountPanel')
 const bottom=Math.max(14,innerHeight-r.top+9)
 p.style.setProperty('--panel-bottom',bottom+'px')
 p.style.setProperty('--panel-height',Math.max(180,innerHeight-bottom-16)+'px')
 p.style.setProperty('--panel-x',Math.max(14,Math.min(r.left,innerWidth-360))+'px')
}
addEventListener('resize',()=>{if(!$('accountPanel').hidden)placeAccount()})
document.querySelector('aside').addEventListener('scroll',()=>{if(!$('accountPanel').hidden)placeAccount()})
$('accountBtn').onclick=()=>accountOpen($('accountPanel').hidden)
document.addEventListener('click',e=>{if(!$('account').contains(e.target)||e.target.closest('#profileEdit,#prefs,#signout,#studio,#localeSide'))accountOpen(false)})
document.addEventListener('focusin',e=>{if(!$('account').contains(e.target))accountOpen(false)})
document.addEventListener('keydown',e=>{
 if(e.key==='Escape'&&!$('accountPanel').hidden){accountOpen(false);$('accountBtn').focus()}
})
const guide=lang==='en'?['Chat · The first selected agent replies unless you @ others.','Group · Everyone selected gets this message and files.','Team · Three or more agents plan, work and summarize.','Review · Compare the last replies. Project rules apply.']:['日常对话 · 默认由首位项目成员回复，可 @ 指定成员。','自由群聊 · 所有入选成员都会收到本轮消息和附件。','本次协作 · 至少三人，首位分工并汇总。','全员互查 · 互查上一轮回复。以上受项目权限约束。']
for(const line of guide){const p=document.createElement('div');p.textContent=line;$('rules').append(p)}

const iceTrail=(()=>{
 const canvas=$('trail'),ctx=canvas.getContext('2d'),reduce=matchMedia('(prefers-reduced-motion: reduce)')
 let enabled=false,points=[],frame=0,expiry
 function size(){
  const d=Math.min(devicePixelRatio,2)
  canvas.width=innerWidth*d;canvas.height=innerHeight*d;ctx.setTransform(d,0,0,d,0,0)
 }
 size();addEventListener('resize',size)
 function stop(){clearTimeout(expiry);cancelAnimationFrame(frame);frame=0;points=[];ctx.clearRect(0,0,innerWidth,innerHeight)}
 function draw(){
  const now=performance.now()
  points=points.filter(p=>now-p.t<225)
  ctx.clearRect(0,0,innerWidth,innerHeight)
  ctx.lineCap='round'
  for(let i=1;i<points.length;i++){
   const a=points[i-1],b=points[i],k=Math.max(0,1-(now-b.t)/225)
   ctx.beginPath();ctx.moveTo(a.x,a.y);ctx.lineTo(b.x,b.y)
   for(const [w,color] of [[10,'#eec36238'],[4,'#c28b3480'],[1.6,'#ffe6a3']]){
    ctx.globalAlpha=k*k;ctx.lineWidth=w*k;ctx.strokeStyle=color;ctx.stroke()
   }
  }
  frame=points.length>1?requestAnimationFrame(draw):0
 }
 addEventListener('pointermove',e=>{
  if(!enabled||reduce.matches||e.pointerType!=='mouse'||e.buttons||e.target.closest('input,textarea,dialog,[contenteditable]')){if(frame||points.length)stop();return}
  const x=e.clientX,y=e.clientY,t=performance.now(),p=points.at(-1)
  if(p&&(t-p.t>85||Math.hypot(x-p.x,y-p.y)>160))points=[]
  clearTimeout(expiry);expiry=setTimeout(stop,235);points.push({x,y,t});if(points.length>36)points.shift()
  if(!frame)frame=requestAnimationFrame(draw)
 },{passive:true})
 addEventListener('blur',stop);document.addEventListener('mouseleave',stop);reduce.addEventListener('change',stop)
 return value=>{enabled=value;if(!value)stop()}
})()
$('profileEdit').onclick=()=>{
 $('profileName').value=profile.user
 $('profileBadge').textContent=Array.from(profile.user)[0]
 $('trailOn').checked=profile.trail
 $('profileError').textContent=''
 $('profileBox').showModal()
}
$('profileName').oninput=e=>$('profileBadge').textContent=Array.from(e.target.value.trim())[0]||'✦'
$('profileCancel').onclick=()=>$('profileBox').close()
$('profileForm').onsubmit=async e=>{
 e.preventDefault()
 const r=await call('appearance',{displayName:$('profileName').value,trail:$('trailOn').checked})
 if(r.error){$('profileError').textContent=r.error;return}
 profile=r;updateTeam();if($('profileBox').open)$('profileBox').close();else $('profileError').textContent=lang==='en'?'Saved':'已保存'
}
