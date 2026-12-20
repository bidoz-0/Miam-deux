// Compte : connexion, inscription, duo en ligne.
async function cloudAuth(form,mode){
const out=form.querySelector('.authMsg')||document.getElementById('authMsg')
const email=form.elements.email.value.trim()
const password=form.elements.password.value
const nameInput=form.elements.displayName?.value?.trim()
if(email.toLowerCase()==='djimti'||(nameInput&&nameInput.toLowerCase()==='djimti')){
s.admin=true;s.guest=true;s.profileName='djimti';s.demoPartner=s.demoPartner||'Duo test'
authGate.innerHTML='';persist();render()
note('Mode test admin activé (local) 🛠️')
return
}
if(nameInput){s.profileName=nameInput;persist()}
if(!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)||password.length<6){if(out)out.textContent='Saisis un email valide et un mot de passe d’au moins 6 caractères.';return}
const sb=await ensureSupabase()
if(!sb){if(out)out.textContent='Connexion Internet requise pour se connecter.';return}
if(out)out.textContent=mode==='signup'?'Création du compte…':'Connexion…'
if(mode==='signup'){
const {data:res,error}=await sb.auth.signUp({email,password,options:{emailRedirectTo:location.origin+location.pathname,data:{display_name:nameInput||s.profileName||'Moi'}}})
if(error){if(out)out.textContent=/rate limit/i.test(error.message)?'Trop d’e-mails envoyés par Supabase (limite gratuite). Désactive « Confirm email » dans Supabase Auth → Email.':error.message;return}
if(res.session){s.guest=false;s.admin=false;renderAuthGate();note('Compte créé et connecté ✓')}
else if(out){out.textContent='Compte créé ! Vérifie ta boîte mail pour confirmer, puis connecte-toi.'}
}else{
const {error}=await sb.auth.signInWithPassword({email,password})
if(error){if(out)out.textContent=error.message==='Invalid login credentials'?'Email ou mot de passe incorrect.':/not confirmed/i.test(error.message)?'Compte pas encore confirmé. Désactive « Confirm email » dans Supabase ou clique sur le lien reçu.':error.message;return}
s.guest=false;s.admin=false;renderAuthGate();note('Connecté ✓')
}
}
function exitAdminTest(){
s.admin=false;s.guest=false;s.u=0;persist();render();openAuthGate('login');note('Mode test quitté')
}
async function cloudSignOut(){
if(!cloud.sb)return
s.guest=false;persist()
await cloud.sb.auth.signOut()
renderAuthGate()
note('Déconnecté')
}
let authMode='login'
function hasSavedSession(){
try{return Object.keys(localStorage).some(k=>k.startsWith('sb-')&&k.endsWith('-auth-token'))}catch{return false}
}
function openAuthGate(mode='login'){
authMode=mode
s.guest=false
renderAuthGate(true)
}
function continueAsGuest(){
s.guest=true;persist()
authGate.innerHTML=''
render()
}
function renderAuthGate(force=false){
const isWeb=location.protocol.startsWith('http')
if(!force&&(!isWeb||cloud.user||s.guest||(!cloud.checkedSession&&hasSavedSession()))){
authGate.innerHTML=''
return
}
if(cloud.user){authGate.innerHTML='';return}
const isSignup=authMode==='signup'
authGate.innerHTML='<div class=gateBox><div class=gateHead><div class=gateLogo aria-hidden=true>🍽️</div><h1>Miam à deux</h1><p>Choisissez vos plats à deux, planifiez vos menus et partagez vos courses en direct.</p></div><article><div class=gateTabs><button type=button class="'+(isSignup?'':'primary')+'" onclick="openAuthGate(\'login\')">Se connecter</button><button type=button class="'+(isSignup?'primary':'')+'" onclick="openAuthGate(\'signup\')">Créer un compte</button></div><form class=editor novalidate onsubmit="event.preventDefault();cloudAuth(this,\''+authMode+'\')">'+(isSignup?field('Prénom ou pseudo',s.profileName==='G'||s.profileName==='L'?'':s.profileName,0,'name=displayName maxlength=30 autocomplete=nickname placeholder="Ex. Gabriel"'):'')+field('Email ou identifiant','',0,'type=text inputmode=email autocapitalize=none autocorrect=off spellcheck=false name=email autocomplete=email placeholder="toi@exemple.fr"')+field('Mot de passe','',0,'type=password name=password autocomplete="'+(isSignup?'new-password':'current-password')+'" placeholder="6 caractères minimum"')+'<button type=submit class=primary>'+(isSignup?'Créer mon compte':'Se connecter')+'</button><p class=authMsg aria-live=polite></p></form></article><button type=button class=gateSkip onclick="continueAsGuest()">Continuer sans compte (essai local)</button></div>'
}
async function joinCloudDuo(form){
const out=form.querySelector('output')
const code=form.elements[0].value.toUpperCase().replace(/[^A-Z0-9]/g,'')
if(code.length!==8){out.textContent='Saisis les 8 caractères du code ami.';return}
out.textContent='Connexion du duo…'
const {error}=await cloud.sb.rpc('join_duo_by_code',{p_code:code})
if(error){out.textContent=error.message;return}
modal.close()
clearTimeout(cloud.pushTimer)
if(cloud.dirty)await pushCloudSnapshot(false)
await pullCloudState(false,true)
note('Duo relié en direct ♥')
}
async function leaveCloudDuo(){
if(!cloud.sb||!cloud.duo)return
if(!confirm('Quitter ce duo ? Tes swipes et ton profil sont conservés.'))return
await cloud.sb.from('duos').delete().eq('id',cloud.duo.id)
modal.close()
clearTimeout(cloud.pushTimer)
if(cloud.dirty)await pushCloudSnapshot(false)
await pullCloudState(false,true)
note('Duo quitté')
}
