// Compte : connexion, inscription, duo en ligne.
async function cloudAuth(form,mode){
const out=form.querySelector('.authMsg')||document.getElementById('authMsg')
const email=form.elements.email.value.trim()
const password=form.elements.password.value
const nameInput=form.elements.displayName?.value?.trim()
if(email.toLowerCase()==='djimti'||(nameInput&&nameInput.toLowerCase()==='djimti')){
s.admin=true;s.guest=true;s.profileName='djimti';s.demoPartner=s.demoPartner||'Duo test'
authGate.innerHTML='';persist();render()
note('Mode test admin activé (local)','wrench')
return
}
if(nameInput){s.profileName=nameInput;persist()}
if(!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)||password.length<6){if(out)out.textContent='Saisis un email valide et un mot de passe d’au moins 6 caractères.';return}
const sb=await ensureSupabase()
if(!sb){if(out)out.textContent='Connexion Internet requise pour se connecter.';return}
if(out)out.textContent=mode==='signup'?'Création du compte…':'Connexion…'
if(mode==='signup'){
const {data:res,error}=await sb.auth.signUp({email,password,options:{emailRedirectTo:location.origin+location.pathname,data:{display_name:nameInput||s.profileName||'Moi'}}})
if(error){if(out)out.textContent=/rate limit/i.test(error.message)?'Trop de demandes. Réessaie dans quelques minutes.':error.message;return}
if(res.session){s.guest=false;s.admin=false;renderAuthGate();note('Compte créé et connecté','check')}
else if(out){out.textContent='Compte créé ! Vérifie ta boîte mail pour confirmer, puis connecte-toi.'}
}else{
const {error}=await sb.auth.signInWithPassword({email,password})
if(error){if(out)out.textContent=error.message==='Invalid login credentials'?'Email ou mot de passe incorrect.':/not confirmed/i.test(error.message)?'Compte pas encore confirmé. Clique sur le lien reçu par e-mail.':error.message;return}
s.guest=false;s.admin=false;renderAuthGate();note('Connecté','check')
}
}
function exitAdminTest(){
s.admin=false;s.guest=false;s.u=0;persist();render();openAuthGate('login');note('Mode test quitté')
}
async function flushBeforeChange(){
  if(cloud.dirty&&!cloud.pushing)await pushCloudSnapshot()
  if(cloud.dirty||cloud.pushing||s.syncBase?.pending){
    note('Des modifications restent à envoyer. Vérifie ta connexion et réessaie.')
    return false
  }
  return true
}
async function cloudSignOut(){
if(!cloud.sb)return
if(!await flushBeforeChange())return
s.guest=false
const {error}=await cloud.sb.auth.signOut()
if(error){note('Déconnexion impossible pour le moment');return}
if(switchAccount(null,false))return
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
if(s.syncBase&&switchAccount(null))return
s.guest=true;persist()
authGate.innerHTML=''
render()
}
function renderAuthGate(force=false){
if(recovering||recoveryLink)return
const isWeb=location.protocol.startsWith('http')
if(!force&&(!isWeb||cloud.user||s.guest||(!cloud.checkedSession&&hasSavedSession()))){
authGate.innerHTML=''
return
}
if(cloud.user){authGate.innerHTML='';return}
const isSignup=authMode==='signup'
authGate.innerHTML='<div class=gateBox><div class=gateHead><div class=gateLogo aria-hidden=true>🍽️</div><h1>Miam à deux</h1><p>Choisissez vos plats à deux, planifiez vos menus et partagez vos courses en direct.</p></div><article><div class=gateTabs><button type=button class="'+(isSignup?'':'primary')+'" onclick="openAuthGate(\'login\')">Se connecter</button><button type=button class="'+(isSignup?'primary':'')+'" onclick="openAuthGate(\'signup\')">Créer un compte</button></div><form class=editor novalidate onsubmit="event.preventDefault();cloudAuth(this,\''+authMode+'\')">'+(isSignup?field('Prénom ou pseudo',s.profileName==='G'||s.profileName==='L'?'':s.profileName,0,'name=displayName maxlength=30 autocomplete=nickname placeholder="Ex. Gabriel"'):'')+field('Email ou identifiant','',0,'type=text inputmode=email autocapitalize=none autocorrect=off spellcheck=false name=email autocomplete=email placeholder="toi@exemple.fr"')+field('Mot de passe','',0,'type=password name=password autocomplete="'+(isSignup?'new-password':'current-password')+'" placeholder="6 caractères minimum"')+'<button type=submit class=primary>'+(isSignup?'Créer mon compte':'Se connecter')+'</button>'+(isSignup?'':'<button class=forgot type=button onclick="forgotPassword(this.form)">Mot de passe oublié ?</button>')+'<p class=authMsg aria-live=polite></p></form></article><button type=button class=gateSkip onclick="continueAsGuest()">Continuer sans compte (essai local)</button></div>'
}
async function joinCloudDuo(form){
const out=form.querySelector('output')
const code=form.elements[0].value.toUpperCase().replace(/[^A-Z0-9]/g,'')
if(code.length!==8){out.textContent='Saisis les 8 caractères du code ami.';return}
if(!await flushBeforeChange())return
out.textContent='Connexion du duo…'
const {error}=await cloud.sb.rpc('join_duo_by_code',{p_code:code})
if(error){out.textContent=error.message;return}
modal.close()
await pullCloudState(false,true)
note('Duo relié en direct','heart-fill')
}
async function leaveCloudDuo(){
if(!cloud.sb||!cloud.duo)return
if(!confirm('Quitter ce duo ?\nChacun garde sa copie des listes, menus, placard et recettes. Elles ne seront plus synchronisées entre vous.'))return
if(!await flushBeforeChange())return
const {error}=await cloud.sb.from('duos').delete().eq('id',cloud.duo.id)
if(error){note('Impossible de quitter le duo. Réessaie.');return}
modal.close()
await pullCloudState(false,true)
note('Duo quitté')
}

// Seul PASSWORD_RECOVERY, émis par Supabase après validation du lien, ouvre ce formulaire.
let recoveryLink=new URLSearchParams(location.hash.slice(1)).get('type')==='recovery'||
  new URLSearchParams(location.hash.slice(1)).has('error_code')||new URLSearchParams(location.search).has('error_code')
let recovering=false

function forgotPassword(form){
  const email=form?.elements.email.value.trim()||''
  pop('<h2>Mot de passe oublié ?</h2><p>Reçois un lien par e-mail pour choisir un nouveau mot de passe.</p>'+
    '<form class=editor onsubmit="event.preventDefault();requestReset(this)">'+
    field('E-mail',email,0,'type=email required name=email autocomplete=email')+
    '<p class=authMsg role=status></p><button class=primary>Envoyer le lien</button></form>'+
    btn('Fermer','modal.close()','secondary'))
}
async function requestReset(form){
  const out=form.querySelector('.authMsg'),button=modal.querySelector('[type=submit],button.primary')
  if(button.disabled)return
  button.disabled=true
  out.textContent='Envoi en cours…'
  try{
    const sb=await ensureSupabase()
    if(!sb)throw new Error()
    const {error}=await withDeadline(sb.auth.resetPasswordForEmail(form.elements.email.value.trim(),
      {redirectTo:location.origin+location.pathname}))
    if(error)throw error
    out.textContent='Si ce compte existe, un lien a été envoyé. Vérifie aussi tes courriers indésirables.'
  }catch(e){
    button.disabled=false
    out.textContent=e.status===429?'Trop de demandes. Réessaie dans quelques minutes.':'Envoi impossible. Vérifie ta connexion et réessaie.'
  }
}
function showExpiredRecovery(){
  authGate.innerHTML='<div class=gateBox><article><h2>Lien indisponible</h2><p>Vérifie ta connexion. Si le lien a expiré, demande un nouvel e-mail.</p>'+
    btn('Demander un autre lien','forgotPassword()','primary')+btn('Retour à la connexion','exitRecovery()')+'</article></div>'
}
function showNewPassword(){
  authGate.innerHTML='<div class=gateBox><article><h2>Nouveau mot de passe</h2>'+
    '<form class=editor onsubmit="event.preventDefault();saveNewPassword(this)">'+
    field('Nouveau mot de passe','',0,'type=password name=password required minlength=6 autocomplete=new-password')+
    field('Confirmer le mot de passe','',0,'type=password name=confirm required minlength=6 autocomplete=new-password')+
    '<button type=submit class=primary>Enregistrer</button><p class=authMsg role=status></p></form>'+
    btn('Annuler','exitRecovery()','secondary')+'</article></div>'
}
async function exitRecovery(){
  if(recovering&&cloud.sb){
    const {error}=await cloud.sb.auth.signOut({scope:'local'})
    if(error){note('Déconnexion impossible. Réessaie.');return}
  }
  history.replaceState(null,'',location.pathname)
  location.reload()
}
async function saveNewPassword(form){
  const password=form.elements.password.value,out=form.querySelector('.authMsg'),button=form.querySelector('button')
  if(!recovering||button.disabled)return
  if(password!==form.elements.confirm.value){out.textContent='Les mots de passe ne correspondent pas.';return}
  button.disabled=true
  out.textContent='Enregistrement…'
  try{
    const {error}=await withDeadline(cloud.sb.auth.updateUser({password}))
    if(error)throw error
    recovering=recoveryLink=false
    history.replaceState(null,'',location.pathname)
    form.reset()
    if(switchAccount(cloud.user.id))return
    renderAuthGate()
    note('Mot de passe modifié','check')
    if(!catalogLoading)resumeSync()
  }catch(e){
    button.disabled=false
    if(e.status===401||e.status===403)showExpiredRecovery()
    else out.textContent=e.status===422?'Essaie un autre mot de passe, plus long et différent du précédent.':'Échec de l’enregistrement. Vérifie ta connexion et réessaie.'
  }
}
