// Frigo et placard : ce que l'on a chez soi (s.pantry) et les recettes qu'on peut en faire.
const stockRx=t=>t.replace(/[.*+?^${}()|[\]\\]/g,'\\$&')
const stockNorms=()=>s.pantry.map(t=>singKey(stripAmount(t))).filter(Boolean)
// « pomme » ne couvre pas « pomme de terre » : un complément en « de/du/des/d’ » change l’aliment
function stockSame(a,b){
if(a===b)return true
const [long,short]=a.length>=b.length?[a,b]:[b,a]
if(short.length<3)return false
const m=new RegExp('\\b'+stockRx(short)+'\\b').exec(long)
if(!m)return false
return !/^\s+(de|du|des|d['’])/.test(long.slice(m.index+short.length))&&!/\b(de|du|des|d['’])\s*$/.test(long.slice(0,m.index))
}
function inStock(name,norms=stockNorms()){
const n=singKey(String(name).replace(/\(.*?\)/g,'')).trim()
return !!n&&norms.some(k=>stockSame(n,k))
}
// Quantités du stock : g, kg, mL, cl, L, pièces. On compare en unité de base (g, mL, pièces).
const STOCK_UNITS=[['g','g'],['kg','kg'],['mL','mL'],['L','L'],['pce','pièces']]
function unitBase(u){
const x=String(u||'').trim().toLowerCase().replace(/\./g,'')
if(x==='g'||x==='gr'||x==='gramme'||x==='grammes')return ['m',1]
if(x==='kg')return ['m',1000]
if(x==='ml')return ['v',1]
if(x==='cl')return ['v',10]
if(x==='dl')return ['v',100]
if(x==='l'||x==='litre'||x==='litres')return ['v',1000]
if(x==='pce'||x==='pièce'||x==='pièces'||x==='piece'||x==='pieces'||x==='')return ['p',1]
return null
}
function stockQtyOf(name){
const k=key(stripAmount(name));const q=s.pantryQty[k]
if(!q||!(q[0]>0))return null
const b=unitBase(q[1]);return b?{dim:b[0],val:q[0]*b[1],q:q[0],u:q[1]}:null
}
function stockQtyLabel(q,u){return Number(q).toLocaleString('fr-FR',{maximumFractionDigits:2})+'\u00a0'+(STOCK_UNITS.find(x=>x[0]===u)?.[1]||u)}
function stockShort(missing,dim){
if(dim==='m')return missing>=1000?Math.round(missing/10)/100+'\u00a0kg':Math.round(missing)+'\u00a0g'
if(dim==='v')return missing>=1000?Math.round(missing/10)/100+'\u00a0L':Math.round(missing)+'\u00a0mL'
return Math.round(missing*10)/10+'\u00a0pièce(s)'
}
// Pour deux personnes (le couple) : la recette est ramenée à 2 portions avant de comparer
function recipeStock(i,norms=stockNorms()){
const m=meta(i),scale=2/(m.people||2)
const need=m.parts.map(([name,q,u])=>({name:stripAmount(name),q:Number(q)||0,u})).filter(p=>key(p.name)&&!isPantryStaple(p.name))
const missing=[];let have=0
for(const p of need){
if(!inStock(p.name,norms)){missing.push(p.name);continue}
const owned=s.pantry.find(t=>stockSame(singKey(p.name),singKey(stripAmount(t)))),sq=owned&&stockQtyOf(owned),nb=p.q&&unitBase(p.u)
if(sq&&nb&&sq.dim===nb[0]&&sq.val<p.q*scale*nb[1]){missing.push(p.name+' (il manque '+stockShort(p.q*scale*nb[1]-sq.val,sq.dim)+')');continue}
have++
}
return {have,total:need.length,missing}
}
// Rangement : le moins d'ingrédients manquants d'abord, puis le plus d'ingrédients déjà là
function stockRank(r){return r.total?r.missing.length*100-r.have:9999}
function stockIdeas(limit=5){
if(!s.pantry.length)return []
const norms=stockNorms()
return data.map((_,i)=>[i,recipeStock(i,norms)])
.filter(([i,r])=>r.total&&r.have&&r.have/r.total>=.4&&!dishAllergenHits(i).length)
.sort((a,b)=>stockRank(a[1])-stockRank(b[1])).slice(0,limit)
}
function stockFlag(i){
if(s.bookSort!=='stock'||!s.pantry.length)return ''
const r=recipeStock(i);return r.total?' · '+r.have+'/'+r.total+' ingrédients':''
}
let stockTab='stock'
function stockSetTab(n){stockTab=n;stockRefresh()}
function stockTabs(){
const n=stockIdeas(30).length
return '<div class=stockTabs role=tablist>'+[['stock','Mon stock'],['ideas','Suggestions'+(n?' · '+n:'')]].map(([k,l])=>'<button type=button role=tab aria-selected='+(stockTab===k)+' class="'+(stockTab===k?'primary':'')+'" onclick="stockSetTab(\''+k+'\')">'+l+'</button>').join('')+'</div>'
}
function stockAddForm(){
return '<form class=row onsubmit="event.preventDefault();stockSubmit(this)"><input id=stockIn required autocomplete=off role=combobox aria-expanded=false aria-controls=stockSug aria-label="Ajouter un aliment" placeholder="Ajouter un aliment (frigo, placard…)" oninput="stockSuggest()" onfocus="stockSuggest(0,1)" onclick="stockSuggest()"><button class=primary type=submit aria-label="Ajouter">'+picto('plus')+'</button></form><ul id=stockSug class=sugList role=listbox hidden></ul>'
}
function stockIdeasList(){
const ideas=stockIdeas(30)
if(s.pantry.length>1&&improvise())return improCard()+(ideas.length?'<h3>Recettes du carnet</h3>'+stockIdeasBody(ideas):'')
if(!s.pantry.length)return '<p class=empty>Ajoute d’abord ce que tu as dans le frigo et le placard (onglet « Mon stock »).</p>'
if(!ideas.length)return '<p class=empty>Aucune recette ne ressemble à ton stock pour l’instant. Ajoute quelques aliments de plus.</p>'
return stockIdeasBody(ideas)
}
function stockIdeasBody(ideas){
return '<p class=empty>Classées de la plus complète à la moins complète, pour 2 personnes.</p><div class=stockIdeas>'+ideas.map(([i,r])=>'<button type=button onclick="detail('+i+')"><span>'+data[i][1]+' '+esc(data[i][0])+'</span><small>'+r.have+'/'+r.total+' ingrédients'+(r.missing.length?' · manque\u00a0: '+esc(r.missing.slice(0,3).join(', '))+(r.missing.length>3?'…':''):' · tout est là')+'</small></button>').join('')+'</div>'+btn('Voir toutes les recettes','stockAllRecipes()','secondary')
}
function stockPanel(){return stockTabs()+(stockTab==='ideas'?stockIdeasList():stockAddForm())}
function stockAllRecipes(){modal.close();s.bookSort='stock';persist();bookAll=true;bookBin=false;go(4)}
function stockRefresh(){
const a=modal.querySelector('article.pantry');if(!a)return
const had=document.activeElement?.id==='stockIn'
a.outerHTML=pantry()
if(had){const i=document.getElementById('stockIn');if(i){stockHold=true;i.focus();stockHold=false}}
}
function stockAdd(t){
t=capital(stripAmount(t));if(!key(t))return
if(s.pantry.some(x=>key(x)===key(t))){note('Déjà dans ton stock');return}
remember(t);persist();note('Ajouté\u00a0!');stockRefresh()
}
function stockQty(k,box){
const row=box.closest('.qtyEdit'),v=Number(String(row.querySelector('input').value).replace(',','.')),u=row.querySelector('select').value,t=key(stripAmount(s.pantry[k]))
if(v>0)s.pantryQty[t]=[v,u];else delete s.pantryQty[t]
persist();stockRefresh()
}
function stockRemove(k){delete s.pantryQty[key(stripAmount(s.pantry[k]))];s.pantry.splice(k,1);persist();note('Supprimé\u00a0!');stockRefresh()}
function stockSubmit(f){
const v=f.elements[0].value.trim();if(!v)return
stockAdd(shopPool().find(t=>norm(t)===norm(v))||v)
}
let stockHold=false
function stockSuggest(close,fromFocus){
if(fromFocus&&stockHold){stockHold=false;return}
const i=document.getElementById('stockIn'),l=document.getElementById('stockSug');if(!i||!l)return
if(close){l.hidden=true;i.setAttribute('aria-expanded',false);return}
const q=norm(i.value.trim()),have=new Set(s.pantry.map(key))
const pool=q?shopPool().filter(t=>!have.has(key(t))&&norm(t).includes(q)).sort((a,b)=>norm(b).startsWith(q)-norm(a).startsWith(q)||a.localeCompare(b,'fr')).slice(0,40):KNOWN_ITEMS.map(x=>x[0]).filter(t=>!have.has(key(t))).slice(0,20)
const head='<li class=head><span>'+(q?'Résultats':'Articles courants')+'</span><button type=button aria-label="Fermer la liste" onclick="stockSuggest(1)">Fermer</button></li>'
const exact=q&&(pool.some(t=>norm(t)===q)||have.has(key(i.value)))
const add=q&&!exact?'<li role=option data-v="'+esc(capital(i.value))+'" onmousedown="event.preventDefault();stockAdd(this.dataset.v)"><i class=ico>'+picto('plus')+'</i> Ajouter «\u00a0'+esc(i.value.trim())+'\u00a0»</li>':''
l.innerHTML=head+pool.map(t=>'<li role=option data-v="'+esc(t)+'" onmousedown="event.preventDefault();stockAdd(this.dataset.v)"><i class=ico>'+itemIcon(t)+'</i> '+esc(t)+'</li>').join('')+add
l.hidden=!pool.length&&!add;i.setAttribute('aria-expanded',!l.hidden)
}
document.addEventListener('pointerdown',e=>{const l=document.getElementById('stockSug');if(l&&!l.hidden&&!e.target.closest('#stockSug,#stockIn'))stockSuggest(1)})

// Recette improvisée : on assemble un plat à partir du stock (féculent + protéine + légumes + liant), sans rien d’externe.
const IMPRO_RX={
starch:/\b(pate|spaghetti|penne|tagliatelle|macaroni|coquillette|riz|semoule|couscous|nouille|quinoa|boulgour|gnocchi|pomme de terre|patate)/,
prot:/\b(poulet|steak|porc|boeuf|jambon|saumon|thon|poisson|cabillaud|crevette|lardon|saucisse|chorizo|bacon|dinde|oeuf|tofu|viande|canard|veau|agneau|merguez|lentille|pois chiche)/,
veg:/\b(tomate|carotte|courgette|oignon|poivron|champignon|epinard|brocoli|chou|aubergine|poireau|salade|concombre|haricot vert|echalote|avocat|petit pois|mais|potiron|courge|patate douce|fenouil|celeri|navet|radis)/,
cream:/\b(creme|fromage|mozzarella|feta|parmesan|emmental|cheddar|chevre|gruyere|comte|raclette|reblochon|boursin|mascarpone|lait|yaourt)/
}
let improSeed=0
const improKind=t=>{const v=norm(stripAmount(t));return Object.keys(IMPRO_RX).find(k=>IMPRO_RX[k].test(v))||null}
const improLower=t=>stripAmount(t).replace(/^./,c=>c.toLowerCase())
const improPick=(a,n)=>a.length?a[n%a.length]:null
function improDefaults(t,kind){
const v=norm(t),oeuf=/oeuf/.test(v)
if(kind==='starch')return /pomme de terre|patate/.test(v)?[500,'g']:/riz|semoule|couscous|quinoa|boulgour/.test(v)?[160,'g']:[200,'g']
if(kind==='prot')return oeuf?[4,'pièces']:/lentille|pois chiche/.test(v)?[200,'g']:/tofu/.test(v)?[200,'g']:[250,'g']
if(kind==='veg')return [200,'g']
return /creme|lait/.test(v)?[15,'cl']:[100,'g']
}
function improvise(seed=improSeed){
const by={starch:[],prot:[],veg:[],cream:[]}
for(const t of s.pantry){const k=improKind(t);if(k)by[k].push(stripAmount(t))}
const S=improPick(by.starch,seed),P=improPick(by.prot,seed>>1),C=improPick(by.cream,seed>>2)
const V=by.veg.length>1?[improPick(by.veg,seed),improPick(by.veg,seed+1)].filter((x,i,a)=>a.indexOf(x)===i):by.veg.slice(0,1)
const used=[S,P,...V,C].filter(Boolean)
if(used.length<2)return null
const nv=S?norm(S):'',pasta=/pate|spaghetti|penne|tagliatelle|macaroni|coquillette|nouille|gnocchi/.test(nv),grain=/riz|semoule|couscous|quinoa|boulgour/.test(nv),potato=/pomme de terre|patate/.test(nv)
const egg=P&&/oeuf/.test(norm(P)),vegTxt=V.map(improLower).join(' et '),main=[P&&improLower(P),vegTxt||null].filter(Boolean).join(' et ')
let name,emoji,minutes,steps=[]
const fry='Fais chauffer 1 c. à soupe d’huile dans une grande poêle à feu moyen-vif.'
const cut=V.length?'Lave et coupe '+vegTxt+' en petits morceaux.':''
if(egg&&!pasta&&!grain&&!potato){
name='Omelette '+[vegTxt,C&&improLower(C)].filter(Boolean).join(' et ')||'Omelette'
emoji='🍳';minutes=15
steps=[cut||'Prépare les ingrédients.',fry+(V.length?' Fais revenir '+vegTxt+' 6 à 8 min.':''),'Bats les œufs avec une pincée de sel et de poivre'+(C?', ajoute '+improLower(C)+' (râpé ou en dés)':'')+'.','Verse sur les légumes, cuis 3 à 4 min à feu doux, plie l’omelette et sers aussitôt.']
}else if(potato&&C){
name='Gratin de pommes de terre'+(main?' avec '+main:'')
emoji='🥔';minutes=60
steps=['Préchauffe le four à 200 °C. Épluche et coupe '+improLower(S)+' en fines rondelles.',(cut?cut+' ':'')+'Fais précuire '+improLower(S)+' 8 min dans l’eau bouillante salée, puis égoutte.',P&&!egg?fry+' Fais dorer '+improLower(P)+' 5 min.':'Beurre un plat à gratin.','Dispose '+improLower(S)+(P?', '+improLower(P):'')+(V.length?' et '+vegTxt:'')+' dans le plat, couvre avec '+improLower(C)+', sale et poivre.','Enfourne 30 à 35 min jusqu’à ce que le dessus soit bien doré.']
}else if(S){
name=(pasta?(C?'Pâtes crémeuses':'Pâtes sautées'):'Poêlée de '+improLower(S))+(main?' avec '+main:'')
name=name.trim()
emoji=pasta?'🍝':grain?'🍚':'🥔';minutes=potato?40:25
steps=[pasta||grain?'Fais cuire '+improLower(S)+' selon le paquet dans de l’eau bouillante salée, puis égoutte (garde un peu d’eau de cuisson).':'Épluche '+improLower(S)+', coupe-le en dés et fais-le cuire 12 min à l’eau salée, puis égoutte.',cut||'Prépare les ingrédients.',fry+(P&&!egg?' Fais dorer '+improLower(P)+' 5 à 6 min, puis ajoute '+(V.length?vegTxt+' et laisse cuire 6 à 8 min':'un peu d’eau et laisse mijoter 3 min')+'.':V.length?' Fais revenir '+vegTxt+' 8 min.':''),egg?'Ajoute les œufs battus et remue 2 min hors du feu pour une sauce onctueuse.':'','Mélange '+improLower(S)+' à la poêle'+(C?', ajoute '+improLower(C)+' et un filet d’eau de cuisson pour lier'+'.':'.'),'Goûte, rectifie l’assaisonnement (sel, poivre) et sers chaud.'].filter(Boolean)
}else{
name='Poêlée de '+main+(C?' et '+improLower(C):'')
emoji='🥘';minutes=25
steps=[cut||'Prépare les ingrédients.',fry+(P&&!egg?' Fais dorer '+improLower(P)+' 5 à 6 min.':''),V.length?'Ajoute '+vegTxt+' et laisse cuire 8 à 10 min en remuant.':'',C?'Ajoute '+improLower(C)+', mélange 2 min hors du feu.':'','Sale, poivre et sers aussitôt.'].filter(Boolean)
}
const kindOf=t=>improKind(t),parts=used.map(t=>{
let [q,u]=improDefaults(t,kindOf(t)),own=stockQtyOf(t);const b=unitBase(u)
if(own&&b&&own.dim===b[0]&&own.val<q*b[1])[q,u]=own.dim==='m'?[Math.round(own.val),'g']:own.dim==='v'?[Math.round(own.val/10),'cl']:[own.val,'pièces']
return [t,q,u]
}).concat([['Huile d’olive',1,'c. à soupe'],['Sel',1,'pincée'],['Poivre',1,'pincée']])
return {name:name.replace(/\s+/g,' ').replace(/^./,c=>c.toUpperCase()),emoji,minutes,steps,parts,used}
}
function improCard(){
const r=improvise()
if(!r)return '<div class=improCard><h3>Improviser avec mon stock</h3><p class=empty>Ajoute au moins deux aliments (un féculent, une viande, un légume, du fromage…) pour que je te propose une recette.</p></div>'
return '<div class=improCard><h3>Improviser avec mon stock</h3><p class=empty>Une idée faite uniquement avec ce que tu as (sel, poivre et huile en plus).</p><div class=improHead><span class=improEmoji>'+r.emoji+'</span><b>'+esc(r.name)+'</b><small>'+r.minutes+' min · pour 2</small></div><ul class=improList>'+r.parts.map(([t,q,u])=>'<li>'+esc(Number(q).toLocaleString('fr-FR'))+'\u00a0'+esc(u)+' · '+esc(t)+'</li>').join('')+'</ul><ol class=improSteps>'+r.steps.map(x=>'<li>'+esc(x)+'</li>').join('')+'</ol><div class=row>'+btn('Une autre idée','stockImproNext()','secondary')+btn('Ajouter à mes recettes','stockImproSave()','primary')+'</div></div>'
}
function stockImproNext(){improSeed++;stockRefresh()}
function stockImproSave(){
const r=improvise();if(!r)return
let name=r.name,n=2;while(dishIdxByKey(key(name))>=0)name=r.name+' ('+n++ +')'
const names=r.parts.map(a=>a[0]),m={parts:r.parts.map(([t,q,u])=>[t,String(q),u]),people:2,cook:r.minutes,allergy:'',price:'',tools:[],own:true}
data.push([name,r.emoji,null,r.minutes,names.join(','),'',r.steps.map((x,k)=>(k+1)+'. '+x).join('\n'),names,m])
if(s.deleted)s.deleted=s.deleted.filter(x=>x!==key(name))
persist();modal.close();note('Recette ajoutée\u00a0!');go(4);detail(data.length-1)
}
