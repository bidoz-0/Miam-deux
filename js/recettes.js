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
clearInterval(st.id);st.id=null;st.running=false
el.classList.remove('running');el.textContent='▶ '+fmtClock(st.rem)
return
}
if(!st||st.rem<=0)st={rem:mins*60,running:false,id:null}
st.running=true
el.classList.add('running');el.textContent='⏸ '+fmtClock(st.rem)
st.id=setInterval(()=>{
st.rem--
if(!el.isConnected){clearInterval(st.id);st.id=null;st.running=false;return}
if(st.rem<=0){
clearInterval(st.id);st.id=null;st.running=false
el.classList.remove('running');el.textContent='✓ Terminé ('+mins+' min)'
beepDone();note('Minuteur étape '+(k+1)+' terminé ⏱️')
return
}
el.textContent='⏸ '+fmtClock(st.rem)
},1000)
cookState.timers.set(k,st)
}
async function toggleWakeLock(el){
if(!('wakeLock' in navigator)){note('Non supporté sur ce navigateur');return}
if(cookState.wakeLock){
await cookState.wakeLock.release().catch(()=>{})
cookState.wakeLock=null
el.classList.remove('primary');el.textContent='🔆 Garder l’écran allumé'
return
}
try{
cookState.wakeLock=await navigator.wakeLock.request('screen')
el.classList.add('primary');el.textContent='🔆 Écran allumé'
cookState.wakeLock.addEventListener?.('release',()=>{cookState.wakeLock=null;if(el.isConnected){el.classList.remove('primary');el.textContent='🔆 Garder l’écran allumé'}})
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
const m=meta(i)
document.getElementById('amounts').innerHTML=m.parts.map(([name,q,u],k)=>{
const done=cookState.ingDone.has(k)
const qty=q?Number((q*n/m.people).toFixed(2)).toLocaleString('fr-FR')+(u?'\u00a0'+u:''):''
return '<li><label class="ingCheck'+(done?' done':'')+'"><input type=checkbox '+(done?'checked':'')+' onchange="toggleIng('+k+',this)"><span>'+(qty?'<b class=ingQty>'+esc(qty)+'</b> · ':'')+esc(name)+'</span></label></li>'
}).join('')
}
function changeSize(i,step){serving(i,Math.max(1,Math.min(99,+document.getElementById('portion').dataset.n+step)))}
function detail(i){
if(!data[i])return
cleanupCook()
let d=data[i],m=meta(i)
let pic=d[5]?'<img alt="" src="'+esc(photoUrl(d[5],900,700))+'" onerror="this.remove()">':''
let risks=[['gluten',/pate|farine|pain|tortilla|nouille|lasagne/],['lait',/lait(?! de coco)|creme|mozzarella|cheddar|parmesan|feta|bechamel/],['œufs',/oeuf/],['soja',/soja/],['arachides',/arachide|cacahuete/],['fruits à coque',/pesto|amande|noix/]].filter(a=>a[1].test(norm(d[4]))).map(a=>a[0])
const allergyTxt=Array.isArray(m.allergens)?(m.allergens.join(', ')||'Aucun allergène majeur'):([m.allergy,...risks].filter(Boolean).join(', ')||'Non renseignés')
const prepMin=Math.max(0,(d[3]||0)-(m.cook||0)),cookMin=m.cook||0,totalMin=d[3]||prepMin+cookMin
const priceVal=m.pricePer?'~'+Number(m.pricePer).toLocaleString('fr-FR',{minimumFractionDigits:2,maximumFractionDigits:2})+'\u00a0€/p':(m.price?esc(m.price)+'\u00a0€':'')
const stats=[
totalMin?['⏱️ Total',totalMin+'\u00a0min']:null,
prepMin?['🔪 Prépa',prepMin+'\u00a0min']:null,
cookMin?['🔥 Cuisson',cookMin+'\u00a0min']:null,
m.diff?['📊 Niveau',diffLabel(m.diff)]:null,
priceVal?['💶 Budget',priceVal]:null
].filter(Boolean)
const statsHtml=stats.length?'<div class=recStats>'+stats.map(([l,v])=>'<div class=recStat><small>'+l+'</small><b>'+v+'</b></div>').join('')+'</div>':''
const studentInfo=[m.country,m.tier?'Matériel '+m.tier:''].filter(Boolean).join(' · ')
const toolsHtml=m.tools.length?'<h3>Ustensiles</h3><p class=tags>'+m.tools.map(x=>{const ok=hasUserGear(x);return '<span class="tag'+(ok?' hasGear':'')+'">'+(ok?'✓ ':'')+esc(x)+'</span>'}).join('')+'</p>':''
const tipHtml=(m.tip?'<div class=tipBox><b>💡 Astuce cuisine</b>'+esc(m.tip)+'</div>':'')+(m.plansB?.length?'<div class=tipBox><b>🛠️ Plans B si tu n’as pas le matériel</b>'+m.plansB.map(p=>'<div>'+esc(p)+'</div>').join('')+'</div>':'')
const steps=parseStepList(d,m)
const stepsHtml=steps.length
?'<div class=cookBar><span class=progressTxt id=stepProgress>0 / '+steps.length+' étape'+(steps.length>1?'s':'')+'</span>'+('wakeLock' in navigator?'<button type=button onclick="toggleWakeLock(this)">🔆 Garder l’écran allumé</button>':'')+'</div><ol class=steps>'+steps.map((st,k)=>'<li class=stepCard><div class=stepHead><span class=stepNum>Étape '+st.n+'</span>'+(st.timer?'<button type=button class=stepTimer onclick="toggleTimer('+k+','+st.timer+',this)">⏱️ '+st.timer+'\u00a0min</button>':'')+'<button type=button class=stepCheck aria-label="Valider l’étape '+st.n+'" aria-pressed="false" onclick="toggleStep('+k+','+steps.length+',this)">✓</button></div><p class=stepBody>'+esc(st.text)+'</p></li>').join('')+'</ol>'
:'<p class=empty>Aucune étape renseignée pour cette recette.</p>'
const marmitonUrl='https://www.marmiton.org/recettes/recherche.aspx?aqt='+encodeURIComponent(d[0])
pop('<h2>'+esc(d[0])+'</h2><div class=hero>'+d[1]+pic+'</div>'+statsHtml+(studentInfo?'<p><small>'+esc(studentInfo)+'</small></p>':'')+toolsHtml+tipHtml+'<details><summary>Allergènes possibles</summary><p>'+esc(allergyTxt)+'</p><small>Liste indicative. Vérifie les étiquettes et les traces éventuelles.</small></details><div class=row><h3>Ingrédients</h3><div class=row>'+btn('−','changeSize('+i+',-1)','step')+'<b id=portion></b>'+btn('+','changeSize('+i+',1)','step')+'</div></div><ul id=amounts></ul><h3>Préparation</h3>'+stepsHtml+(m.estimated?'<small>Quantités et durées indicatives.</small>':'')+(m.credit?'<p><small>Photo : '+esc(m.credit)+'</small></p>':'')+'<a class=extLink target=_blank rel="noopener noreferrer" href="'+marmitonUrl+'">🔎 Voir des variantes sur Marmiton ↗</a><div class=row>'+btn('Modifier','custom('+i+')')+'<button aria-label="Planifier" onclick="scheduleMeal('+i+')">📅</button></div>'+btn('Ajouter aux courses','shop(['+i+'],+document.getElementById(&quot;portion&quot;).dataset.n)','primary'))
serving(i,m.people===1?2:m.people)
}
let bookAll=false
function cookbook(){
view.innerHTML='<div class="row tools"><input id=search placeholder="Rechercher un plat ou un ingrédient" oninput="filterBook(this.value)">'+btn('＋ Ajouter','custom()','primary')+'</div><div class=bookTabs>'+btn('Mes favoris','bookAll=false;cookbook()',bookAll?'':'primary')+btn('Catalogue ('+data.length+')','bookAll=true;cookbook()',bookAll?'primary':'')+'</div><div id=results></div>'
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
function filterBook(q){
const mine=data.map((d,i)=>[d,i]).reverse().filter(([d,i])=>bookAll||!!d[8]?.own||s.v[s.u].some(([j,b])=>j===i&&b))
const hits=mine.filter(([d])=>searchHit(d[0]+' '+d[4]+' '+(d[8]?.country||''),q))
document.getElementById('results').innerHTML=hits.map(([d,i])=>btn('<span>'+d[1]+'</span><span>'+esc(d[0])+'<small>'+d[3]+' min'+(d[8]?.pricePer?' · '+Number(d[8].pricePer).toLocaleString('fr-FR',{minimumFractionDigits:2,maximumFractionDigits:2})+'\u00a0€/pers.':'')+(d[8]?.tier?' · '+d[8].tier:'')+'</small></span>›','detail('+i+')','book')).join('')||(mine.length
?'<p class="empty emptyState">Aucune recette pour «\u00a0'+esc(q.trim())+'\u00a0».</p>'
:'<div class=emptyState><b>Ton carnet est vide</b><p class=empty>Les plats que tu aimes et tes propres recettes s’afficheront ici.</p>'+btn('Voir tout le catalogue','bookAll=true;cookbook()','primary')+btn('Découvrir des plats','go(0)')+'</div>')
}
function field(name,t,rows=0,attrs=''){
return '<label>'+name+(rows?'<textarea rows="'+rows+'" '+attrs+'>'+esc(t)+'</textarea>':'<input value="'+esc(t)+'" '+attrs+'>')+'</label>'
}
function partRow([name,q,u]=['','','']){
return '<div class=part><input aria-label="Ingrédient" placeholder="Ingrédient" required value="'+esc(name)+'"><input aria-label="Quantité" type=number min=0.01 step=any placeholder="Qté" value="'+esc(q)+'"><select aria-label="Unité">'+opts(['','g','kg','ml','cl','l','c. à café','c. à soupe'].map(v=>[v,v||'pièce']),u)+'</select><button type=button aria-label="Retirer" onclick="this.parentElement.remove()">−</button></div>'
}
function adjust(id,step){let el=document.getElementById(id);el.value=Math.max(+el.min,Math.min(+el.max,+el.value+step))}
function stepper(id,label,n,min,max){
return '<label>'+label+'</label><div class=row><button type=button class=step aria-label="Moins" onclick="adjust(&quot;'+id+'&quot;,-1)">−</button><input id="'+id+'" aria-label="'+label+'" type=number required min='+min+' max='+max+' value='+n+'><button type=button class=step aria-label="Plus" onclick="adjust(&quot;'+id+'&quot;,1)">+</button></div>'
}
function clock(id,t,n){
return '<div class=clock><b>'+t+'</b><select aria-label="Heures" name='+id+'h>'+opts(Array.from({length:49},(_,k)=>[k,k+' h']),Math.floor(n/60))+'</select><select aria-label="Minutes" name='+id+'m>'+opts(Array.from({length:60},(_,k)=>[k,k+' min']),n%60)+'</select></div>'
}
function custom(i=-1){
let d=data[i]||['','',null,20,''],m=meta(i)
pop('<h2>'+(i<0?'Nouvelle recette':'Modifier la recette')+'</h2><form class=editor onsubmit="event.preventDefault();saveDish(this,'+i+')">'+field('Nom du plat',d[0],0,'required name=dishName')+stepper('persons','Personnes',m.people,1,99)+'<h3>Ingrédients</h3><div id=parts>'+m.parts.map(partRow).join('')+'</div><div><button type=button onclick="document.getElementById(&quot;parts&quot;).insertAdjacentHTML(&quot;beforeend&quot;,partRow())">＋ Nouvel ingrédient</button></div><h3>Minuterie</h3>'+clock('prep','Préparation',d[3]-m.cook)+clock('cook','Cuisson',m.cook)+field('Prix total facultatif (€)',m.price||'',0,'name=price type=number step=0.01 min=0')+'<h3>Équipements</h3>'+gearFields(m.tools)+field('Allergènes à signaler',m.allergy||'',0,'name=allergy')+field('Étapes',d[6]||m.steps||'',5,'name=steps')+btn('Enregistrer','','primary')+'</form>')
}
function saveDish(f,i){
let values=new FormData(f),v=k=>String(values.get(k)||'').trim(),minutes=k=>60*Number(v(k+'h'))+Number(v(k+'m'))
let parts=Array.from(f.querySelectorAll('.part'),row=>Array.from(row.querySelectorAll('input,select'),el=>el.value.trim()))
if(!v('dishName')||!parts.length||parts.some(a=>!a[0]))return alert('Ajoute un nom et les ingrédients.')
let m={parts,people:+f.querySelector('#persons').value,cook:minutes('cook'),allergy:v('allergy'),price:v('price'),tools:values.getAll('gear'),own:true}
if(i<0)i=data.length
let old=data[i]||[],names=parts.map(a=>a[0])
data[i]=[v('dishName'),old[1]||'🍽️',null,minutes('prep')+m.cook,names.join(','),old[5]||'',v('steps'),names,m]
go(4);detail(i)
}
