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
function recipeStock(i,norms=stockNorms()){
const need=ingredients(i).map(t=>stripAmount(t)).filter(t=>key(t)&&!isPantryStaple(t))
const have=need.filter(t=>inStock(t,norms))
return {have:have.length,total:need.length,missing:need.filter(t=>!have.includes(t))}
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
function stockPanel(){
const ideas=stockIdeas()
return '<form class=row onsubmit="event.preventDefault();stockSubmit(this)"><input id=stockIn required autocomplete=off role=combobox aria-expanded=false aria-controls=stockSug aria-label="Ajouter un aliment" placeholder="Ajouter un aliment (frigo, placard…)" oninput="stockSuggest()" onfocus="stockSuggest(0,1)" onclick="stockSuggest()"><button class=primary type=submit aria-label="Ajouter">'+picto('plus')+'</button></form><ul id=stockSug class=sugList role=listbox hidden></ul>'
+(ideas.length?'<h3>Avec ce que tu as</h3><div class=stockIdeas>'+ideas.map(([i,r])=>'<button type=button onclick="detail('+i+')"><span>'+data[i][1]+' '+esc(data[i][0])+'</span><small>'+r.have+'/'+r.total+' ingrédients'+(r.missing.length?' · manque\u00a0: '+esc(r.missing.slice(0,3).join(', '))+(r.missing.length>3?'…':''):' · tout est là')+'</small></button>').join('')+'</div>'+btn('Voir toutes les recettes','stockAllRecipes()','secondary'):s.pantry.length?'<p class=empty>Ajoute quelques aliments de plus pour voir des recettes.</p>':'<p class=empty>Ajoute ce que tu as dans le frigo et le placard : l’appli te propose des recettes à faire avec.</p>')
}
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
function stockRemove(k){s.pantry.splice(k,1);persist();note('Supprimé\u00a0!');stockRefresh()}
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
