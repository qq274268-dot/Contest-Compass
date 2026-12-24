import {clockDiverged} from './logic.js';
import {publicEvidence,parseUpdate,replayFixture,compareUpdates,reviewDiff,ruleKey,affectedChanges,overlayAssessment,attachEvidenceDraft,freshness,previewFreshAt} from './evidence.js';
const q=id=>document.getElementById(id);
const el=(tag,cls,txt)=>{let x=document.createElement(tag);if(cls)x.className=cls;if(txt!==undefined)x.textContent=txt;return x};
const link=(href)=>{let a=el('a','',href);a.href=href;a.target='_blank';a.rel='noopener noreferrer';return a};
const save=(obj,file)=>{const url=URL.createObjectURL(new Blob([JSON.stringify(obj,null,2)],{type:'application/json'}));const a=document.createElement('a');a.href=url;a.download=file;a.click();setTimeout(()=>URL.revokeObjectURL(url),1000)};
const textClaim=c=>typeof c.utc!=='undefined'?(c.utc??'Unknown exact UTC'):c.amount??c.policy??(Object.hasOwn(c,'max')?(c.max??'Unknown'):'note' in c?c.note:c.items?.join(' · ')??'Unspecified');
export function createLedgerUI({bundle,selected,onChanged}){
 const active=new Map,versions=new Map,history=[];
 let preview=null,previewClock=null,loadSerial=0;
 const note=(message,error=false)=>{q('ledgerNotice').textContent=message;q('ledgerNotice').classList.toggle('error',error)};
 const version=id=>versions.get(id)||0;
 function render(){
  const id=selected();
  q('ruleRecords').replaceChildren();q('ledgerMetrics').replaceChildren();
  if(!id){q('ruleRecords').append(el('p','','Choose a contest'));q('exportRuleReceipt').disabled=true;return}
  const r=publicEvidence(bundle,id);const changed=affectedChanges(active,id);
  for(const [label,value] of [['Stable rule IDs',r.rules.length],['Local proposals / conflicts',changed.length],['Baseline SHA-256',bundle.digest.slice(0,12)+'…']]){
   let m=el('div','ledger-metric',label);m.append(el('strong','',value));q('ledgerMetrics').append(m)
  }
  for(const rule of r.rules){
   let card=el('article','rule-card');card.dataset.rule=rule.ruleId;card.append(el('h4','',rule.ruleId),el('span','tag '+(rule.state==='verified'&&rule.freshness==='fresh'?'CONDITIONAL':'REVIEW'),rule.state.toUpperCase()+' · '+rule.freshness.toUpperCase()),el('p','',rule.paraphrase),el('small','','Checked '+rule.checkedAt+' · '+rule.authority.name+' / rank '+rule.authority.rank),link(rule.sourceUrl));
   const proposal=active.get(ruleKey(id,rule.ruleId));if(proposal)card.append(el('p','flag','LOCAL UNVERIFIED OVERLAY · '+proposal.disposition+' · '+freshness(proposal.proposed.observedAt).toUpperCase()+' · '+(proposal.mode==='synthetic-replay'?'SYNTHETIC REPLAY':'USER IMPORT')),el('p','',textClaim(proposal.proposed.claim)));
   q('ruleRecords').append(card);
  }
  q('exportRuleReceipt').disabled=false;q('discardOverlay').disabled=active.size===0;q('exportDiffReceipt').disabled=history.length===0;
  q('reviewHistory').replaceChildren();
  for(const rec of history.slice().reverse()){
   q('reviewHistory').append(el('div','receipt-history','#'+rec.sequence+' · '+rec.mode.toUpperCase()+' · '+rec.reviewedAt+' · '+rec.affectedEventIds.join(', ')+' · '+rec.changes.length+' local reviewed assertion(s); original baseline unchanged.'));
  }
 }
 function clearPreview(message='Published baseline ready.'){
  preview=null;previewClock=null;q('diffPreview').replaceChildren();q('diffReview').hidden=true;q('ackDiff').checked=false;q('applyDiff').disabled=true;
  note(message);
 }
 function present(raw,mode){
  try{
   const parsed=parseUpdate(raw);preview=compareUpdates(bundle,parsed,active,mode);previewClock={wall:Date.now(),mono:performance.now()};q('diffPreview').replaceChildren(el('h3','',mode==='synthetic-replay'?'SYNTHETIC REPLAY — NOT AN ACTUAL RULE CHANGE':'LOCAL IMPORT — ASSERTIONS NOT VERIFIED'));
   for(const c of preview.changes){
    let row=el('article','diff-row');row.dataset.diff=c.key;let head=el('header','');head.append(el('h4','',c.key),el('span','tag REVIEW',(c.deadlineChanged?'DEADLINE CHANGED · ':'')+c.disposition.toUpperCase()));
    let pair=el('div','diff-pair');for(const [label,record,auth,cls] of [['BEFORE / PUBLISHED BASELINE · '+c.before.state.toUpperCase(),c.before,c.baselineAuthority,''],['AFTER / LOCAL UNVERIFIED PROPOSAL',c.proposed,c.proposalAuthority,' proposed']]){
     let side=el('div','diff-side'+cls);side.append(el('b','',label),el('p','',textClaim(record.claim)),el('p','',record.paraphrase),el('small','',(record.checkedAt??record.observedAt)+' · '+auth.name+' / rank '+auth.rank),link(record.sourceUrl),el('pre','',JSON.stringify(record.claim,null,2)));pair.append(side)
    }
    row.append(head,pair,el('p','',c.authorityRelation+' · source timing '+c.proposalFreshness+(c.olderThanBaseline?' · older than baseline':'')+' · original baseline remains authoritative for screening.'));if(c.previous)row.append(el('p','', 'Previous local proposal: '+textClaim(c.previous.claim)));q('diffPreview').append(row)
   }
   q('diffReview').hidden=false;q('ackDiff').checked=false;q('applyDiff').disabled=true;
   note('Preview only. No rule or draft has changed. Acknowledge to create a local review receipt.');
  }catch(e){clearPreview();note('Import refused: '+e.message,true);}
 }
 q('runReplay').addEventListener('click',()=>{loadSerial++;q('updateFile').value='';present(replayFixture(),'synthetic-replay')});
 q('updateFile').addEventListener('change',async()=>{
  const f=q('updateFile').files[0],seq=++loadSerial;if(!f)return;
  clearPreview('Reading local update; not applied.');
  if(f.size>32768){note('Import refused: file exceeds 32 KB',true);return;}
  try{const raw=await f.text();if(seq!==loadSerial)return;present(raw,'user-import')}catch(e){if(seq===loadSerial){clearPreview();note('Import refused: '+e.message,true);}}
 });
 q('ackDiff').addEventListener('change',()=>q('applyDiff').disabled=!q('ackDiff').checked||!preview);
 q('cancelDiff').addEventListener('click',()=>{++loadSerial;q('updateFile').value='';clearPreview('Preview discarded; no rule or draft changed.')});
 q('applyDiff').addEventListener('click',()=>{
  if(!preview||!q('ackDiff').checked)return;
  // Human acknowledgment is local only; preview must still refer to this bundle.
  if(preview.baselineSHA256!==bundle.digest||!previewClock||clockDiverged(previewClock.wall,previewClock.mono,Date.now(),performance.now())||!previewFreshAt(preview)){clearPreview('Preview expired: source age or clock changed. Load a fresh comparison; no local rule changed.');return;}
  if(history.length>=20){note('Local receipt limit reached. Export evidence and reload a fresh tab.',true);return;}
  const rec=reviewDiff(preview,Date.now(),history.length+1);history.push(rec);
  for(const c of rec.changes)active.set(c.key,c);
  for(const id of rec.affectedEventIds)versions.set(id,version(id)+1);
  clearPreview('Reviewed locally: '+rec.affectedEventIds.join(', ')+'; unverified proposals only. Affected draft approvals invalidated.');q('updateFile').value='';onChanged(rec.affectedEventIds);render();
 });
 q('discardOverlay').addEventListener('click',()=>{
  const ids=[...new Set([...active.values()].map(c=>c.eventId))];if(!ids.length)return;
  active.clear();for(const id of ids)versions.set(id,version(id)+1);
  clearPreview('Local review overlay cleared. Prior review receipts remain in history; original official baseline unchanged.');onChanged(ids);render();
 });
 q('exportRuleReceipt').addEventListener('click',()=>{const id=selected();if(id)save(publicEvidence(bundle,id),'contest-compass-evidence-'+id+'.json')});
 q('exportDiffReceipt').addEventListener('click',()=>{if(history.length)save(history.at(-1),'contest-compass-local-diff-'+history.at(-1).sequence+'.json')});
 note('Published evidence ready. Import or replay only for a local preview; nothing changes until acknowledged.');
 return {render,assessment:a=>overlayAssessment(a,active),draft:(d,now)=>attachEvidenceDraft(d,bundle,active,version(d.event_id),now),activeCount:id=>affectedChanges(active,id).length};
}
