/* V0.3 permission-free rule ledger. Imported claims stay local, never execute,
   never promote to verified organizer facts, and never enter any agent prompt. */
const EIDS=["open-web","forge","future","modelscope","twilio-voice-2027","pico-space-2027","cloud9-jetbrains-2027","cosmo-2027","machine-age-2027","developerweek-2027","united-hacks-v8","hackrise-2027","mozilla-speaking-2027","nasa-data-discovery-2027","social-science-predictions-2027","qnx-global-2026"];
export const RULE_IDS=['registration-deadline','submission-deadline','cash-prize','ai-assistance','student-policy','age-policy','team-limit','entry-restrictions','submission-artifacts','presentation'];
const SOURCES={
 'open-web':{'https://cognizant-agenticweb.devpost.com/rules':['official-rules',3],'https://cognizant-agenticweb.devpost.com/':['official-overview',2]},
 'forge':{'https://forgehacks-december-2026.devpost.com/rules':['official-rules',3]},
 'future':{'https://spaces.geekroom.co.in/hackathons/future-agi-hacks':['organizer-event-page',2]},
 'modelscope':{'https://yinchao-ms-aiht2027.ms.show/':['organizer-event-page',2],'https://modelscope.cn/active/AIHT2027':['organizer-landing',1]},

 "twilio-voice-2027": {
  "https://twilio.devpost.com/rules": [
   "official-rules",
   3
  ],
  "https://twilio.devpost.com/": [
   "official-overview",
   2
  ]
 },
 "pico-space-2027": {
  "https://pico-space-program.devpost.com/rules": [
   "official-rules",
   3
  ],
  "https://pico-space-program.devpost.com/": [
   "official-overview",
   2
  ]
 },
 "cloud9-jetbrains-2027": {
  "https://cloud9.devpost.com/rules": [
   "official-rules",
   3
  ],
  "https://cloud9.devpost.com/": [
   "official-overview",
   2
  ]
 },
 "cosmo-2027": {
  "https://cosmohacks.devpost.com/rules": [
   "official-rules",
   3
  ],
  "https://cosmohacks.devpost.com/": [
   "official-overview",
   2
  ]
 },
 "machine-age-2027": {
  "https://machineage.devpost.com/rules": [
   "official-rules",
   3
  ],
  "https://machineage.devpost.com/": [
   "official-overview",
   2
  ],
  "https://machineage.devpost.com/details/dates": [
   "official-overview",
   2
  ]
 },
 "developerweek-2027": {
  "https://developerweek-2027-hackathon.devpost.com/rules": [
   "official-rules",
   3
  ],
  "https://developerweek-2027-hackathon.devpost.com/": [
   "official-overview",
   2
  ],
  "https://www.developerweek.com/hackathon/": [
   "official-overview",
   2
  ],
  "https://docs.google.com/document/d/e/2PACX-1vTczA7eXTZP2fhHCfBAoOO-YGiq5zDNg9XO7OtEp-zm29tjG4beMWKoE9MBq6MkmJkydl3vSehtwofL/pub": [
   "official-rules",
   3
  ]
 },
 "united-hacks-v8": {
  "https://unitedhacksv8.devpost.com/rules": [
   "official-rules",
   3
  ],
  "https://unitedhacksv8.devpost.com/": [
   "official-overview",
   2
  ]
 },
 "hackrise-2027": {
  "https://hackrise-26.devpost.com/rules": [
   "official-rules",
   3
  ],
  "https://hackrise-26.devpost.com/": [
   "official-overview",
   2
  ]
 },
 "mozilla-speaking-2027": {
  "https://competitions.mozilladatacollective.com/competitions/6/speaking-fast-and-slow/page/17/": [
   "official-rules",
   3
  ]
 },
 "nasa-data-discovery-2027": {
  "https://www.drivendata.org/competitions/314/data-to-discovery-propose/": [
   "official-rules",
   3
  ]
 },
 "social-science-predictions-2027": {
  "https://www.drivendata.org/competitions/317/ai-social-science-prediction-league/": [
   "official-rules",
   3
  ]
 },
 "qnx-global-2026": {
  "https://qnx.devpost.com/rules": [
   "official-rules",
   3
  ],
  "https://qnx.devpost.com/": [
   "official-overview",
   2
  ],
  "https://qnx.devpost.com/details/dates": [
   "official-overview",
   2
  ]
 }

};
const own=(o,k)=>Object.hasOwn(o,k), fail=m=>{throw new Error(m)}, plain=o=>o&&typeof o==='object'&&!Array.isArray(o)&&Object.getPrototypeOf(o)===Object.prototype;
const exact=(o,keys)=>{if(!plain(o)||Object.keys(o).length!==keys.length||keys.some(k=>!own(o,k)))fail('Unexpected or missing fields');return o;};
const iso=s=>typeof s==='string'&&/^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\dZ$/.test(s)&&Number.isFinite(Date.parse(s))&&new Date(s).toISOString().replace('.000Z','Z')===s;
const utcNow=()=>new Date().toISOString().replace(/\.\d{3}Z$/,'Z');
const text=(x,max=350)=>typeof x==='string'&&x.trim()===x&&x.length>0&&x.length<=max&&!/[\x00-\x1f\x7f\u2028\u2029\u202a-\u202e\u2066-\u2069<>]/.test(x);
const oneOf=(v,list)=>list.includes(v);
const stable=x=>JSON.stringify(x,(_,v)=>plain(v)?Object.fromEntries(Object.keys(v).sort().map(k=>[k,v[k]])):v);
export const ruleKey=(eventId,ruleId)=>eventId+'/'+ruleId;
export function sourceAuthority(eventId,url){
 const e=SOURCES[eventId];
 if(!e||!own(e,url))fail('Source URL must match this event’s known organizer source exactly');
 const [name,rank]=e[url];return {name,rank};
}
function validateClaim(rule,claim){
 if(rule.endsWith('-deadline')){
  exact(claim,['utc','original']);if(!(claim.utc===null||iso(claim.utc))||!text(claim.original,120))fail('Invalid UTC deadline or label');
 }else if(rule==='cash-prize'){
  exact(claim,['status','amount']);if(!oneOf(claim.status,['announced','unknown'])||!text(claim.amount,150))fail('Invalid cash claim');
 }else if(['ai-assistance','student-policy','age-policy','presentation'].includes(rule)){
  const en={'ai-assistance':['allowed','conditional','unknown'],'student-policy':['required','open','unknown'],'age-policy':['majority','minimum13_guardian','unknown'],'presentation':['human_non_ai','human_final','unknown']}[rule];
  exact(claim,['policy']);if(!oneOf(claim.policy,en))fail('Unknown policy enumeration');
 }else if(rule==='team-limit'){
  exact(claim,['max']);if(!(claim.max===null||Number.isInteger(claim.max)&&claim.max>=1&&claim.max<=100))fail('Invalid team maximum');
 }else if(rule==='entry-restrictions'){
  exact(claim,['note']);if(!text(claim.note,350))fail('Invalid restriction note');
 }else if(rule==='submission-artifacts'){
  exact(claim,['items']);if(!Array.isArray(claim.items)||claim.items.length<1||claim.items.length>10||!claim.items.every(x=>text(x,350)))fail('Invalid checklist items');
 }else fail('Unknown rule ID');
 return claim;
}
function checkedRecord(r,base){
 exact(r,base?['eventId','ruleId','state','claim','paraphrase','sourceUrl','checkedAt']:['eventId','ruleId','claim','paraphrase','sourceUrl','observedAt']);
 if(!EIDS.includes(r.eventId)||!RULE_IDS.includes(r.ruleId))fail('Unknown stable event or rule ID');
 if(base&&!oneOf(r.state,['verified','partial','unknown']))fail('Invalid baseline review state');
 if(!iso(base?r.checkedAt:r.observedAt)||!text(r.paraphrase,520))fail('Invalid source timestamp or plain paraphrase');
 sourceAuthority(r.eventId,r.sourceUrl);validateClaim(r.ruleId,r.claim);return r;
}
// Reject duplicate JSON keys (JSON.parse alone silently accepts them), dangerous
// keys, trailing/overlarge input and excessive nesting. No evaluation or dynamic code.
export function parseStrict(raw,maxBytes=32768){
 if(typeof raw!=='string'||new TextEncoder().encode(raw).length>maxBytes)fail('JSON exceeds size limit');
 let i=0;const ws=()=>{while(/\s/.test(raw[i]||'')&&i<raw.length)i++};
 function string(){let start=i++;while(i<raw.length){let c=raw[i++];if(c==='\\'){i++;continue}if(c==='"')return JSON.parse(raw.slice(start,i));}fail('Unterminated JSON string');}
 function value(depth){if(depth>10)fail('JSON nesting limit');ws();let c=raw[i];
  if(c==='{'){i++;ws();const keys=new Set();if(raw[i]==='}'){i++;return;}for(;;){ws();if(raw[i]!=='"')fail('Expected object key');let k=string();if(keys.has(k)||['__proto__','prototype','constructor'].includes(k))fail('Duplicate or unsafe JSON key: '+k);keys.add(k);ws();if(raw[i++]!==':')fail('Expected colon');value(depth+1);ws();let n=raw[i++];if(n==='}')break;if(n!==',')fail('Expected comma');}return;}
  if(c==='['){i++;ws();if(raw[i]===']'){i++;return;}for(;;){value(depth+1);ws();let n=raw[i++];if(n===']')break;if(n!==',')fail('Expected comma');}return;}
  if(c==='"'){string();return;}
  let m=/^(?:true|false|null|-?(?:0|[1-9]\d*)(?:\.\d+)?(?:[eE][+\-]?\d+)?)/.exec(raw.slice(i));if(!m)fail('Invalid JSON value');i+=m[0].length;
 }
 value(0);ws();if(i!==raw.length)fail('Unexpected trailing JSON');return JSON.parse(raw);
}
function freezeDeep(v){if(v&&typeof v==='object'){Object.values(v).forEach(freezeDeep);Object.freeze(v);}return v;}
export function validateLedger(ledger){
 exact(ledger,['schemaVersion','kind','baselineId','records']);
 if(ledger.schemaVersion!==1||ledger.kind!=='contest-compass-public-evidence'||ledger.baselineId!=='official-2026-12-24-v05'||!Array.isArray(ledger.records)||ledger.records.length!==EIDS.length*RULE_IDS.length)fail('Invalid baseline evidence package');
 const seen=new Set;
 for(const r of ledger.records){checkedRecord(r,true);let k=ruleKey(r.eventId,r.ruleId);if(seen.has(k))fail('Duplicate stable rule');seen.add(k);}
 return freezeDeep(ledger);
}
export async function loadLedger(){
 const r=await fetch(new URL('./rules-ledger.json',import.meta.url),{cache:'no-store'});if(!r.ok)fail('Official evidence ledger unavailable');
 const bytes=new Uint8Array(await r.arrayBuffer());
 if(bytes.length>100000)fail('Evidence response exceeds size limit');
 // Response.text() can silently strip UTF-8 BOM and replace invalid sequences.
 // Contract identity is the actual HTTP body bytes, not decoded/re-encoded text.
 if(bytes.length>=3&&bytes[0]===0xef&&bytes[1]===0xbb&&bytes[2]===0xbf)fail('Evidence ledger must be UTF-8 without BOM');
 let raw;try{raw=new TextDecoder('utf-8',{fatal:true,ignoreBOM:true}).decode(bytes);}catch{fail('Evidence ledger contains invalid UTF-8');}
 const ledger=validateLedger(parseStrict(raw,100000));
 const hash=await crypto.subtle.digest('SHA-256',bytes);
 return Object.freeze({ledger,digest:Array.from(new Uint8Array(hash),x=>x.toString(16).padStart(2,'0')).join('')});
}
export function freshness(stamp,now=Date.now()){
 const t=Date.parse(stamp);if(!Number.isFinite(t)||!Number.isFinite(now))return 'unknown';
 return now<t-60000?'future-dated':now-t>=86400000?'stale':'fresh';
}
export function publicEvidence(bundle,id,now=Date.now()){
 if(!EIDS.includes(id))fail('Unknown contest ID');
 return {schemaVersion:1,kind:'contest-compass-evidence-receipt',scope:'PUBLIC REVIEWED BASELINE ONLY — no visitor imports',publisher:'Contest Compass independent evidence workbench; not an organizer or sponsor',baselineId:bundle.ledger.baselineId,baselineSHA256:bundle.digest,eventId:id,evaluatedAt:new Date(now).toISOString(),rules:bundle.ledger.records.filter(r=>r.eventId===id).map(r=>({...r,authority:sourceAuthority(id,r.sourceUrl),freshness:freshness(r.checkedAt,now)}))};
}
export function parseUpdate(raw,now=Date.now()){
 const p=parseStrict(raw);
 exact(p,['schemaVersion','kind','updates']);
 if(p.schemaVersion!==1||p.kind!=='contest-compass-rule-update'||!Array.isArray(p.updates)||p.updates.length<1||p.updates.length>16)fail('Unsupported rule update format or count');
 const seen=new Set;
 for(const r of p.updates){checkedRecord(r,false);const k=ruleKey(r.eventId,r.ruleId);if(seen.has(k))fail('Duplicate update for stable rule');seen.add(k);
  if(Date.parse(r.observedAt)>now+60000)fail('Update observation is future-dated');
 }
 return freezeDeep(p);
}
export function replayFixture(now=Date.now()){
 // This is intentionally synthetic, never an organizer claim. The local app
 // alone assigns this mode; externally supplied JSON cannot assign it.
 return JSON.stringify({schemaVersion:1,kind:'contest-compass-rule-update',updates:[
  {eventId:'open-web',ruleId:'submission-deadline',sourceUrl:'https://cognizant-agenticweb.devpost.com/',observedAt:new Date(now).toISOString().replace(/\.\d{3}Z$/,'Z'),claim:{utc:'2027-01-11T15:00:00Z',original:'Hypothetical one-hour earlier cutoff'},paraphrase:'REPLAY FIXTURE ONLY: simulate an overview reporting a cutoff one hour earlier than the original rules. Not an actual organizer change.'}
 ]},null,2);
}
export function compareUpdates(bundle,parsed,active=new Map(),mode='user-import',now=Date.now()){
 if(!['user-import','synthetic-replay'].includes(mode))fail('Invalid local review mode');
 const base=new Map(bundle.ledger.records.map(r=>[ruleKey(r.eventId,r.ruleId),r]));
 const changes=parsed.updates.map(u=>{
  const k=ruleKey(u.eventId,u.ruleId),before=base.get(k);if(!before)fail('Missing baseline');
  const a=sourceAuthority(u.eventId,before.sourceUrl),b=sourceAuthority(u.eventId,u.sourceUrl);
  const same=stable(before.claim)===stable(u.claim);
  return {key:k,eventId:u.eventId,ruleId:u.ruleId,before,previous:active.get(k)?.proposed||null,proposed:u,baselineAuthority:a,proposalAuthority:b,
   disposition:same?'same-claim-unverified':'conflict-unverified',authorityRelation:b.rank===a.rank?'equal-authority':b.rank<a.rank?'lower-authority':'higher-authority',deadlineChanged:u.ruleId.endsWith('-deadline')&&before.claim.utc!==u.claim.utc,
   proposalFreshness:freshness(u.observedAt,now),olderThanBaseline:Date.parse(u.observedAt)<Date.parse(before.checkedAt),mode};
 });
 return freezeDeep({schemaVersion:1,kind:'contest-compass-diff-preview',mode,baselineId:bundle.ledger.baselineId,baselineSHA256:bundle.digest,comparedAt:new Date(now).toISOString(),affectedEventIds:[...new Set(changes.map(c=>c.eventId))].sort(),changes,warning:'Unverified local assertion only. Source hierarchy is advisory; original official baseline never overwritten. Any conflict blocks confident advice.'});
}
export function reviewDiff(preview,now=Date.now(),seq=1){
 if(!preview||preview.kind!=='contest-compass-diff-preview')fail('No preview reviewed');
 return freezeDeep({...preview,kind:'contest-compass-diff-receipt',reviewedAt:new Date(now).toISOString(),sequence:seq,review:'LOCAL HUMAN ACKNOWLEDGMENT — NOT ORGANIZER VERIFICATION',effects:'Local review overlay only; no network, source mutation, sign-up or submission. Event draft must be refreshed.'});
}
export function affectedChanges(active,id){return [...active.values()].filter(c=>c.eventId===id);}
export function overlayAssessment(a,active){
 const changes=affectedChanges(active,a.id);if(!changes.length)return a;
 const holds=[...a.holds,'Local evidence proposal needs source verification ('+changes.length+' rule(s)); baseline retained.'];
 for(const c of changes)if(c.deadlineChanged)holds.push('Potential deadline conflict: candidate UTC '+(c.proposed.claim.utc??'unknown')+'; not organizer-verified.');
 return {...a,holds,status:a.status==='BLOCKED'?'BLOCKED':'REVIEW'};
}
export function attachEvidenceDraft(d,bundle,active,version,now=Date.now()){
 const records=publicEvidence(bundle,d.event_id,now),changes=affectedChanges(active,d.event_id);
 const stale=records.rules.filter(r=>r.freshness!=='fresh').map(r=>r.ruleId+':'+r.freshness);
 d={...d,evidence_revision:{baselineId:records.baselineId,baselineSHA256:records.baselineSHA256,eventRevision:version,ruleStates:records.rules.map(r=>[r.ruleId,r.state,r.checkedAt,r.freshness]),proposalKeys:changes.map(c=>[c.key,c.disposition,c.mode,c.proposed.observedAt,freshness(c.proposed.observedAt,now)])},
  evidence_records:records.rules,local_review_overlay:changes.map(c=>({...c,trust:'UNVERIFIED LOCAL ONLY',currentProposalFreshness:freshness(c.proposed.observedAt,now)}))};
 if(stale.length)d.open_checks=[...d.open_checks,'Per-rule evidence review needed: '+stale.join('; ')];
 if(changes.length)d.open_checks=[...d.open_checks,'Local rule review is unverified. Original facts are unchanged. Verify conflicts with organizer before acting.',...changes.filter(c=>c.deadlineChanged).map(c=>'Potential changed deadline '+(c.proposed.claim.utc??'unknown')+' (not verified).')];
 if((stale.length||changes.length)&&d.advisory_status!=='BLOCKED')d.advisory_status='REVIEW';
 return d;
}

export function versionQuery(bundle,knownDigest){
 if(knownDigest===undefined)return {state:'CURRENT_VERSION',currentSHA256:bundle.digest};
 if(typeof knownDigest!=='string'||!/^[0-9a-f]{64}$/.test(knownDigest))fail('Expected a lowercase 64-hex SHA-256 digest');
 return {state:knownDigest===bundle.digest?'MATCH':'UNKNOWN_PRIOR_VERSION',currentSHA256:bundle.digest,callerDigest:knownDigest,note:knownDigest===bundle.digest?'Exact published evidence bytes match.':'Current file differs from this caller-supplied hash; this alone does not establish any organizer rule change. Compare stable eventId/ruleId claims between independently verified receipts.'};
}
export function evidenceIndex(bundle,knownDigest,now=Date.now()){
 return {schemaVersion:1,kind:'contest-compass-evidence-index',publisher:'Independent evidence workbench, not affiliated with organizers',baselineId:bundle.ledger.baselineId,baselineSHA256:bundle.digest,contract:'./evidence-contract.json',ruleFile:'./rules-ledger.json',version:versionQuery(bundle,knownDigest),events:EIDS.map(id=>({eventId:id,rules:publicEvidence(bundle,id,now).rules.map(r=>({ruleId:r.ruleId,state:r.state,checkedAt:r.checkedAt,sourceUrl:r.sourceUrl,freshness:r.freshness}))})),scope:'Public baseline only. No local visitor imports, user profile, or private data.'};
}

// A local comparison is a reviewed moment, not an indefinitely valid ticket.
export function previewFreshAt(preview,now=Date.now()){
 return !!preview&&preview.changes.every(c=>c.proposalFreshness===freshness(c.proposed.observedAt,now));
}
