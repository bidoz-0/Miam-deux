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
  saucisse:{piece:.05},saucisse_fumee:{piece:.12},boeuf:{steak:.16},chevre:{rondelle:.03},carotte:{piece:.1},oignon:{piece:.12},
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
const listBar='<div class=listBar>'+s.lists.map(([name,arr],idx)=>btn(esc(name)+' · '+arr.filter(a=>!a[1]).length,'selectList('+idx+')',idx===s.l?'primary':'')).join('')+btn(picto('plus')+' Liste','openNewList()','secondary')+'</div>'
const menus=listMenus(),parts=menus.map(menuParts),picked=menus.findIndex(m=>menuId(m)===shopPick)
if(picked<0)shopPick=null
const names=menus.map(m=>data[dishIdxByKey(m[2])][0]),has=(j,k)=>parts[j].has(itemKey(rows[k][0]))
const shown=ordered().filter(k=>picked<0||has(picked,k))
const line=(k,g)=>itemLine(k,g,prices[k],menus.map((_,j)=>j).filter(j=>j!==g&&has(j,k)).map(j=>names[j]),g>=0?parts[g].get(itemKey(rows[k][0])):null)
let body
if(shopMode==='menu'){
const section=(label,ks,g)=>ks.length?'<h3 class=group>'+label+'</h3>'+ks.map(k=>line(k,g)).join(''):''
body=menus.map((_,j)=>picked<0||picked===j?section(esc(names[j]),shown.filter(k=>has(j,k)),j):'').join('')+(picked<0?section('Hors menus',shown.filter(k=>!menus.some((_,j)=>has(j,k))),-1):'')
}else body=grouped(shown,k=>rows[k][1]?picto('check')+' Dans le panier':rows[k][2]?picto('star-fill')+' Priorités':category(rows[k][0]),k=>line(k,-1))
const memo=listMemo(),done=rows.filter(a=>a[1]).length
const seg=(mode,label)=>'<button aria-pressed="'+(shopMode===mode)+'" class="'+(shopMode===mode?'primary':'')+'" onclick="shopMode=\''+mode+'\';openItem=null;render()">'+label+'</button>'
const strip=view.querySelector('.menuTiles')?.scrollLeft||0
view.innerHTML='<div class="row tools">'+listBar+'<button class=cupboard aria-label="Ouvrir le placard" title="Placard" onclick="pop(pantry())">'+picto('dresser')+'</button></div>'
+(menus.length?'<div class=menuHead><h2>Menus de cette liste</h2><small>'+(picked<0?'Touche pour filtrer':'Filtre actif')+'</small></div><div class=menuTiles>'+menus.map((m,j)=>menuTile(m,j,parts[j],j===picked)).join('')+'<button class=addMenu onclick="go(2)">'+picto('plus')+' Menu du planning</button></div>'+(picked<0?'':'<div class=menuActions>'+btn('Tout voir','pickMenu('+picked+')','primary')+btn('Retirer ce menu','dropMenu()')+'</div>'):'<button class="addMenu wide" onclick="go(2)">'+picto('plus')+' Ajouter les menus du planning</button>')
+'<article><form class=row onsubmit="event.preventDefault();shopSubmit(this)"><input id=shopIn required autocomplete=off role=combobox aria-expanded=false aria-controls=shopSug aria-label="Ajouter un article" placeholder="Ajouter un article" oninput="shopSuggest()" onfocus="shopSuggest(0,1)" onclick="shopSuggest()"><button class=primary type=submit aria-label="Ajouter">'+picto('plus')+'</button></form><ul id=shopSug class=sugList role=listbox hidden></ul>'
+(menus.length?'<div class=segs role=group aria-label="Classer la liste">'+seg('rayon','Par rayon')+seg('menu','Par menu')+'</div>':'')
+(body||'<p class=empty>Rien à acheter pour le moment.</p>')+totalBar+(done?'<button class="primary finish" onclick="finishShopping()">Terminer les courses ('+done+')</button>':'')
+'<details class=listNote '+(memo?'open':'')+'><summary>Note libre</summary><div class=editor><textarea aria-label="Texte libre" rows=2 placeholder="Note libre pour cette liste…" oninput="setListMemo(this.value)">'+esc(memo)+'</textarea></div></details><button class=manage onclick="manageList()">Gérer la liste</button></article>'
if(strip)view.querySelector('.menuTiles')?.scrollTo({left:strip,behavior:'instant'})
}
function menuTile(m,j,parts,on){
const i=dishIdxByKey(m[2]),rows=list(),inList=new Set(rows.map(a=>itemKey(a[0]))),stock=new Set(s.pantry.map(key))
let total=0,done=0
for(const k of parts.keys()){
if(inList.has(k)){total++;if(rows.every(a=>a[1]||itemKey(a[0])!==k))done++}
else if(stock.has(k)&&!isPantryStaple(k)){total++;done++}
}
const w=s.weeks[m[1]],slots=menuSlots(m),n=slots.find(n=>w.eaten?.[n]!==w.plan[n])??slots[0]
const sub=(n==null?'':days[Math.floor(n/2)].slice(0,3)+'. · ')+(done===total?'Complet '+picto('check'):done+' sur '+total)
return '<button class=menuTile aria-pressed="'+on+'" onclick="pickMenu('+j+')">'+thumb(i)+'<b>'+esc(data[i][0])+'</b><small>'+sub+'</small></button>'
}
// Les quantités fusionnées perdent leurs accents (« 2 pieces ») : les remettre à l’affichage.
function prettyQty(t){
return t.replace(/\bpi[eè]ces?\b/,parseFloat(t.replace(',','.'))>1?'pièces':'pièce').replace(/\bpincee/,'pincée').replace(/^(.*)c\. a /,'$1c. à ').replace(/cafe\b/,'café')
}
function itemLine(k,g,p,uses,amounts){
const row=list()[k],[t,b,star]=row,name=stripAmount(t),id=(row[3]||k)+'|'+g,open=openItem===id
const qty=amounts?amounts.map(a=>prettyQty(formatQtyUnit(a.q,a.u))).join(' + '):prettyQty(t.split(' · ').slice(0,-1).join(' '))
const sub=[qty,uses.length?(g>=0?'aussi pour ':'')+uses.join(', '):''].filter(Boolean).join(' · ')
return '<div class="itemWrap'+(b?' done':'')+'"><div class=itemMain><input aria-label="Cocher '+esc(name)+'" type=checkbox '+(b?'checked':'')+' onchange="bought('+k+')"><button class=itemOpen aria-expanded="'+open+'" onclick="openItem='+(open?'null':'\''+esc(id)+'\'')+';render()"><span><b><i class=ico>'+itemIcon(t)+'</i> '+esc(name)+'</b>'+(sub?'<small>'+esc(sub)+'</small>':'')+'</span>'+(star?'<i class=starred aria-label="Priorité">'+picto('star-fill')+'</i>':'')+(p?'<small class=itemPrice>~'+fmtEur(p.eur)+'</small>':'')+'</button></div>'
+(open?'<div class=itemEdit><input aria-label="Contenu" value="'+esc(t)+'" onchange="list()['+k+'][0]=this.value;persist();render()"><div class=itemTools>'+(p?'<button aria-label="Moins de '+esc(name)+'" '+(p.packs<=1?'disabled':'')+' onclick="stepShopQty('+k+',-1)">'+picto('minus')+'</button><span><b>'+esc(p.packLabel)+'</b></span><button aria-label="Plus de '+esc(name)+'" onclick="stepShopQty('+k+',1)">'+picto('plus')+'</button>':'<span></span>')+'<button class=fav aria-label="Priorité pour '+esc(name)+'" aria-pressed="'+!!star+'" onclick="list()['+k+'][2]=!list()['+k+'][2];render()">'+picto(star?'star-fill':'star')+'</button><button aria-label="Supprimer '+esc(name)+'" onclick="list().splice('+k+',1);openItem=null;render();note(&quot;Supprimé\u00a0!&quot;)">'+picto('x')+'</button></div></div>':'')+'</div>'
}
function selectList(idx){s.l=idx;shopPick=openItem=null;render()}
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
pruneMenus();shopPick=openItem=null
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
function shop(ids,people,week){
if(!ids.length)return note('Menu vide')
shopAdding=[]
const missing=week==null?missingMeals().map(n=>s.plan[n]):[]
const byName=new Map()
for(const i of ids){
if(!data[i])continue
const m=meta(i),n=people||(m.people===1?2:m.people)
const w=week??(missing.includes(i)?stampDate(anchor):'')
// Un repas passé jamais acheté ne doit pas prendre la place de celui qu’on ajoute.
const skipped=w&&!shopAdding.some(x=>x[2]===dishKey(i))?skippedMeals(i):0
addMenu(shopAdding,['',w,dishKey(i),1+skipped,n])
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
// Menus ajoutés aux courses : [liste, lundi de la semaine ('' hors planning), plat, nombre de repas, personnes en tout,
// articles déjà dans la liste avant le menu (facultatif)].
const MENUS_ROW='#courses'
let shopAdding=[],shopMode='rayon',shopPick=null,openItem=null
function cleanMenus(rows){
return (Array.isArray(rows)?rows:[]).filter(m=>Array.isArray(m)&&m.slice(0,3).every(x=>typeof x==='string')&&m[3]>0&&m[4]>0).map(m=>{
const own=(Array.isArray(m[5])?m[5]:[]).filter(x=>typeof x==='string')
return [m[0],m[1],m[2],Number(m[3]),Number(m[4]),...(own.length?[own]:[])]
})
}
function addMenu(menus,m){
const same=menus.find(x=>x[0]===m[0]&&x[1]===m[1]&&x[2]===m[2])
if(!same){menus.push(m);return}
same[3]+=m[3];same[4]+=m[4]
if(m[5])same[5]=[...new Set([...(same[5]||[]),...m[5]])]
}
const itemKey=t=>key(stripAmount(t))
const menuId=m=>m[1]+'|'+m[2]
// Ingrédients d’un menu : article → quantités pour le nombre de personnes prévu.
function menuParts(m){
const out=new Map(),i=dishIdxByKey(m[2]);if(i<0)return out
const info=meta(i)
for(const [name,q,u] of info.parts){
const k=itemKey(String(name||''));if(!k)continue
if(!out.has(k))out.set(k,[])
if(q)out.get(k).push(normQtyUnit(q*m[4]/(info.people||1),u))
}
return out
}
function menuSlots(m){
const w=s.weeks[m[1]],i=dishIdxByKey(m[2])
return w?Object.keys(w.plan).filter(n=>w.plan[n]===i).map(Number).sort((a,b)=>a-b):[]
}
// Un menu reste affiché tant qu’il a des articles à acheter ou qu’il est à venir.
function menuActive(m){
const l=s.lists.find(l=>l[3]===m[0]);if(!l||dishIdxByKey(m[2])<0)return false
const parts=menuParts(m);if(l[1].some(a=>parts.has(itemKey(a[0]))))return true
if(!m[1]||m[1]<stampDate(monday()))return false
const slots=menuSlots(m),w=s.weeks[m[1]]
return !slots.length||slots.some(n=>w.eaten?.[n]!==w.plan[n])
}
const listMenus=()=>s.shopMenus.filter(m=>m[0]===s.lists[s.l][3]&&menuActive(m))
function pruneMenus(){s.shopMenus=s.shopMenus.filter(menuActive)}
// Le même plat prévu deux fois compte pour deux repas.
function mealShopped(n){
const i=s.plan[n],dk=dishKey(i),week=stampDate(anchor)
const rank=Object.keys(s.plan).map(Number).filter(k=>s.plan[k]===i).sort((a,b)=>a-b).indexOf(n)
return rank<s.shopMenus.filter(m=>m[2]===dk&&(m[1]===week||!m[1]&&menuActive(m))).reduce((sum,m)=>sum+m[3],0)
}
function missingMeals(){
const now=stampDate(new Date())
return Object.keys(s.plan).map(Number).filter(n=>data[s.plan[n]]&&s.eaten?.[n]!==s.plan[n]&&stampDate(shift(anchor,Math.floor(n/2)))>=now&&!mealShopped(n))
}
function skippedMeals(i){
const missing=missingMeals()
return Object.keys(s.plan).map(Number).filter(n=>s.plan[n]===i&&!mealShopped(n)&&!missing.includes(n)).length
}
function shopWeek(){shop(missingMeals().map(n=>s.plan[n]),0,stampDate(anchor))}
function showMenu(n){
const dk=dishKey(s.plan[n]),week=stampDate(anchor)
const m=s.shopMenus.find(m=>m[2]===dk&&m[1]===week)||s.shopMenus.find(m=>m[2]===dk&&!m[1])
if(m){s.l=Math.max(0,s.lists.findIndex(l=>l[3]===m[0]));shopPick=menuActive(m)?menuId(m):null}
go(3)
}
function pickMenu(k){const id=menuId(listMenus()[k]);shopPick=shopPick===id?null:id;openItem=null;render()}
// Retire la part du menu. Ce qui a été ajouté à la main sous le même nom reste.
function dropMenu(){
const m=listMenus().find(m=>menuId(m)===shopPick);if(!m)return
const others=listMenus().filter(x=>x!==m).map(menuParts)
for(const [k,amounts] of menuParts(m)){
const shared=others.some(p=>p.has(k)),gone=new Set()
const rows=list().filter(a=>itemKey(a[0])===k).sort((a,b)=>a[1]-b[1])
if(!amounts.length&&!shared)rows.filter(a=>!parseShopQty(a[0])).forEach(a=>gone.add(a))
for(const b of amounts){
let left=b.q
for(const row of rows){
if(gone.has(row))continue
const pq=parseShopQty(row[0]),a=pq&&normQtyUnit(pq.q,pq.u)
if(!a||a.u!==b.u)continue
// Les quantités affichées sont arrondies : un écart infime n’est pas un reste.
const slack=/^(kg|L)$/.test(a.u)&&a.q<1?.0015:.011
if(a.q-left>slack){row[0]=formatQtyUnit(a.q-left,a.u)+' · '+stripAmount(row[0]);break}
if(shared)continue
gone.add(row);left-=a.q
if(left<=slack)break
}
}
if(m[5]?.includes(k)&&gone.size===rows.length&&gone.size){rows[0][0]=stripAmount(rows[0][0]);gone.delete(rows[0])}
s.lists[s.l][1]=list().filter(a=>!gone.has(a))
}
s.shopMenus=s.shopMenus.filter(x=>x!==m);shopPick=openItem=null
render();note('Menu et ingrédients retirés')
}
// Articles du menu déjà dans la liste sans lui : sans quantité à additionner, ou décochés à l’ajout.
function ownItems(m,picked){
const menus=listMenus()
return [...menuParts(m).keys()].filter(k=>{
const from=menus.filter(x=>menuParts(x).has(k))
if(from.length)return from.some(x=>x[5]?.includes(k))
return list().some(a=>itemKey(a[0])===k&&(!parseShopQty(a[0])||!picked.has(k)))
})
}
function finishShopping(){
const done=list().filter(a=>a[1]);if(!done.length)return
done.forEach(a=>remember(a[0]));s.lists[s.l][1]=list().filter(a=>!a[1]);pruneMenus();openItem=null;persist();render()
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
function repeatItem(k,button){queueItem(s.pantry[k]);render();button.outerHTML='<small role=status>'+picto('check')+' Dans la liste</small>'}
function category(t){
let v=norm(stripAmount(t))
for(let [ic,label,rx] of [
['fish','Viandes et poissons',/poulet|steak|porc|boeuf|jambon|saumon|thon|poisson|cabillaud|crevette|lardon|saucisse|chorizo|bacon|dinde/],
['cheese','Frais',/lait(?! de coco)|creme|oeuf|beurre(?! de cacahu)|fromage|mozzarella|feta|parmesan|cheddar|yaourt|skyr|tofu|pate a |pate feuilletee|pate brisee|ravioli|gnocchi|bechamel/],
['carrot','Fruits et légumes',/tomate|pomme|carotte|chou|basilic|ail|salade|courgette|avocat|champignon|banane|concombre|oignon|fruit|citron|poivron|epinard|brocoli|patate|gingembre|coriandre|persil|thym|roquette/],
['bread','Boulangerie',/pain|baguette|tortilla|naan|pita|brioche|bagel|galette/],
['snowflake','Surgelés',/surgele|frite|edamame|glace/],
['jar-label','Épicerie',/pate|pesto|riz|farine|curry|sauce|bouillon|huile|lentille|sel|sucre|nouille|levure|pois chiche|haricot|mais|olive|cornichon|mayonnaise|moutarde|tahini|cacahuete|lasagne|gochujang|sesame|chapelure|panko|miel|vinaigre|poivre|epice|cumin|paprika|curcuma/]])if(rx.test(v))return picto(ic)+' '+label
return picto('shopping-bag')+' Autres'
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
const add=q&&!exact?'<li role=option data-v="'+esc(capital(i.value))+'" onmousedown="event.preventDefault();addItem(this.dataset.v)"><i class=ico>'+picto('plus')+'</i> Ajouter «\u00a0'+esc(i.value.trim())+'\u00a0»</li>':''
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
return '<article class=pantry><h2>Frigo & placard · '+s.pantry.length+'</h2>'+stockPanel()+(stockTab==='ideas'?'':(s.pantry.length?'<h3>Mes aliments</h3>':'')+grouped(s.pantry.map((_,k)=>k),k=>category(s.pantry[k]),k=>{let t=s.pantry[k];const q=s.pantryQty[key(stripAmount(t))]||['','g'];return '<div class="row item"><span><i class=ico>'+itemIcon(t)+'</i> '+esc(t)+'</span><span class=qtyEdit><input type=number inputmode=decimal min=0 step=any value="'+esc(q[0])+'" placeholder="Qté" aria-label="Quantité de '+esc(t)+'" onchange="stockQty('+k+',this)"><select aria-label="Unité de '+esc(t)+'" onchange="stockQty('+k+',this)">'+STOCK_UNITS.map(([v,l])=>'<option value='+v+(q[1]===v?' selected':'')+'>'+l+'</option>').join('')+'</select></span>'+(active.has(key(t))?'<small>'+picto('check')+' Dans la liste</small>':'<button aria-label="Ajouter '+esc(t)+' à la liste" onclick="repeatItem('+k+',this)">'+picto('plus')+'</button>')+'<button class=trash aria-label="Retirer '+esc(t)+' du stock" onclick="stockRemove('+k+')">'+picto('x')+'</button></div>'})||'')+'</article>'
}
function transfer(){const sel=modal.querySelector('#shopList');if(sel)s.l=+sel.value
const adding=[...modal.querySelectorAll('input:checked')].map(e=>e.value),picked=new Set(adding.map(itemKey))
for(const m of shopAdding){const own=ownItems(m,picked);if(own.length)m[5]=own}
adding.forEach(queueItem)
ensureIds();for(const m of shopAdding)addMenu(s.shopMenus,[s.lists[s.l][3],...m.slice(1)])
shopAdding=[];shopPick=openItem=null;pruneMenus();go(3)}
function ordered(){return list().map((_,k)=>k).sort((a,b)=>Number(!!list()[a][1])-Number(!!list()[b][1])||Number(!!list()[b][2])-Number(!!list()[a][2]))}
function addItem(t){if(queueItem(t))note('Ajouté\u00a0!');else if(key(t))note('Déjà dans la liste');render();const i=document.getElementById('shopIn');if(i){shopHold=true;i.focus();shopHold=false}}
function ingredients(i){return data[i]?(data[i][7]||data[i][4].split(',').map(t=>t.trim()).filter(Boolean)):[]}
