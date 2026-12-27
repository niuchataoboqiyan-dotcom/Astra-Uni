const Studio=(()=>{
 let ctx,box,liveKey=''
 const t=(zh,en)=>lang==='en'?en:zh
 function el(parent,tag,text,cls){
  const e=document.createElement(tag)
  if(cls)e.className=cls
  if(text!=null)e.textContent=text
  parent.append(e);return e
 }
 const line=p=>el(p,'div','','line')
 const tile=p=>el(p,'div','','tile')
 function btn(p,text,fn,cls){
  const b=el(p,'button',text,cls);b.type='button';b.onclick=fn;return b
 }
 function open(title){
  box.replaceChildren()
  if(box.closest('#center')){
   if(title!==t('账号与成员','Accounts & agents')&&!title.startsWith(t('项目协作','Project collaboration'))){
    const bar=line(box);btn(bar,t('← 返回成员列表','← Back to agents'),library);el(bar,'h3',title)
   }
   return
  }
  const h=line(box)
  el(h,'h2',title).id='panelTitle'
  btn(h,t('关闭','Close'),()=>box.close())
  if(!box.open)box.showModal()
  box.scrollTop=0
 }
 function field(p,label,value,opts){
  const l=el(p,'label',label)
  const e=el(l,Array.isArray(opts)?'select':opts==='long'?'textarea':'input')
  if(Array.isArray(opts))for(const [v,name] of opts)el(e,'option',name).value=v
  e.value=value||''
  return e
 }
 function check(p,label,on){
  const l=el(p,'label',label),c=document.createElement('input')
  c.type='checkbox';c.checked=on;l.prepend(c);return c
 }
 function finish(save){
  const row=el(box,'div','','line bottom'),err=el(row,'span','','failure')
  err.role='alert'
  const b=btn(row,t('保存','Save'),async()=>{
   b.disabled=true
   try{const msg=await save();if(msg)err.textContent=msg;else if(box.closest('#center')){
    if(box.querySelector('.faces8'))library()
    else err.textContent=t('已保存','Saved')
   }else box.close()}
   catch{err.textContent=t('未保存，请在任务结束后重试。','Not saved. Retry when idle.')}
   finally{b.disabled=false}
  },'strong')
 }
 function agent(index){
  const {profile}=ctx.get(),s=profile.slots[index]||{},accounts=profile.accounts
  if(!accounts.length)return settings()
  open(s.uuid?t('编辑成员','Edit agent'):t('使用已有账号创建成员','New agent from account'))
  const card=tile(box)
  let avatar=s.avatar??0
  const row=line(card);row.classList.add('faces8')
  for(const n of faces){
   const b=btn(row,'',()=>{avatar=n;for(const x of row.children)x.setAttribute('aria-pressed',String(x===b))})
   b.setAttribute('aria-label',t('头像 ','Avatar ')+n);b.setAttribute('aria-pressed',String(n===avatar));paint(b,n)
  }
  const name=field(card,t('昵称 · 最多 18 个字','Name · up to 18 characters'),s.name);name.maxLength=18
  const acct=field(card,t('绑定账号','Account'),s.accountId||accounts[0].id,accounts.map((a,i)=>[a.id,(i+1)+' · '+a.label+' / '+a.type]))
  const model=field(card,t('模型 ID · ChatGPT 留空使用默认模型','Model ID · optional for ChatGPT'),s.uuid?s.model:accounts[0].model)
  acct.onchange=()=>model.value=accounts.find(a=>a.id===acct.value).model||''
  const bio=field(box,t('公开介绍 · 可按项目分享给其他成员','Bio · shareable in projects'),s.bio,'long');bio.maxLength=300
  const inst=field(box,t('行为指令 · 仅发给该成员','Instructions · sent to this agent'),s.instructions,'long');inst.maxLength=4000
  el(box,'p',t('保存后此成员开始新会话，取消其定时跟进，原记录保留。','Saving resets this agent’s sessions and pending follow-ups. Logs remain.'))
  finish(async()=>{
   const r=await call('editAgent',{i:index??profile.slots.length,accountId:acct.value,avatar,name:name.value,model:model.value,bio:bio.value,instructions:inst.value})
   if(r.error)return r.error
   ctx.changed(r)
   if($('settings').open)settings(r.slots[index??r.slots.length-1].name)
  })
 }
 function library(){
  const {profile}=ctx.get()
  open(t('账号与成员','Accounts & agents'))
  const actions=line(box)
  if(!box.closest('#center'))btn(actions,t('项目协作','Project rules'),project)
  btn(actions,t('连接新账号','Connect account'),()=>{
   if(box.closest('#center'))$('settings').addEventListener('close',()=>{if(box.closest('#center'))library()},{once:true})
   else box.close()
   settings()
  })
  if(profile.accounts.length)btn(actions,t('＋ 创建成员','＋ New agent'),()=>agent(),'strong')
  el(box,'p',t('同一账号下的成员使用独立会话，共用账号额度。','Agents on one account have separate sessions and share quota.'))
  profile.accounts.forEach((a,j)=>{
   const card=tile(box)
   el(card,'h3',(j+1)+' · '+a.label+' / '+a.type)
   let used=false
   profile.slots.forEach((s,i)=>{
    if(s?.accountId!==a.id)return
    used=true
    const r=line(card);paint(r,s.avatar)
    el(r,'span',s.name+' · '+(s.model||t('默认模型','Default')))
    btn(r,t('编辑','Edit'),()=>agent(i))
    btn(r,t('移除','Remove'),async()=>{
     if(!confirm(t('移除成员并保留账号和记录？','Remove agent and keep account and logs?')))return
     const result=await call('unlink',{i})
     if(result.error)return alert(result.error)
     ctx.changed(result);library()
    })
   })
   if(!used)btn(card,t('断开未使用的账号','Disconnect unused account'),async()=>{
    if(!confirm(t('确认断开此账号？','Disconnect this account?')))return
    const r=await call('forget',{i:0,accountId:a.id})
    if(r.error)return alert(r.error)
    ctx.changed(r);library()
   })
  })
 }
 function project(createName,select){
  const {id,profile,policy}=ctx.get()
  const creating=typeof createName==='string'
  const p=creating?{discover:true,mention:'ask',delegate:'ask',limit:6}:policy
  if(!p||!profile.slots.some(Boolean))return library()
  open(t('项目协作','Project collaboration')+' · '+(creating?createName:$('title').textContent))
  const head=line(box);head.classList.add('teamHead')
  const count=el(head,'h3','')
  if(!creating&&!box.closest('#center'))btn(head,t('管理成员','Manage agents'),library)
  const card=el(box,'div','','teamGrid'),rows=[]
  profile.slots.forEach(s=>{
   if(!s)return
   const input=check(card,'',!p.members||p.members.includes(s.uuid)),label=input.parentElement
   paint(label,s.avatar);el(label,'span',s.name);label.title=s.bio||s.name
   rows.push([s.uuid,input,s.name])
  })
  const reply=el(box,'p','','replyHint')
  function updateRoster(){
   const chosen=rows.filter(r=>r[1].checked)
   count.textContent=t('参与成员','Participants')+'  ·  '+chosen.length+'/'+rows.length
   reply.textContent=chosen.length?t('未指定成员时，由 '+chosen[0][2]+' 回复。','Default responder: '+chosen[0][2]+'.'):t('请至少选择一位成员。','Select at least one agent.')
  }
  card.onchange=updateRoster;updateRoster()
  el(box,'h3',t('成员如何协作？','How should agents work together?'))
  const presets=line(box);presets.classList.add('presets')
  const advanced=el(box,'details','','policyDetails')
  const summary=el(advanced,'summary',t('高级设置','Advanced settings'))
  const mode=el(summary,'span','')
  const form=tile(advanced)
  el(form,'h3',t('成员能看到什么？','What can agents see?'))
  const discover=check(form,t('成员可见彼此的名字','Share member names'),p.discover)
  const bios=check(form,t('分享成员介绍与能力','Share bios and skills'),p.bios)
  const status=check(form,t('分享本轮工作状态','Share current work status'),p.status)
  const history=check(form,t('分享本项目最近 8 条对话（含单独提问的文字）','Share last 8 messages, including targeted text'),p.history)
  el(form,'h3',t('成员可以做什么？','What can agents do?'))
  const opts=[['deny',t('禁止','Deny')],['ask',t('每次确认','Ask first')],['allow',t('允许','Allow')]]
  const mention=field(form,t('主动 @ 其他成员','Contact peers'),p.mention,opts)
  const delegate=field(form,t('分派任务 · /assign @成员 或本次协作','Delegate · /assign @name or Team'),p.delegate,opts)
  const limit=field(form,t('每轮额外接力次数上限（1–20）','Extra handoffs per round (1–20)'),p.limit)
  limit.type='number';limit.min=1;limit.max=20
  discover.onchange=()=>{
   for(const x of [bios,status,history,mention,delegate])x.disabled=!discover.checked
   if(!discover.checked){bios.checked=status.checked=history.checked=false;mention.value=delegate.value='deny'}
  }
  discover.onchange()
  for(const [label,v] of [[t('独立工作','Independent'),'deny'],[t('按需协作','Ask first'),'ask'],[t('自主协作','Autonomous'),'allow']]){
   const choice=btn(presets,label,()=>{discover.checked=v!=='deny';bios.checked=status.checked=v==='allow';history.checked=false;mention.value=delegate.value=v;discover.onchange();markPreset()})
   choice.dataset.policy=v
   const hints={deny:t('只回复你的提问，不能互相联系。','Only answer you. No peer contact.'),ask:t('联系其他成员或派工前，先问你。','Ask you before contacting or assigning others.'),allow:t('成员可自行联系和派工，无需确认。','Contact and assign others without approval.')}
   el(choice,'small',hints[v])
  }
  function markPreset(){
   let active=false
   for(const b of presets.children){
    const v=b.dataset.policy
    const match=discover.checked===(v!=='deny')&&bios.checked===(v==='allow')&&status.checked===(v==='allow')&&!history.checked&&mention.value===v&&delegate.value===v
    if(match)active=true
    b.setAttribute('aria-pressed',String(match))
   }
   mode.textContent=(active?'':t('自定义 · ','Custom · '))+(history.checked?t('共享最近 8 条消息','Last 8 messages shared'):t('不共享历史消息','History off'))
  }
  form.addEventListener('change',markPreset);markPreset()
  el(form,'p',t('关闭成员可见后仅支持日常对话。切换协作方式会重设共享与派工权限。','Hiding names limits the project to chat. Presets reset sharing and delegation.'))
  el(box,'p',t('项目共识始终共享。参与接力的成员能看到本轮消息和附件。','Project decisions are shared. Participants see this round’s messages and files.'))
  if(!creating)el(box,'p',t('保存会重置成员会话并取消待跟进任务，聊天记录保留。','Saving resets agent sessions and cancels follow-ups. Chat history is kept.'),'saveHint')
  finish(async()=>{
   const members=rows.filter(r=>r[1].checked).map(r=>r[0])
   if(!members.length)return t('请至少选择一位成员','Select at least one agent')
   if(!limit.value||!limit.checkValidity()){advanced.open=true;limit.focus();return t('请输入 1 到 20 的整数','Enter a whole number from 1 to 20')}
   const r=await call('request',{route:creating?'/create':'/policy',obj:{id,text:creating?createName:'',policy:{members,discover:discover.checked,bios:bios.checked,status:status.checked,history:history.checked,mention:mention.value,delegate:delegate.value,limit:+limit.value}}})
   if(r.status===409)return t('项目名称已存在','Project name already exists')
   if(r.status!==200)return t('请等待本轮结束后保存','Wait until this round finishes')
   if(creating)select(r.data.id)
   else await ctx.refresh()
  })
 }
 function pulse(d){
  const p=$('pulse'),r=d.live
  const key=JSON.stringify([d.id,r,d.last,d.scheduled,ctx.get().profile.names])
  if(key===liveKey&&!p.hidden)return
  liveKey=key;p.replaceChildren()
  const labels={thinking:t('思考中','Thinking'),waiting:t('等待成员','Waiting'),executing:t('执行中','Working'),done:t('已完成','Done'),quota:t('额度不足','Quota exhausted'),failed:t('调用失败','Failed')}
  const states=Object.entries(r?.states||d.last||{}).filter(([i])=>ctx.get().profile.names[i]).map(([i,v])=>ctx.get().profile.names[i]+' · '+labels[v])
  p.hidden=!r&&!states.length&&!d.scheduled
  if(p.hidden)return
  const act=async(action,token)=>{await call('request',{route:'/control',obj:{id:d.id,action,token}});await ctx.refresh()}
  const row=line(p)
  el(row,'span',(r?.paused?t('已暂停 · ','Paused · '):'')+states.join('   /   ')+(d.scheduled?t(' 待跟进 ',' Scheduled ')+d.scheduled:''))
  if(r)btn(row,r.paused?t('继续','Resume'):t('暂停后续调用','Pause next calls'),()=>act(r.paused?'resume':'pause'))
  if(r||d.scheduled)btn(row,t('终止并取消跟进','Stop & cancel follow-ups'),()=>act('stop'))
  for(const a of r?.pending||[]){
   const q=line(p)
   el(q,'span',a.from+(a.kind==='delegate'?t(' 请求派工给 ',' requests delegation to '):t(' 请求联系 ',' requests contact with '))+a.to+t(' · 包含本轮附件',' · includes current attachments'))
   btn(q,t('拒绝','Reject'),()=>act('reject',a.token));btn(q,t('允许一次','Allow once'),()=>act('accept',a.token),'strong')
  }
 }
 return {agent,project,pulse,init(o){ctx=o;box=$('panel');$('studio').onclick=project;$('prefs').onclick=library}}
})()
