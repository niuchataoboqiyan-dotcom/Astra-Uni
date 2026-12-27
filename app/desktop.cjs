const {app,Tray,Menu,Notification}=require('electron')
const path=require('node:path')
const icon=path.join(__dirname,'icon.png')
module.exports=function desktop(windowOf,workspace,language){
 let tray=null,quitting=false
 const notices=new Set()
 const t=(zh,en)=>language()==='zh-CN'?zh:en
 function show(){
  const win=windowOf()
  if(!win||win.isDestroyed())return
  if(win.isMinimized())win.restore()
  win.show();win.focus()
 }
 function clear(){
  for(const item of notices)item.close()
  notices.clear()
  tray?.destroy();tray=null
 }
 function sync(){
  const prefs=workspace()?.data.preferences
  if(!prefs?.tray){tray?.destroy();tray=null;return}
  if(!tray){
   tray=new Tray(icon)
   tray.setToolTip('Astra-Uni')
   tray.on('click',show)
  }
  tray.setContextMenu(Menu.buildFromTemplate([
   {label:t('打开 Astra-Uni','Open Astra-Uni'),click:show},
   {type:'separator'},
   {label:t('退出','Quit'),click:()=>{show();app.quit()}}
  ]))
 }
 function notify(kind,source){
  try{
   const win=windowOf(),prefs=source?.data.preferences
   if(source!==workspace()||!prefs||!win||win.isDestroyed())return false
   if(kind!=='test'&&(!prefs[kind]||(!prefs.foreground&&win.isFocused()&&win.isVisible())))return false
   if(!Notification.isSupported())return false
   const text={complete:t('本轮回复已完成。','Replies are ready.'),approval:t('有一项协作请求等待你确认。','A collaboration request needs approval.'),test:t('这是一条测试通知。','This is a test notification.')}
   const item=new Notification({title:'Astra-Uni',body:text[kind],silent:!prefs.sound,icon})
   notices.add(item)
   item.on('click',show)
   for(const event of ['close','failed','click'])item.once(event,()=>notices.delete(item))
   item.show()
   return true
  }catch{return false}
 }
 function attach(win,busy){
  app.on('before-quit',()=>{quitting=true})
  win.on('close',e=>{
   if(!quitting&&tray&&workspace()?.data.preferences?.hideOnClose){e.preventDefault();win.hide();return}
   if(busy()){quitting=false;show()}
  })
 }
 function startup(enable){
  if(process.platform!=='win32')return {supported:false}
  const options={name:'Astra-Uni',path:process.execPath,args:[]}
  if(typeof enable==='boolean')app.setLoginItemSettings({...options,openAtLogin:enable})
  const state=app.getLoginItemSettings(options)
  return {supported:true,enabled:state.openAtLogin&&state.executableWillLaunchAtLogin!==false}
 }
 return {sync,show,clear,attach,notify,startup}
}
