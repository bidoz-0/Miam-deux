// Petits outils partagés : échappement HTML, boutons, navigation entre pages, fenêtre modale, sauvegarde.
function persist(){
  s.recipes=data
  if(s.syncBase)ensureIds()
  let serialized=JSON.stringify(s)
  // Chaque rendu passe ici. Éviter les écritures et les envois sans modification.
  if(serialized===lastSaved)return
  if(!cloud.applying&&s.syncBase&&!s.syncBase.pending&&
    (cloud.user?.id===s.syncBase.user||(!cloud.user&&hasSavedSession()))){
    s.syncBase.pending=true
    serialized=JSON.stringify(s)
  }
  localStorage.setItem('miamEssai',serialized)
  lastSaved=serialized
  scheduleCloudPush()
}
let page=0,timer
const esc=x=>String(x).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;'),matches=()=>data.map((_,i)=>i).filter(i=>s.v.every(v=>v.some(([j,b])=>j===i&&b))),title=i=>data[i]?data[i][1]+' '+esc(data[i][0]):'',list=()=>s.lists[s.l][1],btn=(t,f,c='')=>'<button class="'+c+'" onclick="'+f+'">'+t+'</button>',go=n=>{document.querySelector('main').scrollTop=0;window.scrollTo(0,0);page=n;modal.close();render()},note=t=>{msg.textContent=t;msg.classList.add('show');clearTimeout(timer);timer=setTimeout(()=>{msg.classList.remove('show');timer=setTimeout(()=>msg.textContent='',350)},1800)},pop=h=>{
modal.innerHTML='<div class=dialogHead></div><div class=scrollBody>'+h+'</div><footer></footer>'
const [head,body,foot]=modal.children
const heading=body.querySelector(':scope > h1,:scope > h2')
if(heading)head.prepend(heading)
for(const button of body.querySelectorAll(':scope > button,:scope > form.editor > button')){
if(button.form){button.form.id='dishEditor';button.setAttribute('form','dishEditor')}
foot.append(button)
}
if(!modal.open)modal.showModal();head.tabIndex=-1;head.focus()
body.scrollTop=0
},opts=(a,x)=>a.map(([v,t])=>'<option value="'+v+'" '+(v==x?'selected':'')+'>'+esc(t)+'</option>').join('')
modal.setAttribute('closedby','any')
modal.addEventListener('click',e=>{if(e.target===modal){const r=modal.getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)modal.close()}})
function key(t){return t.trim().replace(/\s+/g,' ').normalize('NFC').toLocaleLowerCase('fr')}
function norm(t){return key(t).normalize('NFD').replace(/[\u0300-\u036f]/g,'').replaceAll('œ','oe').replaceAll('æ','ae')}
function uid(p){return p+'_'+Date.now().toString(36)+'_'+Math.random().toString(36).slice(2,7)}
