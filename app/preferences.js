const Preferences=(()=>{
 let startup=null
 const defaults={stream:true,navTasks:true,navResults:true,navSaved:true,navAgents:true,complete:false,approval:false,sound:false,foreground:false,tray:false,hideOnClose:false,accent:'lime',motion:'system',size:16,spacing:'normal',send:'enter',time:true,scroll:true,setup:false,quote:"auto",dates:true,order:'created',collapsed:false,width:'standard'}
 let value={...defaults},saved={...defaults},page=0,queue=Promise.resolve(),revision=0
 const el=k=>document.getElementById(k),box=el('center'),search=el('prefSearch'),media=matchMedia('(prefers-reduced-motion: reduce)')
 const t=s=>s.split('|')[document.documentElement.lang==='en'?1:0]||s.split('|')[0]
 const paused=()=>value.motion==='off'||value.motion==='system'&&media.matches
 function apply(){
  const root=document.documentElement
  root.style.setProperty('--message-size',value.size+'px')
  root.style.setProperty('--leading',({compact:1.5,normal:1.9,loose:2.2})[value.spacing])
  root.dataset.quote=value.quote
  root.dataset.sidebar=value.width
  requestAnimationFrame(()=>window.relayout?.())
  root.classList.toggle('noDates',!value.dates)
  root.classList.toggle('noTime',!value.time)
  Workspace.preferences()
  window.applyMotion(value.accent==='blue',paused())
 }
 function change(patch){
  const next=value={...value,...patch},n=++revision
  apply();el('saved').textContent=t('保存中…|Saving…')
  queue=queue.then(async()=>{
   try{
    const r=await window.astra.call('preferences',next)
    if(!r?.ok)throw Error()
    saved=next
    if(n===revision)el('saved').textContent=t('已保存到当前工作区|Saved to this workspace')
   }catch{
    if(n===revision){value=saved;apply();render();el('saved').textContent=t('保存失败，已恢复原设置|Save failed. Changes reverted.')}
   }
  })
 }
 const sections=[
 ['通用|General','⚙',[
 ['界面语言|Language','适用于这台设备，切换后会重新加载。|Device-wide. Reloads the app.','localeSide'],
 ['新建时先配置项目|Configure new projects','先命名并选择成员，再进入对话。|Choose a name and members before chatting.','setup'],
 ['项目排序|Project order','按最后一条消息、名称或创建顺序排列。|Sort by latest message, name or creation order.','order',{created:'创建顺序|Creation order',recent:'最近消息优先|Latest message',name:'项目名称|Project name'}],
 ['启动时收起侧栏|Start with sidebar closed','下次进入工作区时生效。窄窗口始终自动收起。|Applies next session. Narrow windows always start collapsed.','collapsed'],
 ['侧栏宽度|Sidebar width','调整宽屏下项目列表的宽度。|Project list width on larger screens.','width',{compact:'紧凑|Compact',standard:'标准|Standard',wide:'宽松|Wide'}],
 ['任务中心|Tasks','显示当前工作区的任务入口|Show tasks in sidebar','navTasks'],
 ['成果中心|Results','查看成员回复和附件|Browse replies and attachments','navResults'],
 ['收藏|Saved','显示收藏消息入口|Show saved messages','navSaved'],
 ['成员管理|Agents','显示账号与成员入口|Show account settings','navAgents'],
 ['个人信息|Profile','显示名称与鼠标光轨|Display name and cursor trail','profileEdit']]],
 ['外观|Appearance','◐',[
 ['主题色|Accent','按钮、选中项与星球配色|Buttons, selections and planet','accent',{lime:'荧光绿|Lime',blue:'电光蓝|Blue'}],
 ['背景与星球动效|Motion','跟随系统时尊重减少动态效果设置。|System respects reduced motion.','motion',{system:'跟随系统|System',on:'开启|On',off:'关闭|Off'}],
 ['消息字号|Text size','仅调整对话正文|Chat messages only','size',{14:'14 px',16:'16 px',18:'18 px',20:'20 px'}],
 ['消息行距|Line spacing','调整多行消息的阅读间距|Space between lines','spacing',{compact:'紧凑|Compact',normal:'标准|Standard',loose:'宽松|Relaxed'}]]],
 ['对话|Chat','◫',[
 ['发送快捷键|Send shortcut','Shift + Enter 始终换行|Shift + Enter always adds a line','send',{enter:'Enter',ctrl:window.astra.mac?'⌘ + Enter':'Ctrl + Enter'}],
 ['API 流式回复|Stream API replies','仅适用于兼容的 API 服务，不支持时请关闭。|Turn off for incompatible API providers.','stream'],
 ['回复引用|Reply quotes','智能模式仅在用户连续发言时显示引用。|Smart shows quotes only for consecutive owner messages.','quote',{auto:'智能|Smart',all:'全部引用|All replies',none:'不显示|Never'}],
 ['显示日期分隔线|Date separators','按日期分组聊天记录|Group messages by date','dates'],
 ['显示消息时间|Show timestamps','在成员名称旁显示时间|Show the time next to agent names','time'],
 ['跟随新回复|Follow replies','阅读历史消息时保持当前位置。|Keeps your place while reading older messages.','scroll']]],
 ['账号与成员|Accounts','◎',[
 ['管理账号与成员|Accounts and agents','连接账号、API Key、模型与成员身份|Connections, API keys, models and agents','prefs'],
 ['成员与额度|Usage','查看剩余额度及重置时间|Remaining quota and reset times','usage'],
 ['退出登录|Sign out','返回登录页，保留本机项目与聊天记录。|Return to sign-in and keep local projects and messages.','signout']]],
 ['项目协作|Collaboration','◇',[
 ['当前项目的协作设置|Project permissions','成员、历史共享、主动 @、派工与轮次上限|Members, history, mentions, delegation and limits','studio'],
 ['项目共识|Project decisions','查看或编辑当前项目的共享结论|Review shared decisions for this project','shared']]],
 ['通知与桌面|Notifications & desktop','◉',[
 ['回复完成|Replies ready','每轮结束时提醒一次，不显示消息正文。|One alert per completed round without message text.','complete'],
 ['等待确认|Approval requests','成员请求联系或派工时提醒。|Alert when an agent requests permission.','approval'],
 ['前台也提醒|Notify while focused','关闭时，仅在窗口失去焦点后发送通知。|When off, alerts appear only in the background.','foreground'],
 ['通知声音|Notification sound','使用系统提示音，受系统通知设置控制。|Use system sounds when permitted.','sound'],
 ['测试通知|Test notification','发送一条不含聊天内容的本机通知。|Send a local test without chat content.','testNotification'],
 ['显示系统托盘图标|Show tray icon','单击恢复窗口，右键可退出应用。|Click to restore. Right-click to quit.','tray'],
 ['关闭窗口时留在托盘|Close to tray','开启后，关闭窗口时继续运行后台任务。需先开启托盘图标。|Keep running after closing the window. Requires the tray icon.','hideOnClose'],
 ...(window.astra.windows?[['登录 Windows 时启动|Launch at Windows sign-in','仅影响本机，不随工作区偏好重置。|Device setting. Not affected by workspace reset.','startup']]:[])]],
 ['快捷键|Shortcuts','⌘',[
 ['全文搜索|Search messages','',null,'Ctrl + F'],['打开设置中心|Open settings','',null,'Ctrl + ,'],['收起或展开侧栏|Toggle sidebar','',null,'Ctrl + B'],['换行|New line','',null,'Shift + Enter'],['关闭弹窗|Close dialog','',null,'Esc']]],
 ['关于|About','ⓘ',[
 ['Astra-Uni','本机桌面工作区|Local desktop workspace',null,'0.8.1'],
 ['数据与隐私|Data and privacy','项目和偏好保存在本机。发送消息时，内容与附件会传给所选 AI 服务商。|Projects and preferences are local. Messages and attachments go to the selected AI provider.',null,'']]]
 ]
 function add(parent,tag,text,cls){
  const x=document.createElement(tag);x.textContent=text;if(cls)x.className=cls;parent.append(x);return x
 }
 const restore=[]
 function host(parent,node){
  const mark=document.createComment('settings')
  node.replaceWith(mark);parent.append(node)
  restore.push(()=>mark.replaceWith(node))
 }
 function cleanup(){while(restore.length)restore.pop()()}
 box.addEventListener('close',cleanup)
 function inline(group,key){
  const area=add(group,'div','','embedded')
  if(key==='prefs'||key==='studio'){
   const panel=el('panel')
   host(area,panel);panel.open=true
   restore.push(()=>{panel.open=false;panel.replaceChildren()})
   if(key==='studio')area.prepend(add(area,'strong',el('title').textContent,'projectName'))
   el(key).click()
   return
  }
  if(key==='usage'){
   host(area,el('quota'))
   if(el('quota').hidden)add(area,'p',t('连接账号后可查看额度。|Connect an account to see usage.'))
   return
  }
  if(key==='shared'){host(area,el('book').querySelector('.paper'));return}
  const form=el('profileForm')
  host(area,form)
  const reset=()=>{
   el('profileName').value=profile.user
   el('profileBadge').textContent=Array.from(profile.user)[0]
   el('trailOn').checked=profile.trail
   el('profileError').textContent=''
  }
  reset()
  const cancel=el('profileCancel').onclick
  el('profileCancel').onclick=reset
  restore.push(()=>el('profileCancel').onclick=cancel)
 }
 function jump(key){
  if(key==='signout'&&!confirm(t('确定退出当前账号？|Sign out of this account?')))return
  box.close()
  if(key==='usage'){
   document.body.classList.remove('hide')
   requestAnimationFrame(()=>{accountOpen(true);el('quota').scrollIntoView({block:'nearest'})})
  }else el(key).click()
 }
 function render(){
  const query=search.value.trim().toLowerCase(),nav=el('categories'),out=el('controls')
  cleanup();nav.replaceChildren();out.replaceChildren()
  el('categoryName').textContent=query?t('搜索结果|Search results'):t(sections[page][0])
  sections.forEach(([name,icon,rows],index)=>{
   const tab=add(nav,'button','');add(tab,'span',icon);add(tab,'span',t(name))
   tab.setAttribute('aria-current',!query&&index===page?'page':'false')
   tab.onclick=()=>{page=index;search.value='';render()}
   if(!query&&index!==page)return
   const aliases={startup:'开机启动 自启动 startup',tray:'后台 tray',complete:'提醒 notifications',approval:'提醒 notifications',size:'字体大小 font',spacing:'行高 font',order:'侧栏 最近 排列 sidebar',width:'侧边栏 sidebar',collapsed:'侧边栏 sidebar',motion:'动画 animation',quote:'引用 引述',localeSide:'英文 中文 english',prefs:'模型 api key 账号'}
   const matches=rows.filter(row=>!query||query.split(/\s+/).every(term=>JSON.stringify([name,row,aliases[row[2]]||'']).toLowerCase().includes(term)))
   let group
   const titles=['工作区|Workspace','界面风格|Interface','输入与阅读|Messaging','账号与成员|Accounts and agents','项目规则|Project rules','系统通知|System notifications','键盘操作|Keyboard controls','应用信息|Application']
   if(matches.length){
    add(out,'h3',t(query?name:titles[index]))
    group=add(out,'div','','settingGroup')
   }
   for(const [title,desc,key,opts] of matches){
    const sub={navTasks:'导航入口|Navigation',tray:'桌面行为|Desktop behavior',order:'侧栏|Sidebar',quote:'消息显示|Message display',profileEdit:'个人账号|Personal account',size:'阅读体验|Reading',signout:'登录状态|Session'}
    if(!query&&sub[key]){add(out,'h3',t(sub[key]));group=add(out,'div','','settingGroup')}
    if(!query&&key==='size'){
     const demo=add(group,'div','','readingSample')
     add(demo,'small',t('阅读预览|Reading preview'))
     add(demo,'div',t('调整字号与行距，看看哪种读起来更舒服。|Adjust text size and line spacing to find a comfortable fit.'))
     add(demo,'div',t('这里的变化会同步应用到聊天正文。|Your messages use the same formatting.'))
    }
    if(['prefs','usage','studio','shared','profileEdit'].includes(key)){
     if(query){
      const result=add(group,'button',t(title),'resultLink')
      result.onclick=()=>{page=index;search.value='';render();el('controls').querySelector('[data-section='+key+']')?.scrollIntoView({block:'nearest'})}
     }else{
      if(key==='usage'||key==='shared'){add(out,'h3',t(title));group=add(out,'div','','settingGroup')}
      group.dataset.section=key;inline(group,key)
     }
     continue
    }
    const row=add(group,'div','','prefRow'),copy=add(row,'div','')
    add(copy,'strong',key==='prefs'?el('prefs').textContent:t(title));if(desc)add(copy,'p',t(desc))
    if(!key){if(opts)add(row,'kbd',opts);continue}
    let c
    if(key==='startup'){
     c=add(row,'input','');c.type='checkbox';c.setAttribute('role','switch')
     c.disabled=!startup?.supported;c.checked=!!startup?.enabled
     c.onchange=async()=>{
      c.disabled=true
      const requested=c.checked
      try{
       const result=await window.astra.call('startup',{enabled:requested})
       if(result.supported)startup=result
       el('saved').textContent=result.enabled===requested?t('已更新本机启动项|Startup updated'):t('请检查系统启动项|Check system startup apps')
      }finally{c.checked=!!startup?.enabled;c.disabled=false}
     }
    }else if(key==='testNotification'){
     c=add(row,'button',t('发送测试|Send test'))
     c.onclick=async()=>{
      await queue
      const result=await window.astra.call('testNotification')
      el('saved').textContent=result.ok?t('已请求系统发送|Requested notification'):t('系统通知不可用|Notifications unavailable')
      c.textContent=result.ok?t('已请求发送|Requested'):t('不可用|Unavailable')
      setTimeout(()=>c.textContent=t('发送测试|Send test'),2200)
     }
    }else if(typeof value[key]==='boolean'){
     c=add(row,'input','');c.type='checkbox';c.checked=value[key];c.setAttribute('role','switch')
     if(key==='hideOnClose')c.disabled=!value.tray
     c.onchange=()=>{
      change(key==='tray'&&!c.checked?{tray:false,hideOnClose:false}:{[key]:c.checked})
      if(key==='tray'){
       const hide=out.querySelector('[data-key=hideOnClose]')
       if(hide){hide.disabled=!value.tray;hide.checked=value.hideOnClose}
      }
     }
    }else if(opts){
     c=add(row,'select','')
     for(const [v,label] of Object.entries(opts))c.add(new Option(t(label),v))
     c.value=value[key];c.onchange=()=>change({[key]:key==='size'?Number(c.value):c.value})
    }else{
     c=add(row,'button',key==='signout'?t('退出登录|Sign out'):key==='localeSide'?el(key).textContent:t('切换|Switch'))
     c.onclick=()=>jump(key)
    }
    c.dataset.key=key;c.setAttribute('aria-label',t(title))
   }
  })
  if(!out.children.length)add(out,'p',t('没有匹配的设置，试试其他关键词。|No matching settings.'))
  out.scrollTop=0
 }
 function open(){
  accountOpen(false)
  search.value='';page=0;render();box.showModal();search.focus()
 }
 function init(data){
  saved=value={...defaults,...data};apply()
  window.astra.call('desktopState').then(result=>{startup=result;const c=box.querySelector('[data-key=startup]');if(c){c.disabled=!result.supported;c.checked=!!result.enabled}})
  const cap=box.querySelector('.cap')
  cap.insertBefore(el('centerHeading'),el('categoryName'))
  cap.insertBefore(el('resetPrefs'),el('exitCenter'))
  cap.insertBefore(el('saved'),el('resetPrefs'))
  box.querySelector('.foot').remove()
  box.addEventListener('keydown',e=>{if(e.key==='/'&&!e.target.closest('input,textarea,select')){e.preventDefault();search.focus();search.select()}})
  el('prefOpen').textContent=el('centerHeading').textContent=t('设置中心|Settings')
  el('prefOpen').onclick=open
  search.placeholder=t('搜索设置|Search settings');search.setAttribute('aria-label',search.placeholder)
  search.oninput=render
  el('exitCenter').setAttribute('aria-label',t('关闭|Close'));el('exitCenter').onclick=()=>box.close()
  el('resetPrefs').textContent=t('恢复偏好默认值|Reset preferences')
  el('resetPrefs').onclick=()=>{if(confirm(t('恢复工作区偏好，包括通知和托盘？系统启动项保持不变。账号、项目与聊天记录不受影响。|Reset workspace preferences including notifications and tray? Startup stays unchanged. Accounts and projects are unaffected.'))){change(defaults);render()}}
  el('saved').textContent=t('更改自动保存|Changes save automatically')
  el('color').addEventListener('click',()=>change({accent:value.accent==='lime'?'blue':'lime'}))
  el('pause').addEventListener('click',()=>change({motion:paused()?'on':'off'}))
  media.addEventListener('change',apply)
  document.addEventListener('keydown',e=>{if((e.ctrlKey||e.metaKey)&&e.key===','&&!document.querySelector('dialog[open]')){e.preventDefault();open()}})
 }
 return {open,init,get value(){return value}}
})()
