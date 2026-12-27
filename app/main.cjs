const {app,BrowserWindow,ipcMain,dialog,Menu}=require('electron')
const fs=require('node:fs'),path=require('node:path'),{randomUUID}=require('node:crypto'),{pathToFileURL}=require('node:url')
const core=require('./core.cjs'),vault=require('./vault.cjs')
app.setName('Astra-Uni')
const base=path.join(app.getPath('userData'),'spaces')
const dictionary=require('./en.json')
const localeFile=path.join(app.getPath('userData'),'language.txt')
let lang=fs.existsSync(localeFile)&&fs.readFileSync(localeFile,'utf8')==='zh-CN'?'zh-CN':'en'
global.astraT=text=>lang==='en'?(dictionary[text]??text):text
ipcMain.on('locale',e=>{e.returnValue={lang,dictionary}})
const page=path.join(__dirname,'index.html')
let win,space,store,linking=false,logging=null
const desktop=require('./desktop.cjs')(()=>win,()=>space,()=>lang)
function connect(v){return core.createStore(v,undefined,kind=>desktop.notify(kind,v))}
function lock(){desktop.clear();space?.lock();space=store=null}
const personalRoot=path.join(app.getPath('userData'),'local-desktop')
const device=require('./device.cjs')
const disabled=path.join(personalRoot,'signed-out')
let personal=false
function useDevice(){
 const v=device.open(personalRoot)
 const s=connect(v)
 space=v;store=s;personal=true
}
const fail=msg=>({error:msg})
async function handle(method,param={}){
 if(method==='device'&&!store&&process.platform==='win32'){
 useDevice()
 if(fs.existsSync(disabled))fs.unlinkSync(disabled)
 return {...store.describe(),pid:space.data.active}
 }
 if(method==='resumeUI')return store?{...store.describe(),pid:space.data.active}:null
 if(method==='language'){
 if(linking||store?.queues.size||store?.preparing.size)return fail('请等待任务或登录完成')
 lang=param.lang==='zh-CN'?'zh-CN':'en'
 fs.writeFileSync(localeFile,lang)
 if(space){space.data.active=param.id;space.save()}
 return {ok:true}
 }
 if(method==='auth'){
 if(space)return fail('请先退出当前账号')
 try{space=vault.open(base,param.user,param.pass,param.create===true);store=connect(space);setImmediate(()=>{try{store.tick()}catch{}});return {...store.describe(),pid:space.data.active}}
 catch(e){lock();return fail(e.message.startsWith('用户')?e.message:'本机存储不可用，未覆盖记录。')}
 }
 if(!store)return fail('请登录')
 if(method==='exportChat'){
  const p=Object.hasOwn(space.data.projects,param.id)&&space.data.projects[param.id]
  if(!p)return fail('Project unavailable')
  const pdf=param.format==='pdf',ext=pdf?'pdf':'md'
  const dest=await dialog.showSaveDialog(win,{defaultPath:'Astra-Uni-'+Date.now()+'.'+ext,filters:[{name:ext,extensions:[ext]}]})
  if(dest.canceled)return {cancelled:true}
  if(!dest.filePath.toLowerCase().endsWith('.'+ext))return fail('Invalid extension')
  let bytes
  if(pdf){
   if(space.data.active!==param.id&&personal)return fail('Project changed')
   bytes=await win.webContents.printToPDF({printBackground:false,pageSize:'A4'})
  }else bytes='# '+p.name+'\n\n'+p.messages.filter(m=>m[0]!==-1).map(m=>'## '+m[4]+' · '+new Date(m[3]*1000).toLocaleString()+'\n\n'+m[1]+(m[7]||[]).map(f=>'\n- '+f.name).join('')).join('\n\n')
  await fs.promises.writeFile(dest.filePath,bytes,{flag:'wx'})
  return {ok:true}
 }
 if(method==='desktopState'){
  try{desktop.sync()}catch{}
  return desktop.startup()
 }
 if(method==='startup'&&typeof param.enabled==='boolean')return desktop.startup(param.enabled)
 if(method==='testNotification')return {ok:desktop.notify('test',space)}
 if(method==='preferences'){
  const types={stream:[true,false],navTasks:[true,false],navResults:[true,false],navAgents:[true,false],navSaved:[true,false],complete:[true,false],approval:[true,false],sound:[true,false],foreground:[true,false],tray:[true,false],hideOnClose:[true,false],accent:['lime','blue'],motion:['system','on','off'],size:[14,16,18,20],spacing:['compact','normal','loose'],send:['enter','ctrl'],time:[true,false],scroll:[true,false],setup:[true,false],quote:['auto','all','none'],dates:[true,false],order:['created','recent','name'],collapsed:[true,false],width:['standard','wide','compact']}
  if(!param||Object.entries(param).some(([k,v])=>!Object.hasOwn(types,k)||!types[k].includes(v)))return fail('设置无效')
  const old=space.data.preferences
  space.data.preferences={...param}
  try{desktop.sync();space.save()}catch(e){space.data.preferences=old;desktop.sync();throw e}
  return {ok:true}
 }
 if(method==='request'){
 if(personal&&param.route.startsWith('/projects/')&&Object.hasOwn(space.data.projects,param.route.slice(10))&&space.data.active!==param.route.slice(10)){
 space.data.active=param.route.slice(10);space.save()
 }
 if(linking&&['/send','/policy'].includes(param.route))return {status:423}
 return store.request(param.route,param.obj)
 }
 if(linking||store.queues.size||store.preparing.size)return fail('请等待任务或登录完成')
 if(method==='appearance'){
 const displayName=typeof param.displayName==='string'?param.displayName.trim():''
 if(!displayName||displayName.length>24||/[\x00-\x1f\x7f]/.test(displayName))return fail('请输入 1 至 24 个字符')
 const d=space.data,old={displayName:d.displayName,trail:d.trail}
 Object.assign(d,{displayName,trail:param.trail===true})
 try{space.save()}catch(e){Object.assign(d,old);throw e}
 return store.describe()
 }
 if(method==='logout'){if(personal)fs.writeFileSync(disabled,'1');personal=false;lock();return {ok:true}}
 if(method==='models'){
 try{
 const u=new URL(param.base)
 if(u.protocol!=='https:'||u.username||u.password||u.search||u.hash||!param.key)throw Error()
 u.pathname=u.pathname.replace(/\/+$/,'')+'/models'
 const r=await fetch(u,{redirect:'error',signal:AbortSignal.timeout(15000),headers:{Authorization:'Bearer '+param.key.trim()}})
 const models=(await r.json()).data.map(m=>m.id).filter(m=>typeof m==='string'&&m.length<180)
 if(!models.length)throw Error()
 return {models}
 }catch{return fail('未能获取模型列表，检查密钥或手动填写模型 ID。')}
 }
 const i=param.i
 if(!Number.isInteger(i)||i<0||i>store.slots.length)return fail('成员编号错误')
 const prev=store.slots[i]
 if(method==='editAgent'){
 try{store.lib.edit(param)}catch{return fail('检查昵称是否重复、账号及模型是否有效')}
 store.reset();return store.describe()
 }
 if(method==='unlink'){
 if(!prev)return fail('成员编号错误')
 store.lib.remove(i);store.reset();return store.describe()
 }
 if(method==='forget'){
 const a=store.lib.accounts.find(a=>a.id===param.accountId)
 if(!a||store.slots.some(s=>s?.accountId===a.id))return fail('请先移除或改绑关联成员')
 if(a.type==='chatgpt'&&!a.existingHome){
 const dir=path.join(space.dir,'codex',a.id)
 linking=true
 try{
 if(fs.existsSync(dir)&&!await new Promise(resolve=>{
 const proc=core.execute(['logout'],dir,dir);proc.stdout.resume();proc.on('error',()=>resolve(false));proc.on('close',c=>resolve(c===0))
 }))return fail('未能退出 ChatGPT，请稍后重试')
 }finally{linking=false}
 }
 store.lib.transaction(()=>store.lib.accounts.splice(store.lib.accounts.indexOf(a),1))
 store.reset();return store.describe()
 }
 if(method!=='connect'||prev||i!==store.slots.length)return fail('请先解除原连接')
 const name=param.name.trim()
 if(!/^[\p{L}\p{N}_-]{1,18}$/u.test(name)||(name==='所有人'||name.toLowerCase()==='everyone')||store.slots.some(s=>s?.name.toLowerCase()===name.toLowerCase()))return fail('请使用 1–18 位字母、文字、数字或短横线，昵称不能重复')
 const slot={uuid:randomUUID(),name,avatar:Number.isInteger(param.avatar)&&param.avatar>=0&&param.avatar<9?param.avatar:0,type:param.type}
 linking=true
 try{
 if(slot.type==='api'){
 Object.assign(slot,{base:param.base.trim(),key:param.key.trim(),model:param.model.trim()})
 if(!slot.key||!slot.model)return fail('请填写模型名和 API Key')
 await core.chat(slot,[{role:'user',content:'Reply OK.'}])
 }else if(slot.type==='chatgpt'){
 const dir=path.join(space.dir,'codex',slot.uuid)
 fs.mkdirSync(dir,{recursive:true,mode:0o700})
 fs.writeFileSync(path.join(dir,'config.toml'),'cli_auth_credentials_store = "file"\n')
 const ok=await new Promise(resolve=>{
 const proc=logging=core.execute(['login'],dir,dir)
 proc.stdout.resume()
 const timer=setTimeout(()=>proc.kill(),240000)
 proc.once('error',()=>resolve(false));proc.once('close',code=>{clearTimeout(timer);resolve(code===0)})
 })
 if(!ok)return fail('登录未完成，请重试并在浏览器中确认授权。')
 await core.info(dir,false)
 }else return fail('未知连接类型')
 store.lib.transaction(()=>store.slots.push(store.lib.bind(slot)));store.reset();return store.describe()
 }catch(e){return fail(/^API 返回 \d+$/.test(e.message)?e.message+'，请核对密钥、额度与模型名。':'连接失败，请检查网络、登录或接口地址。')}
 finally{linking=false;logging=null}
}
setInterval(()=>{if(store&&!linking)try{store.tick()}catch{}},10000)
if(!app.requestSingleInstanceLock())app.quit()
else{
 app.on('second-instance',desktop.show)
 ipcMain.handle('astra',async(e,m,p)=>{
 if(e.senderFrame!==win.webContents.mainFrame||e.senderFrame.url!==pathToFileURL(page).href)return fail('页面不可用')
 if(m==='cancel'){logging?.kill();return {}}
 try{return await handle(m,p)}catch{return fail('操作失败，请检查本机存储或网络。')}
 })
 app.whenReady().then(()=>{
 if(process.platform==='win32')app.setAppUserModelId('Astra-Uni')
 if(process.platform!=='darwin')Menu.setApplicationMenu(null)
 win=new BrowserWindow({width:1330,height:890,minWidth:760,minHeight:600,title:'Astra-Uni',backgroundColor:'#090f1b',
 ...(process.platform==='win32'?{titleBarStyle:'hidden',titleBarOverlay:{color:'#00000000',symbolColor:'#e4edf9',height:32}}:{}),icon:path.join(__dirname,'icon.png'),webPreferences:{backgroundThrottling:false,preload:path.join(__dirname,'preload.cjs'),contextIsolation:true,nodeIntegration:false,sandbox:true,devTools:false,partition:'astra'}})
 win.webContents.setWindowOpenHandler(()=>({action:'deny'}))
 win.webContents.on('will-navigate',(e,url)=>{if(url!==pathToFileURL(page).href)e.preventDefault()})
 win.webContents.session.setPermissionRequestHandler((w,p,cb)=>cb(false))
 desktop.attach(win,()=>linking||store?.queues.size||store?.preparing.size)
 win.on('close',e=>{
 if(e.defaultPrevented)return
 if(linking||store?.queues.size||store?.preparing.size){e.preventDefault();dialog.showMessageBox(win,{message:global.astraT('请等待回复完成，或取消正在进行的账号连接。')})}
 })
 if(process.platform==='win32'&&fs.existsSync(path.join(personalRoot,'device.key'))&&!fs.existsSync(disabled)){
 try{useDevice()}catch{lock();dialog.showErrorBox('Astra-Uni','本机个人工作区未能解锁，原始数据未被覆盖。')}
 }
 win.show();win.focus();win.loadFile(page)
 })
 app.on('window-all-closed',()=>{lock();app.quit()})
}

