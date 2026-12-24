import {loadLedger,publicEvidence,evidenceIndex,versionQuery,attachEvidenceDraft} from './evidence.js';
import {loadCatalog,defaultProfile,screenCatalog,draftChecklist} from './logic.js';
// These five tools are side-effect free and do not access the visitor form or browser storage.
const ids=["open-web","forge","future","modelscope","twilio-voice-2027","pico-space-2027","cloud9-jetbrains-2027","cosmo-2027","machine-age-2027","developerweek-2027","united-hacks-v8","hackrise-2027","mozilla-speaking-2027","nasa-data-discovery-2027","social-science-predictions-2027","qnx-global-2026"];
const enumTri={type:'string',enum:['yes','no','unknown']};
const profileSchema={type:'object',additionalProperties:false,properties:{student:enumTri,age:enumTri,region:enumTri,human:enumTri,team:{type:'integer',minimum:1,maximum:20},wantsCash:{type:'boolean'},aiCoding:{type:'boolean'}}};
const knownDigest={type:'string',minLength:64,maxLength:64,description:'Caller’s previously observed lowercase 64-hex SHA-256 of the exact published rule ledger bytes.'};
const evidenceInput={type:'object',additionalProperties:false,required:['id'],properties:{id:{type:'string',enum:ids},knownDigest}};
const versionInput={type:'object',additionalProperties:false,properties:{knownDigest}};
const input={type:'object',additionalProperties:false,required:['id'],properties:{id:{type:'string',enum:ids},profile:profileSchema}};
export function definitions(scope='local-only'){
 const shared=scope==='bridge'?{availability:'bridge',callerOrigins:['*']}:{};
 return [
 {name:'list_contests',description:'Read the hand-verified catalog of public contests, source URLs, cash and UTC deadlines. No writes or visitor form access.',effect:'read',...shared,inputSchema:{type:'object',properties:{},additionalProperties:false},execute:async()=>{const p=await loadCatalog();return {verifiedAt:p.verifiedAt,events:screenCatalog(p).map(({event:e,assessment:a})=>({id:e.id,name:e.name,topic:e.topic,source:e.source,cash:e.cash,aiPolicy:e.aiPolicy,deadlines:a.dates,advisory:a.status}))}}},
 {name:'inspect_contest',description:'Read selected contest and deterministic advisory check for a new entrant. Call with exact ID and optional categorical assumptions that the visitor explicitly gives. Never use identity or private data.',effect:'read',...shared,inputSchema:input,execute:async({id,profile})=>{const p=await loadCatalog();const row=screenCatalog(p,{...defaultProfile(),...profile}).find(r=>r.event.id===id);return row?{...row,publicEvidence:publicEvidence(await loadLedger(),id)}:{ok:false,reason:'Unknown contest'}}},
 {name:'preview_checklist',description:'Return local draft checklist text and sources for a known contest; cannot create a download, register, submit, contact anyone, or upload anything. Optional categorical assumptions only.',effect:'read',...shared,inputSchema:input,execute:async({id,profile})=>attachEvidenceDraft(draftChecklist(await loadCatalog(),id,{...defaultProfile(),...profile}),await loadLedger(),new Map(),0)},
 {name:'get_evidence_index',description:'Read the current public evidence schema/index, exact ledger digest, stable event and rule IDs, per-rule source and check time. An optional caller digest is compared without asserting a semantic organizer rule change. No visitor imports or profiles.',effect:'read',...shared,inputSchema:versionInput,execute:async({knownDigest})=>evidenceIndex(await loadLedger(),knownDigest)},
 {name:'read_rule_evidence',description:'Read exact public reviewed source evidence for a contest by known stable ID, including source authority, per-rule check time, typed claim, freshness and digest comparison. Not a claim of organizer affiliation, live availability or user-local changes. Never mutates data.',effect:'read',...shared,inputSchema:evidenceInput,execute:async({id,knownDigest})=>{const b=await loadLedger();return {...publicEvidence(b,id),version:versionQuery(b,knownDigest),contract:'./evidence-contract.json'};}}
 ];
}
export function registerActions(actions){for(const def of definitions())actions.register(def)}
