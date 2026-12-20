// Courses : listes, catégories, placard, suggestions.
function stripAmount(t){
const parts=String(t).split(' · ')
return parts[parts.length-1].trim()
}
const STAPLE_RE=/^(sel|poivre|huile|vinaigre|sucre|farine|levure|beurre(?! de cacahu)|ail|thym|laurier|origan|herbes|curry|cumin|paprika|curcuma|piment|epices|bouillon|cube de bouillon|moutarde|sauce soja|miel|graines de sesame|sesame)\b/i
function isPantryStaple(t){return STAPLE_RE.test(norm(stripAmount(t)))}
function listMemo(){return s.l===0?(s.memo||''):(s.lists[s.l][2]||'')}
function setListMemo(val){if(s.l===0)s.memo=val;else s.lists[s.l][2]=val;persist()}
function renderGroceries(){
const cur=s.lists[s.l]
const listBar='<div class=listBar>'+s.lists.map(([name,arr],idx)=>btn(esc(name)+' · '+arr.filter(a=>!a[1]).length,'selectList('+idx+')',idx===s.l?'primary':'')).join('')+btn('＋ Liste','openNewList()','secondary')+'</div>'
view.innerHTML='<div class="row tools">'+listBar+'<button class=cupboard aria-label="Ouvrir le placard" title="Placard" onclick="pop(pantry())"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><rect x="3" y="2" width="18" height="19" rx="3"/><path d="M12 2V21M9 10V13M15 10V13M6 21V22M18 21V22"/></svg></button></div>'+suggestions()+'<article><div class=listTools><h2>'+esc(cur[0])+' · '+list().filter(a=>!a[1]).length+'</h2>'+btn('Gérer','manageList()','secondary')+'</div><div class=editor><textarea aria-label="Texte libre" rows=2 placeholder="Note libre pour cette liste…" oninput="setListMemo(this.value)">'+esc(listMemo())+'</textarea></div><form class=row onsubmit="event.preventDefault();addItem(this.elements[0].value)"><input required aria-label="Ajouter un article" placeholder="Ajouter un article"><button class=primary type=submit aria-label="Ajouter"><svg viewBox="0 0 24 24" aria-hidden=true stroke="currentColor" stroke-width="2.4" stroke-linecap="round"><path d="M5 12H19M12 5V19"/></svg></button></form>'+(grouped(ordered(),k=>list()[k][1]?'✓ Dans le panier':list()[k][2]?'★ Priorités':category(list()[k][0]),k=>{const [t,b,star]=list()[k];return '<div class="row item"><input aria-label="Cocher" type=checkbox '+(b?'checked':'')+' onchange="bought('+k+')"><input aria-label="Contenu" style="flex:1;'+(b?'text-decoration:line-through;opacity:.6':'')+'" value="'+esc(t)+'" onchange="list()['+k+'][0]=this.value;persist()"><button class=fav aria-label="Priorité pour '+esc(t)+'" aria-pressed="'+!!star+'" onclick="list()['+k+'][2]=!list()['+k+'][2];render()">'+(star?'★':'☆')+'</button>'+btn('×','list().splice('+k+',1);render()')+'</div>'})||'<p class=empty>Rien à acheter pour le moment.</p>')+(list().some(a=>a[1])?'<button class="primary finish" onclick="finishShopping()">Terminer les courses ('+list().filter(a=>a[1]).length+')</button>':'')+'</article>'
}
function selectList(idx){s.l=idx;render()}
function openNewList(){
pop('<h2>Nouvelle liste de courses</h2><form class=editor onsubmit="event.preventDefault();createList(this)">'+field('Nom de la liste','',0,'required maxlength=30 placeholder="Ex. Lidl, Appart, Soirée…"')+btn('Créer la liste','','primary')+'</form>')
}
function createList(f){
const name=f[0].value.trim();if(!name)return
s.lists.push([name,[],'']);s.l=s.lists.length-1;modal.close();render();note('Liste « '+name+' » créée')
}
function manageList(){
const name=s.lists[s.l][0]
pop('<h2>Gérer la liste</h2><form class=editor onsubmit="event.preventDefault();renameList(this)">'+field('Nom de la liste',name,0,'required maxlength=30')+btn('Renommer','','primary')+'</form>'+(s.lists.length>1?btn('Supprimer cette liste','deleteCurrentList()'):''))
}
function renameList(f){
const name=f[0].value.trim();if(!name)return
s.lists[s.l][0]=name;modal.close();render();note('Liste renommée')
}
function deleteCurrentList(){
if(s.lists.length<=1)return
const removed=s.lists.splice(s.l,1)[0][0]
if(s.l>=s.lists.length)s.l=0
modal.close();render();note('Liste « '+removed+' » supprimée')
}
function shop(ids,people){
if(!ids.length)return note('Menu vide')
const seen=new Set(),regular=[],staples=[]
for(const raw of ids.flatMap(i=>(people?amountsFor(i,people):ingredients(i)).map(t=>t.trim())).filter(Boolean)){
const k=key(raw);if(seen.has(k))continue;seen.add(k)
;(isPantryStaple(raw)?staples:regular).push(raw)
}
const targetSel=s.lists.length>1?'<label class=shopTarget>Ajouter dans la liste<select id=shopList>'+opts(s.lists.map((l,idx)=>[idx,l[0]]),s.l)+'</select></label>':''
const row=(t,checked)=>'<label><input type=checkbox '+(checked?'checked ':'')+'value="'+esc(t)+'"> '+esc(t)+(checked?'':'<span class=stapleTag>au placard</span>')+'</label>'
pop('<h2>À acheter</h2>'+targetSel+regular.map(t=>row(t,true)).join('')+(staples.length?'<div class=stapleTitle>Basiques du placard (pré-décochés)</div>'+staples.map(t=>row(t,false)).join(''):'')+btn('Ajouter la sélection','transfer()','primary'))
}
function remember(t){
if(!key(t))return
s.pantry=s.pantry.filter(x=>key(x)!==key(t))
s.pantry.unshift(t.trim())
}
function migrate(){
s.pantry??=[]
for(const entry of s.lists){
const rows=entry[1]
rows.forEach(a=>{a[1]=!!a[1]})
}
}
function bought(k){
list()[k][1]=!list()[k][1];persist();render()
}
function finishShopping(){
const done=list().filter(a=>a[1]);if(!done.length)return
done.forEach(a=>remember(a[0]));s.lists[s.l][1]=list().filter(a=>!a[1]);persist();render()
note(done.length+' article'+(done.length>1?'s':'')+' rangé'+(done.length>1?'s':'')+' au placard')
}
function queueItem(t){
if(!key(t)||list().some(a=>key(a[0])===key(t)))return false
list().push([t.trim(),false,false]);return true
}
function repeatItem(k,button){queueItem(s.pantry[k]);render();button.outerHTML='<small role=status>✓ Dans la liste</small>'}
function category(t){
let v=norm(stripAmount(t))
for(let [icon,rx] of [
['🍗 Viandes et poissons',/poulet|steak|porc|boeuf|jambon|saumon|thon|poisson|cabillaud|crevette|lardon|saucisse|chorizo|bacon|dinde/],
['🥛 Frais',/lait(?! de coco)|creme|oeuf|beurre(?! de cacahu)|fromage|mozzarella|feta|parmesan|cheddar|yaourt|skyr|tofu|pate a |pate feuilletee|pate brisee|ravioli|gnocchi|bechamel/],
['🥕 Fruits et légumes',/tomate|pomme|carotte|chou|basilic|ail|salade|courgette|avocat|champignon|banane|concombre|oignon|fruit|citron|poivron|epinard|brocoli|patate|gingembre|coriandre|persil|thym|roquette/],
['🥖 Boulangerie',/pain|baguette|tortilla|naan|pita|brioche|bagel|galette/],
['❄️ Surgelés',/surgele|frite|edamame|glace/],
['🥫 Épicerie',/pate|pesto|riz|farine|curry|sauce|bouillon|huile|lentille|sel|sucre|nouille|levure|pois chiche|haricot|mais|olive|cornichon|mayonnaise|moutarde|tahini|cacahuete|lasagne|gochujang|sesame|chapelure|panko|miel|vinaigre|poivre|epice|cumin|paprika|curcuma/]])if(rx.test(v))return icon
return '🛍️ Autres'
}
function grouped(indices,get,draw){
let groups=new Map()
for(let k of indices){let label=get(k);if(!groups.has(label))groups.set(label,[]);groups.get(label).push(k)}
return [...groups].map(([label,ids])=>'<h3 class=group>'+label+'</h3>'+ids.map(draw).join('')).join('')
}
function suggestions(){
let active=new Set(list().map(a=>key(a[0])))
let options=[...new Set([...Object.values(s.plan).flatMap(ingredients),...s.pantry,...matches().flatMap(ingredients)])].filter(t=>!active.has(key(t))).slice(0,8)
return '<details class=ideas><summary>✦ Suggestions</summary>'+(options.map(t=>'<button value="'+esc(t)+'" onclick="addItem(this.value)">＋ '+esc(t)+'</button>').join('')||'<p>Planifie un repas pour voir ses ingrédients ici.</p>')+'</details>'
}
function pantry(){
let active=new Set(list().map(a=>key(a[0])))
return '<article class=pantry><h2>Placard · '+s.pantry.length+'</h2><p class=empty>Déjà achetés</p>'+(grouped(s.pantry.map((_,k)=>k),k=>category(s.pantry[k]),k=>{let t=s.pantry[k];return '<div class="row item"><span>'+esc(t)+'</span>'+(active.has(key(t))?'<small>✓ Dans la liste</small>':'<button aria-label="Ajouter '+esc(t)+' à la liste" onclick="repeatItem('+k+',this)">＋</button>')+'</div>'})||'<p class=empty>Les articles cochés apparaîtront ici.</p>')+'</article>'
}
function transfer(){const sel=modal.querySelector('#shopList');if(sel)s.l=+sel.value;modal.querySelectorAll('input:checked').forEach(e=>queueItem(e.value));go(3)}
function ordered(){return list().map((_,k)=>k).sort((a,b)=>Number(!!list()[a][1])-Number(!!list()[b][1])||Number(!!list()[b][2])-Number(!!list()[a][2]))}
function addItem(t){if(!queueItem(t)&&key(t))note('Déjà dans la liste');render();view.querySelector('form input').focus()}
function ingredients(i){return data[i]?(data[i][7]||data[i][4].split(',').map(t=>t.trim()).filter(Boolean)):[]}
