(()=>{
const id=x=>document.getElementById(x),ui=id('ui'),sky=id('sky'),side=ui.querySelector('aside'),feed=id('feed'),en=document.documentElement.lang==='en'
if(window.astra.windows){
 document.documentElement.classList.add('winOverlay')
 const grip=document.createElement('div')
 grip.id='windowGrip'
 grip.setAttribute('aria-hidden','true')
 document.body.append(grip)
}
const art=document.createElement('img')
art.src=window.baked[0];art.alt=''
document.querySelector('#gate .orbit').append(art)
const label=(a,b)=>en?b:a
const relayout=()=>requestAnimationFrame(()=>window.relayout?.())
id('mention').onclick=e=>{e.stopPropagation();id('quick').classList.toggle('open')}
document.addEventListener('click',e=>{if(!e.target.closest('#mention'))id('quick').classList.remove('open')})
id('peers').onclick=()=>id('studio').click()
id('openNotes').onclick=()=>id(id('book').hidden?'shared':'conversation').click()
id('accountBtn').onkeydown=e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();id('accountBtn').click()}}
id('search').onclick=()=>{const f=id('filter');f.hidden=!f.hidden;f.value='';filter();if(!f.hidden)f.focus();relayout()}
function filter(){for(const row of id('projects').querySelectorAll('.project'))row.hidden=!row.firstElementChild.title.toLowerCase().includes(id('filter').value.toLowerCase())}
id('filter').oninput=filter
new MutationObserver(filter).observe(id('projects'),{childList:true})
for(const [key,zh,eng] of [['mention','提及成员','Mention'],['send','发送','Send'],['peers','成员与协作','Members and collaboration'],['attach','添加附件','Attach'],['pause','暂停或继续动效','Pause or resume animation'],['color','切换主题色','Switch accent']]){
 id(key).title=label(zh,eng);id(key).setAttribute('aria-label',id(key).title)
}
function sideState(){
 const hidden=document.body.classList.contains('hide')
 document.body.classList.toggle('collapsed',hidden)
 id('toggle').setAttribute('aria-expanded',String(!hidden))
 id('toggle').title=hidden?label('展开项目','Expand projects'):label('收起项目','Collapse projects')
 relayout()
}
const sync=()=>{
 const empty=!feed.hidden&&!feed.querySelector('.msg,.mine,.note')
 ui.classList.toggle('empty',empty)
 if(empty&&sky.parentNode!==feed)feed.prepend(sky)
 if(!empty&&sky.parentNode!==side){side.querySelector('h1').after(sky);feed.scrollTop=feed.scrollHeight}
 id('openNotes').classList.toggle('current',feed.hidden)
 relayout()
}
new MutationObserver(sync).observe(feed,{attributes:true,attributeFilter:['hidden'],childList:true})
new MutationObserver(sideState).observe(document.body,{attributes:true,attributeFilter:['class']})
function peers(){
 const buttons=[...id('quick').querySelectorAll('button:has(.portrait)')],b=id('peers')
 b.replaceChildren()
 buttons.slice(0,5).forEach((x,k)=>{let av=document.createElement('span');av.className='av';av.title=x.textContent;const img=x.querySelector('.portrait').cloneNode(true);av.append(img);b.append(av)})
 if(!buttons.length)b.textContent='＋'
}
new MutationObserver(peers).observe(id('quick'),{childList:true})
document.addEventListener('keydown',e=>{if(document.querySelector('dialog[open]'))return
 if(e.key==='Escape'){id('quick').classList.remove('open');if(!id('filter').hidden)id('search').click()}
 if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='b'){e.preventDefault();id('toggle').click()}})
if(en){id('search').querySelector('span').textContent='Search projects';id('filter').placeholder='Search projects';id('conversation').textContent='Back to chat';id('peers').title='Members and collaboration';side.querySelector('.caption').textContent='Projects'}
document.body.classList.toggle('collapsed',document.body.classList.contains('hide'))
sideState();sync();peers()
})()