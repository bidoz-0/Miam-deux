// Découvrir : swipe des plats, filtres, votes, matchs.
const CATS=[
['all','Toutes','🍽️','Tout le catalogue'],
['gros','Bouffe de gros','🔥','Généreux & réconfort'],
['flemme','Flemme','⚡','Express & sans prise de tête'],
['healthy','Healthy','🥗','Équilibré & léger'],
['recherche','Plus recherché','✨','Plats du monde & mijotés'],
['vege','Végé','🌿','Sans viande ni poisson']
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
envie:{label:'Envie',emoji:'🍽️',title:'Envie du moment'},
region:{label:'Région',emoji:'🌍',title:'Région du monde'},
viande:{label:'Viandes',emoji:'🥩',title:'Viandes et poissons'},
legume:{label:'Légumes',emoji:'🥕',title:'Légumes'}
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
if(kind==='envie')return CATS.filter(c=>c[0]!=='all').map(([id,label,em,desc])=>({id,label,emoji:em,desc,n:cnt(id)}))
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
function deckIndices(){
const v=s.v[s.u]||[],pv=partnerVotes()
const score=i=>{
const w=pv.get(i)
return deckNoiseFor(i)+(w==='super'?140:w==='like'?65:w==='pass'?-35:0)
}
return data.map((_,i)=>i)
.filter(i=>!v.some(a=>a[0]===i)&&matchesFilters(i))
.sort((a,b)=>score(b)-score(a))
}
function showMatches(){
const sorted=matches().sort((a,b)=>Number(isSuper(b))-Number(isSuper(a)))
pop('<h1>Nos matchs</h1>'+(sorted.map(i=>'<article><h2>'+title(i)+(isSuper(i)?'<span class=matchBadge>★ Grosse envie</span>':'')+'</h2>'+btn('Recette','detail('+i+')')+' '+btn('📅','scheduleMeal('+i+')','primary')+'</article>').join('')||'<p>Les plats que vous aimez tous les deux apparaîtront ici.</p>'+btn('Découvrir des plats','go(0)','primary')))
}
function openFilter(kind){
const f=FILTER_KINDS[kind],on=s.filters[kind]||[]
pop('<h1>'+f.emoji+' '+esc(f.title)+'</h1><p class=hint>Coche autant de choix que tu veux.</p><div class=fopts>'+filterOptions(kind).map(o=>'<label class=fopt><input type=checkbox '+(on.includes(o.id)?'checked ':(o.n?'':'disabled '))+'data-id="'+esc(o.id)+'" onchange="toggleFilter(\''+kind+'\',this.dataset.id,this.checked)"><span><i class=ico>'+o.emoji+'</i> '+esc(o.label)+' <em>'+o.n+'</em>'+(o.desc?'<small>'+esc(o.desc)+'</small>':'')+'</span></label>').join('')+'</div><div class=authRow>'+btn('Tout décocher','clearFilter(\''+kind+'\')','secondary')+'<button class=primary id=fCount onclick="modal.close()"></button></div>')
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
let tag=el.querySelector('.stamp')
tag.textContent=sup?'GROSSE ENVIE ★':yes?'CHAUD 🔥':'PAS CE SOIR'
tag.classList.toggle('no',!yes&&!sup)
tag.classList.toggle('super',sup)
tag.style.opacity=amount
}
function choose(i,b,sup=false){
let card=document.querySelector('#card')
if(!card||card.dataset.busy)return
card.dataset.busy='1'
mark(card,b,1,sup)
card.parentElement.classList.add('leaving')
if(reducedMotion.matches||!card.animate)return vote(i,b,sup)
let end=sup?'translateY(-115%) scale(.94)':'translateX('+(b?1:-1)*118+'%) rotate('+(b?1:-1)*14+'deg)'
card.animate([{transform:getComputedStyle(card).transform,opacity:1},{transform:end,opacity:0}],{duration:190,easing:'cubic-bezier(.3,0,.7,.4)',fill:'forwards'}).onfinish=()=>{if(card.isConnected)vote(i,b,sup)}
}
function bindSwipe(el,i){
const stamp=el.querySelector('.stamp')
let start
el.onkeydown=e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();detail(i)}}
el.onpointerdown=e=>{
if(!e.isPrimary||e.button!==0||el.dataset.busy)return
el.getAnimations().forEach(a=>a.cancel())
start=[e.clientX,e.clientY,e.timeStamp];el.setPointerCapture(e.pointerId)
}
function reset(){
start=null;stamp.style.opacity=0;el.parentElement.classList.remove('moving')
let from=el.style.transform
el.style.transform=''
if(from&&!reducedMotion.matches){el.parentElement.classList.add('moving');el.animate([{transform:from},{transform:'none'}],{duration:230,easing:'cubic-bezier(.2,.85,.25,1.12)'}).onfinish=()=>{if(!start&&el.parentElement)el.parentElement.classList.remove('moving')}}
}
el.onpointermove=e=>{
if(!start||!e.isPrimary)return
let x=e.clientX-start[0],y=e.clientY-start[1]
if(Math.hypot(x,y)>8)start[3]=true
if(y<-14&&Math.abs(y)>Math.abs(x)){
el.style.transform='translate3d(0,'+y+'px,0)'
mark(el,true,Math.min(1,Math.abs(y)/75),true)
el.parentElement.classList.add('moving')
return
}
if(Math.abs(x)<4){stamp.style.opacity=0;el.style.transform='';el.parentElement.classList.remove('moving');return}
el.style.transform='translate3d('+x+'px,0,0) rotate('+(reducedMotion.matches?0:x/25)+'deg)'
mark(el,x>0,Math.min(1,Math.abs(x)/60),false)
el.parentElement.classList.add('moving')
}
el.oncontextmenu=e=>e.preventDefault();el.onpointercancel=reset;el.onlostpointercapture=()=>{if(start)reset()}
el.onpointerup=e=>{
if(!start||!e.isPrimary)return
let x=e.clientX-start[0],dt=Math.max(1,e.timeStamp-start[2]),y=e.clientY-start[1]
if(y<-70&&Math.abs(y)>Math.abs(x)){start=null;choose(i,true,true)}
else if(Math.abs(x)>Math.abs(y)&&(Math.abs(x)>el.clientWidth*.23||Math.abs(x)>32&&Math.abs(x)/dt>.55)){start=null;choose(i,x>0,false)}
else{const tap=!start[3]&&dt<350&&Math.hypot(x,y)<8;reset();if(tap)detail(i)}
}
let labels=['Passer','Annuler le dernier vote','Grosse envie','Aimer']
document.querySelectorAll('.actions button').forEach((b,j)=>b.setAttribute('aria-label',labels[j]||''))
}
function vote(i,b,sup=false){s.v[s.u].push(sup?[i,true,true]:[i,b]);render();if(matches().includes(i))celebrate(i);else note(sup?'Grosse envie ★ (prioritaire pour ton duo)':b?'Coup de cœur ♥':'Passé')}
function undoVote(){if(document.querySelector("#card")?.dataset.busy)return;if(s.v[s.u].pop()){render();note('Vote annulé')}else note('Aucun vote à annuler')}
let matchTimer
function celebrate(i){
clearTimeout(matchTimer)
let stars=Array.from({length:10},(_,k)=>{
let a=k*Math.PI/5
return '<i style="--x:'+Math.round(Math.cos(a)*78)+'px;--y:'+Math.round(Math.sin(a)*54)+'px">'+(k%2?'✦':'♥')+'</i>'
}).join('')
matchFx.innerHTML='<div class=matchToast>'+stars+'<strong>♥</strong><span>Ça matche !<small>'+title(i)+'</small></span></div>'
const heartBtn=profiles.querySelector('.heart')
if(heartBtn){heartBtn.classList.remove('pop');void heartBtn.offsetWidth;heartBtn.classList.add('pop')}
matchTimer=setTimeout(()=>matchFx.innerHTML='',1700)
}
