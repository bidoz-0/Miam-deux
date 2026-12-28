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
if(!s.pantry.length)return '<p class=empty>Ajoute d’abord ce que tu as dans le frigo et le placard (onglet « Mon stock »).</p>'
if(!ideas.length)return '<p class=empty>Aucune recette ne ressemble à ton stock pour l’instant. Ajoute quelques aliments de plus.</p>'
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
