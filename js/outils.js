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
  try{
    localStorage.setItem('miamEssai',serialized)
    lastSaved=serialized
    storageFull=false
  }catch{
    // Stockage plein ou bloqué : garder l’appli utilisable et prévenir une seule fois.
    if(!storageFull)setTimeout(()=>note('Stockage du téléphone plein : modifications non enregistrées ici.'),0)
    storageFull=true
  }
  scheduleCloudPush()
}
let storageFull=false
let page=0,timer
const esc=x=>String(x).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;'),matches=()=>data.map((_,i)=>i).filter(i=>s.v.every(v=>v.some(([j,b])=>j===i&&b))),title=i=>data[i]?esc(data[i][1])+' '+esc(data[i][0]):'',list=()=>s.lists[s.l][1],btn=(t,f,c='')=>'<button class="'+c+'" onclick="'+f+'">'+t+'</button>',go=n=>{document.querySelector('main').scrollTop=0;window.scrollTo(0,0);page=n;modal.close();render()},note=(t,ic='')=>{msg.textContent=t;if(ic)msg.insertAdjacentHTML('beforeend',' '+picto(ic));msg.classList.add('show');clearTimeout(timer);timer=setTimeout(()=>{msg.classList.remove('show');timer=setTimeout(()=>msg.textContent='',350)},1800)},pop=h=>{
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
// Pas de closedby=any : le navigateur refermerait la fiche ouverte par le même toucher.
modal.addEventListener('click',e=>{if(e.target===modal){const r=modal.getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)modal.close()}})
function key(t){return t.trim().replace(/\s+/g,' ').normalize('NFC').toLocaleLowerCase('fr')}
function norm(t){return key(t).normalize('NFD').replace(/[\u0300-\u036f]/g,'').replaceAll('œ','oe').replaceAll('æ','ae')}
function uid(p){return p+'_'+Date.now().toString(36)+'_'+Math.random().toString(36).slice(2,7)}
// Une recette reçue du duo vient d’un autre téléphone : ne garder que les types attendus.
function cleanDish(p){
  if(!Array.isArray(p)||typeof p[0]!=='string'||!p[0].trim())return null
  const text=x=>typeof x==='string'?x:'',number=x=>Number.isFinite(+x)?+x:0
  const d=p.slice(0,9)
  d[1]=text(d[1])||'🍽️';d[2]=null;d[3]=number(d[3]);d[4]=text(d[4]);d[5]=text(d[5]);d[6]=text(d[6])
  if(d[7]!=null)d[7]=Array.isArray(d[7])?d[7].map(String):[]
  if(d[8]==null)return d
  const m=d[8]={...d[8]}
  m.parts=(Array.isArray(m.parts)?m.parts:[]).filter(Array.isArray).map(a=>[String(a[0]??''),a[1]??'',String(a[2]??'')])
  m.tools=Array.isArray(m.tools)?m.tools.map(String):[]
  m.people=number(m.people)||2;m.cook=number(m.cook)
  if(m.stepList)m.stepList=(Array.isArray(m.stepList)?m.stepList:[]).map((x,i)=>({n:number(x?.n)||i+1,text:String(x?.text??''),timer:number(x?.timer)}))
  if(m.plansB)m.plansB=Array.isArray(m.plansB)?m.plansB.map(String):[]
  return d
}
