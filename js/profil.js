// Profil et paramètres : duo, photo, allergènes, équipements.
function activeFriendCode(){return (cloud.profile?.friend_code||s.friendCode||'').toUpperCase()}
async function copyCode(el){
const code=activeFriendCode()
try{await navigator.clipboard.writeText(code);el.innerHTML='Copié '+picto('check')}catch{el.textContent='Sélectionne le code à gauche'}}
function previewInvite(f){
const code=f.elements[0].value.toUpperCase().replace(/[- ]/g,'')
f.querySelector('output').textContent=code===s.friendCode?'C’est ton propre code.':!/^[A-Z2-9]{8}$/.test(code)?'Saisis les 8 caractères du code.':'';if(!f.querySelector('output').textContent){s.demoPartner=s.u===1?'G':'L';modal.close();render();note('Duo simulé sur cet appareil')}
}
function partnerAvatar(){
if(cloud.partner){
return cloud.partner.avatar_url?'<img class=photo src="'+esc(cloud.partner.avatar_url)+'" alt="">':esc(Array.from(cloud.partner.display_name||'P')[0].toUpperCase())
}
return (!cloud.user&&s.demoPartner)?esc(s.demoPartner):picto('plus')
}
function duoSettings(){
const code=activeFriendCode(),pretty=code.slice(0,4)+'-'+code.slice(4)
if(cloud.user){
if(cloud.duo&&cloud.partner){
const p=cloud.partner,tools=Array.isArray(p.gear)?p.gear:[]
pop('<h1>Mon duo</h1><article><div class=row><h2>'+esc(s.profileName)+' &amp; '+esc(p.display_name||'Partenaire')+'</h2><span class="syncBadge live"><i></i>En direct</span></div><div class=row><span class=portrait>'+partnerAvatar()+'</span><strong>'+esc(p.display_name||'Partenaire')+'</strong></div><p>Plat préféré · '+esc(p.favorite_dish||'Non renseigné')+'<br>Allergènes · '+esc(p.allergies||'Non renseignés')+'</p>'+(tools.length?'<p class=tags>'+tools.map(x=>'<span class=tag>'+esc(x)+'</span>').join('')+'</p>':'')+'<p class=empty>Swipes, grosses envies, matchs, menus et listes de courses synchronisés en temps réel.</p></article>'+btn('Quitter ce duo','leaveCloudDuo()'))
return
}
pop('<h1>Mon duo</h1><article class=invite><div class=row><small>Mon code ami (réel)</small><span class="syncBadge live"><i></i>Connecté</span></div><div class=row><strong>'+pretty+'</strong><button onclick="copyCode(this)">Copier</button></div><button onclick="shareDuo(this)">Partager mon code</button><form onsubmit="event.preventDefault();joinCloudDuo(this)"><label for=friend>Code de mon partenaire</label><div class=row><input required id=friend maxlength=10 autocomplete=off placeholder="ABCD-2345"><button class=primary>Relier</button></div><output aria-live=polite>Partage ton code ou entre celui de ton partenaire pour synchroniser vos deux téléphones.</output></form></article>')
return
}
if(s.demoPartner){
pop('<h1>Mon duo</h1><article><h2>'+esc(s.profileName)+' &amp; '+esc(s.demoPartner)+'</h2><div class=row><span class=portrait>'+picto('user-fill')+'</span><strong>Partenaire de démonstration</strong></div><p>Plat préféré · Pizza maison<br>Allergènes · Non renseignés</p><p>Simulation locale · Connecte-toi dans Paramètres pour relier vos deux téléphones.</p></article>'+btn('Se connecter','go(5)','primary')+btn('Quitter la simulation','s.demoPartner=null;modal.close();render()'))
return
}
pop('<h1>Mon duo</h1><article><h2>Synchroniser à deux</h2><p class=empty>Crée un compte gratuit ou connecte-toi pour obtenir un vrai code ami et synchroniser vos deux téléphones en direct.</p>'+btn('Connexion / Inscription','modal.close();openAuthGate(\'login\')','primary')+'</article><article class=invite><small>Mode essai local · Code démo</small><div class=row><strong>'+pretty+'</strong><button onclick="copyCode(this)">Copier</button></div><form onsubmit="event.preventDefault();previewInvite(this)"><label for=friend>Tester un duo simulé</label><div class=row><input required id=friend maxlength=10 autocomplete=off placeholder="ABCD-2345"><button>Simuler</button></div><output aria-live=polite>Démo locale · Non synchronisé entre téléphones.</output></form></article>')
}
const gear=['Four','Plaques','Airfryer','Cuiseur à riz','Micro-ondes','Mixeur','Robot','Cocotte']
function gearFields(active){return '<div class=gear>'+gear.map(t=>'<label><input type=checkbox name=gear value="'+t+'" '+(active?.includes(t)?'checked':'')+'> '+t+'</label>').join('')+'</div>'}
async function shareDuo(el){
const code=activeFriendCode()
if(navigator.share)try{await navigator.share({text:'Mon code Miam à deux · '+code.slice(0,4)+'-'+code.slice(4)});return}catch(e){if(e.name==='AbortError')return}
await copyCode(el)
}
function avatar(){return s.avatar?'<img class=photo src="'+esc(s.avatar)+'" alt="">':esc(Array.from(s.profileName)[0].toUpperCase())}
async function uploadPhoto(el){
let f=el.files[0];if(!f)return
try{let img=await createImageBitmap(f),c=document.createElement('canvas'),m=Math.min(img.width,img.height);c.width=c.height=160;c.getContext('2d').drawImage(img,(img.width-m)/2,(img.height-m)/2,m,m,0,0,160,160);img.close();s.avatar=c.toDataURL('image/jpeg',.82);persist();document.querySelector('.duo span').innerHTML=avatar();document.getElementById('portrait').innerHTML=avatar()}catch{alert('Photo non enregistrée. Essaie une image JPEG.')}}
const PICK={
allergy:{label:'Allergènes',hint:'Tes allergènes',items:{'Gluten':'🌾','Blé':'🌾','Seigle':'🌾','Orge':'🍺','Avoine':'🌾','Sarrasin':'🥞','Crustacés':'🦐','Mollusques':'🐚','Œufs':'🥚','Poisson':'🐟','Arachides':'🥜','Soja':'🫘','Lait':'🥛','Lactose':'🧀','Fruits à coque':'🌰','Amandes':'🌰','Noisettes':'🌰','Noix':'🌰','Noix de cajou':'🥜','Pistaches':'🌱','Céleri':'🥬','Moutarde':'🟡','Sésame':'🥯','Sulfites':'🍷','Lupin':'🌼','Maïs':'🌽','Kiwi':'🥝'},list:[]},
gear:{label:'Mes équipements',hint:'Tes équipements',items:{'Four':picto('oven'),'Plaques':picto('flame'),'Airfryer':picto('fan'),'Cuiseur à riz':picto('bowl-steam'),'Micro-ondes':picto('lightning'),'Mixeur':picto('pint-glass'),'Robot':picto('robot'),'Cocotte':picto('cooking-pot')},list:[]}
}
const plain=x=>x.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase()
const pickSort=(a,b)=>a.localeCompare(b,'fr')
function pickField(k,saved){
let c=PICK[k];c.list=(Array.isArray(saved)?saved:String(saved||'').split(',')).map(x=>Object.keys(c.items).find(a=>plain(a)==plain(String(x).trim()))).filter((x,i,a)=>x&&a.indexOf(x)==i).sort(pickSort)
return '<div class=pick><label>'+c.label+'</label><div class=pickIn><input id=in_'+k+' aria-label="'+c.label+'" placeholder="'+c.hint+'" autocomplete=off role=combobox aria-expanded=false aria-controls=ls_'+k+' oninput="pickSuggest(\''+k+'\')" onfocus="pickSuggest(\''+k+'\')" onclick="pickSuggest(\''+k+'\')" onkeydown="pickKey(event,\''+k+'\')" onblur="setTimeout(()=>pickSuggest(\''+k+'\',1),150)"><ul id=ls_'+k+' role=listbox hidden></ul></div><div id=tg_'+k+' class=tags>'+pickTags(k)+'</div></div>'
}
function pickDraw(k){let b=document.getElementById('tg_'+k);if(b)b.innerHTML=pickTags(k)}
function pickTags(k){
let c=PICK[k];return c.list.map((a,i)=>'<span class=tag><i class=ico>'+c.items[a]+'</i> '+esc(a)+' <button type=button aria-label="Retirer '+esc(a)+'" onclick="pickAdd(\''+k+'\','+i+',1)">'+picto('x')+'</button></span>').join('')
}
function pickMatches(k){
let c=PICK[k],q=plain(document.getElementById('in_'+k).value.trim())
return Object.keys(c.items).filter(a=>!c.list.includes(a)&&plain(a).includes(q)).sort(pickSort).sort((a,b)=>plain(b).startsWith(q)-plain(a).startsWith(q))
}
function pickFit(k){
for(const d of [120,400,800])setTimeout(()=>{
let i=document.getElementById('in_'+k),l=document.getElementById('ls_'+k)
if(!i||!l||l.hidden||document.activeElement!=i)return
let vv=window.visualViewport,bottom=(vv?vv.offsetTop+vv.height:innerHeight)-12
let need=l.getBoundingClientRect().bottom-bottom
let room=i.getBoundingClientRect().top-((vv?vv.offsetTop:0)+(document.querySelector('header')?.getBoundingClientRect().height||60)+12)
let d2=Math.min(need,room)
if(d2>2)document.querySelector('main').scrollBy({top:d2,behavior:'instant'})
},d)
}
function pickSuggest(k,close){
let l=document.getElementById('ls_'+k),i=document.getElementById('in_'+k);if(!l)return
let m=close?[]:pickMatches(k),q=i.value.trim(),c=PICK[k]
l.innerHTML=m.length?m.map((a,n)=>'<li role=option'+(n?'':' class=on')+' data-v="'+esc(a)+'" onmousedown="event.preventDefault();pickAdd(\''+k+'\',this.dataset.v);document.getElementById(\'in_'+k+'\').blur()"><i class=ico>'+c.items[a]+'</i> '+esc(a)+'</li>').join(''):(q&&!close?'<li class=none>Aucun choix pour\u00a0«\u00a0'+esc(q)+'\u00a0»</li>':'')
l.hidden=!l.innerHTML;i.setAttribute('aria-expanded',!l.hidden);if(!l.hidden&&!close)pickFit(k)
}
function pickAdd(k,a,rm){
let c=PICK[k]
if(rm)c.list.splice(a,1);else if(!c.list.includes(a)){c.list.push(a);c.list.sort(pickSort);document.getElementById('in_'+k).value=''}
if(k==='gear')s.gear=[...c.list]
if(k==='allergy')s.allergies=c.list.join(', ')
persist()
pickDraw(k);pickSuggest(k,1)
}
document.addEventListener('click',e=>{let l=e.target;if(l.tagName=='LABEL'&&l.closest('.editor')&&l.querySelector('input:not([type=checkbox]):not([type=radio]):not([type=file]),textarea'))e.preventDefault()})
document.addEventListener('pointerdown',e=>{let a=document.activeElement;if(a&&/^(INPUT|TEXTAREA)$/.test(a.tagName)&&!e.target.closest('form,label,button,input,textarea,select,a,ul,dialog,summary'))a.blur()})
document.addEventListener('pointerdown',e=>{for(const k in PICK){let l=document.getElementById('ls_'+k);if(l&&!l.hidden&&!e.target.closest('#ls_'+k+',#in_'+k))pickSuggest(k,1)}})
function pickKey(e,k){
if(e.key=='Enter'){e.preventDefault();let m=pickMatches(k);if(m[0]&&e.target.value.trim())pickAdd(k,m[0])}
else if(e.key=='Backspace'&&!e.target.value&&PICK[k].list.length)pickAdd(k,PICK[k].list.length-1,1)
}
function accountCard(){
if(cloud.user){
const duoText=cloud.partner?'Relié en direct à '+esc(cloud.partner.display_name||'ton partenaire'):'Aucun partenaire relié · ouvre Mon duo en haut'
return '<details><summary><span>Compte &amp; synchro</span><small>'+(s.syncBase?.pending?'Envoi en attente':navigator.onLine?'En ligne':'Hors connexion')+'</small></summary><p><b>'+esc(cloud.user.email||'Compte connecté')+'</b><br><small>'+duoText+'</small></p><div class=authRow>'+btn('Synchroniser','resumeSync(true)','secondary')+btn('Se déconnecter','cloudSignOut()')+'</div></details>'
}
const adminBox=s.admin?'<details><summary><span>Mode test (djimti)</span><small>Admin local</small></summary><p class=empty>Accès rapide local pour tester sans mot de passe (aucun accès aux vrais comptes Supabase). Joueur actif : <b>'+(s.u===0?'Joueur 1':'Joueur 2')+'</b>.</p><div class=authRow>'+btn('Changer de joueur','s.u=1-s.u;render();note(\'Actif : Joueur \'+(s.u+1))','primary')+btn('Reset swipes','s.v[s.u]=[];render();note(\'Swipes réinitialisés\')','secondary')+'</div><div class=authRow>'+btn('Tester anim match','celebrate(0)','secondary')+btn('Quitter mode test','exitAdminTest()')+'</div></details>':''
return adminBox+'<details><summary><span>Compte &amp; synchro</span><small>Local</small></summary><p class=empty>Connecte-toi (email + mot de passe) pour synchroniser tes matchs, menus et listes entre plusieurs téléphones.</p><form class=editor id=authForm novalidate onsubmit="event.preventDefault();cloudAuth(this,\'login\')">'+field('Email','',0,'type=text inputmode=email autocapitalize=none autocorrect=off spellcheck=false name=email autocomplete=email placeholder="toi@exemple.fr"')+field('Mot de passe','',0,'type=password name=password autocomplete=current-password placeholder="6 caractères minimum"')+'<div class=authRow><button type=submit class=primary>Se connecter</button><button type=button onclick="cloudAuth(document.getElementById(\'authForm\'),\'signup\')">Créer un compte</button></div><button class=forgot type=button onclick="forgotPassword(this.form)">Mot de passe oublié ?</button><p class=authMsg id=authMsg aria-live=polite></p></form></details>'
}
let changelogCache=null
async function openChangelog(){
pop('<h1>Nouveautés</h1><p class=empty>Chargement…</p>')
try{
if(!changelogCache){
if(!location.protocol.startsWith('http'))throw new Error('offline')
const r=await fetch('changelog.json',{cache:'no-cache'})
if(!r.ok)throw new Error('http '+r.status)
changelogCache=await r.json()
}
if(!Array.isArray(changelogCache)||!changelogCache.length){
pop('<h1>Nouveautés</h1><p class=empty>Aucune mise à jour enregistrée pour l’instant.</p>')
return
}
const groups=new Map()
for(const e of changelogCache){
const d=e.date?new Date(e.date):null
const day=d&&Number.isFinite(d.getTime())?d.toLocaleDateString('fr-FR',{dateStyle:'long'}):'Mises à jour'
if(!groups.has(day))groups.set(day,[])
groups.get(day).push(e)
}
const html=[...groups.entries()].map(([day,items])=>'<div class=clDay><h2>'+esc(day)+'</h2><ul>'+items.map(e=>'<li>'+esc(e.title)+(e.pr?' <small>#'+esc(e.pr)+'</small>':'')+'</li>').join('')+'</ul></div>').join('')
pop('<h1>Nouveautés</h1><div class=clList>'+html+'</div>')
}catch{
pop('<h1>Nouveautés</h1><p class=empty>Historique disponible sur la version en ligne (impossible de charger <code>changelog.json</code> ici).</p>')
}
}
function lastUpdateLabel(){
const meta=document.querySelector('meta[name=app-updated]')?.content
const ts=meta&&meta!=='dev'?Date.parse(meta):Date.parse(document.lastModified)
if(!Number.isFinite(ts))return ''
return 'Dernière mise à jour\u00a0: '+new Date(ts).toLocaleString('fr-FR',{dateStyle:'long',timeStyle:'short'})
}
function swipeStats(){
const my=s.v[s.u]||[],pl=new Set((s.v[1-s.u]||[]).filter(a=>a[1]).map(a=>a[0]))
let matched=0,passed=0,solo=0
for(const a of my){if(!a[1])passed++;else if(pl.has(a[0]))matched++;else solo++}
return {total:my.length,matched,passed,solo,pl}
}
function resetCard(){
const st=swipeStats()
const parts=[st.matched+' match'+(st.matched>1?'s':''),st.solo+' favori'+(st.solo>1?'s':'')+' seul'+(st.solo>1?'s':''),st.passed+' passé'+(st.passed>1?'s':'')].join(' · ')
return '<details><summary><span>Réinitialiser</span><small>'+st.total+' swipe'+(st.total>1?'s':'')+'</small></summary><p class=empty>'+parts+'.<br>Les plats retirés réapparaissent dans Découvrir. Ton profil, tes menus, tes listes et le placard sont conservés.</p><div class=resetActions>'+btn('Retirer matchs &amp; plats passés','resetSwipes(false)','secondary')+btn('Tout remettre à zéro','resetSwipes(true)','danger')+'</div></details>'
}
function resetSwipes(all){
const st=swipeStats()
const partnerNote=cloud.partner?'\nLes votes de ton partenaire restent inchangés.':''
if(all){
if(!st.total){note('Aucun swipe à effacer');return}
if(!confirm('Tout remettre à zéro ?\nTes '+st.total+' swipe'+(st.total>1?'s':'')+' (likes, matchs et plats passés) seront effacés pour repartir de 0 dans Découvrir.'+partnerNote))return
s.v[s.u]=[]
render();note('Swipes remis à zéro ('+st.total+')')
return
}
const rm=st.matched+st.passed
if(!rm){note('Aucun match ni plat passé à retirer');return}
const keep=st.solo?'Tes '+st.solo+' favori'+(st.solo>1?'s':'')+' sans match '+(st.solo>1?'seront conservés':'sera conservé')+'.':'Aucun favori sans match à conserver.'
if(!confirm('Retirer '+st.matched+' match'+(st.matched>1?'s':'')+' et '+st.passed+' plat'+(st.passed>1?'s':'')+' passé'+(st.passed>1?'s':'')+' ?\n'+keep+partnerNote))return
s.v[s.u]=(s.v[s.u]||[]).filter(a=>a[1]&&!st.pl.has(a[0]))
render();note('Matchs et plats passés retirés ('+rm+')')
}
function preferences(){
const upd=lastUpdateLabel()
view.innerHTML='<article><h2>Mon profil</h2><label class=row><span class=portrait id=portrait>'+avatar()+'</span><span class=photoBtn>Changer ma photo</span><input class=srOnly type=file accept="image/*" onchange="uploadPhoto(this)"></label><form class=editor onsubmit="event.preventDefault();saveProfile(this)">'+field('Prénom ou pseudo',s.profileName,0,'required maxlength=30 autocomplete=nickname')+field('Plat préféré',s.favorite||'')+pickField('allergy',s.allergies)+pickField('gear',s.gear)+'<div class=center>'+btn('Enregistrer','','primary')+'</div>'+'</form></article><article class=sharing><h2>Partage de recettes</h2><p class=empty>Bientôt disponible</p><div class=row><button disabled>'+picto('upload-simple')+'Exporter</button><button disabled>'+picto('download-simple')+'Importer</button></div></article><article class=cats><details><summary><span>Thème</span><small>'+({auto:'Système',light:'Clair',dark:'Sombre'}[s.theme]||'')+'</small></summary>'+[['auto','Suivre le système'],['light','Clair'],['dark','Sombre']].map(([value,label])=>'<label class=choice><span>'+label+'</span><input type=radio name=appearance value="'+value+'" '+(s.theme===value?'checked':'')+' onchange="s.theme=this.value;applyTheme();this.closest(\'details\').querySelector(\'summary small\').textContent=({auto:\'Système\',light:\'Clair\',dark:\'Sombre\'})[this.value]||\'\';persist()"></label>').join('')+'</details>'+paletteSettings()+accountCard()+resetCard()+'</article>'+(upd?'<button type=button class=lastUpdate onclick="openChangelog()">'+esc(upd)+' · <u>Nouveautés</u></button>':'')
}
function saveProfile(f){
if(!f[0].value.trim())return
s.favorite=f[1].value;s.allergies=PICK.allergy.list.join(', ');s.gear=[...PICK.gear.list];s.profileName=f[0].value.trim();render();note('Profil enregistré')
}
