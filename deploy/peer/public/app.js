import {loadLedger} from './evidence.js';
import {createLedgerUI} from './ledger-ui.js';
import {loadCatalog,defaultProfile,screenCatalog,draftChecklist,validateProfile,draftSafetyKey,clockDiverged} from './logic.js';
const q=id=>document.getElementById(id);
const state={catalog:null,profile:defaultProfile(),selected:null,draft:null,draftClock:null,pendingExport:null,valid:true,ledgerUI:null};
const el=(tag,cls,txt)=>{const x=document.createElement(tag);if(cls)x.className=cls;if(txt!==undefined)x.textContent=txt;return x};
function source(url,label){const a=el('a','',label);a.href=url;a.target='_blank';a.rel='noopener noreferrer';return a}
function profileFromUI(){return validateProfile({student:q('student').value,age:q('age').value,region:q('region').value,human:q('human').value,team:Number(q('team').value),wantsCash:q('wantsCash').checked,aiCoding:q('aiCoding').checked})}
const defaultDraftMessage='Choose Prepare checklist for a fresh local draft.';
function clearDraft(message=defaultDraftMessage){
 state.draft=null;state.draftClock=null;state.pendingExport=null;
 const dlg=q('exportDialog');if(dlg.open)dlg.close();
 q('exportSummary').textContent='';q('exportJson').textContent='';
 q('draft-view').replaceChildren(el('p',message===defaultDraftMessage?'':'flag',message));q('draft-controls').hidden=true;
}
function currentDraft(now=Date.now()){const raw=draftChecklist(state.catalog,state.selected,state.profile,new Date(now).toISOString());return state.ledgerUI.draft(raw,now);}
function materialFresh(now=Date.now(),mono=performance.now()){
 if(!state.draft||!state.draftClock||!state.valid||!state.catalog||state.selected!==state.draft.event_id)return false;
 if(clockDiverged(state.draftClock.wall,state.draftClock.mono,now,mono))return false;
 try{return draftSafetyKey(state.draft)===draftSafetyKey(currentDraft(now));}catch{return false;}
}
function verifyDraft(){
 if(!state.draft)return false;
 if(materialFresh())return true;
 clearDraft('Review expired: deadline, evidence freshness, clock or screening input changed. Prepare a fresh checklist and review again; no file was downloaded.');
 render();if(!q('preview').disabled)q('preview').focus({preventScroll:true});
 return false;
}
function guardIfPending(){if(state.draft)verifyDraft();}

function pick(id){state.selected=id;clearDraft();render()}
function render(){
 if(!state.catalog)return;
 const all=screenCatalog(state.catalog,state.profile).map(r=>({...r,assessment:state.ledgerUI.assessment(r.assessment)}));
 q('count').textContent=all.length;
 q('clock').textContent='Evidence checked '+state.catalog.verifiedAt.replace('T',' ').replace('Z',' UTC')+' · deadlines use device clock; stale evidence flagged after 24h';
 let f=q('filter').value,rows=all.filter(({event:e,assessment:a})=>f==='all'||f==='cash'&&e.cash.status==='confirmed'||f==='ai'&&e.aiPolicy==='allowed'||f==='review'&&a.status==='REVIEW'||f==='blocked'&&a.status==='BLOCKED');
 if(!rows.some(r=>r.event.id===state.selected)){state.selected=rows[0]?.event.id??null;if(state.draft)clearDraft();}
 q('cards').replaceChildren();
 if(!rows.length)q('cards').append(el('p','','No matching event. Change the filter to continue.'));
 for(const {event:e,assessment:a} of rows){
  let b=el('button','event'+(e.id===state.selected?' selected':''));b.type='button';b.dataset.event=e.id;b.setAttribute('aria-pressed',String(e.id===state.selected));
  let top=el('div','topline');top.append(el('strong','',e.name),el('span','tag '+a.status,a.status));b.append(top,el('small','',e.topic));
  let foot=el('div','footline');foot.append(el('span','chip',e.cash.status==='confirmed'?'Cash announced':'Cash unverified'),el('span','chip',e.aiPolicy==='allowed'?'AI coding allowed':'AI policy review'),el('span','chip',(a.dates.find(d=>d.status==='open')?.beijing??'Deadline check')+' · Beijing'));
  if(state.ledgerUI.activeCount(e.id))foot.append(el('span','chip','Local unverified proposal'));
  b.append(foot);b.addEventListener('click',()=>pick(e.id));q('cards').append(b);
 }
 const r=rows.find(x=>x.event.id===state.selected);
 q('detail').replaceChildren();q('preview').disabled=!r||!state.valid;
 if(!r){q('detail').append(el('p','','Select a matching event'));state.ledgerUI.render();return;}
 const {event:e,assessment:a}=r;
 q('detail').append(el('h3','',e.name),el('p','',e.fit),el('span','tag '+a.status,a.status+' · new entrant only'));
 for(const d of a.dates){let box=el('div','data-row');box.append(el('b','',d.kind.toUpperCase()+' · '+d.status.toUpperCase()),el('div','',d.original),el('small','',d.utc?d.utc+' · Beijing '+d.beijing:'No exact timestamp'));q('detail').append(box)}
 for(const [title,val] of [['Cash',e.cash.amount],['Eligibility',e.eligibility.note],['AI policy',e.aiNote]]){let box=el('div','data-row');box.append(el('b','',title),el('div','',val));q('detail').append(box)}
 let list=el('ul','list');for(const [kind,arr] of [['block',a.blocks],['hold',a.holds],['note',a.notes]])for(const t of arr)list.append(el('li',kind,t));q('detail').append(list);
 let links=el('div','sourcebar');links.append(source(e.source,'Official rules ↗'));if(e.overview&&e.overview!==e.source)links.append(source(e.overview,'Official overview ↗'));if(e.cash.source!==e.source&&e.cash.source!==e.overview)links.append(source(e.cash.source,'Prize source ↗'));q('detail').append(links);state.ledgerUI.render()
}
function draft(){
 if(!state.catalog||!state.selected||!state.valid)return;
 clearDraft();const wall=Date.now(),mono=performance.now();
 state.draft=currentDraft(wall);state.draftClock={wall,mono};
 const d=state.draft;const view=q('draft-view');view.replaceChildren(el('div','flag',d.artifact+' · '+d.advisory_status+' · EVIDENCE '+d.evidence_freshness.toUpperCase()),el('h3','',d.event),el('p','','Frozen evidence '+d.snapshot_verified_at+' · Draft generated '+d.generated_at+'. Recheck before submitting.'));
 let list=el('ul','');for(const t of d.required_actions)list.append(el('li','',t.task));view.append(list);
 if(d.hard_blocks.length||d.open_checks.length){view.append(el('p','','Unresolved or blocking checks:'));let u=el('ul','');for(const t of [...d.hard_blocks,...d.open_checks])u.append(el('li','',t));view.append(u)}
 q('draft-controls').hidden=false;
}
document.getElementById('profile').addEventListener('input',()=>{try{state.profile=profileFromUI();state.valid=true;q('profileError').textContent='';clearDraft();render()}catch(e){state.valid=false;clearDraft();q('preview').disabled=true;q('profileError').textContent=e.message}});
q('clearProfile').addEventListener('click',()=>{q('profile').reset();state.profile=defaultProfile();state.valid=true;q('profileError').textContent='';clearDraft();render()});
q('filter').addEventListener('change',()=>{clearDraft();render()});q('preview').addEventListener('click',draft);
q('download').addEventListener('click',()=>{
 if(!verifyDraft())return;
 // One pending approval ticket; its bytes cannot change without another review.
 state.pendingExport={draft:state.draft,key:draftSafetyKey(state.draft),bytes:JSON.stringify(state.draft,null,2)};
 q('exportSummary').textContent='Contest: '+state.draft.event+' · '+state.draft.advisory_status+' · Evidence '+state.draft.evidence_freshness+'. You are saving a draft, never submitting it. Approval expires if the clock or material checks change.';
 q('exportJson').textContent=state.pendingExport.bytes;q('exportDialog').querySelector('details').open=true;q('exportDialog').showModal();q('cancelExport').focus();
});
q('cancelExport').addEventListener('click',()=>{state.pendingExport=null;q('exportDialog').close();});
q('exportDialog').addEventListener('close',()=>{if(!q('exportDialog').open)state.pendingExport=null;});
q('confirmExport').addEventListener('click',()=>{
 if(!state.draft||!q('exportDialog').open||!state.pendingExport)return;
 // Revalidate synchronously at the final click, even if timers were suspended
 // or the system clock just crossed an evidence/deadline boundary.
 if(!verifyDraft())return;
 const ticket=state.pendingExport;
 if(!ticket||ticket.draft!==state.draft||ticket.key!==draftSafetyKey(state.draft)||ticket.bytes!==JSON.stringify(state.draft,null,2)||q('exportJson').textContent!==ticket.bytes){
  clearDraft('Approval expired: review the current draft again; no file was downloaded.');render();return;
 }
 state.pendingExport=null;
 const url=URL.createObjectURL(new Blob([ticket.bytes],{type:'application/json'}));let a=document.createElement('a');a.href=url;a.download='contest-compass-'+state.draft.event_id+'-draft.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);q('exportDialog').close();
});
setInterval(guardIfPending,1000);window.addEventListener('focus',guardIfPending);document.addEventListener('visibilitychange',()=>{if(!document.hidden)guardIfPending()});
Promise.all([loadCatalog(),loadLedger()]).then(([c,bundle])=>{
 state.catalog=c;
 state.ledgerUI=createLedgerUI({bundle,selected:()=>state.selected,onChanged:ids=>{
  if(state.draft&&ids.includes(state.draft.event_id))clearDraft('Review expired: local rule-evidence version changed. Prepare a fresh checklist and review again; no file downloaded.');
  render();
 }});
 render();setInterval(()=>{guardIfPending();render();},60000);
}).catch(e=>{q('cards').textContent='Failed closed: '+e.message;q('clock').textContent='Catalog/evidence unavailable';q('ledgerNotice').textContent='Evidence unavailable; no draft permitted.';q('preview').disabled=true;});
