import {Engine} from './runtime/engine.js';
import {BoundedByokEngine,BYOK_MODEL,validKey,cleanExport,publicTrace} from './byok-session.js';
import {lookupContests,VIEW_LABELS,VIEW_RULES,viewIntent} from './composer.js';
import {inspectPublicRequest,TOOL_NAME as LOCAL_BASIS_TOOL} from './request-policy.js';
const $=id=>document.getElementById(id), el=(tag,cls,txt)=>{const e=document.createElement(tag);if(cls)e.className=cls;if(txt!==undefined)e.textContent=txt;return e};
const PRIOR='f7301ce73d5b286d4e125f754c3be46b380533a4109f9b8ee0005ab6ab4c5116';
let byokKey='';
let config,busy=true,receipt=null,hostedConfigured=false,failedRead=null,providerConfig=null,lookupPending=false,lastLookup={kind:'empty',ids:[]};
const state={mode:null,approvals:[],trace:[],completed:false,receipt:null,error:null,fetches:[],fixture:false,hostedAttempt:null,recoveryError:null,localBasis:null};window.exchange=state;
const step=(name,v,c)=>{const b=document.querySelector('[data-stage="'+name+'"]');b.dataset.state=v;b.querySelector('p').textContent=c};
const sha=async bytes=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',bytes)),c=>c.toString(16).padStart(2,'0')).join('');
function fail(s){throw Error(s)}
function marker(id,known){return 'CC-EVIDENCE/1 event='+id+' digest='+known}
function tag(id,known){return 'CC-VERIFIED-READ/1 event='+id+' prior='+known+' current='+config.ledger_sha256}
function setBusy(v){
 busy=v;const blocked=v||lookupPending||!config;
 $('start').disabled=blocked;$('startAI').disabled=blocked||!hostedConfigured;
 $('startBYOK').disabled=blocked||!byokKey;for(const name of ['byokKey','byokSave','byokClear'])$(name).disabled=v||!config;
 const active=byokKey||!hostedConfigured?'startBYOK':'startAI';for(const n of ['startBYOK','startAI'])if(n===active)$(n).dataset.agentCheck='start';else $(n).removeAttribute('data-agent-check');
 for(const name of ['event','known','intent','contestLookup','clearLookup'])$(name).disabled=v||!config;
 $('applyLookup').disabled=v||lastLookup.kind!=='unique';
 for(const b of $('lookupMatches').querySelectorAll('button'))b.disabled=v;
 $('recoverEvidence').disabled=blocked;
}
function selectedRequest(){
 const found=config?.events.find(e=>e.id===$('event').value);
 if(!found)return null;
 const known=$('known').value==='prior'?PRIOR:config.ledger_sha256;
 return {id:found.id,name:found.name,known,request:marker(found.id,known)};
}
function refreshPreview(){
 const q=selectedRequest(),intent=viewIntent($('intent').value);
 if(!q)return;
 $('previewTitle').textContent=q.name;
 $('previewVersion').textContent=$('known').value==='prior'?'Previous known V0.4 digest':'Current published digest';
 $('previewIntent').textContent=VIEW_LABELS[intent]+' · view focus only, all 10 rules requested';
 $('previewMarker').textContent=q.request;
 $('previewDestination').textContent=config.peerOrigin;
 $('previewReady').textContent=lookupPending?'Resolve lookup or clear it before running a request.':'Ready for an explicit read. No peer contact until approval.';
 $('requestPreview').dataset.ready=lookupPending?'false':'true';
}
function invalidateSelection(){
 const had=!!receipt||!!failedRead||state.completed;
 if(had){reset(null);$('modeBadge').textContent='SELECTION UPDATED · NO NEW READ';$('receipt-summary').replaceChildren(el('p','muted','Selection changed. A new read is required for this request.'));$('state').textContent='Selection updated. No new peer contact or model call.';}
 else{failedRead=null;$('recoverEvidence').hidden=true;}
}
function renderLookup(){
 const raw=$('contestLookup').value;
 lastLookup=lookupContests(raw,config.events);lookupPending=lastLookup.kind!=='empty';
 const out=$('lookupMatches');out.replaceChildren();
 const label=$('lookupStatus');
 if(lastLookup.kind==='empty'){lookupPending=false;label.textContent='Search locally by contest name or ID, or use the full list below.';}
 else if(lastLookup.kind==='invalid'){label.textContent='Enter only a short public contest name or ID. No links, identity or private text.';}
 else if(lastLookup.kind==='too-short'){label.textContent='Enter at least two letters or characters.';}
 else if(lastLookup.kind==='none'){label.textContent='No reviewed contest matches. Clear the lookup or use the full list.';}
 else{
  label.textContent=lastLookup.kind==='unique'?'One match. Select it or press Enter to confirm locally.':lastLookup.ids.length+' matches. Choose the intended contest below.';
  for(const id of lastLookup.ids){
   const event=config.events.find(e=>e.id===id),b=el('button','secondary match-button',event.name);
   b.type='button';b.dataset.eventId=id;b.setAttribute('aria-label','Select '+event.name);b.onclick=()=>chooseMatch(id);out.append(b);
  }
 }
 $('contestLookup').setAttribute('aria-invalid',String(lastLookup.kind==='invalid'||lastLookup.kind==='none'||lastLookup.kind==='too-short'));
 refreshPreview();setBusy(busy);
}
function chooseMatch(id){
 if(busy||!lastLookup.ids.includes(id)||!config.events.some(e=>e.id===id))return;
 const changed=$('event').value!==id;$('event').value=id;$('contestLookup').value='';
 if(changed)invalidateSelection();
 renderLookup();$('lookupStatus').textContent='Selected: '+config.events.find(e=>e.id===id).name+'. No request sent.';
 $('event').focus();
}
function selectionChanged(){
 if(busy)return;$('contestLookup').value='';invalidateSelection();renderLookup();
}
function localFocusChanged(){
 if(busy)return;refreshPreview();if(receipt)renderReceipt(receipt);
}

function reset(mode){receipt=null;failedRead=null;$('recoverEvidence').hidden=true;Object.assign(state,{mode,approvals:[],trace:[],completed:false,receipt:null,error:null,fetches:[],fixture:false,hostedAttempt:null,recoveryError:null,localBasis:null});$('exportReceipt').disabled=true;$('receipt-summary').replaceChildren(el('p','muted','Waiting for a verified public source.'));$('trace').replaceChildren();$('result').textContent='No hosted response.';$('interpretation').open=false;$('rawTrace').textContent='';for(const n of ['request','consent','fetch','execution','receipt'])step(n,'idle','Waiting');$('modeBadge').textContent=mode==='hosted'?'HOSTED REQUEST · NOT YET VERIFIED':mode==='byok'?'BYOK REQUEST · VISITOR-FUNDED':'DETERMINISTIC · NO MODEL';$('modeBadge').classList.remove('real')}
async function consent(info){
 if(info.kind!==undefined&&(info.kind!=='network'||info.peerOrigin!==new URL(config.peerOrigin).host||info.requestText!==selectedRequest()?.request))fail('Runtime peer destination or request differs from approved local basis.');
 return new Promise(resolve=>{step('consent','wait','Awaiting explicit approval');$('destination').textContent=config.peerOrigin;$('request').textContent=String(info.requestText);$('consent').showModal();$('decline').focus();let done=false;
  const end=d=>{if(done)return;done=true;state.approvals.push({destination:config.peerOrigin,purpose:info.requestText,decision:d});$('consent').close();step('consent',d==='allow'?'ok':'blocked',d==='allow'?'Approved once':'Declined · no peer contact');resolve(d)};
  $('allow').onclick=()=>end('allow');$('decline').onclick=()=>end('decline');$('consent').oncancel=e=>{e.preventDefault();end('decline')};
 })
}
async function getBytes(path,expected){
 const url=new URL(path,config.peerOrigin+'/');
 const r=await fetch(url,{cache:'no-store',credentials:'omit',redirect:'error'});if(!r.ok)fail('Peer data unavailable: '+path);
 const bytes=new Uint8Array(await r.arrayBuffer());if(bytes.length>110000)fail('Public artifact exceeds size limit.');
 if(bytes.length>=3&&bytes[0]===239&&bytes[1]===187&&bytes[2]===191)fail('Byte identity rejected: BOM.');
 const actual=await sha(bytes);state.fetches.push({url:url.href,sha256:actual,expected,status:actual===expected?'MATCH':'MISMATCH'});
 if(actual!==expected)fail('Exact public artifact differs from pinned digest; no verified receipt. Recheck version.');
 return JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(bytes))
}
async function checkLocalBasis(id,known){
 state.localBasis=null;
 const basis=await inspectPublicRequest({id,knownDigest:known});
 if(basis.currentLedgerSHA256!==config.ledger_sha256||basis.expectedPeerArtifacts.manifest!==config.peer_manifest_sha256||basis.expectedPeerArtifacts.network!==config.peer_network_sha256||basis.expectedPeerArtifacts.contract!==config.peer_contract_sha256||basis.expectedPeerOrigin!==config.peerOrigin||basis.expectedTarget!==config.target||basis.eventName!==config.events.find(e=>e.id===id)?.name)fail('Local policy and caller config differ; no peer contact.');
 state.localBasis=basis;
 return basis;
}
async function readPinnedPublic(id,known){
 if(!state.localBasis||state.localBasis.eventId!==id||state.localBasis.knownDigest!==known)fail('Local request basis missing; no verified peer receipt.');
 const manifest=await getBytes('/agent-manifest.json',config.peer_manifest_sha256);
 if(!manifest.networks?.some(n=>n.name==='contest_compass'))fail('Unexpected network name.');
 const graph=await getBytes('/contest_compass.network.json',config.peer_network_sha256);
 if(!graph.tools?.some(t=>t.name==='compliance_review'))fail('Missing specialist graph.');
 const contract=await getBytes('/evidence-contract.json',config.peer_contract_sha256);
 if(contract.contractId!=='contest-compass/evidence/v1')fail('Unexpected evidence contract.');
 const ledger=await getBytes('/rules-ledger.json',config.ledger_sha256);
 if(ledger.schemaVersion!==1||ledger.kind!=='contest-compass-public-evidence'||ledger.records?.length!==config.eventCount*10)fail('Ledger schema mismatch.');
 const records=ledger.records.filter(r=>r.eventId===id);if(records.length!==10||new Set(records.map(r=>r.ruleId)).size!==10)fail('Selected event rules incomplete.');
 const now=Date.now();const receipt={kind:'contest-compass-public-receipt-v05',schemaVersion:1,scope:'PUBLIC REVIEWED SNAPSHOT ONLY — NOT A LIVE VERIFICATION',peerOrigin:config.peerOrigin,eventId:id,baselineId:ledger.baselineId,baselineSHA256:config.ledger_sha256,callerDigest:known,version:known===config.ledger_sha256?'MATCH':'UNKNOWN_PRIOR_VERSION',note:known===config.ledger_sha256?'Exact published baseline match.':'Different digest; this alone does not establish an organizer rule change.',evaluatedAt:new Date(now).toISOString(),rules:records.map(r=>({...r,freshness:now<Date.parse(r.checkedAt)-60000?'future-dated':now-Date.parse(r.checkedAt)>=86400000?'stale':'fresh'})),artifactFetches:state.fetches.slice(),localRequestBasis:state.localBasis,mode:state.mode};
 return {manifest,graph,contract,ledger,receipt};
}
async function readPublic(id,known){return (await readPinnedPublic(id,known)).receipt}
function field(g,k,v){let box=el('div','field');box.append(el('b','',k),el('p','',v));g.append(box)}
function renderViewFocus(r){
 const intent=viewIntent($('intent').value),focus=el('section','focus-summary');
 focus.append(el('h4','','View focus: '+VIEW_LABELS[intent]),el('p','muted','Local presentation of the exact verified receipt. All ten rules remain in the download; this view does not change the request or evidence.'));
 if(intent==='overview'){
  const counts=['verified','partial','unknown'].map(k=>k+': '+r.rules.filter(a=>a.state===k).length).join(' · ');
  focus.append(el('p','focus-note',counts+' · Review source and freshness, not a personal eligibility verdict.'));
 }else if(intent==='version'){
  field(focus,'Caller known digest',r.callerDigest);field(focus,'Published current digest',r.baselineSHA256);focus.append(el('p','focus-note',r.version+': '+r.note));
 }else{
  const list=el('ul','focus-list');
  for(const id of VIEW_RULES[intent]){
   const a=r.rules.find(x=>x.ruleId===id);if(!a)continue;
   const item=el('li','');item.append(el('b','',a.ruleId+' · '+a.state+' / '+a.freshness),el('p','',a.paraphrase));
   const source=el('a','','Official source');source.href=a.sourceUrl;source.target='_blank';source.rel='noopener noreferrer';item.append(source);list.append(item);
  }
  focus.append(list);
 }
 return focus;
}
function renderReceipt(r){
 receipt=state.receipt=r;const x=$('receipt-summary');x.replaceChildren(el('h3','receipt-title',config.events.find(e=>e.id===r.eventId).name),el('span','tag review',r.version+' · REVIEWED PUBLIC SNAPSHOT'));
 const grid=el('div','receipt-grid');const xrule=r.rules.find(v=>v.ruleId==='submission-deadline'),cash=r.rules.find(v=>v.ruleId==='cash-prize');
 field(grid,'Submission UTC',xrule.claim.utc||'Not established');field(grid,'Cash / credits',cash.claim.amount);field(grid,'Checked',xrule.checkedAt+' · '+xrule.freshness);field(grid,'Known version',r.version);field(grid,'Published rules',r.rules.length+' rules · '+config.eventCount+' events');field(grid,'Exact SHA-256',r.baselineSHA256);field(grid,'Local request policy SHA-256',r.localRequestBasis.policySHA256);x.append(grid,el('p','muted',r.note),renderViewFocus(r));
 const detail=el('details','');detail.open=true;detail.append(el('summary','','10 public evidence rules'));
 const list=el('ul','rulelist');for(const a of r.rules){const li=el('li',VIEW_RULES[viewIntent($('intent').value)].includes(a.ruleId)?'focused-rule':'');li.append(el('b','',a.ruleId+' · '+a.state+' / '+a.freshness),el('div','',a.paraphrase),el('small','',a.checkedAt));const src=el('a','',a.sourceUrl);src.href=a.sourceUrl;src.target='_blank';src.rel='noopener noreferrer';li.append(src);list.append(li)}detail.append(list);x.append(detail);
 $('exportReceipt').disabled=false;step('receipt','ok','Exact bytes verified; 10 rules');
}
function renderTrace(){
 const t=$('trace');t.replaceChildren();if(state.hostedAttempt?.status==='FAILED'){t.append(el('p','notebox','Prior hosted interpretation FAILED; any separately recovered receipt is deterministic source evidence only.'));if(state.hostedAttempt.firstProviderShape)t.append(el('p','muted','Provider shape diagnostic (enum only): '+state.hostedAttempt.firstProviderShape));}
 if(state.localBasis){const row=el('div','trace-row');row.append(el('b','','LOCAL POLICY'),el('div','',state.localBasis.version+' · exact bytes · no organizer claim'));t.append(row)}
 for(const f of state.fetches){const row=el('div','trace-row');row.append(el('b','','BYTE READ'),el('div','',f.url.split('/').pop()+' · '+f.status));t.append(row)}
 const events=state.trace.filter(e=>e.phase==='end'&&['remote_fetch','remote_call','agent','tool','model_call'].includes(e.kind));
 for(const e of events){const row=el('div','trace-row'+(e.status==='ok'?'':' failed'));row.append(el('b','',e.kind.replaceAll('_',' ').toUpperCase()),el('div','',(e.tool||e.agent||e.network||e.method||e.routeKind||'')+' · '+e.status+(e.kind==='model_call'?' · '+(e.mock?'EXPLICIT MOCK':e.verifiedReal?'Provider reply':e.protocolReply?'Provider protocol (not independently verified)':'UNVERIFIED'):'')));t.append(row)}
 if(!t.children.length)t.append(el('p','muted','No peer or runtime reads completed.'));
 $('rawTrace').textContent=JSON.stringify({mode:state.mode,hostedAttempt:state.hostedAttempt,approvals:state.approvals,localRequestBasis:state.localBasis,byteFetches:state.fetches,runtimeEvents:state.trace},null,2)
}
function forgetByok(){byokKey='';$('byokKey').value='';$('byokStatus').textContent='No visitor key configured. Source-only mode needs no key.';setBusy(busy)}
function saveByok(){const k=$('byokKey').value.trim();$('byokKey').value='';if(!validKey(k)){forgetByok();$('byokStatus').textContent='Key format not accepted. Use a restricted OpenAI API key; no request sent.';return}byokKey=k;$('byokStatus').textContent='Key saved only in this tab memory. No provider contact or charge until Run with my key.';setBusy(busy)}
async function runByok(){
 if(busy||lookupPending||!config||!byokKey)return;
 const q=selectedRequest();if(!q)return;
 const key=byokKey,{id,known,request}=q;setBusy(true);reset('byok');step('request','ok','Known public event and version');
 let engine;
 try{
  await checkLocalBasis(id,known);
  step('request','ok','Local public policy bytes verified; selected event/version');
  engine=new BoundedByokEngine({originUrl:location.origin,sandboxWorkerUrl:location.origin+'/runtime/sandbox-worker.js',key,scope:q});
  engine.onConsent=async info=>{
   const decision=await consent(info);
   if(decision!=='allow'){engine.denyPeer();return 'decline'}
   try{
    // Inside the real consent boundary: verify each raw public artifact exactly
    // once for this receipt before any peer agent's model turn. The adapter
    // consumes the frozen graph and all ten canonical selected rule records.
    const pinned=await readPinnedPublic(id,known);
    engine.pinPeer(pinned);step('fetch','ok','Approved exact peer artifacts pinned before inference');
    return 'allow';
   }catch(e){engine.rejectIntegrity();throw Error('Approved peer artifacts did not match the local request basis.')}
  };await engine.loadTop();
  const declared=engine.top.network.config.tools.find(x=>x.name==='requester')?.tools;
  if(!Array.isArray(declared)||declared.length!==2||declared[0]!==LOCAL_BASIS_TOOL||declared[1]!==state.localBasis.expectedTarget||engine.top.manifest.allowed_peers?.length!==1||engine.top.manifest.allowed_peers[0]!==state.localBasis.expectedPeerOrigin)fail('Published requester graph differs from verified local destination policy.');
  if(engine.publisherFundedLLM||engine.mockLLM||engine.userRouter?.baseUrl!=='https://api.openai.com/v1')fail('Unexpected visitor-funded routing.');
  $('state').textContent='Visitor-funded provider request started. Peer contact still requires permission.';
  let result;try{result=await engine.runTurn(request)}finally{state.trace=publicTrace(engine.trace.export().events,key,location.origin,config.peerOrigin)}
  if(engine.integrityFailed||!cleanExport(result,key))fail('Provider result refused. No receipt.');
  $('result').textContent=result.text||'No interpretation returned.';$('interpretation').open=true;
  const local=state.trace.some(e=>e.kind==='tool'&&e.phase==='end'&&e.tool==='website_inspect_public_request'&&e.status==='ok');
  const remote=state.trace.some(e=>e.kind==='remote_call'&&e.phase==='end'&&e.method==='fetch-and-run-locally'&&e.status==='ok');
  const specialist=state.trace.some(e=>e.kind==='agent'&&e.phase==='end'&&e.agent==='compliance_review'&&e.status==='ok');
  const ruleRead=state.trace.some(e=>e.kind==='tool'&&e.phase==='end'&&e.tool==='website_read_rule_evidence'&&e.status==='ok');
  const models=state.trace.filter(e=>e.kind==='model_call'&&e.phase==='end'&&e.status==='ok');
  if(!local||!engine.localBasisVerified||!models.length||!models.every(e=>e.protocolReply&&e.routeKind==='openai-direct-byok'&&e.respModel===BYOK_MODEL))fail('No complete local request-basis protocol reply.');
  if(!state.approvals.some(a=>a.decision==='allow')||!remote||!specialist||!ruleRead||!engine.peerReceiptVerified){
   step('execution','ok','Local request policy read · no verified peer receipt');
   $('modeBadge').textContent='BYOK LOCAL POLICY · NO PEER RECEIPT';
   $('state').textContent='The local request-policy capability ran. No verified remote evidence receipt was issued. Provider output is advisory.';
   step('receipt','blocked','No remote receipt');return;
  }
  const r=engine.pinnedReceipt();
  if(!r)fail('Canonical consent-bound receipt missing.');
  r.mode='visitor-funded-byok';r.provider={mode:'visitor-funded',model:BYOK_MODEL,route:'openai-direct-byok',statement:'Provider protocol observed; independent model provenance not asserted.'};r.agentTrace={local,remote,specialist,ruleRead,modelCalls:models.length};
  if(!cleanExport(r,key))fail('Receipt refused.');
  step('fetch','ok','Approved exact public artifacts pinned');step('execution','ok','Visitor-funded protocol + matched peer tool claims');renderReceipt(r);
  $('modeBadge').textContent='BYOK · PUBLIC RECEIPT';$('state').textContent='Source bytes independently verified. Provider text is advisory. No publisher-funded model was called.';
 }catch(e){state.error='BYOK run stopped or refused.';$('state').textContent=state.error+' No verified receipt was issued.';step('execution','blocked','Visitor-funded run stopped');step('receipt','blocked','No receipt');$('exportReceipt').disabled=true;receipt=null;state.receipt=null}
 finally{if(engine){engine.byokKey='';if(engine.top?.llm)engine.top.llm.apiKey='';engine.history.length=0;}state.completed=true;renderTrace();setBusy(false)}
}
async function run(mode){
 if(busy||lookupPending||!config||(mode==='hosted'&&!hostedConfigured))return;const q=selectedRequest();if(!q)return;setBusy(true);reset(mode);const {id,known,request}=q;step('request','ok','Known public event and version');
 try{
  await checkLocalBasis(id,known);
  step('request','ok','Local public policy bytes verified; selected event/version');
  if(mode==='deterministic'){
   if(await consent({requestText:request})!=='allow')fail('Declined; no peer data requested.');
   $('state').textContent='Fetching exact public manifest, graph, contract and ledger…';
   const r=await readPublic(id,known);step('fetch','ok','Manifest, graph, contract, ledger');step('execution','ok','Deterministic read · no agents/model');renderReceipt(r);$('state').textContent='Deterministic public evidence read complete. No model was called.';
  }else{
   // Initial user button authorizes only this public request to same-origin model.
   // Upstream Engine asks one-time permission before the first peer transfer.
   const engine=new Engine({originUrl:location.origin,sandboxWorkerUrl:location.origin+'/runtime/sandbox-worker.js'});
   engine.onConsent=consent;await engine.loadTop();
   const declared=engine.top.network.config.tools.find(x=>x.name==='requester')?.tools;
   if(!Array.isArray(declared)||declared.length!==2||declared[0]!==LOCAL_BASIS_TOOL||declared[1]!==state.localBasis.expectedTarget||engine.top.manifest.allowed_peers?.length!==1||engine.top.manifest.allowed_peers[0]!==state.localBasis.expectedPeerOrigin)fail('Published requester graph differs from verified local destination policy.');
   if(!engine.publisherFundedLLM||engine.mockLLM||engine.byokKey)fail('Unexpected inference configuration.');
   $('state').textContent='Hosted public query started; peer contact awaits approval…';
   let result;try{result=await engine.runTurn(request)}finally{state.trace=engine.trace.export().events}
   $('result').textContent=result.text||'No model text.';if(result.text)$('interpretation').open=true;
   const events=state.trace,models=events.filter(e=>e.kind==='model_call'&&e.phase==='end'&&e.status==='ok');
   const localSpan=events.findIndex(e=>e.kind==='tool'&&e.phase==='end'&&e.tool===LOCAL_BASIS_TOOL&&e.status==='ok');
   const remoteSpan=events.findIndex(e=>e.kind==='remote_call'&&e.phase==='start');
   const localGrounded=localSpan>=0&&remoteSpan>=0&&localSpan<remoteSpan;
   const remote=events.some(e=>e.kind==='remote_call'&&e.phase==='end'&&e.status==='ok'&&e.method==='fetch-and-run-locally');
   const specialist=events.some(e=>e.kind==='agent'&&e.phase==='end'&&e.agent==='compliance_review'&&e.status==='ok');
   const ruleRead=events.some(e=>e.kind==='tool'&&e.phase==='end'&&e.tool==='website_read_rule_evidence'&&e.status==='ok');
   if(!state.approvals.some(a=>a.decision==='allow')||!localGrounded||!remote||!specialist||!ruleRead||!result.text.startsWith(tag(id,known)+'\n')||!models.length)fail('No complete agent-backed peer read; deterministic mode remains available.');
   const mockModels=models.filter(e=>e.mock||e.routeKind==='mock');
   if(mockModels.length!==0&&mockModels.length!==models.length)fail('Mixed fixture and real provider identities; no verified hosted receipt.');
   state.fixture=mockModels.length===models.length;
   if(!state.fixture&&!models.every(e=>e.verifiedReal&&e.routeKind===providerConfig?.route&&e.respModel===providerConfig?.model))fail('Model provider identity could not be verified.');
   // Fetch source bytes independently of agent output; never trust a model summary
   // or ad-hoc success marker as a cryptographic receipt.
   const r=await readPublic(id,known);r.agentTrace={localGrounded,remote,specialist,ruleRead,models:models.map(e=>({mock:e.mock,routeKind:e.routeKind,respModel:e.respModel,verifiedReal:e.verifiedReal}))};r.mode=state.fixture?'explicit-local-mock-test':'hosted-model';r.provider=state.fixture?{mode:'explicit-local-mock',configuredProvider:providerConfig?.name}:{mode:'hosted',name:providerConfig.name,model:providerConfig.model,route:providerConfig.route};
   step('fetch','ok','Approved peer discovery + byte verification');step('execution','ok',state.fixture?'EXPLICIT SCRIPTED FIXTURE · no real model':'Hosted agent graph · verified provider reply');renderReceipt(r);
   $('modeBadge').textContent=state.fixture?'EXPLICIT MOCK TEST · NOT REAL':'HOSTED MODE · '+providerConfig.model;if(!state.fixture)$('modeBadge').classList.add('real');
   $('state').textContent=state.fixture?'Local test fixture completed. No actual model inference.':'Hosted read completed; source bytes independently verified. Model text is advisory.';
  }
 }catch(e){state.error=String(e);$('state').textContent='Stopped: '+String(e.message).slice(0,260)+' No evidence receipt was granted.';step('receipt','blocked','Read not verified');if(!state.approvals.some(a=>a.decision==='allow'))step('fetch','blocked','No peer contact');$('exportReceipt').disabled=true;receipt=null;state.receipt=null;
  if(mode==='hosted'){
   const permitted=state.approvals.some(a=>a.decision==='allow');
   const shapeRe=/shape-v1=(?:tool|final)\/(?:object|array|missing|other)\/(?:zero|one|many|missing|other)\/(?:object|missing|other)\/(?:assistant|missing|other)\/(?:stop|tool_calls|length|content_filter|missing|other)\/(?:missing|null|other|empty|short|medium|long|oversize)\/(?:none|one|many|missing|other)\/(?:expected|missing|other)$/;
   const firstProviderShape=state.trace.filter(t=>t.kind==='model_call'&&t.phase==='end'&&t.httpStatus===502).map(t=>typeof t.error==='string'?shapeRe.exec(t.error)?.[0]:null).find(Boolean)||null;
   if(state.trace.some(t=>t.kind==='remote_fetch'&&t.phase==='end'&&t.status==='ok'))step('fetch','ok','Peer graph discovered; hosted interpretation failed');
   state.hostedAttempt={status:'FAILED',firstProviderShape,toolReadObserved:state.trace.some(x=>x.kind==='tool'&&x.phase==='end'&&x.status==='ok'&&x.tool==='website_read_rule_evidence'),modelSpansCompleted:state.trace.filter(x=>x.kind==='model_call'&&x.phase==='end'&&x.status==='ok').length,priorByteReads:state.fetches.slice(),priorFailure:String(e.message).slice(0,260)};
   $('modeBadge').textContent='HOSTED FAILED · NO AGENT RECEIPT';step('execution','blocked','Hosted interpretation failed');
   if(permitted){failedRead={id,known};$('recoverEvidence').hidden=false;$('state').textContent+=' You may explicitly recover the public source without a model.';}
  }
 }
 finally{state.completed=true;renderTrace();setBusy(false)}
}
async function recover(){
 // Never automatically contact the peer after failed interpretation. The user
 // deliberately chooses source-only recovery and grants a fresh one-time consent.
 if(busy||lookupPending||!failedRead||state.hostedAttempt?.status!=='FAILED')return;
 const {id,known}=failedRead;const request=marker(id,known);
 setBusy(true);state.completed=false;receipt=null;state.receipt=null;$('exportReceipt').disabled=true;failedRead=null;$('recoverEvidence').hidden=true;
 state.mode='deterministic-after-hosted-failure';state.fetches=[];
 $('modeBadge').textContent='DETERMINISTIC RECOVERY · HOSTED FAILED';$('modeBadge').classList.remove('real');
 $('receipt-summary').replaceChildren(el('p','notebox','The hosted attempt failed. Awaiting separate consent to read the public source bytes without a model.'));
 try{
  await checkLocalBasis(id,known);
  if(await consent({requestText:'Source-only deterministic recovery: '+request})!=='allow')fail('Recovery declined; no additional peer read.');
  const r=await readPublic(id,known);
  r.mode='deterministic-after-hosted-failure';r.hostedAttempt={status:'FAILED',toolReadObserved:state.hostedAttempt.toolReadObserved,modelSpansCompleted:state.hostedAttempt.modelSpansCompleted,priorFailure:state.hostedAttempt.priorFailure,firstProviderShape:state.hostedAttempt.firstProviderShape,statement:'The recovered source is independent byte verification; hosted agent did not complete. No hosted receipt or success marker.'};
  step('fetch','ok','Independent exact source bytes');step('execution','ok','Source only · prior hosted failed');renderReceipt(r);
  $('state').textContent='Deterministic source recovery complete. The hosted agent failed; this is NOT a hosted or agent-backed receipt. No additional model call.';
 }catch(e){state.recoveryError=String(e);$('state').textContent='Source-only recovery stopped: '+String(e.message).slice(0,200)+' Prior hosted attempt remains FAILED.';step('receipt','blocked','No recovered source receipt');receipt=null;state.receipt=null;$('exportReceipt').disabled=true;}
 finally{state.completed=true;renderTrace();setBusy(false)}
}

try{
 const r=await fetch('./config.json',{cache:'no-store'});if(!r.ok)fail('Config unavailable');config=await r.json();
 if(config.callerOrigin!==location.origin||new URL(config.target).origin!==config.peerOrigin||config.peerOrigin===location.origin||!/^([a-f0-9]{64})$/.test(config.ledger_sha256))fail('Unexpected production origin or identity.');
 $('caller').textContent=config.callerOrigin;$('target').textContent=config.target;$('variant').textContent='INDEPENDENT PUBLISHER · '+config.eventCount+' EVENTS · NO ORGANIZER AFFILIATION';
 for(const e of config.events){const option=el('option','',e.name);option.value=e.id;$('event').append(option)}
 $('byokForm').onsubmit=e=>{e.preventDefault();if(!busy)saveByok()};$('byokClear').onclick=()=>{if(!busy)forgetByok()};$('startBYOK').onclick=runByok;
 $('start').onclick=()=>run('deterministic');$('startAI').onclick=()=>run('hosted');$('recoverEvidence').onclick=recover;for(const name of ['event','known'])$(name).onchange=selectionChanged;
 $('intent').onchange=localFocusChanged;
 $('contestLookup').oninput=renderLookup;
 $('lookupForm').onsubmit=e=>{e.preventDefault();if(!busy&&lastLookup.kind==='unique')chooseMatch(lastLookup.ids[0]);};
 $('clearLookup').onclick=()=>{if(!busy){$('contestLookup').value='';renderLookup();$('contestLookup').focus();}};
 renderLookup();$('exportReceipt').onclick=()=>{if(!receipt)return;const a=el('a');a.href=URL.createObjectURL(new Blob([JSON.stringify(receipt,null,2)],{type:'application/json'}));a.download='contest-compass-public-receipt.json';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1000)};
 try{const h=await fetch('/api/ai/v1/models',{cache:'no-store',credentials:'omit'});const m=await h.json();
 const knownProviders={openai:{model:'gpt-5.4-mini-2026-03-17',route:'openai-api'},cloudflare:{model:'@cf/openai/gpt-oss-20b',route:'cloudflare-workers-ai'}};
 const expected=Object.hasOwn(knownProviders,m.provider)?knownProviders[m.provider]:null;
 hostedConfigured=h.ok&&m.configured===true&&m.protocolModel===config.model&&m.data?.some(v=>v.id===config.model)&&expected?.model===m.providerModel&&expected?.route===m.providerRoute;
 if(hostedConfigured)providerConfig={name:m.provider,model:expected.model,route:expected.route};
 }catch{hostedConfigured=false}
 $('availability').textContent=hostedConfigured?'Configured: '+providerConfig.model+' ('+providerConfig.name+'). No availability asserted until a real reply. Bounded allowance; no automatic provider switch.':'Hosted route disabled or unavailable. Deterministic evidence mode works without any model.';
 setBusy(false);refreshPreview();$('state').textContent='Ready. No peer has been contacted.';
}catch(e){$('state').textContent='Configuration refused: '+e.message;state.error=String(e);state.completed=true}
