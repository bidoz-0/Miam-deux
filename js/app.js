// Coquille de l’appli : rendu des pages, écran de démarrage, clavier mobile, mise à jour auto, barre du bas.
function renderProfiles(){
let count=matches().length
profiles.innerHTML='<button class=heart aria-label="Nos matchs ('+count+')" onclick="showMatches()"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linejoin="round"><path d="M12 21 3.6 12.6C-2 6.6 6 0 12 6.5 18 0 26 6.6 20.4 12.6Z"/></svg>'+(count?'<small>'+count+'</small>':'')+'</button><button class=duo aria-label="Mon duo" onclick="duoSettings()"><span>'+avatar()+'</span><span>'+partnerAvatar()+'</span>'+(cloud.user&&cloud.duo?'<i class=liveDot aria-hidden=true></i>':'')+'</button>'
}
function render(){
persist();applyTheme()
pageTitle.textContent=({0:'Découvrir',2:'Nos menus',3:'Courses',4:'Mes recettes',5:'Paramètres'})[page]||'Miam à deux'
renderProfiles()
const tabs=[
[2,'Menus','M5 5H19Q21 5 21 7V19Q21 21 19 21H5Q3 21 3 19V7Q3 5 5 5ZM3 10H21M8 3V7M16 3V7M8 15H9M14 15H15'],
[3,'Courses','M2 3H5L8 16H19L22 7H6M9 20h.5M18 20h.5'],
[0,'Découvrir','M3 8L3.4 2Q3.9 1.3 4.4 2L4.5 7H5.5L5.7 2Q6.2 1.3 6.7 2L6.8 7H7.8L7.9 2Q8.4 1.3 8.9 2L9.1 7H10.1L10.2 2Q10.7 1.3 11.2 2L11.6 8Q11.6 10 9.3 11.2Q8.2 11.8 8.4 14L8.8 20.7A1.5 1.5 0 0 1 5.8 20.7L6.2 14Q6.4 11.8 5.3 11.2Q3 10 3 8ZM19 1.7Q15 3 15 13Q15 14 16 14H18L17.6 20.6A1.5 1.5 0 0 0 20.6 20.6V3Q20.6 1.3 19 1.7Z'],
[4,'Recettes','M12 6Q7 3 2 5V20Q7 18 12 21Q17 18 22 20V5Q17 3 12 6V21'],[5,'Paramètres','M16 7.5a4 4 0 1 1-8 0a4 4 0 1 1 8 0ZM4 21v-1.2C4 16.4 7.4 14 12 14s8 2.4 8 5.8V21Z']]
if(!bar.children.length)bar.innerHTML=tabs.map(([n,t,path])=>'<button aria-label="'+t+'" title="'+t+'" onclick="go('+n+')"><svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.85" stroke-linecap="round" stroke-linejoin="round"><path d="'+path+'"/></svg></button>').join('')
bar.style.setProperty('--pos',tabs.findIndex(a=>a[0]===page))
Array.from(bar.children).forEach((el,k)=>el.setAttribute('aria-current',tabs[k][0]===page?'page':'false'))

if(page===5)return preferences();if(page===4)return cookbook()
if(!page){
const queue=deckIndices(),i=queue[0],d=i==null?null:data[i],nextIdx=queue[1],next=nextIdx==null?null:data[nextIdx],boost=partnerSupers()
const catBar='<div class=catBar>'+Object.entries(FILTER_KINDS).map(([k,f])=>{const n=s.filters[k]?.length||0;return btn(f.emoji+' '+f.label+(n?' · '+n:''),'openFilter(\''+k+'\')',n?'primary':'')}).join('')+(filtersCount()?btn('✕ Effacer','clearFilters()','secondary'):'')+'</div>'
const face=(dish,idx)=>{
const hi=idx!=null&&boost.has(idx),m=dish[8]
const metaBits=[m?.country,m?.pricePer?Number(m.pricePer).toLocaleString('fr-FR',{minimumFractionDigits:2,maximumFractionDigits:2})+'\u00a0€/pers.':'',m?.tier,dish[3]?Number(dish[3])+'\u00a0min':''].filter(Boolean).join(' · ')
const src=photoUrl(dish[5],760,760)
const hits=dishAllergenHits(idx)
const warning=hits.length?'<span class=allergenBadge aria-hidden=true><svg viewBox="0 0 24 24" fill="currentColor"><path d="M10.25 3.8a2 2 0 0 1 3.5 0l9 15.2A2 2 0 0 1 21 22H3a2 2 0 0 1-1.75-3Z"/><path d="M12 9v5m0 3.5v.1" stroke="#fff1bc" stroke-width="2.5" stroke-linecap="round"/></svg><span>'+esc(hits.join(', '))+'</span></span>':''
const label='Voir la recette '+dish[0]+(hits.length?' — Attention, allergènes possibles : '+hits.join(', '):'')
return '<div id=card role=button tabindex=0 aria-label="'+esc(label)+'"><div class=art><div class=food>'+esc(dish[1])+(src?'<img draggable=false decoding=sync alt="" onerror="this.remove()" src="'+esc(src)+'">':'')+'</div>'+warning+'<div class=stamp></div></div><div class=caption><div><small'+(hi?' class=superHint':'')+'>'+(hi?'★ GROSSE ENVIE DE TON DUO':'À DÉCOUVRIR')+'</small><h1>'+esc(dish[0])+'</h1>'+(metaBits?'<div class=cardMeta>'+esc(metaBits)+'</div>':'')+'</div></div></div>'
}
showDeck(catBar+(d?'<div class="deck'+(next?' stacked':'')+'">'+(next?face(next,nextIdx).replace('id=card role=button tabindex=0','class=behind aria-hidden=true'):'')+face(d,i)+'</div>':'<article>'+(catalogLoading&&!data.length?'Chargement des recettes…':catalogError&&!data.some(d=>d[8]?.catalog)?'Recettes indisponibles pour le moment.<p>'+btn('Réessayer','initCloud()','primary')+'</p>':filtersCount()?'Plus aucun plat à découvrir avec ces filtres.':'Tu as vu tous les plats. Ajoute un plat dans Recettes.')+(filtersCount()?'<p>'+btn('Effacer les filtres','clearFilters()','primary')+'</p>':'')+'</article>')+'<div class=actions>'+(d?btn('✕','choose('+i+',false)','primary'):'')+btn('↶','undoVote()','secondary')+(d?btn('★','choose('+i+',true,true)','superBtn'):'')+(d?btn('♥','choose('+i+',true)','primary'):'')+'</div>')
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
