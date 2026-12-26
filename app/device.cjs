const fs=require('node:fs'),path=require('node:path')
const {randomBytes}=require('node:crypto')
const {safeStorage}=require('electron')
const vault=require('./vault.cjs')
function open(root){
 if(!safeStorage.isEncryptionAvailable())throw Error('Windows storage unavailable')
 fs.mkdirSync(root,{recursive:true})
 const keyfile=path.join(root,'device.key')
 if(!fs.existsSync(keyfile)){
 if(fs.readdirSync(root).length)throw Error('Missing device key')
 fs.writeFileSync(keyfile,safeStorage.encryptString(randomBytes(32).toString('base64')),{flag:'wx'})
 }
 const pass=safeStorage.decryptString(fs.readFileSync(keyfile))
 const create=fs.readdirSync(root).every(f=>f==='device.key')
 const v=vault.open(root,'owner',pass,create)
 return v
}
module.exports={open}
