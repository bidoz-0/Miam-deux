// Démarrage : chargé en dernier, lance l’appli une fois tous les fichiers chargés.
migrate();
render()
Promise.race([Promise.resolve().then(()=>initCloud()),new Promise(r=>setTimeout(r,2500))]).catch(()=>{}).then(hideSplash)
checkUpdate()
loadPriceDb()
slidingNav(bar)
