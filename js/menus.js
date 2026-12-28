// Menus : planning de la semaine.
const days='Lundi Mardi Mercredi Jeudi Vendredi Samedi Dimanche'.split(' ')
function shift(d,n){return new Date(d.getFullYear(),d.getMonth(),d.getDate()+n,12)}
function stampDate(d){return [d.getFullYear(),String(d.getMonth()+1).padStart(2,'0'),String(d.getDate()).padStart(2,'0')].join('-')}
function monday(d=new Date()){return shift(d,-((d.getDay()+6)%7))}
let anchor=monday(),todayKey=stampDate(new Date()),followToday=true
let moving=null
s.weeks??={[stampDate(anchor)]:{plan:s.plan,eaten:s.eaten||{}}}
function loadWeek(){
let w=s.weeks[stampDate(anchor)]??={plan:{},eaten:{}}
s.plan=w.plan;s.eaten=w.eaten
}
loadWeek()
function turnWeek(n){
moving=null
anchor=n?shift(anchor,7*n):monday()
followToday=stampDate(anchor)===stampDate(monday())
loadWeek();render()
}
function checkDate(){if(page===0)return;
let now=stampDate(new Date())
if(now===todayKey||modal.open)return
todayKey=now
if(followToday){anchor=monday();loadWeek()}
if(page===2)render()
}
setInterval(checkDate,15000)
document.addEventListener('visibilitychange',checkDate)
modal.addEventListener('close',checkDate)
function shortDate(d){return d.toLocaleDateString('fr-FR',{day:'numeric',month:'short'})}
function rangeText(){let end=shift(anchor,6);return shortDate(anchor)+' – '+shortDate(end)+' '+end.getFullYear()}
// Petite photo du plat, avec son emoji tant qu’elle n’est pas là.
function thumb(i,lazy=false){
const full=photoUrl(data[i][5],320,320),src=smallPhoto(full)
return '<span class=thumb>'+esc(data[i][1])+(src?'<img alt="" '+(lazy?'loading=lazy ':'')+'decoding=sync draggable=false src="'+esc(src)+'" data-full="'+esc(full)+'" onerror="thumbFallback(this)">':'')+'</span>'
}
// Miniature des photos servies par le site (assets/photos/petites/, créées par scripts/photos.mjs).
function smallPhoto(url){return url.replace(/^(https:\/\/bidoz-0\.github\.io\/Miam-deux\/assets\/photos\/)(REC-\d+\.webp)$/,'$1petites/$2')}
// Miniature absente : on prend la grande photo, puis l’emoji.
function thumbFallback(img){
const full=img.dataset.full
if(full&&full!==img.src){delete img.dataset.full;img.src=full}else img.remove()
}
// Prépare les vignettes de la semaine : elles sont déjà là quand on ouvre Menus ou Courses.
function warmWeek(){
const box=document.createElement('div')
box.innerHTML=Object.values(s.plan).filter(i=>data[i]).map(i=>thumb(i)).join('')
poolPhotos(box)
}
function weekBanner(){
const line=(text,action='')=>'<div class=weekBanner><span>'+text+'</span>'+action+'</div>'
if(moving!=null)return line('Touche la nouvelle case pour ce plat.',btn('Annuler','moving=null;render()','primary'))
const missing=missingMeals()
if(missing.length)return line(missing.length===1?esc(data[s.plan[missing[0]]][0])+' n’est pas encore dans les courses.':missing.length+' menus ne sont pas encore dans les courses.','<button class=primary aria-label="Ajouter aux courses" onclick="shopWeek()">Ajouter</button>')
if(Object.values(s.plan).some(i=>data[i]))return line('Rien à ajouter aux courses cette semaine.',btn('Voir la liste','go(3)','primary'))
return line('Touche une case pour prévoir un plat.')
}
function week(){
if(moving!=null&&!data[s.plan[moving]])moving=null
const top=view.querySelector('.weekrows')?.scrollTop||0
view.innerHTML='<div class="tools weekhead"><div class="row dates"><button aria-label="Semaine précédente" onclick="turnWeek(-1)">'+picto('caret-left')+'</button><button class=range title="Revenir à cette semaine" onclick="turnWeek(0)">'+rangeText()+(followToday?'':'<small>Revenir à cette semaine</small>')+'</button><button aria-label="Semaine suivante" onclick="turnWeek(1)">'+picto('caret-right')+'</button></div>'+weekBanner()+'</div><div class=weekrows>'+days.map((day,k)=>{
const date=shift(anchor,k),keyDay=stampDate(date),now=stampDate(new Date())
return '<div class="dayrow '+(keyDay<now?'past':keyDay===now?'today':'')+'"><strong>'+day+'<small>'+shortDate(date)+'</small></strong><div class=slots>'+['Midi','Soir'].map((t,j)=>{
const n=k*2+j,a=s.plan[n],ok=a!=null&&!!data[a],label=day+' '+t.toLowerCase()+' · ',tap=moving==null?ok?'mealSheet('+n+')':'pickMeal('+n+')':'placeMeal('+n+')'
if(!ok)return '<button class="vacant'+(moving==null?'':' target')+'" aria-label="'+label+(moving==null?'Choisir un plat':'Déplacer ici')+'" onclick="'+tap+'">'+picto('plus')+' '+t+'</button>'
const state=s.eaten?.[n]===a?'Mangé':mealShopped(n)?'Dans les courses':Number(data[a][3])+'\u00a0min'
return '<button class="filled'+(moving===n?' moving':'')+'" aria-label="'+label+esc(data[a][0])+' · '+state+'" onclick="'+tap+'">'+thumb(a)+'<span><b>'+esc(data[a][0])+'</b><small>'+t+' · '+(state==='Mangé'?picto('check')+' ':'')+state+'</small></span></button>'
}).join('')+'</div></div>'}).join('')+'</div>'
view.querySelector('.weekrows').scrollTop=top
}
const slotName=n=>days[Math.floor(n/2)]+(n%2?' soir':' midi')
function mealSheet(n){
const a=s.plan[n],d=data[a];if(!d)return pickMeal(n)
const eaten=s.eaten?.[n]===a,price=Number(d[8]?.pricePer)
pop('<h2>'+slotName(n)+'</h2><div class=mealCard>'+thumb(a)+'<div><b>'+esc(d[0])+'</b><small>'+Number(d[3])+'\u00a0min'+(price?' · '+price.toLocaleString('fr-FR',{minimumFractionDigits:2,maximumFractionDigits:2})+'\u00a0€/pers.':'')+'</small></div></div><div class=mealActions>'+btn('Voir la recette','detail('+a+')','primary')+(mealShopped(n)?btn('Voir ses courses','showMenu('+n+')'):btn('Ajouter aux courses','shop(['+a+'],0,stampDate(anchor))'))+btn('Déplacer','moving='+n+';modal.close();render()')+btn('Remplacer','pickMeal('+n+')')+btn(eaten?'Pas encore mangé':'Repas mangé','markEaten('+n+','+!eaten+')')+btn('Retirer','removeMeal('+n+')')+'</div>')
}
function placeMeal(n){
const from=moving;moving=null
if(n!==from&&data[s.plan[from]]){
s.eaten??={}
// Les deux cases s’échangent, avec leur état « mangé ».
for(const slots of [s.plan,s.eaten]){
const a=slots[from],b=slots[n]
if(a==null)delete slots[n];else slots[n]=a
if(b==null)delete slots[from];else slots[from]=b
}
note('Déplacé à '+slotName(n).toLowerCase())
}
render()
}
function removeMeal(n){
const kept=mealShopped(n)
setMeal(n,null);note(kept?'Retiré · courses inchangées':'Retiré du planning')
}
let suggestionMode=false
function pickMeal(n){
suggestionMode=!matches().some(i=>i!==s.plan[n])
pop('<h2>'+slotName(n)+' · '+shortDate(shift(anchor,Math.floor(n/2)))+'</h2><div class=mealTabs id=mealTabs></div><input id=search placeholder="Rechercher un plat" oninput="mealOptions('+n+',this.value)"><div id=choices></div>')
mealOptions(n,'')
}
function markEaten(n,b){
const id=s.plan[n]
if(b&&s.eaten?.[n]!==id)s.cooked[id]=(s.cooked[id]||0)+1
if(!b&&s.eaten?.[n]===id)s.cooked[id]=Math.max(0,(s.cooked[id]||0)-1)
s.eaten??={}
if(b)s.eaten[n]=s.plan[n];else delete s.eaten[n]
modal.close();render()
}
function switchMeals(n,b){
suggestionMode=b
document.getElementById('search').value=''
mealOptions(n,'')
}
function rankedMeals(n){
let liked=new Set(),rejected=new Set(),pv=partnerVotes()
for(let votes of s.v)for(let [i,b] of votes)(b?liked:rejected).add(i)
let mutual=new Set(matches());let planned=Object.entries(s.plan).filter(([k,i])=>+k!==n&&s.eaten?.[k]!==i).map(([,i])=>i)
let eaten=Object.entries(s.eaten||{}).filter(([k,i])=>s.plan[k]===i).map(([,i])=>i)
let keys=i=>ingredients(i).map(key)
let favorites=new Set([...liked].flatMap(keys)), recent=new Set(eaten.flatMap(keys)),week=new Set(planned.flatMap(keys))
return data.flatMap((d,i)=>{
if(i===s.plan[n]||planned.includes(i)||mutual.has(i)||rejected.has(i))return []
let items=keys(i),common=items.filter(t=>favorites.has(t)),repeat=items.filter(t=>recent.has(t)).length
let cooked=s.cooked[i]>0,solo=liked.has(i),w=pv.get(i),sup=w==='super',pLike=w==='like'
let score=(sup?18:pLike?8:0)+(cooked||solo?14:0)+Math.min(3,common.length)-Math.min(4,repeat*2)-Math.min(2,items.filter(t=>week.has(t)).length)-(eaten.includes(i)?3:0)+(deckNoiseFor(i)/25)
let why=[sup?'Grosse envie de ton duo '+picto('star-fill'):'',pLike?'Liké par ton duo '+picto('heart-fill'):'',cooked?(eaten.includes(i)?'Déjà cuisiné cette semaine':'Déjà cuisiné'):'',solo&&!sup&&!pLike?'Liké par un seul de vous':''].filter(Boolean).join(' · ')||(common.length?'Dans vos likes · '+esc(common[0]):'Pour varier')
return [{i,score,why}]
}).sort((a,b)=>b.score-a.score)
}
function mealOptions(n,q){
let fav=matches().filter(i=>i!==s.plan[n])
document.getElementById('mealTabs').innerHTML=['Matchs','Suggestions'].map((t,j)=>btn(t,'switchMeals('+n+','+!!j+')',suggestionMode===!!j?'primary':'')).join('')
let choices=suggestionMode?rankedMeals(n):fav.map(i=>({i}))
let rows=choices.filter(({i})=>searchHit(data[i][0],q)).slice(0,suggestionMode?6:Infinity)
document.getElementById('choices').innerHTML=rows.map(({i,why})=>btn(thumb(i,true)+'<span class=mealName>'+esc(data[i][0])+(why?'<small>'+why+'</small>':'')+'</span>','setMeal('+n+','+i+')','book')).join('')||'<p>'+(q?'Aucun résultat.':suggestionMode?'Aucune autre idée pour cette semaine.':'Aucun autre match pour ce repas. Découvre les suggestions.')+'</p>'
}
function setMeal(n,i){if(s.eaten)delete s.eaten[n];if(i==null)delete s.plan[n];else s.plan[n]=i;modal.close();render()}
function scheduleMeal(i,n=0){pop('<h2>Au menu</h2><p>'+rangeText()+'</p><select id=dish>'+opts(data.map((d,k)=>[k,d[0]]),i)+'</select><p><select id=slot>'+opts(days.flatMap((t,k)=>[[2*k,t+' '+shortDate(shift(anchor,k))+' midi'],[2*k+1,t+' '+shortDate(shift(anchor,k))+' soir']]),n)+'</select></p>'+btn('Enregistrer ce repas','if(s.eaten)delete s.eaten[slot.value];s.plan[slot.value]=+dish.value;go(2)','primary'))}
