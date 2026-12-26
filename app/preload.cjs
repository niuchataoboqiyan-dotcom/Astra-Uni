const {contextBridge,ipcRenderer}=require('electron')
contextBridge.exposeInMainWorld('astra',{locale:ipcRenderer.sendSync("locale"),call:(method,params)=>ipcRenderer.invoke('astra',method,params),windows:process.platform==='win32',mac:process.platform==='darwin'})
