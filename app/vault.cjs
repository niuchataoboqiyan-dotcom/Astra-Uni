const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto')
const derive=(pass,salt)=>crypto.scryptSync(pass,salt,32,{N:32768,r:8,p:1,maxmem:64*1024*1024})
function open(base,user,pass,create){
 user=user.trim().normalize('NFC')
 if(!user||user.length>36||pass.length<8||pass.length>256)throw Error('用户名为 1 至 36 个字，密码至少 8 位')
 const id=crypto.createHash('sha256').update(user.toLowerCase()).digest('hex')
 const dir=path.join(base,id),db=path.join(dir,'space.dat')
 if(create===fs.existsSync(db))throw Error(create?'用户名已存在':'用户名或密码错误')
 fs.mkdirSync(dir,{recursive:true,mode:0o700})
 const raw=create?null:fs.readFileSync(db)
 const salt=create?crypto.randomBytes(16):raw.subarray(0,16)
 const key=derive(pass,salt)
 let data
 if(create)data={user,slots:[],memberFormat:2,projects:{main:{name:global.astraT?.('我的第一个项目')||'My first project',messages:[]}},drafts:{}}
 else try{
 const decipher=crypto.createDecipheriv('aes-256-gcm',key,raw.subarray(16,28));decipher.setAuthTag(raw.subarray(28,44))
 data=JSON.parse(Buffer.concat([decipher.update(raw.subarray(44)),decipher.final()]).toString())
 }catch{key.fill(0);throw Error('用户名或密码错误，或数据已损坏')}
 if(!create&&!data.accounts&&!fs.existsSync(db+'.pre08'))fs.copyFileSync(db,db+'.pre08',fs.constants.COPYFILE_EXCL)
 function save(){
 const iv=crypto.randomBytes(12),cipher=crypto.createCipheriv('aes-256-gcm',key,iv)
 const body=Buffer.concat([cipher.update(JSON.stringify(data)),cipher.final()])
 const tmp=db+'.tmp'
 fs.writeFileSync(tmp,Buffer.concat([salt,iv,cipher.getAuthTag(),body]),{mode:0o600})
 fs.renameSync(tmp,db)
 }
 if(create)save()
 return {dir,data,save,lock:()=>key.fill(0)}
}
module.exports={open}
