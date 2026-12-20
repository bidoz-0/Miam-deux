// Menus : planning de la semaine.
const days='Lundi Mardi Mercredi Jeudi Vendredi Samedi Dimanche'.split(' ')
function shift(d,n){return new Date(d.getFullYear(),d.getMonth(),d.getDate()+n,12)}
function stampDate(d){return [d.getFullYear(),String(d.getMonth()+1).padStart(2,'0'),String(d.getDate()).padStart(2,'0')].join('-')}
function monday(d=new Date()){return shift(d,-((d.getDay()+6)%7))}
let anchor=monday(),todayKey=stampDate(new Date()),followToday=true
s.weeks??={[stampDate(anchor)]:{plan:s.plan,eaten:s.eaten||{}}}
function loadWeek(){
let w=s.weeks[stampDate(anchor)]??={plan:{},eaten:{}}
s.plan=w.plan;s.eaten=w.eaten
}
loadWeek()
function turnWeek(n){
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
function week(){
view.innerHTML='<div class="tools weekhead"><div class="row weekAction">'+btn('Courses de la semaine','shop(Object.values(s.plan))','primary')+'</div><div class="row dates"><button aria-label="Semaine précédente" onclick="turnWeek(-1)">‹</button><button class=range title="Revenir à cette semaine" onclick="turnWeek(0)">'+rangeText()+(followToday?'':'<small>Revenir à cette semaine</small>')+'</button><button aria-label="Semaine suivante" onclick="turnWeek(1)">›</button></div><div class=weekgrid><span></span><b>Midi</b><b>Soir</b></div></div><div class=weekrows>'+days.map((day,k)=>{
const date=shift(anchor,k),keyDay=stampDate(date),now=stampDate(new Date())
return '<div class="weekgrid dayrow '+(keyDay<now?'past':keyDay===now?'today':'')+'"><strong>'+day+'<small>'+shortDate(date)+'</small></strong>'+['midi','soir'].map((t,j)=>{
const n=k*2+j,a=s.plan[n],ok=a!=null&&!!data[a]
return '<button class="'+(ok?'filled':'vacant')+'" aria-label="'+day+' '+t+' · '+(ok?esc(data[a][0]):'Choisir un plat')+'" onclick="pickMeal('+n+')">'+(ok?(s.eaten?.[n]===a?'✓ ':'')+title(a):'＋')+'</button>'
}).join('')+'</div>'}).join('')+'</div>'
}
let suggestionMode=false
function pickMeal(n){
suggestionMode=false
const a=s.plan[n],ok=a!=null&&!!data[a]
pop('<h2>'+days[Math.floor(n/2)]+' '+shortDate(shift(anchor,Math.floor(n/2)))+(n%2?' soir':' midi')+'</h2>'+(!ok?'':'<p><b>'+title(a)+'</b></p><label><input type=checkbox '+(s.eaten?.[n]===a?'checked':'')+' onchange="markEaten('+n+',this.checked)"> Repas mangé</label><h3>Remplacer par</h3>')+'<div class=mealTabs id=mealTabs></div><input id=search placeholder="Rechercher un plat" oninput="mealOptions('+n+',this.value)"><div id=choices></div>'+(!ok?'':btn('Voir la recette','detail('+a+')')+btn('Retirer','setMeal('+n+')')))
mealOptions(n,'')
}
function markEaten(n,b){
const id=s.plan[n]
if(b&&s.eaten?.[n]!==id)s.cooked[id]=(s.cooked[id]||0)+1
if(!b&&s.eaten?.[n]===id)s.cooked[id]=Math.max(0,(s.cooked[id]||0)-1)
s.eaten??={}
if(b)s.eaten[n]=s.plan[n];else delete s.eaten[n]
render();mealOptions(n,document.getElementById('search').value)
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
let why=[sup?'Grosse envie de ton duo ★':'',pLike?'Liké par ton duo ♥':'',cooked?(eaten.includes(i)?'Déjà cuisiné cette semaine':'Déjà cuisiné'):'',solo&&!sup&&!pLike?'Liké par un seul de vous':''].filter(Boolean).join(' · ')||(common.length?'Dans vos likes · '+common[0]:'Pour varier')
return [{i,score,why}]
}).sort((a,b)=>b.score-a.score)
}
function mealOptions(n,q){
let fav=matches().filter(i=>i!==s.plan[n])
document.getElementById('mealTabs').innerHTML=['Matchs','Suggestions'].map((t,j)=>btn(t,'switchMeals('+n+','+!!j+')',suggestionMode===!!j?'primary':'')).join('')
let choices=suggestionMode?rankedMeals(n):fav.map(i=>({i}))
let rows=choices.filter(({i})=>searchHit(data[i][0],q)).slice(0,suggestionMode?6:Infinity)
document.getElementById('choices').innerHTML=rows.map(({i,why})=>btn('<span class=mealName>'+title(i)+(why?'<small>'+esc(why)+'</small>':'')+'</span>','setMeal('+n+','+i+')','book')).join('')||'<p>'+(q?'Aucun résultat.':suggestionMode?'Aucune autre idée pour cette semaine.':'Aucun autre match pour ce repas. Découvre les suggestions.')+'</p>'
}
function setMeal(n,i){if(s.eaten)delete s.eaten[n];if(i==null)delete s.plan[n];else s.plan[n]=i;modal.close();render()}
function scheduleMeal(i,n=0){pop('<h2>Au menu</h2><p>'+rangeText()+'</p><select id=dish>'+opts(data.map((d,k)=>[k,d[0]]),i)+'</select><p><select id=slot>'+opts(days.flatMap((t,k)=>[[2*k,t+' '+shortDate(shift(anchor,k))+' midi'],[2*k+1,t+' '+shortDate(shift(anchor,k))+' soir']]),n)+'</select></p>'+btn('Enregistrer ce repas','if(s.eaten)delete s.eaten[slot.value];s.plan[slot.value]=+dish.value;go(2)','primary'))}
