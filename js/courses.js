// Courses : listes, catégories, placard, suggestions, estimation des prix magasin.
let priceDb=null,priceRules=[]
const fmtEur=n=>n.toLocaleString('fr-FR',{minimumFractionDigits:2,maximumFractionDigits:2})+'\u00a0€'
async function loadPriceDb(){
if(priceDb||!location.protocol.startsWith('http'))return
try{
let r=await fetch('prix.json',{cache:'no-cache'})
if(!r.ok)r=await fetch('catalogue/prix.json')
if(!r.ok)return
setPrices(await r.json())
if(page===3&&!document.activeElement?.matches?.('input,textarea'))render()
}catch{}
}
function setPrices(db){
  const rules=[]
  for(const [id,x] of Object.entries(db?.items||{})){
    if(!['kg','L','piece'].includes(x?.unit)||!x.match||!x.pack_label)continue
    if(![x.unit_price_eur,x.pack_price_eur,x.pack_qty].every(n=>Number.isFinite(n)&&n>0))continue
    try{rules.push({x:{...x,id},re:new RegExp(x.match)})}catch{}
  }
  if(rules.length){priceRules=rules;priceDb=db}
}
function matchPriceItem(raw){
  const n=norm(stripAmount(raw)).replaceAll('’',"'").split(' (')[0]
  if(!n||/^(sardines?|filets? d'anchois|biere|nems?|pate pimentee|pate de curry|ail en poudre)\b/.test(n))return null
  // Le produit précède souvent sa saveur (vinaigre de riz, bouillon de volaille).
  // À position égale, préférer la désignation précise (lait de coco, pâte brisée).
  let best=null,at=Infinity,size=0
  for(const {x,re} of priceRules){
    const hit=re.exec(n)
    if(!hit||!hit[0]||hit.index>at)continue
    if(x.id==='pates'&&/^pate (miso|brisee|feuilletee|a pizza)\b/.test(n))continue
    if(hit.index<at||hit[0].length>size){best=x;at=hit.index;size=hit[0].length}
  }
  return best
}
// Poids approximatifs issus des portions du catalogue (kg par unité).
const portionKg={jambon:{tranche:.045},cheddar:{tranche:.02},pain_mie:{tranche:.03,piece:.075},
  baguette:{tranche:.03},tortilla:{piece:.06},mozzarella:{piece:.125,boule:.125},
  bouillon:{cube:.01},pate_tarte:{rouleau:.23},poulet:{filet:.15,cuisse:.225},
  boeuf:{steak:.16},chevre:{rondelle:.03},carotte:{piece:.1},oignon:{piece:.12},
  tomate:{piece:.12},courgette:{piece:.25},aubergine:{piece:.225}}
function qtyToBase(q,unit,x){
  const num=Number(q)
  if(!Number.isFinite(num)||num<=0)return null
  const u=norm(String(unit||'')).replace(/s$/,'')||'piece'
  if(x.unit==='piece'){
    if(/^(piece|unite|oeuf|jaune|tete)$/.test(u))return num
    if(x.id==='ail'&&u==='gousse')return num/8
    return null
  }
  if(x.unit==='kg'){
    const weight=portionKg[x.id]?.[u]
    if(weight)return num*weight
    if(/^(piece|unite|moyen|moyenne)$/.test(u))return num*.15
    if(u==='kg')return num
    if(u==='g'||u==='gr')return num/1000
  }
  if(x.unit==='L'){
    if(u==='l'||u==='litre')return num
    if(u==='ml'||(x.id==='creme'&&u==='g'))return num/1000
    if(u==='cl')return num/100
    if(u==='dl')return num/10
  }
  if(/soupe|^cs$/.test(u))return num*.015
  if(/cafe|^cc$/.test(u))return num*.005
  if(u==='pincee')return num*.001
  return null
}
function calcIngPrice(name,q,u){
  const x=matchPriceItem(name)
  const qty=x&&qtyToBase(q,u,x)
  return qty>0?{eur:qty*x.unit_price_eur,item:x}:null
}
function parseShopQty(raw){
const parts=String(raw).split(' · ')
if(parts.length<2)return null
const m=parts[0].replace(/[\u202f\u00a0](?=\d{3})/g,'').trim().match(/^(\d+(?:[.,]\d+)?)\s*(.*)$/)
if(!m)return null
const u=parts.length>2?parts[1].trim():m[2].trim()
return {q:Number(m[1].replace(',','.')),u}
}
function formatPackPrefix(x,packs){
const total=Math.round(x.pack_qty*packs*1000)/1000
if(x.unit==='kg')return total<1?Math.round(total*1000)+' g':total.toLocaleString('fr-FR',{maximumFractionDigits:2})+' kg'
if(x.unit==='L')return total<1?(Math.round(total*1000)%10===0?Math.round(total*100)+' cl':Math.round(total*1000)+' ml'):total.toLocaleString('fr-FR',{maximumFractionDigits:2})+' L'
return total.toLocaleString('fr-FR',{maximumFractionDigits:1})
}
function formatQtyUnit(qty,unit){
const v=Math.round(qty*1000)/1000
if(unit==='kg')return v<1?Math.round(v*1000)+' g':v.toLocaleString('fr-FR',{maximumFractionDigits:2})+' kg'
if(unit==='L')return v<1?(Math.round(v*1000)%10===0?Math.round(v*100)+' cl':Math.round(v*1000)+' ml'):v.toLocaleString('fr-FR',{maximumFractionDigits:2})+' L'
if(!unit)return v.toLocaleString('fr-FR',{maximumFractionDigits:2})
const uLabel=v>1&&/^(piece|gousse|tranche|pincee)$/.test(unit)?unit+'s':unit
return v.toLocaleString('fr-FR',{maximumFractionDigits:2})+' '+uLabel
}
function estimateShopPrice(raw){
const x=matchPriceItem(raw);if(!x)return null
return packPrice(x,parseShopQty(raw))
}
function packPrice(x,pq){
const base=pq?qtyToBase(pq.q,pq.u,x):null
if(pq&&!base)return null
if(x.vrac&&x.unit==='kg'){
const kg=base>0?base:x.pack_qty
const eur=Math.round(kg*x.unit_price_eur*100)/100
const lbl=formatQtyUnit(kg,'kg')+' ('+fmtEur(x.unit_price_eur)+'/kg)'
return {eur,packs:Math.max(1,Math.round(kg/x.pack_qty)),kg,vrac:true,packLabel:lbl,item:x}
}
const packs=base>0?Math.max(1,Math.ceil(base/x.pack_qty-1e-9)):1
const packLabel=packs>1?(x.pack_label.startsWith('×')?packs+x.pack_label+' ('+formatPackPrefix(x,packs)+')':packs+'× '+x.pack_label):x.pack_label
return {eur:packs*x.pack_price_eur,packs,packLabel,item:x}
}
function stepShopQty(k,delta){
const row=list()[k];if(!row)return
const p=estimateShopPrice(row[0]);if(!p)return
if(p.vrac){
const nextKg=Math.max(p.item.pack_qty,Math.round((p.kg+delta*p.item.pack_qty)*1000)/1000)
if(nextKg===p.kg&&delta<0)return
row[0]=formatQtyUnit(nextKg,'kg')+' · '+stripAmount(row[0])
persist();render();return
}
const next=Math.max(1,p.packs+delta)
if(next===p.packs&&delta<0)return
row[0]=formatPackPrefix(p.item,next)+' · '+stripAmount(row[0])
persist();render()
}
function shopPriceDate(){
if(!priceDb?.updated_at)return ''
const d=new Date(priceDb.updated_at)
return Number.isFinite(d.getTime())?d.toLocaleDateString('fr-FR',{month:'short',year:'numeric'}):''
}
function openPriceInfo(){
if(!priceDb)return
const d=priceDb.updated_at?new Date(priceDb.updated_at).toLocaleDateString('fr-FR',{dateStyle:'long'}):''
const items=Object.values(priceDb.items||{})
const cnt=s=>items.filter(x=>x.source===s).length
pop('<h1>Prix estimés</h1><p class=empty>Les montants affichés dans <b>Courses</b> correspondent au <b>format standard en magasin</b> (paquet, boîte, litre…) pour estimer ton passage en caisse. Dans les <b>Recettes</b>, chaque ingrédient est calculé au prorata de la quantité utilisée.</p><article><p><b>Sources</b><br>· INSEE (prix moyens France) : '+cnt('INSEE DS_IPC_PM')+' produits<br>· Open Prices (tickets FR) : '+cnt('Open Prices (FR)')+' produits<br>· Référence France : '+cnt('Référence')+' produits</p>'+(d?'<p><small>Dernière actualisation : '+esc(d)+'</small></p>':'')+'</article><p class=empty>Les poids par pièce et par cuillère sont approximatifs. Les articles sans estimation sont exclus du total. Les prix varient selon le magasin et les promotions.</p>')
}
function stripAmount(t){
const parts=String(t).split(' · ')
return parts[parts.length-1].trim()
}
const STAPLE_RE=/^(sel|poivre|huile|vinaigre|sucre|farine|levure|beurre(?! de cacahu)|ail|thym|laurier|origan|herbes|curry|cumin|paprika|curcuma|piment|epices|bouillon|cube de bouillon|moutarde|sauce soja|miel|graines de sesame|sesame)\b/i
function isPantryStaple(t){return STAPLE_RE.test(norm(stripAmount(t)))}
function listMemo(){return s.l===0?(s.memo||''):(s.lists[s.l][2]||'')}
function setListMemo(val){if(s.l===0)s.memo=val;else s.lists[s.l][2]=val;persist()}
function renderGroceries(){
const cur=s.lists[s.l],rows=list()
let totalEur=0,cartEur=0,estCount=0
const prices=rows.map(a=>estimateShopPrice(a[0]))
prices.forEach((p,k)=>{if(p){estCount++;totalEur+=p.eur;if(rows[k][1])cartEur+=p.eur}})
const dt=shopPriceDate()
const totalSub=estCount+'/'+rows.length+' article'+(rows.length>1?'s':'')+(cartEur>0?' · dont ~'+fmtEur(cartEur)+' dans le panier':'')+(dt?' · '+dt:'')
const totalBar=estCount?'<button type=button class=shopTotal onclick="openPriceInfo()"><span><b>'+(estCount<rows.length?'Total partiel estimé':'Total magasin estimé')+'</b><small>'+esc(totalSub)+'</small></span><strong>~'+fmtEur(totalEur)+'</strong></button>':rows.length?'<p class=empty>Prix indisponibles pour cette liste.</p>':''
const listBar='<div class=listBar>'+s.lists.map(([name,arr],idx)=>btn(esc(name)+' · '+arr.filter(a=>!a[1]).length,'selectList('+idx+')',idx===s.l?'primary':'')).join('')+btn('＋ Liste','openNewList()','secondary')+'</div>'
view.innerHTML='<div class="row tools">'+listBar+'<button class=cupboard aria-label="Ouvrir le placard" title="Placard" onclick="pop(pantry())"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><rect x="3" y="2" width="18" height="19" rx="3"/><path d="M12 2V21M9 10V13M15 10V13M6 21V22M18 21V22"/></svg></button></div>'+'<article><div class=listTools><h2>'+esc(cur[0])+' · '+rows.filter(a=>!a[1]).length+'</h2>'+btn('Gérer','manageList()','secondary')+'</div><div class=editor><textarea aria-label="Texte libre" rows=2 placeholder="Note libre pour cette liste…" oninput="setListMemo(this.value)">'+esc(listMemo())+'</textarea></div><form class=row onsubmit="event.preventDefault();shopSubmit(this)"><input id=shopIn required autocomplete=off role=combobox aria-expanded=false aria-controls=shopSug aria-label="Ajouter un article" placeholder="Ajouter un article" oninput="shopSuggest()" onfocus="shopSuggest(0,1)" onclick="shopSuggest()"><button class=primary type=submit aria-label="Ajouter"><svg viewBox="0 0 24 24" aria-hidden=true stroke="currentColor" stroke-width="2.4" stroke-linecap="round"><path d="M5 12H19M12 5V19"/></svg></button></form><ul id=shopSug class=sugList role=listbox hidden></ul>'+(grouped(ordered(),k=>rows[k][1]?'✓ Dans le panier':rows[k][2]?'★ Priorités':category(rows[k][0]),k=>{const [t,b,star]=rows[k],p=prices[k];const sub=p?'<div class=itemSub><span class=qtyStep><button type=button aria-label="Moins de '+esc(stripAmount(t))+'" '+(p.packs<=1?'disabled':'')+' onclick="stepShopQty('+k+',-1)">−</button><span>À prendre\u00a0: <b>'+esc(p.packLabel)+'</b></span><button type=button aria-label="Plus de '+esc(stripAmount(t))+'" onclick="stepShopQty('+k+',1)">+</button></span><small class=itemPrice>~'+fmtEur(p.eur)+'</small></div>':'';return '<div class="itemWrap'+(b?' done':'')+'"><div class="row item"><input aria-label="Cocher" type=checkbox '+(b?'checked':'')+' onchange="bought('+k+')"><i class=ico>'+itemIcon(t)+'</i><input aria-label="Contenu" style="flex:1;'+(b?'text-decoration:line-through;opacity:.6':'')+'" value="'+esc(t)+'" onchange="list()['+k+'][0]=this.value;persist();render()"><button class=fav aria-label="Priorité pour '+esc(t)+'" aria-pressed="'+!!star+'" onclick="list()['+k+'][2]=!list()['+k+'][2];render()">'+(star?'★':'☆')+'</button>'+btn('×','list().splice('+k+',1);persist();render();note(&quot;Supprimé\u00a0!&quot;)')+'</div>'+sub+'</div>'})||'<p class=empty>Rien à acheter pour le moment.</p>')+totalBar+(rows.some(a=>a[1])?'<button class="primary finish" onclick="finishShopping()">Terminer les courses ('+rows.filter(a=>a[1]).length+')</button>':'')+'</article>'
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
function normQtyUnit(q,u){
const nu=norm(String(u||''))
if(nu==='g'||nu==='gr')return {q:q/1000,u:'kg'}
if(nu==='kg')return {q,u:'kg'}
if(nu==='ml')return {q:q/1000,u:'L'}
if(nu==='cl')return {q:q/100,u:'L'}
if(nu==='dl')return {q:q/10,u:'L'}
if(nu==='l'||nu==='litre'||nu==='litres')return {q,u:'L'}
return {q,u:nu.replace(/^(piece|gousse|tranche|pincee)s$/,'$1')}
}
function mergeShopEntry(existingRaw,incomingRaw){
const name=stripAmount(incomingRaw)
const a=parseShopQty(existingRaw),b=parseShopQty(incomingRaw)
if(!b)return null
if(!a)return incomingRaw
const na=normQtyUnit(a.q,a.u),nb=normQtyUnit(b.q,b.u)
if(na.u===nb.u)return formatQtyUnit(na.q+nb.q,na.u)+' · '+name
return null
}
function shop(ids,people){
if(!ids.length)return note('Menu vide')
const byName=new Map()
for(const i of ids){
if(!data[i])continue
const m=meta(i),n=people||(m.people===1?2:m.people)
for(const [rawName,rawQ,rawU] of m.parts){
const name=String(rawName||'').trim();if(!name)continue
const k=key(name)+'|'+normQtyUnit(1,rawU).u
const scaledQ=rawQ?rawQ*n/(m.people||1):null
const next=scaledQ?formatQtyUnit(scaledQ,rawU||'')+' · '+name:name
if(!byName.has(k)){byName.set(k,next);continue}
const cur=byName.get(k)
const merged=mergeShopEntry(cur,next)
if(merged)byName.set(k,merged)
}
}
const regular=[],staples=[]
for(const raw of byName.values())(isPantryStaple(raw)?staples:regular).push(raw)
const targetSel=s.lists.length>1?'<label class=shopTarget>Ajouter dans la liste<select id=shopList>'+opts(s.lists.map((l,idx)=>[idx,l[0]]),s.l)+'</select></label>':''
const row=(t,checked)=>{const p=estimateShopPrice(t);return '<label class=shopPick><input type=checkbox '+(checked?'checked ':'')+'value="'+esc(t)+'"><span>'+esc(t)+(checked?'':'<span class=stapleTag>au placard</span>')+'</span>'+(p?'<small class=itemPrice>'+esc(p.packLabel)+' · ~'+fmtEur(p.eur)+'</small>':'')+'</label>'}
pop('<h2>À acheter</h2>'+targetSel+regular.map(t=>row(t,true)).join('')+(staples.length?'<div class=stapleTitle>Basiques du placard (pré-décochés)</div>'+staples.map(t=>row(t,false)).join(''):'')+btn('Ajouter la sélection','transfer()','primary'))
}
function remember(t){
t=stripAmount(t)
if(!key(t))return
s.pantry=s.pantry.filter(x=>key(x)!==key(t))
s.pantry.unshift(t)
}
function migrate(){
s.pantry??=[]
// Le placard retient l’article, pas la quantité achetée.
const seen=new Set()
s.pantry=s.pantry.map(stripAmount).filter(t=>key(t)&&!seen.has(key(t))&&seen.add(key(t)))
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
if(!key(t))return false
const clean=t.trim()
if(parseShopQty(clean)){
const nameKey=key(stripAmount(clean))
const existing=list().find(a=>!a[1]&&key(stripAmount(a[0]))===nameKey)
if(existing){
const merged=mergeShopEntry(existing[0],clean)
if(merged){existing[0]=merged;return true}
}
}
if(list().some(a=>key(a[0])===key(clean)))return false
list().push([clean,false,false]);return true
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
const KNOWN_ITEMS=('Farine|🌾;Sucre|🍬;Sel|🧂;Poivre|🧂;Huile d’olive|🫒;Huile|🛢️;Vinaigre|🍶;Beurre|🧈;Lait|🥛;Crème fraîche|🥛;Crème|🥛;Oeufs|🥚;Yaourt|🥛;Fromage|🧀;Fromage râpé|🧀;Mozzarella|🧀;Parmesan|🧀;Feta|🧀;Emmental|🧀;Chèvre|🧀;Pâtes|🍝;Spaghetti|🍝;Riz|🍚;Semoule|🍚;Boulgour|🍚;Quinoa|🍚;Lentilles|🫘;Pois chiches|🫘;Haricots rouges|🫘;Haricots verts|🫛;Petits pois|🫛;Tomates|🍅;Tomates concassées|🥫;Concentré de tomate|🥫;Coulis de tomate|🥫;Pommes de terre|🥔;Patate douce|🍠;Carottes|🥕;Oignons|🧅;Ail|🧄;Échalotes|🧅;Courgettes|🥒;Aubergine|🍆;Poivrons|🫑;Brocoli|🥦;Chou-fleur|🥦;Épinards|🥬;Salade|🥬;Champignons|🍄;Concombre|🥒;Avocat|🥑;Maïs|🌽;Poireaux|🥬;Citron|🍋;Jus de citron|🍋;Pomme|🍎;Banane|🍌;Orange|🍊;Fraises|🍓;Raisin|🍇;Poulet|🍗;Blanc de poulet|🍗;Boeuf haché|🥩;Steak|🥩;Porc|🥩;Jambon|🥓;Lardons|🥓;Saucisses|🌭;Saumon|🐟;Thon|🐟;Cabillaud|🐟;Crevettes|🦐;Moules|🦪;Tofu|🧈;Pain|🍞;Baguette|🥖;Tortillas|🫓;Pâte feuilletée|🥐;Pâte brisée|🥧;Levure|🧁;Chocolat|🍫;Miel|🍯;Moutarde|🥫;Mayonnaise|🥫;Ketchup|🥫;Sauce soja|🥫;Bouillon|🍲;Basilic|🌿;Persil|🌿;Coriandre|🌿;Thym|🌿;Gingembre|🫚;Cumin|🌶️;Paprika|🌶️;Curry|🌶️;Piment|🌶️;Cacahuètes|🥜;Noix|🌰;Amandes|🌰;Olives|🫒;Lait de coco|🥥;Café|☕;Thé|🍵;Eau|💧;Jus d’orange|🧃;Bière|🍺;Vin|🍷;Papier toilette|🧻;Liquide vaisselle|🧴;Éponges|🧽').split(';').map(x=>x.split('|'))
function capital(t){t=String(t).trim();return t.charAt(0).toUpperCase()+t.slice(1)}
function itemIcon(t){
const n=norm(stripAmount(t));if(!n)return '🛍️'
let best=null
for(const [name,e] of KNOWN_ITEMS){
const k=norm(name)
for(const v of [k,k.replace(/s\b/g,'')]){
if(n===v)return e
if(!best&&v.length>2&&new RegExp('\\b'+v.replace(/[.*+?^${}()|[\]\\]/g,'\\$&')+'s?\\b').test(n))best=e
}
}
return best||'🛍️'
}
const singKey=t=>norm(t).replace(/s\b/g,'')
const COMPOUND_RE=/\+| ou |\(|\/|,|:|\b(type|facon|environ)\b/i
const NOISY_TAIL_RE=/\s+(moyen(?:ne)?s?|petit(?:e)?s?|grand(?:e)?s?|gros(?:se)?s?|mur(?:e)?s?|jaunes?|rouges?|verts?|blanc(?:he)?s?|noirs?|frais|fraiche?s?|secs?|seches?|surgeles?|en boite|en conserve|en brique|en poudre|liquide|epais(?:se)?|rapes?|nature|ferme|doux|douce|sale(?:e)?|fumes?|denoyautees?|egouttees?|bio|entiers?|moulus?|fins?|demi[- ]ecreme|vierge extra|pur boeuf|de paris|de dijon|a l'ancienne|a poeler|basmati|thai|corail|de bl[eé]|t55).*$/i
function cleanSugName(raw){
const n=capital(stripAmount(raw))
if(!n||COMPOUND_RE.test(norm(n)))return ''
return n
}
function shopPool(){
const out=new Map(),sing=new Set()
const add=(raw,fromCatalog)=>{
const n=fromCatalog?capital(stripAmount(raw)):cleanSugName(raw)
if(!n)return
const sk=singKey(n)
if(sing.has(sk))return
if(!fromCatalog){
const base=n.replace(NOISY_TAIL_RE,'').trim()
if(base&&base!==n&&sing.has(singKey(base)))return
for(const existing of knownSingSet){
if(existing.length>=4&&singKey(n).startsWith(existing+' '))return
}
}
out.set(key(n),n);sing.add(sk)
}
const knownSingSet=new Set(KNOWN_ITEMS.map(([name])=>singKey(name)))
for(const [name] of KNOWN_ITEMS)add(name,true)
for(const t of s.pantry)add(t,false)
for(const t of data.flatMap((_,i)=>ingredients(i)))add(t,false)
return [...out.values()]
}
function shopIdeas(){
const active=new Set(list().map(a=>key(a[0])))
const seen=new Set(),out=[]
for(const t of [...Object.values(s.plan).flatMap(ingredients),...s.pantry,...matches().flatMap(ingredients)]){
const n=cleanSugName(t);if(!n)continue
const sk=singKey(n);if(seen.has(sk)||active.has(key(n)))continue
seen.add(sk);out.push(n)
if(out.length>=8)break
}
return out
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
let active=new Set(list().map(a=>key(stripAmount(a[0]))))
return '<article class=pantry><h2>Placard · '+s.pantry.length+'</h2><p class=empty>Déjà achetés</p>'+(grouped(s.pantry.map((_,k)=>k),k=>category(s.pantry[k]),k=>{let t=s.pantry[k];return '<div class="row item"><span>'+esc(t)+'</span>'+(active.has(key(t))?'<small>✓ Dans la liste</small>':'<button aria-label="Ajouter '+esc(t)+' à la liste" onclick="repeatItem('+k+',this)">＋</button>')+'</div>'})||'<p class=empty>Les articles cochés apparaîtront ici.</p>')+'</article>'
}
function transfer(){const sel=modal.querySelector('#shopList');if(sel)s.l=+sel.value;modal.querySelectorAll('input:checked').forEach(e=>queueItem(e.value));go(3)}
function ordered(){return list().map((_,k)=>k).sort((a,b)=>Number(!!list()[a][1])-Number(!!list()[b][1])||Number(!!list()[b][2])-Number(!!list()[a][2]))}
function addItem(t){if(queueItem(t))note('Ajouté\u00a0!');else if(key(t))note('Déjà dans la liste');render();const i=document.getElementById('shopIn');if(i){shopHold=true;i.focus();shopHold=false}}
function ingredients(i){return data[i]?(data[i][7]||data[i][4].split(',').map(t=>t.trim()).filter(Boolean)):[]}
