// Recettes : fiche, cuisine pas à pas, carnet, éditeur.
function meta(i){
let d=data[i];if(d?.[8])return d[8]
return {people:2,cook:0,tools:[],steps:'',estimated:false,parts:(d?ingredients(i):['']).map(name=>[name,'',''])}
}
const cookState={ingDone:new Set(),stepDone:new Set(),timers:new Map(),wakeLock:null}
function cleanupCook(){
for(const t of cookState.timers.values())if(t.id)clearInterval(t.id)
cookState.timers.clear()
cookState.ingDone.clear()
cookState.stepDone.clear()
if(cookState.wakeLock){cookState.wakeLock.release().catch(()=>{});cookState.wakeLock=null}
}
modal.addEventListener('close',cleanupCook)
function detectMinutes(text){
const h=text.match(/(\d+)\s*h(?:\s*(\d+))?/i)
if(h)return (+h[1])*60+(+(h[2]||0))
const m=text.match(/(\d+)(?:\s*(?:à|-|–)\s*(\d+))?\s*min/i)
if(m)return m[2]?Math.round((+m[1]+ +m[2])/2):+m[1]
return 0
}
function parseStepList(d,m){
if(Array.isArray(m.stepList)&&m.stepList.length)return m.stepList
const raw=String(d[6]||m.steps||'').trim()
if(!raw)return []
const lines=raw.includes('\n')?raw.split(/\n+/).map(x=>x.trim()).filter(Boolean):raw.split(/(?<=[.!?])\s+(?=[A-ZÉÈÊÀÂÎÔÙŒ])/).map(x=>x.trim()).filter(Boolean)
return lines.map((line,idx)=>{
const clean=line.replace(/^(?:étape\s*)?\d+\s*[\.\):\-–]\s*/i,'').trim()
return {n:idx+1,text:clean||line,timer:detectMinutes(clean||line)}
})
}
// Une quantité écrite dans une étape : nombre (ou intervalle), puis g, ml, cuillères ou pincées.
const NB='\\d{1,3}(?:[ \\u00a0\\u202f]\\d{3})+|(?:\\d+\\s+)?\\d+\\s*/\\s*\\d+|(?:\\d+\\s*)?[½¼¾⅓⅔]|\\d+(?:[.,]\\d+)?'
const STEP_QTY=new RegExp('('+NB+')(?:(\\s*(?:à|ou|-|–)\\s*)('+NB+'))?(\\s*)(kg|mg|g|grammes?|ml|cl|dl|l|litres?|c\\.?\\s*à\\s*(?:soupe|café|s|c)|cuill[eè]res?|pincées?)(?![\\p{L}\\d])','giu')
function parseNb(t){
const glyph={'½':1/2,'¼':1/4,'¾':3/4,'⅓':1/3,'⅔':2/3}[t.slice(-1)]
if(glyph)return (parseInt(t)||0)+glyph
const frac=t.match(/^(?:(\d+)\s+)?(\d+)\s*\/\s*(\d+)$/)
if(frac)return +(frac[1]||0)+frac[2]/frac[3]
return +t.replace(/\s/g,'').replace(',','.')
}
// Le texte est écrit pour m.people personnes ; ratio = personnes affichées / m.people.
function scaleStep(text,ratio){
if(ratio===1||!Number.isFinite(ratio))return text
const fmt=q=>Number((q*ratio).toFixed(2)).toLocaleString('fr-FR')
return text.replace(STEP_QTY,(all,a,sep,b,space,unit,at)=>{
const before=text.slice(0,at),after=text.slice(at+all.length)
if(/[\p{L}\d.,/]$/u.test(before))return all
// « 350 ml d’eau par personne » et « une boîte de 400 g » ne dépendent pas du nombre de personnes.
if(/^[^.,;!?\d]{0,50}\spar (?:personne|pers|convive|part|portion|assiette|bol|burger|verre)/i.test(after))return all
if(/(?:boîte|paquet|sachet|pot|brique|bocal|bocaux)[sx]? de $/i.test(before))return all
const u=/^(gramme|litre|cuill|pincée)/i.test(unit)?unit.replace(/s$/i,'')+(parseNb(b||a)*ratio>=2?'s':''):unit
return fmt(parseNb(a))+(b?sep+fmt(parseNb(b)):'')+space+u
})
}
function hasUserGear(tool){
const mine=(Array.isArray(s.gear)?s.gear:[]).map(norm)
if(!mine.length)return false
const t=norm(tool)
if(mine.some(g=>t.includes(g)||g.includes(t)))return true
if(/poele|casserole|wok|faitout|sauteuse|plaque/.test(t)&&mine.includes('plaques'))return true
if(/four/.test(t)&&mine.includes('four'))return true
if(/micro/.test(t)&&mine.includes('micro-ondes'))return true
if(/mixeur|blender/.test(t)&&mine.includes('mixeur'))return true
if(/cuiseur/.test(t)&&mine.includes('cuiseur a riz'))return true
return false
}
function diffLabel(lvl){return ['','Très facile','Facile','Moyen','Intermédiaire','Chef'][lvl]||''}
function fmtClock(sec){const m=Math.floor(sec/60),sc=sec%60;return m+':'+String(sc).padStart(2,'0')}
function beepDone(){
try{
const Ctx=window.AudioContext||window.webkitAudioContext;if(!Ctx)return
const ctx=new Ctx(),o=ctx.createOscillator(),g=ctx.createGain()
o.type='sine';o.frequency.value=880;g.gain.value=0.12
o.connect(g);g.connect(ctx.destination);o.start();o.stop(ctx.currentTime+0.35)
setTimeout(()=>ctx.close().catch(()=>{}),500)
}catch{}
}
function toggleTimer(k,mins,el){
let st=cookState.timers.get(k)
if(st?.running){
st.tick();if(!st.running)return
clearInterval(st.id);st.id=null;st.running=false
el.classList.remove('running');el.innerHTML=picto('play-fill')+' '+fmtClock(st.rem)
return
}
if(!st||st.rem<=0)st={rem:mins*60,running:false,id:null}
st.running=true
// Compter d’après l’heure de fin : le téléphone suspend les minuteries en arrière-plan.
const end=Date.now()+st.rem*1000
el.classList.add('running');el.innerHTML=picto('pause-fill')+' '+fmtClock(st.rem)
st.tick=()=>{
st.rem=Math.max(0,Math.ceil((end-Date.now())/1000))
if(!el.isConnected){clearInterval(st.id);st.id=null;st.running=false;return}
if(st.rem<=0){
clearInterval(st.id);st.id=null;st.running=false
el.classList.remove('running');el.innerHTML=picto('check')+' Terminé ('+mins+' min)'
beepDone();note('Minuteur étape '+(k+1)+' terminé','timer')
return
}
el.innerHTML=picto('pause-fill')+' '+fmtClock(st.rem)
}
st.id=setInterval(st.tick,1000)
cookState.timers.set(k,st)
}
document.addEventListener('visibilitychange',()=>{
if(document.visibilityState==='visible')for(const st of cookState.timers.values())if(st.running)st.tick()
})
async function toggleWakeLock(el){
if(!('wakeLock' in navigator)){note('Non supporté sur ce navigateur');return}
if(cookState.wakeLock){
await cookState.wakeLock.release().catch(()=>{})
cookState.wakeLock=null
el.classList.remove('primary');el.innerHTML=picto('sun')+' Garder l’écran allumé'
return
}
try{
cookState.wakeLock=await navigator.wakeLock.request('screen')
el.classList.add('primary');el.innerHTML=picto('sun')+' Écran allumé'
cookState.wakeLock.addEventListener?.('release',()=>{cookState.wakeLock=null;if(el.isConnected){el.classList.remove('primary');el.innerHTML=picto('sun')+' Garder l’écran allumé'}})
}catch{note('Impossible de garder l’écran allumé')}
}
function toggleIng(k,cb){
if(cb.checked)cookState.ingDone.add(k);else cookState.ingDone.delete(k)
cb.closest('label')?.classList.toggle('done',cb.checked)
}
function toggleStep(k,total,el){
const card=el.closest('.stepCard')
if(cookState.stepDone.has(k)){cookState.stepDone.delete(k);card?.classList.remove('done');el.setAttribute('aria-pressed','false')}
else{cookState.stepDone.add(k);card?.classList.add('done');el.setAttribute('aria-pressed','true')}
const p=document.getElementById('stepProgress')
if(p)p.textContent=cookState.stepDone.size+' / '+total+' étape'+(total>1?'s':'')
}
function amountsFor(i,n){let m=meta(i);return m.parts.map(([name,q,u])=>q?Number((q*n/m.people).toFixed(2)).toLocaleString('fr-FR')+' '+(u?u+' · ':'')+name:name)}
function serving(i,n){
let b=document.getElementById('portion');b.textContent=n+' pers.';b.dataset.n=n
const m=meta(i),steps=parseStepList(data[i],m)
document.querySelectorAll('.stepBody').forEach((el,k)=>{el.textContent=scaleStep(steps[k].text,n/m.people)})
let sum=0,cnt=0,storeSum=0,storeNoStaple=0,storeCnt=0,hasStaple=false
document.getElementById('amounts').innerHTML=m.parts.map(([name,q,u],k)=>{
const done=cookState.ingDone.has(k)
const scaledQ=q?q*n/m.people:null
const qty=scaledQ?Number(scaledQ.toFixed(2)).toLocaleString('fr-FR')+(u?'\u00a0'+u:''):''
const est=scaledQ?calcIngPrice(name,scaledQ,u):null
if(est){sum+=est.eur;cnt++}
const px=matchPriceItem(name)
const pack=px&&packPrice(px,scaledQ?{q:scaledQ,u}:null)
if(pack){
const packEur=pack.eur
storeSum+=packEur;storeCnt++
if(isPantryStaple(name))hasStaple=true;else storeNoStaple+=packEur
}
return '<li><label class="ingCheck'+(done?' done':'')+'"><input type=checkbox '+(done?'checked':'')+' onchange="toggleIng('+k+',this)"><span>'+(qty?'<b class=ingQty>'+esc(qty)+'</b> · ':'')+'<i class=ico>'+itemIcon(name)+'</i> '+esc(name)+(inStock(name)?'<small class=stockTag>'+picto('check')+' chez moi</small>':'')+'</span>'+(est&&est.eur>=.005?'<small class=ingCost>~'+fmtEur(est.eur)+'</small>':'')+'</label></li>'
}).join('')
const tot=document.getElementById('ingTotal')
if(tot){
if(cnt||storeCnt){
tot.hidden=false
const line1=cnt?'<div>Coût utilisé ('+n+'\u00a0pers.)&nbsp;: <b>~'+fmtEur(sum)+'</b> · <b>~'+fmtEur(sum/n)+'</b>/pers.'+(cnt<m.parts.length?' <small>('+cnt+'/'+m.parts.length+')</small>':'')+'</div>':''
const line2=storeCnt?'<div class=storeLine>'+(storeCnt<m.parts.length?'Magasin ('+storeCnt+'/'+m.parts.length+' ingrédients)':'Tout acheter en magasin')+'&nbsp;: <b>~'+fmtEur(storeSum)+'</b>'+(hasStaple&&storeNoStaple>0?' <small>(hors placard&nbsp;: ~'+fmtEur(storeNoStaple)+')</small>':'')+'</div>':''
tot.innerHTML=line1+line2
}else{tot.hidden=true;tot.textContent=''}
}
}
function changeSize(i,step){serving(i,Math.max(1,Math.min(99,+document.getElementById('portion').dataset.n+step)))}
const TOOL_ICONS=[[/airfryer|friteuse/,'fan'],[/cuiseur.*riz/,'bowl-steam'],[/micro/,'lightning'],[/mixeur|blender/,'pint-glass'],[/robot/,'robot'],[/cocotte|faitout/,'cooking-pot'],[/four/,'oven'],[/wok/,'bowl-steam'],[/poele|plaque|sauteuse/,'flame'],[/casserole/,'cooking-pot'],[/couteau/,'knife'],[/planche/,'fork-knife'],[/saladier|bol/,'bowl-food'],[/fouet/,'fork-knife'],[/passoire|egouttoir/,'funnel'],[/rape/,'cheese'],[/balance/,'scales'],[/moule|plat/,'cake'],[/rouleau/,'bread'],[/grill|barbecue/,'campfire'],[/minuteur/,'timer']]
function toolIcon(t){const n=norm(t);return picto((TOOL_ICONS.find(([rx])=>rx.test(n))||[0,'fork-knife'])[1])}
function allergenIcon(a){
const n=norm(a),hit=Object.entries(PICK.allergy.items).find(([k])=>{const x=norm(k);return x===n||x.includes(n)||n.includes(x)})
return hit?hit[1]:picto('warning')
}
function allergenTags(txt){
const list=String(txt).split(',').map(x=>x.trim()).filter(Boolean)
if(!list.length||/^(aucun|non renseign)/i.test(list[0]))return '<p>'+esc(txt)+'</p>'
return '<p class=tags>'+list.map(a=>'<span class=tag>'+allergenIcon(a)+' '+esc(a)+'</span>').join('')+'</p>'
}
function detail(i){
if(!data[i])return
cleanupCook()
let d=data[i],m=meta(i)
let pic=d[5]?'<img alt="" src="'+esc(photoUrl(d[5],900,700))+'" onerror="this.remove()">':''
let risks=[['gluten',/pate|farine|pain|tortilla|nouille|lasagne/],['lait',/lait(?! de coco)|creme|mozzarella|cheddar|parmesan|feta|bechamel/],['œufs',/oeuf/],['soja',/soja/],['arachides',/arachide|cacahuete/],['fruits à coque',/pesto|amande|noix/]].filter(a=>a[1].test(norm(d[4]))).map(a=>a[0])
const allergyTxt=Array.isArray(m.allergens)?(m.allergens.join(', ')||'Aucun allergène majeur'):([m.allergy,...risks].filter(Boolean).join(', ')||'Non renseignés')
const prepMin=Math.max(0,(d[3]||0)-(m.cook||0)),cookMin=Number(m.cook)||0,totalMin=Number(d[3])||prepMin+cookMin
const priceVal=m.pricePer?'~'+Number(m.pricePer).toLocaleString('fr-FR',{minimumFractionDigits:2,maximumFractionDigits:2})+'\u00a0€/p':(m.price?esc(m.price)+'\u00a0€':'')
const stats=[
totalMin?[picto('timer')+' Total',totalMin+'\u00a0min']:null,
prepMin?[picto('knife')+' Prépa',prepMin+'\u00a0min']:null,
cookMin?[picto('fire')+' Cuisson',cookMin+'\u00a0min']:null,
m.diff?[picto('chart-bar')+' Niveau',diffLabel(m.diff)]:null,
priceVal?[picto('coins')+' Budget',priceVal]:null
].filter(Boolean)
const statsHtml=stats.length?'<div class=recStats>'+stats.map(([l,v])=>'<div class=recStat><small>'+l+'</small><b>'+v+'</b></div>').join('')+'</div>':''
const studentInfo=[m.country?esc(flagOf(m.country)+'\u00a0'+m.country):'',m.tier?picto('toolbox')+' Matériel '+esc(m.tier):''].filter(Boolean).join(' · ')
const toolsHtml=m.tools.length?'<h3>'+picto('fork-knife')+' Ustensiles</h3><p class=tags>'+m.tools.map(x=>{const ok=hasUserGear(x);return '<span class="tag'+(ok?' hasGear':'')+'">'+toolIcon(x)+' '+(ok?picto('check')+' ':'')+esc(x)+'</span>'}).join('')+'</p>':''
const tipHtml=(m.tip?'<div class=tipBox><b>'+picto('lightbulb')+' Astuce cuisine</b>'+esc(m.tip)+'</div>':'')+(m.plansB?.length?'<div class=tipBox><b>'+picto('wrench')+' Plans B si tu n’as pas le matériel</b>'+m.plansB.map(p=>'<div>'+esc(p)+'</div>').join('')+'</div>':'')
const steps=parseStepList(d,m)
const stepsHtml=steps.length
?'<div class=cookBar><span class=progressTxt id=stepProgress>0 / '+steps.length+' étape'+(steps.length>1?'s':'')+'</span>'+('wakeLock' in navigator?'<button type=button onclick="toggleWakeLock(this)">'+picto('sun')+' Garder l’écran allumé</button>':'')+'</div><ol class=steps>'+steps.map((st,k)=>'<li class=stepCard><div class=stepHead><span class=stepNum>Étape '+Number(st.n)+'</span>'+(st.timer?'<button type=button class=stepTimer onclick="toggleTimer('+k+','+Number(st.timer)+',this)">'+picto('timer')+' '+Number(st.timer)+'\u00a0min</button>':'')+'<button type=button class=stepCheck aria-label="Valider l’étape '+Number(st.n)+'" aria-pressed="false" onclick="toggleStep('+k+','+steps.length+',this)">'+picto('check')+'</button></div><p class=stepBody>'+esc(st.text)+'</p></li>').join('')+'</ol>'
:'<p class=empty>Aucune étape renseignée pour cette recette.</p>'
const marmitonUrl='https://www.marmiton.org/recettes/recherche.aspx?aqt='+encodeURIComponent(d[0])
pop('<h2>'+esc(d[0])+'</h2><div class=hero>'+esc(d[1])+pic+'</div>'+statsHtml+(studentInfo?'<p><small>'+studentInfo+'</small></p>':'')+toolsHtml+tipHtml+'<details><summary>'+picto('warning')+' Allergènes possibles</summary>'+allergenTags(allergyTxt)+'<small>Liste indicative. Vérifie les étiquettes et les traces éventuelles.</small></details><div class=row><h3>Ingrédients</h3><div class=row>'+btn(picto('minus','Moins de personnes'),'changeSize('+i+',-1)','step')+'<b id=portion></b>'+btn(picto('plus','Plus de personnes'),'changeSize('+i+',1)','step')+'</div></div><ul id=amounts></ul><p class=ingTotal id=ingTotal hidden></p><h3>Préparation</h3>'+stepsHtml+(m.estimated?'<small>Quantités et durées indicatives.</small>':'')+(m.credit?'<p><small>Photo : '+esc(m.credit)+'</small></p>':'')+'<a class=extLink target=_blank rel="noopener noreferrer" href="'+marmitonUrl+'">'+picto('magnifying-glass')+' Voir des variantes sur Marmiton '+picto('arrow-square-out')+'</a><div class=row>'+btn('Modifier','custom('+i+')')+'<button aria-label="Planifier" onclick="scheduleMeal('+i+')">'+picto('calendar-plus')+'</button></div>'+btn('Ajouter aux courses','shop(['+i+'],+document.getElementById(&quot;portion&quot;).dataset.n)','primary'))
serving(i,m.people===1?2:m.people)
}
let bookAll=false,bookBin=false
function cookbook(){
view.innerHTML='<div class="row tools"><input id=search placeholder="Rechercher un plat ou un ingrédient" oninput="filterBook(this.value)">'+btn(picto('plus')+' Ajouter','custom()','primary')+'</div><div class=bookTabs>'+btn('Mes favoris','bookAll=false;bookBin=false;cookbook()',!bookAll&&!bookBin?'primary':'')+btn('Catalogue ('+data.filter((_,i)=>!likedSet().has(i)).length+')','bookAll=true;bookBin=false;cookbook()',bookAll&&!bookBin?'primary':'')+'<button class="binBtn'+(bookBin?' primary':'')+'" aria-label="Corbeille ('+s.bin.length+')" title="Corbeille" onclick="bookBin=true;cookbook()">'+TRASH+(s.bin.length?'<small>'+s.bin.length+'</small>':'')+'</button></div>'+(bookBin?'':'<label class=sortRow>Trier par<select aria-label="Trier les recettes" onchange="s.bookSort=this.value;persist();filterBook(document.getElementById(&quot;search&quot;).value)">'+opts(BOOK_SORTS,s.bookSort)+'</select></label>')+'<div id=results></div>'
filterBook('')
}
function searchHit(text,q){
const t=norm(text)
return norm(q).split(' ').every(w=>t.includes(w)||w.length>=4&&t.split(/[^a-z]+/).some(a=>{
if(Math.abs(a.length-w.length)>1)return false
let row=Array.from({length:w.length+1},(_,i)=>i)
for(let c of a){let next=[row[0]+1];for(let j=1;j<=w.length;j++)next.push(Math.min(row[j]+1,next[j-1]+1,row[j-1]+Number(c!==w[j-1])));row=next}
return row[w.length]<=1}))
}
const TRASH=picto('trash'),NOFAV=picto('heart-break'),HEART=picto('heart'),HEART_ON=picto('heart-fill')
function likeDish(i){
if(!data[i])return
s.v[s.u]=(s.v[s.u]||[]).filter(a=>a[0]!==i);s.v[s.u].push([i,true])
persist();render();note('Ajoutée aux favoris')
}
const BOOK_SORTS=[['stock','Selon mon frigo'],['recent','Date de like (récents d’abord)'],['old','Date de like (anciens d’abord)'],['az','Alphabétique (A → Z)'],['za','Alphabétique (Z → A)'],['time','Temps (plus rapides d’abord)'],['price','Prix (moins chers d’abord)']]
function profileFlags(i){
const a=dishAllergenHits(i),g=dishMissingGear(i)
return (a.length?' · '+picto('warning')+' '+esc(a.join(', ')):'')+(g.length?' · Manque\u00a0: '+esc(g.join(', ')):'')
}
function sortBook(hits){
const at=new Map();s.v[s.u].forEach((a,n)=>{if(a[1])at.set(a[0],n)})
const when=i=>at.has(i)?at.get(i):-1,cost=d=>Number(d[8]?.pricePer)||Infinity,by={
recent:(a,b)=>when(b[1])-when(a[1])||b[1]-a[1],
old:(a,b)=>(when(a[1])<0)-(when(b[1])<0)||when(a[1])-when(b[1])||a[1]-b[1],
az:(a,b)=>a[0][0].localeCompare(b[0][0],'fr'),
za:(a,b)=>b[0][0].localeCompare(a[0][0],'fr'),
time:(a,b)=>a[0][3]-b[0][3]||a[0][0].localeCompare(b[0][0],'fr'),
price:(a,b)=>(cost(a[0])===cost(b[0])?0:cost(a[0])<cost(b[0])?-1:1)||a[0][0].localeCompare(b[0][0],'fr')}
const norms=stockNorms(),rank=new Map()
by.stock=(a,b)=>{const r=i=>{if(!rank.has(i))rank.set(i,stockRank(recipeStock(i,norms)));return rank.get(i)};return r(a[1])-r(b[1])||a[0][0].localeCompare(b[0][0],'fr')}
const sorted=hits.slice().sort(by[s.bookSort]||by.recent)
return [...sorted.filter(h=>!profilePenalty(h[1])),...sorted.filter(h=>profilePenalty(h[1])).sort((a,b)=>profilePenalty(b[1])-profilePenalty(a[1]))]
}
function likedSet(){return new Set(s.v[s.u].filter(a=>a[1]).map(a=>a[0]))}
function filterBook(q){
if(bookBin)return binList(q)
const mine=data.map((d,i)=>[d,i]).reverse().filter(([d,i])=>bookAll?!likedSet().has(i):!!d[8]?.own||likedSet().has(i))
const hits=sortBook(mine.filter(([d])=>searchHit(d[0]+' '+d[4]+' '+(d[8]?.country||''),q)))
const liked=new Set(s.v[s.u].filter(a=>a[1]).map(a=>a[0]))
document.getElementById('results').innerHTML=hits.map(([d,i])=>'<div class=bookRow>'+btn('<span>'+esc(d[1])+'</span><span>'+esc(d[0])+'<small>'+Number(d[3])+' min'+(d[8]?.pricePer?' · '+Number(d[8].pricePer).toLocaleString('fr-FR',{minimumFractionDigits:2,maximumFractionDigits:2})+'\u00a0€/pers.':'')+(d[8]?.tier?' · '+esc(d[8].tier):'')+profileFlags(i)+stockFlag(i)+'</small></span>'+picto('caret-right'),'detail('+i+')','book')+(bookAll?'<button class="trash heartBtn'+(liked.has(i)?' on':'')+'" aria-pressed="'+liked.has(i)+'" aria-label="'+(liked.has(i)?'Retirer des favoris':'Ajouter aux favoris')+' '+esc(d[0])+'" onclick="'+(liked.has(i)?'askUnfav':'likeDish')+'('+i+')">'+(liked.has(i)?HEART_ON:HEART)+'</button>':'<button class=trash aria-label="'+(d[8]?.own?'Supprimer':'Retirer des favoris')+' '+esc(d[0])+'" onclick="'+(d[8]?.own?'askDelete':'askUnfav')+'('+i+')">'+(d[8]?.own?TRASH:NOFAV)+'</button>')+'</div>').join('')||(mine.length
?'<p class="empty emptyState">Aucune recette pour «\u00a0'+esc(q.trim())+'\u00a0».</p>'
:bookAll?'<div class=emptyState><b>Tout le catalogue est dans tes favoris</b><p class=empty>Les plats que tu as likés sont dans « Mes favoris ».</p></div>'
:'<div class=emptyState><b>Ton carnet est vide</b><p class=empty>Les plats que tu aimes et tes propres recettes s’afficheront ici.</p>'+btn('Voir tout le catalogue','bookAll=true;cookbook()','primary')+btn('Découvrir des plats','go(0)')+'</div>')
}
function field(name,t,rows=0,attrs=''){
return '<label>'+name+(rows?'<textarea rows="'+rows+'" '+attrs+'>'+esc(t)+'</textarea>':'<input value="'+esc(t)+'" '+attrs+'>')+'</label>'
}
function partRow([name,q,u]=['','','']){
return '<div class=part><input aria-label="Ingrédient" placeholder="Ingrédient" required value="'+esc(name)+'"><input aria-label="Quantité" type=number min=0.01 step=any placeholder="Qté" value="'+esc(q)+'"><select aria-label="Unité">'+opts(['','g','kg','ml','cl','l','c. à café','c. à soupe'].map(v=>[v,v||'pièce']),u)+'</select><button type=button aria-label="Retirer" onclick="this.parentElement.remove()">'+picto('minus')+'</button></div>'
}
function adjust(id,step){let el=document.getElementById(id);el.value=Math.max(+el.min,Math.min(+el.max,+el.value+step))}
function stepper(id,label,n,min,max){
return '<label>'+label+'</label><div class=row><button type=button class=step aria-label="Moins" onclick="adjust(&quot;'+id+'&quot;,-1)">'+picto('minus')+'</button><input id="'+id+'" aria-label="'+label+'" type=number required min='+min+' max='+max+' value='+Number(n)+'><button type=button class=step aria-label="Plus" onclick="adjust(&quot;'+id+'&quot;,1)">'+picto('plus')+'</button></div>'
}
function clock(id,t,n){
return '<div class=clock><b>'+t+'</b><select aria-label="Heures" name='+id+'h>'+opts(Array.from({length:49},(_,k)=>[k,k+' h']),Math.floor(n/60))+'</select><select aria-label="Minutes" name='+id+'m>'+opts(Array.from({length:60},(_,k)=>[k,k+' min']),n%60)+'</select></div>'
}
function custom(i=-1){
let d=data[i]||['','',null,20,''],m=meta(i)
pop('<h2>'+(i<0?'Nouvelle recette':'Modifier la recette')+'</h2><form class=editor onsubmit="event.preventDefault();saveDish(this,'+i+')">'+field('Nom du plat',d[0],0,'required name=dishName')+stepper('persons','Personnes',m.people,1,99)+'<h3>Ingrédients</h3><div id=parts>'+m.parts.map(partRow).join('')+'</div><div><button type=button onclick="document.getElementById(&quot;parts&quot;).insertAdjacentHTML(&quot;beforeend&quot;,partRow())">'+picto('plus')+' Nouvel ingrédient</button></div><h3>Minuterie</h3>'+clock('prep','Préparation',d[3]-m.cook)+clock('cook','Cuisson',m.cook)+field('Prix total facultatif (€)',m.price||'',0,'name=price type=number step=0.01 min=0')+'<h3>Équipements</h3>'+gearFields(m.tools)+field('Allergènes à signaler',m.allergy||'',0,'name=allergy')+field('Étapes',d[6]||m.steps||'',5,'name=steps')+btn('Enregistrer','','primary')+'</form>')
}
function binList(q){
const rows=s.bin.map((e,n)=>[e,n]).reverse().filter(([e])=>!q.trim()||searchHit(e.t==='own'?e.d[0]:e.name,q))
const label=e=>e.t==='own'?'Recette supprimée':'Retirée des favoris'
document.getElementById('results').innerHTML=(s.bin.length?'<div class=binHead><small>'+s.bin.length+' élément'+(s.bin.length>1?'s':'')+'</small>'+btn('Vider la corbeille','askEmptyBin()','danger')+'</div>':'')+(rows.map(([e,n])=>{const name=e.t==='own'?e.d[0]:e.name,em=e.t==='own'?e.d[1]:e.emoji;return '<div class=bookRow><div class=book><span>'+esc(em)+'</span><span>'+esc(name)+'<small>'+label(e)+' · '+binAge(e.at)+'</small></span></div><button class=restore aria-label="Récupérer '+esc(name)+'" onclick="restoreBin('+n+')">'+picto('arrow-u-up-left')+' Récupérer</button><button class="trash" aria-label="Supprimer définitivement '+esc(name)+'" onclick="askBinDel('+n+')">'+TRASH+'</button></div>'}).join('')||'<div class=emptyState><b>'+(q.trim()?'Rien dans la corbeille pour «\u00a0'+esc(q.trim())+'\u00a0»':'La corbeille est vide')+'</b><p class=empty>Les recettes supprimées et les plats retirés des favoris arrivent ici : tu peux les récupérer tant que tu ne vides pas la corbeille.</p></div>')
}
function binAge(at){
const m=Math.floor((Date.now()-at)/60000)
return m<1?'à l’instant':m<60?'il y a '+m+'\u00a0min':m<1440?'il y a '+Math.floor(m/60)+'\u00a0h':'il y a '+Math.floor(m/1440)+'\u00a0j'
}
function restoreBin(n){
const e=s.bin[n];if(!e)return
if(e.t==='own'){
// Une recette modifiée reprend la place du plat d’origine du catalogue.
const at=dishIdxByKey(e.k),idx=at<0?data.length:at
if(data[idx]?.[8]?.own){note('Une recette du même nom existe déjà');return}
data[idx]=e.d
;(e.v||[]).forEach((v,p)=>{if(v&&s.v[p]&&!s.v[p].some(a=>a[0]===idx))s.v[p].push([idx,...v])})
s.deleted=(s.deleted||[]).filter(x=>x!==e.k)
note('Recette récupérée')
}else{
const idx=dishIdxByKey(e.k)
if(idx<0){note('Cette recette n’est plus au catalogue')}
else{if(!s.v[s.u].some(a=>a[0]===idx))s.v[s.u].push([idx,...e.v]);note('Remise dans tes favoris')}
}
s.bin.splice(n,1);persist();render()
}
function askEmptyBin(){
pop('<h2>Vider la corbeille ?</h2><p class=empty>Les '+s.bin.length+' éléments seront supprimés pour de bon, tu ne pourras plus les récupérer.</p><div class=authRow>'+btn('Annuler','modal.close()','secondary')+btn('Vider','emptyBin()','danger')+'</div>')
}
function askBinDel(n){
const e=s.bin[n];if(!e)return
const name=e.t==='own'?e.d[0]:e.name
pop('<h2>Supprimer définitivement ?</h2><p><b>'+esc(name)+'</b></p><p class=empty>Tu ne pourras plus la récupérer.</p><div class=authRow>'+btn('Annuler','modal.close()','secondary')+btn('Supprimer','binDel('+n+')','danger')+'</div>')
}
function binDel(n){s.bin.splice(n,1);persist();modal.close();render();note('Supprimée définitivement')}
function emptyBin(){s.bin=[];persist();modal.close();render();note('Corbeille vidée')}
function askDelete(i){
let d=data[i];if(!d||!d[8]?.own)return
pop('<h2>Supprimer cette recette ?</h2><p><b>'+esc(d[1]+' '+d[0])+'</b></p><p class=empty>Elle disparaît de ton carnet, de tes menus et de tes matchs. Tu pourras la récupérer dans la corbeille.</p><div class=authRow>'+btn('Annuler','modal.close()','secondary')+btn('Supprimer','deleteDish('+i+')','danger')+'</div>')
}
function askUnfav(i){
let d=data[i];if(!d)return
pop('<h2>Retirer des favoris ?</h2><p><b>'+esc(d[1]+' '+d[0])+'</b></p><p class=empty>Elle reste dans le catalogue et pourra t’être reproposée plus tard dans Découvrir. Tu peux aussi la récupérer dans la corbeille.</p><div class=authRow>'+btn('Annuler','modal.close()','secondary')+btn('Retirer','unfav('+i+')','danger')+'</div>')
}
function unfav(i){
const d=data[i],old=(s.v[s.u]||[]).find(a=>a[0]===i)
if(d&&old)s.bin.push({t:'fav',k:key(d[0]),name:d[0],emoji:d[1],v:old.slice(1),at:Date.now()})
s.v[s.u]=(s.v[s.u]||[]).filter(a=>a[0]!==i)
persist();modal.close();render();note('Retirée des favoris · corbeille')
}
function deleteDish(i){
let d=data[i];if(!d||!d[8]?.own)return
const k=key(d[0]);(s.deleted??=[]).includes(k)||s.deleted.push(k)
s.bin.push({t:'own',k,d:JSON.parse(JSON.stringify(d)),v:(s.v||[]).map(v=>{const a=v.find(x=>x[0]===i);return a?a.slice(1):null}),at:Date.now()})
replaceDishes(data.filter((_,index)=>index!==i))
persist();modal.close();render();note('Recette supprimée')
}
function saveDish(f,i){
let values=new FormData(f),v=k=>String(values.get(k)||'').trim(),minutes=k=>60*Number(v(k+'h'))+Number(v(k+'m'))
let parts=Array.from(f.querySelectorAll('.part'),row=>Array.from(row.querySelectorAll('input,select'),el=>el.value.trim()))
if(!v('dishName')||!parts.length||parts.some(a=>!a[0]))return alert('Ajoute un nom et les ingrédients.')
const same=dishIdxByKey(key(v('dishName')))
if(same>=0&&same!==i)return alert('Une recette porte déjà ce nom. Choisis-en un autre.')
let m={parts,people:+f.querySelector('#persons').value,cook:minutes('cook'),allergy:v('allergy'),price:v('price'),tools:values.getAll('gear'),own:true}
if(i<0)i=data.length
if(s.deleted)s.deleted=s.deleted.filter(x=>x!==key(v('dishName')))
let old=data[i]||[],names=parts.map(a=>a[0])
data[i]=[v('dishName'),old[1]||'🍽️',null,minutes('prep')+m.cook,names.join(','),old[5]||'',v('steps'),names,m]
go(4);detail(i)
}
