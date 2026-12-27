const Workspace=(()=>{
 const id=x=>document.getElementById(x),make=(parent,tag,text,cls)=>{
  const el=document.createElement(tag);if(text!=null)el.textContent=text;if(cls)el.className=cls;parent.append(el);return el
 }
 const t=(zh,en)=>document.documentElement.lang==='en'?en:zh
 let ctx,current,dialog,body,heading,input,bar,serial=0,kind,jump,stream,nav
 const button=(parent,title,fn)=>{const b=make(parent,'button',title);b.type='button';b.onclick=async()=>{try{await fn(b)}catch(e){alert(e.message)}};return b}
 const labels=()=>({projects:t('项目管理','Projects'),search:t('全文搜索','Search'),saved:t('收藏','Saved'),tasks:t('任务中心','Tasks'),results:t('成果中心','Results'),outline:t('对话目录','Outline'),agents:t('成员管理','Agents'),export:t('导出对话','Export')})
 async function request(route,obj){
  const r=await window.astra.call('request',{route,obj})
  if(r.status!==200)throw Error(r.error||t('操作未完成，请检查项目状态或等待当前任务结束。','Operation unavailable. Check project status.'))
  return r.data
 }
 function markdown(target,text){
  const content=make(target,'div',null,'rich')
  try{
   const html=marked.parse(text,{breaks:true,gfm:true})
   content.innerHTML=DOMPurify.sanitize(html,{ALLOWED_TAGS:['p','ul','ol','li','br','b','i','em','strong','s','del','blockquote','pre','code','table','thead','tbody','tr','th','td','hr','h1','h2','h3','h4','h5','h6','a'],ALLOWED_ATTR:['href','title','class'],ALLOW_DATA_ATTR:false})
   for(const a of content.querySelectorAll('a')){
    const url=a.getAttribute('href')
    a.removeAttribute('href')
    if(url&&/^https?:\/\//i.test(url))a.append(' ('+url+')')
   }
   for(const pre of content.querySelectorAll('pre')){
    const c=pre.querySelector('code');if(!c)continue
    const raw=c.textContent
    if(raw.length<25000&&hljs.getLanguage(c.className.replace('language-','')))hljs.highlightElement(c)
    button(pre,t('复制代码','Copy code'),b=>copy(raw,b))
   }
   for(const table of content.querySelectorAll('table')){const wrap=document.createElement('div');wrap.className='tableScroll';table.replaceWith(wrap);wrap.append(table)}
   renderMathInElement(content,{throwOnError:false,trust:false,maxExpand:300,maxSize:15,delimiters:[{left:'$$',right:'$$',display:true},{left:'$',right:'$',display:false}]})
  }catch{content.textContent=text}
 }
 async function copy(text,b){await navigator.clipboard.writeText(text);const old=b.textContent;b.textContent='✓';setTimeout(()=>b.textContent=old,1100)}
 function go(i){
  const row=id('m'+i);if(!row)return
  row.scrollIntoView({block:'center'});row.classList.add('flash');setTimeout(()=>row.classList.remove('flash'),1400)
 }
 function openRow(item){
  dialog.close()
  if(item.id!==ctx.pid()){jump={id:item.id,i:item.i};ctx.select(item.id)}
  else {id('conversation').click();if(item.i!=null)go(item.i)}
 }
 async function organize(project,action,index,value){
  const r=await request('/organize',{id:project,action,index,value})
  if(['archive','trash'].includes(action)&&ctx.pid()===project)ctx.select(r.id)
  else await ctx.refresh()
  if(dialog.open)await list()
 }
 function actions(wrap,k,data){
  const [who,text,ref]=data[k]
  const line=make(wrap,'div',null,'messageTools')
  button(line,t('复制','Copy'),b=>copy(text,b))
  const star=button(line,'☆',()=>organize(ctx.pid(),'save',k));star.dataset.star=k
  const pin=button(line,t('置顶','Pin'),()=>organize(ctx.pid(),'pin',k));pin.dataset.pin=k
  if(who==='owner')button(line,t('编辑后重发','Edit & resend'),()=>{
   const box=id('box')
   if(box.value&&box.value!==text&&!confirm(t('替换输入框中的草稿？','Replace current draft?')))return
   box.value=text;box.oninput();box.focus()
  })
  else if(data[ref]?.[0]==='owner'&&!data[ref][7]?.length)button(line,t('重新生成','Regenerate'),async()=>{
   if(!confirm(t('按当前成员设置重新发送原问题？原回复会保留。','Send the original question again? Existing replies will be kept.')))return
   await request('/send',{id:ctx.pid(),text:data[ref][1]});await ctx.refresh()
  })
  const note=wrap.querySelector('.remember');if(note)line.append(note)
 }
 async function list(){
  const token=++serial,query=input.value.trim()
  const items=await request('/workspace',{id:ctx.pid(),kind,query})
  if(serial!==token||!dialog.open)return
  body.replaceChildren()
  if(kind==='search'&&!query){make(body,'p',t('输入关键词，搜索所有未删除项目中的对话。','Search conversations across projects.'));return}
  if(kind==='results')make(body,'p',t('汇总成员回复和对话附件，点击回到原文。','Agent replies and shared attachments. Select to view the original.'))
  let cursor=0
  function more(){
   for(const item of items.slice(cursor,cursor+60)){
    const row=make(body,'div',null,'hubRow')
    const main=button(row,item.name,async()=>{
     if(item.state){
      if(!confirm(t('恢复这个项目并进入？','Restore and open this project?')))return
      await organize(item.id,'restore')
     }
     openRow(item)
    })
    if(item.state)main.prepend(item.state==='trash'?t('回收站 · ','Trash · '):t('归档 · ','Archived · '))
    if(item.group)main.prepend(item.group+' / ')
    if(item.task)main.append('  ·  '+({approval:t('等待确认','Needs approval'),paused:t('暂停','Paused'),running:t('进行中','Running'),finished:t('已结束','Finished'),scheduled:t('待跟进','Scheduled'),failed:t('异常','Failed')})[item.task])
    if(item.i!=null){
     main.append('  ·  '+item.author+'  ·  '+new Date(item.time*1000).toLocaleString())
     make(main,'span',item.text)
    }
    if(kind==='saved')button(row,t('取消收藏','Unsave'),()=>organize(item.id,'save',item.i))
    if(kind!=='projects')continue
    if(item.state)button(row,t('恢复','Restore'),()=>organize(item.id,'restore'))
    else{
     button(row,t('分组','Group'),async()=>{
      const name=await ctx.edit(t('分组名称，留空取消分组','Group name, blank to ungroup'),item.group,true)
      if(name!=null&&name.length<=50)await organize(item.id,'group',null,name)
      else if(name?.length>50)alert(t('最多 50 字','Maximum 50 characters'))
     })
     button(row,t('归档','Archive'),()=>organize(item.id,'archive'))
    }
    if(item.state!=='trash')button(row,t('移至回收站','Move to trash'),()=>organize(item.id,'trash'))
    else button(row,t('永久删除','Delete permanently'),async()=>{
     if(!confirm(t('永久删除“'+item.name+'”和其中的全部消息？此操作无法撤销。','Permanently delete “'+item.name+'” and all messages? This cannot be undone.')))return
     await request('/delete',{id:item.id,text:item.name,count:item.length})
     await list()
    })
   }
   cursor+=60
   if(cursor<items.length)button(body,t('显示更多','Show more'),b=>{b.remove();more()})
  }
  more()
  if(!items.length)make(body,'p',t('暂无记录','No entries'))
 }
 function open(key){
  if(key==='agents'){Preferences.open();id('categories').children[3].click();return}
  kind=key;serial++;heading.textContent=labels()[key];input.hidden=key!=='search';input.value='';body.replaceChildren()
  if(!dialog.open)dialog.showModal()
  if(!input.hidden)input.focus()
  if(key==='export'){
   make(body,'p',t('导出当前对话。Markdown 仅保留附件名，PDF 包含已显示的图片。请使用新文件名。','Export this conversation. Markdown includes attachment names. PDF includes displayed images. Choose a new file name.'))
   for(const f of ['md','pdf'])button(body,f==='md'?'Markdown':'PDF',async()=>{
    const r=await window.astra.call('exportChat',{id:ctx.pid(),format:f})
    if(r.error)alert(r.error);else if(r.ok)dialog.close()
   })
  }else list().catch(e=>body.textContent=e.message)
 }
 function preferences(){
  if(!nav)return
  for(const b of nav.children)b.hidden=Preferences.value[b.dataset.pref]===false
 }
 function init(context){
  ctx=context
  dialog=make(document.body,'dialog');dialog.id='hub'
  const head=make(dialog,'div',null,'hubRow');heading=make(head,'h2');button(head,'×',()=>dialog.close())
  input=make(dialog,'input');input.type='search';input.placeholder=t('搜索聊天记录','Search messages')
  let timer;input.oninput=()=>{clearTimeout(timer);timer=setTimeout(()=>list().catch(e=>body.textContent=e.message),160)}
  body=make(dialog,'div',null,'hubBody')
  nav=document.createElement('div');nav.id='workNav';id('filter').after(nav)
  for(const [key,pref] of [['projects',''],['tasks','navTasks'],['results','navResults'],['saved','navSaved'],['agents','navAgents']]){
   const b=button(nav,labels()[key],()=>open(key));b.dataset.pref=pref
  }
  preferences()
  const tools=make(document.querySelector('.hint'),'div',null,'chatNav')
  for(const key of ['search','outline','export'])button(tools,labels()[key],()=>open(key))
  bar=document.createElement('div');bar.id='pinBar';id('feed').before(bar)
  stream=document.createElement('div');stream.id='streamText';id('feed').after(stream)
  document.addEventListener('keydown',e=>{if((e.ctrlKey||e.metaKey)&&e.key==='f'&&!document.querySelector('dialog[open]')){e.preventDefault();open('search')}})
  document.addEventListener('dragover',e=>{if(e.dataTransfer.types.includes('Files'))e.preventDefault()})
  document.addEventListener('drop',e=>{e.preventDefault();if(!document.querySelector('dialog[open]')&&!id('feed').hidden)ctx.addFiles(e.dataTransfer.files)})
  document.addEventListener('click',e=>{
   if(!e.target.matches('.message-attachments img,.attachment-chip img'))return
   const d=make(document.body,'dialog');d.id='zoomPic';const img=make(d,'img');img.src=e.target.src;d.onclick=()=>d.close();d.onclose=()=>d.remove();d.showModal()
  })
 }
 function update(d){
  current=d
  const saved=new Set(d.saved)
  for(const b of document.querySelectorAll('#feed [data-star]')){
   const yes=saved.has(+b.dataset.star);b.textContent=yes?'★':'☆';b.title=yes?t('取消收藏','Unsave'):t('收藏','Save')
  }
  for(const b of document.querySelectorAll('#feed [data-pin]'))b.textContent=+b.dataset.pin===d.pin?t('取消置顶','Unpin'):t('置顶','Pin')
  const signature=d.id+'-'+d.pin+'-'+!!d.live
  if(bar.dataset.signature!==signature){
   bar.dataset.signature=signature;bar.replaceChildren()
   if(d.messages[d.pin])button(bar,'⌖  '+d.messages[d.pin][1].slice(0,65),()=>go(d.pin))
   if(d.live)button(bar,t('■ 停止回复','■ Stop'),()=>request('/stopReply',{id:d.id}))
  }
  const partial=Object.entries(d.partial).map(([i,x])=>profile.names[i]+'  ·  '+x.slice(-1500)).join('\n')
  if(stream.textContent!==partial){stream.textContent=partial;stream.scrollTop=stream.scrollHeight}
  if(jump?.id===d.id){const i=jump.i;jump=null;if(i!=null)requestAnimationFrame(()=>go(i))}
 }
 return {init,update,actions,markdown,open,preferences}
})()
