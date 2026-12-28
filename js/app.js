// Coquille de l’appli : rendu des pages, écran de démarrage, clavier mobile, mise à jour auto, barre du bas.
function renderProfiles(){
let count=matches().length
profiles.innerHTML='<button class=heart aria-label="Nos matchs ('+count+')" onclick="showMatches()">'+picto('heart')+(count?'<small>'+count+'</small>':'')+'</button><button class=duo aria-label="Mon duo" onclick="duoSettings()"><span>'+avatar()+'</span><span>'+partnerAvatar()+'</span>'+(cloud.user&&cloud.duo?'<i class=liveDot aria-hidden=true></i>':'')+'</button>'
}
function render(){
persist();applyTheme()
pageTitle.textContent=({0:'Découvrir',2:'Nos menus',3:'Courses',4:'Mes recettes',5:'Paramètres'})[page]||'Miam à deux'
renderProfiles()
const tabs=[[2,'Menus','calendar-dots'],[3,'Courses','basket'],[0,'Découvrir','fork-knife'],[4,'Recettes','book-open-text'],[5,'Paramètres','user']]
if(!bar.children.length)bar.innerHTML=tabs.map(([n,t,ic])=>'<button aria-label="'+t+'" title="'+t+'" onclick="go('+n+')">'+picto(ic)+picto(ic+'-fill')+'</button>').join('')
bar.style.setProperty('--pos',tabs.findIndex(a=>a[0]===page))
Array.from(bar.children).forEach((el,k)=>el.setAttribute('aria-current',tabs[k][0]===page?'page':'false'))

if(page===5)return preferences();if(page===4)return cookbook()
if(!page){
const queue=deckIndices(),i=queue[0],d=i==null?null:data[i],nextIdx=queue[1],next=nextIdx==null?null:data[nextIdx],boost=partnerSupers()
const catBar='<div class=catBar>'+Object.entries(FILTER_KINDS).map(([k,f])=>{const n=s.filters[k]?.length||0;return btn(picto(f.icon)+' '+f.label+(n?' · '+n:''),'openFilter(\''+k+'\')',n?'primary':'')}).join('')+(filtersCount()?btn(picto('x')+' Effacer','clearFilters()','secondary'):'')+'</div>'
const face=(dish,idx)=>{
const hi=idx!=null&&boost.has(idx),m=dish[8]
const metaBits=[m?.country,m?.pricePer?Number(m.pricePer).toLocaleString('fr-FR',{minimumFractionDigits:2,maximumFractionDigits:2})+'\u00a0€/pers.':'',m?.tier,dish[3]?Number(dish[3])+'\u00a0min':''].filter(Boolean).join(' · ')
const src=photoUrl(dish[5],760,760)
const hits=dishAllergenHits(idx)
const warning=hits.length?'<span class=allergenBadge aria-hidden=true>'+picto('warning')+'<span>'+esc(hits.join(', '))+'</span></span>':''
const label='Voir la recette '+dish[0]+(hits.length?' — Attention, allergènes possibles : '+hits.join(', '):'')
return '<div id=card role=button tabindex=0 aria-label="'+esc(label)+'"><div class=art><div class=food>'+esc(dish[1])+(src?'<img draggable=false decoding=sync alt="" onerror="this.remove()" src="'+esc(src)+'">':'')+'</div>'+warning+'<div class=stamp></div></div><div class=caption><div><small'+(hi?' class=superHint':'')+'>'+(hi?picto('star-fill')+' GROSSE ENVIE DE TON DUO':'À DÉCOUVRIR')+'</small><h1>'+esc(dish[0])+'</h1>'+(metaBits?'<div class=cardMeta>'+esc(metaBits)+'</div>':'')+'</div></div></div>'
}
showDeck(catBar+(d?'<div class="deck'+(next?' stacked':'')+'">'+(next?face(next,nextIdx).replace('id=card role=button tabindex=0','class=behind aria-hidden=true'):'')+face(d,i)+'</div>':'<article>'+(catalogLoading&&!data.length?'Chargement des recettes…':catalogError&&!data.some(d=>d[8]?.catalog)?'Recettes indisponibles pour le moment.<p>'+btn('Réessayer','initCloud()','primary')+'</p>':filtersCount()?'Plus aucun plat à découvrir avec ces filtres.':'Tu as vu tous les plats. Ajoute un plat dans Recettes.')+(filtersCount()?'<p>'+btn('Effacer les filtres','clearFilters()','primary')+'</p>':'')+'</article>')+'<div class=actions>'+(d?btn(picto('x','Passer'),'choose('+i+',false)','primary'):'')+btn(picto('arrow-counter-clockwise','Annuler le dernier vote'),'undoVote()','secondary')+(d?btn(picto('star-fill','Grosse envie'),'choose('+i+',true,true)','superBtn'):'')+(d?btn(picto('heart-fill','J’aime'),'choose('+i+',true)','primary'):'')+'</div>')
if(d)bindSwipe(document.querySelector('#card'),i)
preloadPhotos(queue.slice(1,7))
}

if(page!==2)warmWeek()
if(page==2)week()
if(page==3)renderGroceries()
}
// Écran de démarrage : masque le chargement (rendu, session, catalogue), puis s'efface
const splashStart=performance.now()
function hideSplash(){
const el=document.getElementById('splash');if(!el)return
setTimeout(()=>{el.classList.add('out');setTimeout(()=>el.remove(),500)},Math.max(0,750-(performance.now()-splashStart)))
}
// Champs texte : on remonte le champ au-dessus du clavier, puis on revient à la position d'avant le clic
const TEXTFIELD='input:not([type=checkbox]):not([type=radio]):not([type=file]):not([type=range]):not([type=button]):not([type=submit]),textarea'
let backY=null
const typing=()=>document.activeElement?.matches?.(TEXTFIELD)
function restoreScroll(){
if(typing())return
let y=backY,m=document.querySelector('main');backY=null;window.scrollTo(0,0);if(y!=null)m.scrollTop=y
}
window.addEventListener('focusin',e=>{
let el=e.target;if(!el.matches?.(TEXTFIELD)||el.closest('dialog'))return
if(backY==null)backY=document.querySelector('main').scrollTop
})
window.addEventListener('focusout',()=>setTimeout(restoreScroll,120))
window.visualViewport?.addEventListener('resize',()=>{if(window.visualViewport.height>window.innerHeight*.85)restoreScroll()})
// Mise à jour auto : si GitHub Pages sert une version plus récente que celle en cache, on recharge.
async function checkUpdate(){
if(!location.protocol.startsWith('http')||recovering||recoveryLink||s.syncBase?.pending||cookState.timers.size)return
try{
const r=await fetch(location.pathname,{cache:'reload'})
const fresh=Date.parse(r.headers.get('last-modified')),mine=Date.parse(document.lastModified)
if(fresh-mine>2000&&!cookState.timers.size&&sessionStorage.miamReload!==String(fresh)){sessionStorage.miamReload=fresh
// Rafraîchit aussi les fichiers CSS et JS en cache, pour ne pas mélanger ancienne et nouvelle version
await Promise.all([...document.querySelectorAll('script[src],link[rel=stylesheet]')].map(e=>fetch(e.src||e.href,{cache:'reload'}).catch(()=>{})))
location.reload()}
}catch{}
}
document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='visible')checkUpdate()})
function slidingNav(nav){
const pages=[2,3,0,4,5]
let drag=null
const clamp=x=>Math.max(0,Math.min(pages.length-1,x))
const set=x=>nav.style.setProperty('--pos',x)
nav.onpointerdown=e=>{
 if(drag||!e.isPrimary||e.button!==0)return
 const target=e.target.closest('button')
 if(!target)return
 const a=nav.children[0].getBoundingClientRect()
 const step=nav.children[1].getBoundingClientRect().left-a.left
 drag={id:e.pointerId,x:e.clientX,step,offset:pages.indexOf(page)===Array.from(nav.children).indexOf(target)?pages.indexOf(page)-(e.clientX-a.left)/step+.5:0,left:a.left}
 target.setPointerCapture(e.pointerId)
}
function position(x){return clamp((x-drag.left)/drag.step-.5+drag.offset)}
nav.onpointermove=e=>{
 if(!drag||drag.id!==e.pointerId)return
 if(!drag.moved&&Math.abs(e.clientX-drag.x)<5)return
 drag.moved=true
 nav.classList.add('drag')
 set(position(e.clientX))
}
function end(e){
 if(!drag||drag.id!==e.pointerId)return
 const moved=drag.moved
 const k=e.type==='pointerup'&&moved?Math.round(position(e.clientX)):pages.indexOf(page)
 drag=null
 if(!moved)return
 nav.classList.remove('drag')
 set(k)
 if(e.type==='pointerup'){
 const swallow=ev=>{ev.preventDefault();ev.stopImmediatePropagation()}
 nav.addEventListener('click',swallow,{capture:true,once:true})
 setTimeout(()=>nav.removeEventListener('click',swallow,true),0)
 if(page!==pages[k])go(pages[k])
 }
}
nav.onpointerup=nav.onpointercancel=nav.onlostpointercapture=end
}
