// Découvrir : swipe des plats, filtres, votes, matchs.
const CATS=[
['all','Toutes','fork-knife','Tout le catalogue'],
['gros','Bouffe de gros','fire','Généreux & réconfort'],
['flemme','Flemme','lightning','Express & sans prise de tête'],
['healthy','Healthy','bowl-food','Équilibré & léger'],
['recherche','Plus recherché','sparkle','Plats du monde & mijotés'],
['vege','Végé','plant','Sans viande ni poisson']
]
const MEAT_RE=/poulet|bœuf|boeuf|porc|steak|viande|lardon|jambon|saumon|thon|cabillaud|crevette|poisson|saucisse|chorizo|bacon|dinde|canard|agneau|veau/i
function photoUrl(raw,w=760,h=760){
if(!raw)return ''
return /^https?:\/\//.test(raw)?raw:'https://images.unsplash.com/photo-'+raw+'?w='+w+'&fit=crop&h='+h
}
// Précharge en arrière-plan les photos des prochaines cartes : un swipe rapide ne tombe plus sur une carte sans photo.
// Les images restent en mémoire (40 au plus) pour être affichées sans nouveau téléchargement.
const photoCache=new Map()
function preloadPhotos(indices){
for(const i of indices){
const src=photoUrl(data[i]?.[5],760,760)
if(!src||photoCache.has(src))continue
const img=new Image();img.decoding='async';img.src=src;img.decode?.().catch(()=>{})
photoCache.set(src,img)
if(photoCache.size>40)photoCache.delete(photoCache.keys().next().value)
}
}
// Safari affiche l’emoji un instant quand une photo est recréée, même déjà chargée.
// On remet donc à l’écran les images déjà affichées, au lieu des nouvelles identiques.
const photoPool=new Map()
function poolPhotos(root){
for(const img of root.querySelectorAll('.food img,.thumb img')){
const k=img.outerHTML,known=photoPool.get(k)||[]
if(known.includes(img))continue
const ready=known.find(x=>!x.isConnected&&!root.contains(x)&&x.complete&&x.naturalWidth)
if(ready)img.replaceWith(ready);else known.push(img)
// Les plus anciennes photos sortent en premier.
photoPool.delete(k);photoPool.set(k,known.filter(x=>x===img||x.isConnected||x.naturalWidth||!x.complete).slice(-4))
}
while(photoPool.size>60)photoPool.delete(photoPool.keys().next().value)
}
// Appelé après chaque changement de l’écran, avant qu’il ne soit dessiné.
new MutationObserver(()=>{poolPhotos(view);poolPhotos(modal)}).observe(document.body,{childList:true,subtree:true})
function dishCats(i){
const d=data[i];if(!d)return []
const k=key(d[0]),m=d[8],out=new Set(s.cats[k]?[s.cats[k]]:m?.style?[m.style]:[])
const full=(d[0]+' '+d[4]).toLowerCase()
if(!out.size){
if(d[3]<=20)out.add('flemme')
if(/salade|dahl|lentille|légume|legume|bowl|poké|poke|shakshuka|pois chiche|quinoa|soupe|velouté/.test(full))out.add('healthy')
if(/pizza|burger|gratin|lasagne|poutine|tteokbokki|katsudon|raclette|nachos|cheddar|fromage|frite/.test(full))out.add('gros')
if(d[3]>=35||/risotto|gyoza|mafé|mafe|tajine|pad |ceviche|khachapuri|rôti|roti/.test(full))out.add('recherche')
if(!out.size)out.add('flemme')
}
if(Array.isArray(m?.dietary)){if(m.dietary.includes('vegetarien')||m.dietary.includes('vegan'))out.add('vege')}
else if(!MEAT_RE.test(full))out.add('vege')
return [...out]
}
const deckNoise=new Map()
function deckNoiseFor(i){
const k=data[i]?key(data[i][0]):String(i)
if(!deckNoise.has(k))deckNoise.set(k,Math.random()*100)
return deckNoise.get(k)
}
function partnerVotes(){
const other=s.v[1-s.u]||[],map=new Map()
for(const a of other)map.set(a[0],a[1]?(a[2]?'super':'like'):'pass')
return map
}
function partnerSupers(){
const other=s.v[1-s.u]||[]
return new Set(other.filter(a=>a[1]&&a[2]).map(a=>a[0]))
}
function isSuper(i){return s.v.some(v=>v.some(a=>a[0]===i&&a[1]&&a[2]))}
const FLAGS={'france':'🇫🇷','italie':'🇮🇹','espagne':'🇪🇸','portugal':'🇵🇹','grece':'🇬🇷','allemagne':'🇩🇪','belgique':'🇧🇪','suisse':'🇨🇭','suede':'🇸🇪','royaume-uni':'🇬🇧','angleterre':'🇬🇧','irlande':'🇮🇪','pologne':'🇵🇱','georgie':'🇬🇪','turquie':'🇹🇷','liban':'🇱🇧','israel':'🇮🇱','maroc':'🇲🇦','tunisie':'🇹🇳','algerie':'🇩🇿','egypte':'🇪🇬','senegal':'🇸🇳','mali':'🇲🇱','cameroun':'🇨🇲','ethiopie':'🇪🇹','afrique du sud':'🇿🇦','inde':'🇮🇳','thailande':'🇹🇭','vietnam':'🇻🇳','chine':'🇨🇳','japon':'🇯🇵','coree':'🇰🇷','coree du sud':'🇰🇷','indonesie':'🇮🇩','philippines':'🇵🇭','etats-unis':'🇺🇸','usa':'🇺🇸','hawai':'🌺','canada':'🇨🇦','mexique':'🇲🇽','perou':'🇵🇪','bresil':'🇧🇷','argentine':'🇦🇷','jamaique':'🇯🇲','cuba':'🇨🇺','australie':'🇦🇺'}
const flagOf=name=>FLAGS[norm(name)]||'🌍'
function dishCountries(i){
const d=data[i];if(!d)return []
let src=d[8]?.country||''
return [...new Set(String(src).split(/\s*[\/,;]\s*/).map(x=>x.trim()).filter(Boolean))]
}
const FILTER_KINDS={
envie:{label:'Envie',icon:'fork-knife',title:'Envie du moment'},
region:{label:'Région',icon:'globe-hemisphere-west',title:'Région du monde'},
viande:{label:'Viandes',icon:'cow',title:'Viandes et poissons'},
legume:{label:'Légumes',icon:'carrot',title:'Légumes'}
}
const FILTER_OPTS={
viande:[['Volaille','🐔',/poulet|dinde|canard|volaille/],['Bœuf','🐄',/boeuf|steak|veau/],['Porc & charcuterie','🐖',/porc|jambon|lardon|bacon|saucisse|chorizo|charcut/],['Agneau','🐑',/agneau|merguez/],['Poisson','🐟',/saumon|thon|cabillaud|poisson|sardine|colin|truite/],['Fruits de mer','🦐',/crevette|moule|calamar|poulpe|fruits de mer|gambas/]],
legume:[['Tomate','🍅',/tomate/],['Pomme de terre','🥔',/pomme de terre|patate/],['Carotte','🥕',/carotte/],['Courgette','🥒',/courgette|concombre/],['Champignon','🍄',/champignon/],['Oignon & ail','🧅',/oignon|ail\b|echalote|poireau/],['Poivron','🫑',/poivron|piment/],['Salade & verts','🥬',/salade|epinard|chou|roquette|laitue|brocoli/],['Aubergine','🍆',/aubergine/],['Avocat','🥑',/avocat/],['Maïs','🌽',/mais\b/],['Légumineuses','🫘',/lentille|pois chiche|haricot|feve/]]
}
const dishText=i=>norm(data[i][0]+' '+(data[i][4]||''))
function dishHas(kind,id,i){
const o=FILTER_OPTS[kind].find(x=>x[0]===id);return !!o&&o[2].test(dishText(i))
}
function filterOptions(kind){
// les compteurs tiennent compte des autres filtres : on ne compte que les plats encore à découvrir qui y répondent
const v=s.v[s.u]||[],pool=data.map((_,i)=>i).filter(i=>!v.some(a=>a[0]===i)&&matchesFilters(i,kind))
const cnt=(id)=>pool.filter(i=>passFilter(kind,id,i)).length
let ids
if(kind==='envie')return CATS.filter(c=>c[0]!=='all').map(([id,label,em,desc])=>({id,label,emoji:picto(em),desc,n:cnt(id)}))
if(kind==='region'){const m=new Set();data.forEach((_,i)=>dishCountries(i).forEach(c=>m.add(c)));ids=[...m].sort((a,b)=>a.localeCompare(b,'fr')).map(c=>[c,flagOf(c)])}
else ids=FILTER_OPTS[kind].filter(o=>data.some((_,i)=>dishHas(kind,o[0],i))).map(o=>[o[0],o[1]])
return ids.map(([id,em])=>({id,label:id,emoji:em,n:cnt(id)}))
}
function passFilter(kind,id,i){
return kind==='envie'?dishCats(i).includes(id):kind==='region'?dishCountries(i).includes(id):dishHas(kind,id,i)
}
const filtersCount=()=>Object.values(s.filters).reduce((n,a)=>n+(a?.length||0),0)
function matchesFilters(i,except){
return Object.entries(s.filters).every(([kind,ids])=>kind===except||!ids?.length||ids.some(id=>passFilter(kind,id,i)))
}
// Profil (allergènes et équipement) : les plats qui ne conviennent pas ne sont jamais retirés, ils passent seulement en fin de pile
const ALLERGEN_RX=[[/gluten|ble|seigle|orge|avoine/,/pate|farine|pain|tortilla|nouille|lasagne|spaghetti|coquillette|macaroni|penne|rigatoni|fusilli|tagliatelle|linguine|semoule|boulgour|couscous|chapelure|panko|gnocchi|brioche|pita|naan|ravioli|wrap/],[/sarrasin/,/sarrasin|galette/],[/crustace/,/crevette|gambas|crabe|homard|langoustine/],[/mollusque/,/moule|calamar|poulpe|huitre|escargot/],[/oeuf/,/oeuf|mayonnaise/],[/poisson/,/saumon|thon|cabillaud|poisson|sardine|colin|truite|anchois/],[/arachide/,/arachide|cacahuete/],[/soja/,/soja|tofu|edamame|miso/],[/lait|lactose/,/lait(?! de coco)|creme|fromage|mozzarella|cheddar|parmesan|feta|beurre(?! de cacahu)|yaourt|bechamel|raclette|skyr|emmental|gruyere|comte\b|ricotta|mascarpone|pecorino|reblochon|burrata/],[/coque/,/noix|amande|noisette|pistache|cajou|pesto/],[/sesame/,/sesame|tahini/],[/celeri/,/celeri/],[/moutarde/,/moutarde/]]
// Précisions du profil → famille déclarée dans le catalogue (« Blé » doit réagir à « Gluten »).
const ALLERGEN_FAMILY=[[/^(ble|seigle|orge|avoine)s?$/,'gluten'],[/^lactose$/,'lait'],[/^(amande|noisette|noix|pistache)/,'fruits a coque']]
const myAllergens=()=>String(s.allergies||'').split(',').map(x=>x.trim()).filter(Boolean)
function dishAllergenHits(i){
const d=data[i];if(!d)return []
const listed=(Array.isArray(d[8]?.allergens)?d[8].allergens:String(d[8]?.allergy||'').split(',')).map(norm).filter(Boolean),text=dishText(i)
return myAllergens().filter(a=>{
const n=norm(a),family=ALLERGEN_FAMILY.find(([rx])=>rx.test(n))?.[1],names=family?[n,family]:[n]
return names.some(n=>listed.some(x=>x.includes(n)||n.includes(x))||ALLERGEN_RX.some(([name,rx])=>name.test(n)&&rx.test(text)))||(n.length>3&&text.includes(n))
})
}
function dishMissingGear(i){
if(!(Array.isArray(s.gear)&&s.gear.length))return []
return (data[i]?.[8]?.tools||[]).filter(t=>!hasUserGear(t))
}
const profilePenalty=i=>(dishAllergenHits(i).length?-500:0)+Math.max(-300,-150*dishMissingGear(i).length)
function deckIndices(){
const v=s.v[s.u]||[],pv=partnerVotes()
const score=i=>{
const w=pv.get(i)
return deckNoiseFor(i)+profilePenalty(i)+(w==='super'?140:w==='like'?65:w==='pass'?-35:0)
}
return data.map((_,i)=>i)
.filter(i=>!v.some(a=>a[0]===i)&&matchesFilters(i))
.sort((a,b)=>score(b)-score(a))
}
function showMatches(){
const sorted=matches().sort((a,b)=>Number(isSuper(b))-Number(isSuper(a)))
pop('<h1>Nos matchs</h1>'+(sorted.map(i=>'<article><h2>'+title(i)+(isSuper(i)?'<span class=matchBadge>'+picto('star-fill')+' Grosse envie</span>':'')+'</h2>'+btn('Recette','detail('+i+')')+' '+btn(picto('calendar-plus','Planifier'),'scheduleMeal('+i+')','primary')+'</article>').join('')||'<p>Les plats que vous aimez tous les deux apparaîtront ici.</p>'+btn('Découvrir des plats','go(0)','primary')))
}
function openFilter(kind){
const f=FILTER_KINDS[kind],on=s.filters[kind]||[]
pop('<h1>'+picto(f.icon)+' '+esc(f.title)+'</h1><p class=hint>Coche autant de choix que tu veux.</p><div class=fopts>'+filterOptions(kind).map(o=>'<label class=fopt><input type=checkbox '+(on.includes(o.id)?'checked ':(o.n?'':'disabled '))+'data-id="'+esc(o.id)+'" onchange="toggleFilter(\''+kind+'\',this.dataset.id,this.checked)"><span><i class=ico>'+o.emoji+'</i> '+esc(o.label)+' <em>'+o.n+'</em>'+(o.desc?'<small>'+esc(o.desc)+'</small>':'')+'</span></label>').join('')+'</div><div class=authRow>'+btn('Tout décocher','clearFilter(\''+kind+'\')','secondary')+'<button class=primary id=fCount onclick="modal.close()"></button></div>')
fCountUpdate()
}
function fCountUpdate(){
let b=document.getElementById('fCount');if(b){let n=deckIndices().length;b.textContent='Voir '+n+'\u00a0plat'+(n>1?'s':'')}
}
function toggleFilter(kind,id,on){
let a=new Set(s.filters[kind]||[]);on?a.add(id):a.delete(id);s.filters[kind]=[...a]
render();fCountUpdate()
}
function clearFilter(kind){
s.filters[kind]=[];document.querySelectorAll('.fopts input').forEach(x=>x.checked=false);render();fCountUpdate()
}
function clearFilters(){s.filters={};render()}
const reducedMotion=window.matchMedia('(prefers-reduced-motion: reduce)')
function mark(el,yes,amount,sup=false){
let tag=el.querySelector('.stamp'),mode=sup?'super':yes?'yes':'no'
if(tag.dataset.mode!==mode){
tag.dataset.mode=mode
tag.innerHTML=sup?'GROSSE ENVIE '+picto('star-fill'):yes?'CHAUD '+picto('fire-fill'):'PAS CE SOIR'
tag.classList.toggle('no',!yes&&!sup)
tag.classList.toggle('super',sup)
}
tag.style.opacity=amount
}
function choose(i,b,sup=false){
let card=document.querySelector('#card')
if(!card||card.dataset.busy)return
card.dataset.busy='1'
mark(card,b,1,sup)
const deck=card.parentElement
deck.classList.remove('moving','settling')
deck.classList.add('leaving')
deck.style.setProperty('--p','1')
if(reducedMotion.matches||!card.animate)return vote(i,b,sup)
const cx=Number(card.dataset.dx)||0,cy=Number(card.dataset.dy)||0
const from=card.style.transform||getComputedStyle(card).transform
const end=sup
?'translate3d('+Math.round(cx*1.3)+'px,-118%,0) rotate('+(cx/22).toFixed(1)+'deg) scale(.94)'
:'translate3d('+((b?1:-1)*122)+'%,'+Math.round(Math.max(-140,Math.min(80,cy*.9)))+'px,0) rotate('+((b?1:-1)*15)+'deg)'
card.animate([{transform:from,opacity:1},{transform:end,opacity:0}],{duration:220,easing:'cubic-bezier(.25,0,.6,.45)',fill:'forwards'}).onfinish=()=>{if(card.isConnected)vote(i,b,sup)}
}
function bindSwipe(el,i){
const deck=el.parentElement
const stamp=el.querySelector('.stamp')
let start,raf=0,lastX=0,lastY=0
function cancelRaf(){if(raf){cancelAnimationFrame(raf);raf=0}}
function paint(){
raf=0
if(!start)return
const x=lastX,y=lastY,dy=y>0?y*.45:y
el.dataset.dx=x;el.dataset.dy=dy
const rot=reducedMotion.matches?0:x/22
el.style.transform='translate3d('+x+'px,'+dy+'px,0) rotate('+rot+'deg)'
deck.style.setProperty('--p',Math.min(1,Math.hypot(x,dy)/140).toFixed(3))
const up=y<-20&&-y>Math.abs(x)*1.05
if(up)mark(el,true,Math.min(1,Math.max(0,(-y-18)/70)),true)
else mark(el,x>0,Math.min(1,Math.max(0,(Math.abs(x)-10)/65)),false)
}
el.onkeydown=e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();detail(i)}}
el.onpointerdown=e=>{
if(!e.isPrimary||e.button!==0||el.dataset.busy)return
cancelRaf()
el.getAnimations().forEach(a=>a.cancel())
deck.classList.remove('settling')
start=[e.clientX,e.clientY,e.timeStamp,false];lastX=0;lastY=0
el.setPointerCapture(e.pointerId)
}
function reset(){
cancelRaf()
start=null;stamp.style.opacity=0
el.dataset.dx='';el.dataset.dy=''
const from=el.style.transform
el.style.transform=''
deck.classList.remove('moving')
deck.style.setProperty('--p','0')
if(from&&!reducedMotion.matches){
deck.classList.add('settling')
el.animate([{transform:from},{transform:'translate3d(0,0,0) rotate(0deg)'}],{duration:260,easing:'cubic-bezier(.22,.9,.3,1.06)'}).onfinish=()=>{if(!start)deck.classList.remove('settling')}
}else deck.classList.remove('settling')
}
el.onpointermove=e=>{
if(!start||!e.isPrimary)return
lastX=e.clientX-start[0];lastY=e.clientY-start[1]
const dist=Math.hypot(lastX,lastY)
if(dist>6)start[3]=true
if(dist>2&&!deck.classList.contains('moving'))deck.classList.add('moving')
if(!raf)raf=requestAnimationFrame(paint)
}
el.oncontextmenu=e=>e.preventDefault();el.onpointercancel=reset;el.onlostpointercapture=()=>{if(start)reset()}
el.onpointerup=e=>{
if(!start||!e.isPrimary)return
cancelRaf()
const x=e.clientX-start[0],y=e.clientY-start[1],dt=Math.max(1,e.timeStamp-start[2])
const vx=x/dt,vy=y/dt,wasDrag=start[3]
const dy=y>0?y*.45:y
if(wasDrag){
el.dataset.dx=x;el.dataset.dy=dy
el.style.transform='translate3d('+x+'px,'+dy+'px,0) rotate('+(reducedMotion.matches?0:x/22)+'deg)'
}
if(y<-70&&-y>Math.abs(x)*1.05||vy<-.55&&-y>36&&-y>Math.abs(x)*1.05){start=null;choose(i,true,true)}
else if(Math.abs(x)>=Math.abs(y)*.8&&(Math.abs(x)>el.clientWidth*.23||Math.abs(x)>32&&Math.abs(vx)>.5)){start=null;choose(i,x>0,false)}
else{const tap=!wasDrag&&dt<350&&Math.hypot(x,y)<8;reset();if(tap)detail(i)}
}
let labels=['Passer','Annuler le dernier vote','Grosse envie','Aimer']
document.querySelectorAll('.actions button').forEach((b,j)=>b.setAttribute('aria-label',labels[j]||''))
}
// Garde la carte déjà affichée : la recréer ferait clignoter sa photo, le temps que le téléphone la redécode.
function showDeck(html){
const box=document.createElement('template');box.innerHTML=html
const card=box.content.querySelector('#card'),deck=view.querySelector('.deck')
const kept=card&&deck&&[...deck.children].find(el=>el.innerHTML===card.innerHTML)
if(!kept){view.innerHTML=html;return}
for(const {name} of [...kept.attributes])kept.removeAttribute(name)
for(const {name,value} of card.attributes)kept.setAttribute(name,value)
for(const el of [...deck.children])if(el!==kept)el.remove()
const fresh=card.parentElement,behind=fresh.querySelector('.behind')
if(behind)kept.before(behind)
deck.className=fresh.className;deck.removeAttribute('style')
for(const el of [...view.children])if(el!==deck)el.remove()
let before=true
for(const el of [...box.content.children])if(el===fresh)before=false;else if(before)deck.before(el);else view.append(el)
}
function vote(i,b,sup=false){s.v[s.u].push(sup?[i,true,true]:[i,b]);render();if(matches().includes(i))celebrate(i);else note(sup?'Grosse envie (prioritaire pour ton duo)':b?'Coup de cœur':'Passé',sup?'star-fill':b?'heart-fill':'')}
function undoVote(){if(document.querySelector("#card")?.dataset.busy)return;if(s.v[s.u].pop()){render();note('Vote annulé')}else note('Aucun vote à annuler')}
let matchTimer
function celebrate(i){
clearTimeout(matchTimer)
let stars=Array.from({length:10},(_,k)=>{
let a=k*Math.PI/5
return '<i style="--x:'+Math.round(Math.cos(a)*78)+'px;--y:'+Math.round(Math.sin(a)*54)+'px">'+picto(k%2?'sparkle-fill':'heart-fill')+'</i>'
}).join('')
matchFx.innerHTML='<div class=matchToast>'+stars+'<strong>'+picto('heart-fill')+'</strong><span>Ça matche !<small>'+title(i)+'</small></span></div>'
const heartBtn=profiles.querySelector('.heart')
if(heartBtn){heartBtn.classList.remove('pop');void heartBtn.offsetWidth;heartBtn.classList.add('pop')}
matchTimer=setTimeout(()=>matchFx.innerHTML='',1700)
}
