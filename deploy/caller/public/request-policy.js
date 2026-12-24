// Publisher-owned public request policy, not official organizer evidence.
const POLICY={"schemaVersion":1,"kind":"contest-compass-local-request-policy","scope":"LOCAL REQUEST BASIS ONLY — not organizer evidence or eligibility","knownVersions":["84e00469635aaa95c89812bc068fe6b4948fc6c255f5529992993c67affec29e","f7301ce73d5b286d4e125f754c3be46b380533a4109f9b8ee0005ab6ab4c5116"],"currentLedgerSHA256":"84e00469635aaa95c89812bc068fe6b4948fc6c255f5529992993c67affec29e","expectedPeerArtifacts":{"manifest":"849eb408a2a5698b2c3272222ce4b9a7913b2eea3705b1b05085c5453c702e9b","network":"96c47a73b9852701e153b511ae4be0379a50b71cfc303fe2f8a86340f015b163","contract":"e72dd5ebdf7b7fec6d958d4fcaf8b7e9c52b3c170c5aa21e5b21bf0fd2b762c2","ledger":"84e00469635aaa95c89812bc068fe6b4948fc6c255f5529992993c67affec29e"},"events":[{"id":"open-web","name":"Open Agentic Web Challenge"},{"id":"forge","name":"ForgeHacks December 2026"},{"id":"future","name":"Future AGI Hacks"},{"id":"modelscope","name":"魔搭 AI 公开赛 2027"},{"id":"twilio-voice-2027","name":"Twilio Voice AI Hackathon"},{"id":"pico-space-2027","name":"PICO Space Program"},{"id":"cloud9-jetbrains-2027","name":"Cloud9 x JetBrains: Sky's The Limit"},{"id":"cosmo-2027","name":"Cosmo Hacks 2026"},{"id":"machine-age-2027","name":"MACHINE AGE"},{"id":"developerweek-2027","name":"DeveloperWeek 2027 Hackathon"},{"id":"united-hacks-v8","name":"United Hacks V8"},{"id":"hackrise-2027","name":"HACKRISE '26"},{"id":"mozilla-speaking-2027","name":"Speaking Fast and Slow"},{"id":"nasa-data-discovery-2027","name":"NASA Data to Discovery"},{"id":"social-science-predictions-2027","name":"AI & Social Science Prediction League"},{"id":"qnx-global-2026","name":"QNX Global Hackathon"}],"rulesPerEvent":10,"policy":"Only known public event and digest; explicit peer consent; no registrations, payments, writes or private information.","expectedPeerOrigin":"https://contest-compass-evidence.qq274268.workers.dev","expectedTarget":"https://contest-compass-evidence.qq274268.workers.dev/contest_compass"};
export const POLICY_SHA256="a7b783b9491f12b97937e9ce56cc12e731bada7c3b64b19650180536d6b7df3a";
export const ACTION_NAME='inspect_public_request';
export const TOOL_NAME='website_inspect_public_request';
const e=new TextEncoder();
const exact=(v,k)=>v&&typeof v==='object'&&!Array.isArray(v)&&Object.keys(v).length===k.length&&k.every(x=>Object.hasOwn(v,x));
export const stable=v=>JSON.stringify(v,(_,x)=>x&&typeof x==='object'&&!Array.isArray(x)?Object.fromEntries(Object.keys(x).sort().map(k=>[k,x[k]])):x);
export function expectedRequestBasis(args){
 if(!exact(args,['id','knownDigest'])||!POLICY.knownVersions.includes(args.knownDigest))throw Error('Unknown public request version.');
 const event=POLICY.events.find(x=>x.id===args.id);if(!event)throw Error('Unknown public event.');
 return {kind:'contest-compass-local-request-basis',schemaVersion:1,scope:POLICY.scope,eventId:event.id,eventName:event.name,knownDigest:args.knownDigest,currentLedgerSHA256:POLICY.currentLedgerSHA256,version:args.knownDigest===POLICY.currentLedgerSHA256?'MATCH':'UNKNOWN_PRIOR_VERSION',policySHA256:POLICY_SHA256,expectedPeerArtifacts:{...POLICY.expectedPeerArtifacts},expectedPeerOrigin:POLICY.expectedPeerOrigin,expectedTarget:POLICY.expectedTarget,rulesPerEvent:POLICY.rulesPerEvent,peerConsentRequired:true};
}
export const basisInput={type:'object',properties:{id:{type:'string',enum:POLICY.events.map(e=>e.id)},knownDigest:{type:'string',enum:[...POLICY.knownVersions]}},required:['id','knownDigest'],additionalProperties:false};
export async function inspectPublicRequest(args){
 const result=expectedRequestBasis(args),url=new URL('./request-policy.json',import.meta.url);
 if(typeof location!=='undefined'&&url.origin!==location.origin)throw Error('Request policy must belong to this origin.');
 const r=await fetch(url,{cache:'no-store',credentials:'omit',redirect:'error',referrerPolicy:'no-referrer'});
 if(!r.ok||!r.body)throw Error('Local request policy unavailable.');
 const reader=r.body.getReader(),chunks=[];let n=0;
 try{for(;;){const {done,value}=await reader.read();if(done)break;n+=value.length;if(n>16384){await reader.cancel();throw Error('Local request policy too large.');}chunks.push(value)}}finally{reader.releaseLock()}
 const raw=new Uint8Array(n);let i=0;for(const c of chunks){raw.set(c,i);i+=c.length}
 if(n>=3&&raw[0]===239&&raw[1]===187&&raw[2]===191)throw Error('Local request policy BOM refused.');
 const digest=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',raw)),x=>x.toString(16).padStart(2,'0')).join('');
 if(digest!==POLICY_SHA256)throw Error('Local request policy byte mismatch.');
 const parsed=JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(raw));
 if(stable(parsed)!==stable(POLICY))throw Error('Local request policy content mismatch.');
 return result;
}
export function registerActions(actions){
 actions.register({name:ACTION_NAME,description:'Verify exact local public request-policy bytes for an allowlisted event and caller-known ledger version; report the expected peer artifact digests and version scope before any peer contact. This is local publisher policy, not organizer evidence.',effect:'read',availability:'local-only',inputSchema:basisInput,execute:inspectPublicRequest});
}
