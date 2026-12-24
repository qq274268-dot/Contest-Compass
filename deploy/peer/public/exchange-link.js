fetch('./agent-manifest.json',{cache:'no-store'}).then(r=>r.json()).then(m=>{const u=new URL(m.llm_router.base_url);document.getElementById('exchangeLink').href=u.origin+'/';});
