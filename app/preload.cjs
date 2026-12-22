const {contextBridge,ipcRenderer}=require('electron')
contextBridge.exposeInMainWorld('astra',{locale:ipcRenderer.sendSync("locale"),call:(method,params)=>ipcRenderer.invoke('astra',method,params),mac:process.platform==='darwin'})
