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
view.innerHTML='<div class="row tools">'+listBar+'<button class=cupboard aria-label="Ouvrir le placard" title="Placard" onclick="pop(pantry())"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><rect x="3" y="2" width="18" height="19" rx="3"/><path d="M12 2V21M9 10V13M15 10V13M6 21V22M18 21V22"/></svg></button></div>'+'<article><div class=listTools><h2>'+esc(cur[0])+' · '+list().filter(a=>!a[1]).length+'</h2>'+btn('Gérer','manageList()','secondary')+'</div><div class=editor><textarea aria-label="Texte libre" rows=2 placeholder="Note libre pour cette liste…" oninput="setListMemo(this.value)">'+esc(listMemo())+'</textarea></div><form class=row onsubmit="event.preventDefault();shopSubmit(this)"><input id=shopIn required autocomplete=off role=combobox aria-expanded=false aria-controls=shopSug aria-label="Ajouter un article" placeholder="Ajouter un article" oninput="shopSuggest()" onfocus="shopSuggest(0,1)" onclick="shopSuggest()"><button class=primary type=submit aria-label="Ajouter"><svg viewBox="0 0 24 24" aria-hidden=true stroke="currentColor" stroke-width="2.4" stroke-linecap="round"><path d="M5 12H19M12 5V19"/></svg></button></form><ul id=shopSug class=sugList role=listbox hidden></ul>'+(grouped(ordered(),k=>list()[k][1]?'✓ Dans le panier':list()[k][2]?'★ Priorités':category(list()[k][0]),k=>{const [t,b,star]=list()[k];return '<div class="row item"><input aria-label="Cocher" type=checkbox '+(b?'checked':'')+' onchange="bought('+k+')"><i class=ico>'+itemIcon(t)+'</i><input aria-label="Contenu" style="flex:1;'+(b?'text-decoration:line-through;opacity:.6':'')+'" value="'+esc(t)+'" onchange="list()['+k+'][0]=this.value;persist()"><button class=fav aria-label="Priorité pour '+esc(t)+'" aria-pressed="'+!!star+'" onclick="list()['+k+'][2]=!list()['+k+'][2];render()">'+(star?'★':'☆')+'</button>'+btn('×','list().splice('+k+',1);persist();render();note(&quot;Supprimé\u00a0!&quot;)')+'</div>'})||'<p class=empty>Rien à acheter pour le moment.</p>')+(list().some(a=>a[1])?'<button class="primary finish" onclick="finishShopping()">Terminer les courses ('+list().filter(a=>a[1]).length+')</button>':'')+'</article>'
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
const KNOWN_ITEMS=('Farine|🌾;Sucre|🍬;Sel|🧂;Poivre|🧂;Huile d’olive|🫒;Huile|🛢️;Vinaigre|🍶;Beurre|🧈;Lait|🥛;Crème fraîche|🥛;Crème|🥛;Oeufs|🥚;Yaourt|🥛;Fromage|🧀;Fromage râpé|🧀;Mozzarella|🧀;Parmesan|🧀;Feta|🧀;Emmental|🧀;Chèvre|🧀;Pâtes|🍝;Spaghetti|🍝;Riz|🍚;Semoule|🍚;Boulgour|🍚;Quinoa|🍚;Lentilles|🫘;Pois chiches|🫘;Haricots rouges|🫘;Haricots verts|🫛;Petits pois|🫛;Tomates|🍅;Tomates concassées|🥫;Concentré de tomate|🥫;Pommes de terre|🥔;Patate douce|🍠;Carottes|🥕;Oignons|🧅;Ail|🧄;Échalotes|🧅;Courgettes|🥒;Aubergine|🍆;Poivrons|🫑;Brocoli|🥦;Chou-fleur|🥦;Épinards|🥬;Salade|🥬;Champignons|🍄;Concombre|🥒;Avocat|🥑;Maïs|🌽;Poireaux|🥬;Citron|🍋;Pomme|🍎;Banane|🍌;Orange|🍊;Fraises|🍓;Raisin|🍇;Poulet|🍗;Blanc de poulet|🍗;Boeuf haché|🥩;Steak|🥩;Porc|🥩;Jambon|🥓;Lardons|🥓;Saucisses|🌭;Saumon|🐟;Thon|🐟;Cabillaud|🐟;Crevettes|🦐;Tofu|🧈;Pain|🍞;Baguette|🥖;Tortillas|🫓;Pâte feuilletée|🥐;Pâte brisée|🥧;Levure|🧁;Chocolat|🍫;Miel|🍯;Moutarde|🥫;Mayonnaise|🥫;Ketchup|🥫;Sauce soja|🥫;Bouillon|🍲;Basilic|🌿;Persil|🌿;Coriandre|🌿;Thym|🌿;Gingembre|🫚;Cumin|🌶️;Paprika|🌶️;Curry|🌶️;Piment|🌶️;Cacahuètes|🥜;Noix|🌰;Amandes|🌰;Olives|🫒;Lait de coco|🥥;Café|☕;Thé|🍵;Eau|💧;Jus d’orange|🧃;Bière|🍺;Vin|🍷;Papier toilette|🧻;Liquide vaisselle|🧴;Éponges|🧽').split(';').map(x=>x.split('|'))
function capital(t){t=String(t).trim();return t.charAt(0).toUpperCase()+t.slice(1)}
function itemIcon(t){
const n=norm(stripAmount(t));if(!n)return '🛍️'
let best=null
for(const [name,e] of KNOWN_ITEMS){const k=norm(name);if(n===k)return e;if(!best&&k.length>2&&new RegExp('\\b'+k.replace(/[.*+?^${}()|[\]\\]/g,'\\$&')+'s?\\b').test(n))best=e}
return best||'🛍️'
}
function shopPool(){
const out=new Map()
for(const [name] of KNOWN_ITEMS)out.set(key(name),name)
for(const t of [...s.pantry,...data.flatMap((_,i)=>ingredients(i))]){const n=capital(stripAmount(t));if(n&&!out.has(key(n)))out.set(key(n),n)}
return [...out.values()]
}
function shopIdeas(){
const active=new Set(list().map(a=>key(a[0])))
const own=[...new Set([...Object.values(s.plan).flatMap(ingredients),...s.pantry,...matches().flatMap(ingredients)].map(t=>capital(stripAmount(t))))]
return own.filter(t=>!active.has(key(t))).slice(0,8)
}
let shopHold=false
function shopSuggest(close,fromFocus){
if(fromFocus&&shopHold){shopHold=false;return}
const i=document.getElementById('shopIn'),l=document.getElementById('shopSug');if(!i||!l)return
const q=norm(i.value.trim());let m=[],head=''
if(close){l.hidden=true;i.setAttribute('aria-expanded',false);return}
const active=new Set(list().map(a=>key(a[0])))
if(q){
m=shopPool().filter(t=>!active.has(key(t))&&norm(t).includes(q)).sort((a,b)=>norm(b).startsWith(q)-norm(a).startsWith(q)||a.localeCompare(b,'fr')).slice(0,40)
head='<li class=head><span>Résultats</span><button type=button aria-label="Fermer la liste" onclick="shopSuggest(1)">Fermer</button></li>'
}else{
m=shopIdeas();const lbl=m.length?'Suggestions':'Articles courants'
if(!m.length)m=KNOWN_ITEMS.map(x=>x[0]).filter(t=>!active.has(key(t))).slice(0,20)
head='<li class=head><span>'+lbl+'</span><button type=button aria-label="Fermer la liste" onclick="shopSuggest(1)">Fermer</button></li>'
}
const exact=q&&(m.some(t=>norm(t)===q)||active.has(key(i.value)))
const add=q&&!exact?'<li role=option data-v="'+esc(capital(i.value))+'" onmousedown="event.preventDefault();addItem(this.dataset.v)"><i class=ico>＋</i> Ajouter «\u00a0'+esc(i.value.trim())+'\u00a0»</li>':''
l.innerHTML=head+m.map(t=>'<li role=option data-v="'+esc(t)+'" onmousedown="event.preventDefault();addItem(this.dataset.v)"><i class=ico>'+itemIcon(t)+'</i> '+esc(t)+'</li>').join('')+add
l.hidden=!m.length&&!add;i.setAttribute('aria-expanded',!l.hidden)
}
document.addEventListener('keydown',e=>{if(e.key==='Escape'){const l=document.getElementById('shopSug');if(l&&!l.hidden)shopSuggest(1)}})
function shopSubmit(f){
const v=f.elements[0].value.trim();if(!v)return
const hit=shopPool().find(t=>norm(t)===norm(v))
addItem(hit||capital(v))
}
function pantry(){
let active=new Set(list().map(a=>key(a[0])))
return '<article class=pantry><h2>Placard · '+s.pantry.length+'</h2><p class=empty>Déjà achetés</p>'+(grouped(s.pantry.map((_,k)=>k),k=>category(s.pantry[k]),k=>{let t=s.pantry[k];return '<div class="row item"><span>'+esc(t)+'</span>'+(active.has(key(t))?'<small>✓ Dans la liste</small>':'<button aria-label="Ajouter '+esc(t)+' à la liste" onclick="repeatItem('+k+',this)">＋</button>')+'</div>'})||'<p class=empty>Les articles cochés apparaîtront ici.</p>')+'</article>'
}
function transfer(){const sel=modal.querySelector('#shopList');if(sel)s.l=+sel.value;modal.querySelectorAll('input:checked').forEach(e=>queueItem(e.value));go(3)}
function ordered(){return list().map((_,k)=>k).sort((a,b)=>Number(!!list()[a][1])-Number(!!list()[b][1])||Number(!!list()[b][2])-Number(!!list()[a][2]))}
function addItem(t){if(queueItem(t))note('Ajouté\u00a0!');else if(key(t))note('Déjà dans la liste');render();const i=document.getElementById('shopIn');if(i){shopHold=true;i.focus();shopHold=false}}
function ingredients(i){return data[i]?(data[i][7]||data[i][4].split(',').map(t=>t.trim()).filter(Boolean)):[]}
