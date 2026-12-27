const {randomUUID}=require('node:crypto')
const defaults={members:null,discover:true,bios:false,status:false,history:false,mention:'ask',delegate:'ask',limit:6}
function rules(p){return {...defaults,...p.policy}}
function validate(x,slots){
 if(!x||!Array.isArray(x.members)||!x.members.length||!x.members.every(id=>slots.some(s=>s&&s.uuid===id)))throw Error('members')
 const p={members:[...new Set(x.members)]}
 for(const k of ['discover','bios','status','history'])p[k]=x[k]===true
 for(const k of ['mention','delegate'])p[k]=['ask','allow'].includes(x[k])?x[k]:'deny'
 if(!p.discover)Object.assign(p,{bios:false,status:false,mention:'deny',delegate:'deny',history:false})
 p.limit=Math.min(20,Math.max(1,Math.trunc(Number(x.limit)||6)))
 return p
}
function library({data,save}){
 const {slots,projects}=data
 const accounts=data.accounts??=[]
 function bind(s){
  if(!s)return s
  if(!s.accountId){
   s.accountId=s.uuid
   accounts.push({id:s.uuid,label:s.name,type:s.type,base:s.base,key:s.key,existingHome:s.existingHome,model:s.model})
  }
  const a=accounts.find(a=>a.id===s.accountId)
  if(!a)throw Error('Missing account')
  for(const key of ['type','base','key','existingHome']){
   delete s[key]
   Object.defineProperty(s,key,{get:()=>a[key],configurable:true})
  }
  return s
 }
 slots.forEach(bind)
 function transaction(f){
  const prev=JSON.stringify(data)
  try{f();save()}catch(e){
   const old=JSON.parse(prev)
   accounts.splice(0,accounts.length,...old.accounts)
   slots.splice(0,slots.length,...old.slots.map(bind))
   for(const id of Object.keys(projects))delete projects[id]
   Object.assign(projects,old.projects)
   throw e
  }
 }
 function edit(x){
  const a=accounts.find(a=>a.id===x.accountId),i=x.i,prev=slots[i]
  if(!a||!Number.isInteger(i)||i<0||i>slots.length||(!prev&&i!==slots.length))throw Error('agent')
  const name=x.name.trim(),model=x.model.trim()
  if(!/^[\p{L}\p{N}_-]{1,18}$/u.test(name)||/^(everyone|所有人)$/i.test(name)||slots.some((s,j)=>s&&i!==j&&s.name.toLowerCase()===name.toLowerCase()))throw Error('name')
  if((!model&&a.type==='api')||model.startsWith("-")||model.length>179||/[\r\n\0]/.test(model)||!Number.isInteger(x.avatar)||x.avatar<0||x.avatar>8)throw Error('model')
  transaction(()=>{
   slots[i]=bind({uuid:prev?.uuid||randomUUID(),accountId:a.id,name,model,avatar:x.avatar,bio:x.bio.trim().slice(0,300),instructions:x.instructions.trim().slice(0,4000)})
   for(const p of Object.values(projects)){
    if(p.sessions)delete p.sessions[i]
    if(p.followups)p.followups=p.followups.filter(f=>f.agent!==i)
   }
  })
 }
 function remove(i){
  transaction(()=>{
   const uuid=slots[i].uuid
   slots[i]=null
   for(const p of Object.values(projects)){
    if(p.policy?.members)p.policy.members=p.policy.members.filter(id=>id!==uuid)
    if(p.sessions)delete p.sessions[i]
    if(p.followups)p.followups=p.followups.filter(f=>f.agent!==i)
   }
  })
 }
 return {accounts,edit,remove,transaction,bind}
}
function controller(onPending=()=>{}){
 const abort=new AbortController(),states={},pending=new Map()
 let paused=false,resume=[]
 const checkpoint=async()=>{
  if(paused)await new Promise(r=>resume.push(r))
  abort.signal.throwIfAborted()
 }
 function allow(mode,from,to,kind){
  if(mode==='deny'||abort.signal.aborted)return false
  if(mode==='allow')return true
  const token=randomUUID()
  return new Promise(resolve=>{pending.set(token,{token,from,to,kind,resolve});onPending()})
 }
 function control({action,token}){
  if(action==='pause')paused=true
  if(action==='stop'||action==='resume'){
   paused=false
   if(action==='stop'){
    abort.abort()
    for(const p of pending.values())p.resolve(false)
    pending.clear()
   }
   resume.splice(0).forEach(f=>f())
  }
  if(['accept','reject'].includes(action)&&pending.has(token)){
   pending.get(token).resolve(action==='accept');pending.delete(token)
  }
 }
 return {signal:abort.signal,states,checkpoint,allow,control,snapshot:()=>({paused,states,pending:[...pending.values()].map(({resolve,...p})=>p)})}
}
module.exports={library,controller,rules,validate}
