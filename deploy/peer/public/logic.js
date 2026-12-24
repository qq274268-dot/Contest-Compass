/* Original deterministic evidence triage. No network requests except same-origin data. */
export const CN='Asia/Shanghai';
export const CATALOG_URL=new URL('./catalog.json',import.meta.url);
const IDS=["open-web","forge","future","modelscope","twilio-voice-2027","pico-space-2027","cloud9-jetbrains-2027","cosmo-2027","machine-age-2027","developerweek-2027","united-hacks-v8","hackrise-2027","mozilla-speaking-2027","nasa-data-discovery-2027","social-science-predictions-2027","qnx-global-2026"];
const hosts=["cloud9.devpost.com","cognizant-agenticweb.devpost.com","competitions.mozilladatacollective.com","cosmohacks.devpost.com","developerweek-2027-hackathon.devpost.com","docs.google.com","forgehacks-december-2026.devpost.com","hackrise-26.devpost.com","machineage.devpost.com","modelscope.cn","pico-space-program.devpost.com","qnx.devpost.com","spaces.geekroom.co.in","twilio.devpost.com","unitedhacksv8.devpost.com","www.developerweek.com","www.drivendata.org","yinchao-ms-aiht2027.ms.show"];
function officialUrl(s){try{let u=new URL(s);return u.protocol==='https:'&&hosts.includes(u.hostname)&&!u.username&&!u.password;}catch{return false}}
export function validateCatalog(pack){
 if(!pack||pack.schemaVersion!==1||!Number.isFinite(Date.parse(pack.verifiedAt))||!Array.isArray(pack.events)||pack.events.length!==IDS.length)throw new Error('Unsupported catalog');
 const seen=new Set;
 for(const e of pack.events){
  if(!IDS.includes(e.id)||seen.has(e.id)||typeof e.name!=='string'||!officialUrl(e.source)||!officialUrl(e.cash?.source)||e.overview&&!officialUrl(e.overview)||!['confirmed','unknown'].includes(e.cash?.status)||!['allowed','limited','unknown'].includes(e.aiPolicy)||!Array.isArray(e.required)||!Array.isArray(e.unknown)||!Array.isArray(e.deadlines)||!e.deadlines.length)throw new Error('Invalid evidence record');
  seen.add(e.id);
  for(const d of e.deadlines)if(!['registration','submission'].includes(d.kind)||!officialUrl(d.source)||(d.utc!==null&&(!/^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\dZ$/.test(d.utc)||!Number.isFinite(Date.parse(d.utc)))))throw new Error('Invalid deadline evidence');
  if(!e.eligibility||typeof e.eligibility.studentRequired!=='boolean'||typeof e.eligibility.legalAgeRequired!=='boolean'||(e.eligibility.teamMax!==null&&(!Number.isInteger(e.eligibility.teamMax)||e.eligibility.teamMax<1)))throw new Error('Invalid rule format');
 }
 return pack;
}
export async function loadCatalog(){let r=await fetch(CATALOG_URL,{cache:'no-store'});if(!r.ok)throw new Error('Missing catalog');return validateCatalog(await r.json());}
export const defaultProfile=()=>({student:'unknown',age:'unknown',region:'unknown',human:'unknown',team:1,wantsCash:true,aiCoding:true});
const tri=['yes','no','unknown'];
export function validateProfile(p){
 if(!p||typeof p!=='object'||Object.keys(p).some(k=>!Object.hasOwn(defaultProfile(),k)))throw new Error('Only categorical screening fields accepted (no identity data)');
 for(const k of ['student','age','region','human'])if(!tri.includes(p[k]))throw new Error('Invalid eligibility category '+k);
 if(!Number.isInteger(p.team)||p.team<1||p.team>20||typeof p.wantsCash!=='boolean'||typeof p.aiCoding!=='boolean')throw new Error('Invalid profile');
 return p;
}
export function formatTime(s,zone='Asia/Shanghai'){if(!s)return 'Not specified';return new Intl.DateTimeFormat('en-GB',{timeZone:zone,year:'numeric',month:'short',day:'numeric',hour:'2-digit',minute:'2-digit',hourCycle:'h23',timeZoneName:'short'}).format(new Date(s));}
export function screen(event,profile=defaultProfile(),nowISO=new Date().toISOString(),verifiedAt=nowISO){
 const p=validateProfile(profile),n=Date.parse(nowISO),v=Date.parse(verifiedAt);
 if(!Number.isFinite(n)||!Number.isFinite(v))throw new Error('Invalid clock');
 const blocks=[],holds=[],notes=[];
 const evidenceFreshness=n<v-60e3?'future-dated':n-v>=24*3600e3?'stale':'fresh';
 if(evidenceFreshness!=='fresh')holds.push('Evidence clock is '+evidenceFreshness+'. Re-check organizer before action.');
 const dates=event.deadlines.map(d=>({...d,beijing:formatTime(d.utc),local:formatTime(d.utc,Intl.DateTimeFormat().resolvedOptions().timeZone),status:d.utc===null?'unknown':Date.parse(d.utc)<=n?'closed':'open',minutes:d.utc===null?null:Math.floor((Date.parse(d.utc)-n)/60000)}));
 for(const d of dates){if(d.status==='closed')blocks.push(d.kind+' deadline passed for a new entrant');if(d.status==='unknown')holds.push(d.kind+' timestamp not confirmed');}
 if(event.eligibility.studentRequired){if(p.student==='no')blocks.push('Current student required');if(p.student==='unknown')holds.push('Verify current student status');}
 if(event.eligibility.legalAgeRequired){if(p.age==='no')blocks.push('Required age of majority not met');if(p.age==='unknown')holds.push('Verify age of majority');}
 if(event.eligibility.teamMax!==null&&p.team>event.eligibility.teamMax)blocks.push('Team exceeds maximum '+event.eligibility.teamMax);
 if(p.region==='no')blocks.push('Participant reports jurisdiction not eligible');if(p.region==='unknown')holds.push('Verify lawful residence and organizer exclusions');
 if(p.human==='no')blocks.push('Entrant cannot attest genuine own contribution');if(p.human==='unknown')holds.push('Verify entrant contribution and ownership');
 if(event.id==='forge'&&p.age!=='yes')holds.push('Verify minimum age and any guardian consent');
 if(p.aiCoding&&event.aiPolicy!=='allowed')holds.push(event.aiNote);
 if(p.wantsCash&&event.cash.status==='unknown')holds.push('Cash prize not established');
 if(event.unknown.length)notes.push(...event.unknown);
 const status=blocks.length?'BLOCKED':holds.length||notes.length?'REVIEW':'CONDITIONAL';
 return {id:event.id,status,blocks,holds,notes,dates,evidenceFreshness,verifiedAt,checkedAt:nowISO,scope:'New-entrant advisory only; no application, final eligibility, live availability or award guarantee.'};
}
export function screenCatalog(pack,profile=defaultProfile(),now=new Date().toISOString()){
 validateCatalog(pack);validateProfile(profile);
 const order={REVIEW:0,CONDITIONAL:0,BLOCKED:1};return pack.events.map(event=>({event,assessment:screen(event,profile,now,pack.verifiedAt)})).sort((a,b)=>order[a.assessment.status]-order[b.assessment.status]||(profile.wantsCash?(Number(b.event.cash.status==='confirmed')-Number(a.event.cash.status==='confirmed')):0)||Math.min(...a.assessment.dates.map(d=>d.minutes??Infinity))-Math.min(...b.assessment.dates.map(d=>d.minutes??Infinity)));
}
export function draftChecklist(pack,id,profile=defaultProfile(),now=new Date().toISOString()){
 validateCatalog(pack);const e=pack.events.find(x=>x.id===id);if(!e)throw new Error('Unknown contest id');
 const a=screen(e,profile,now,pack.verifiedAt);
 return {schemaVersion:1,artifact:'LOCAL DRAFT ONLY — NOT SUBMITTED',event:e.name,event_id:e.id,official_sources:[...new Set([e.source,e.overview,e.cash.source,...e.deadlines.map(x=>x.source)].filter(Boolean))],snapshot_verified_at:pack.verifiedAt,generated_at:now,advisory_status:a.status,evidence_freshness:a.evidenceFreshness,hard_blocks:a.blocks,open_checks:[...a.holds,...a.notes],deadlines:a.dates,required_actions:e.required.map((task,i)=>({n:i+1,task,completed:false})),handoff:'Entrant reviews official site and personally performs registration/submission. Export never sends data. No private identity or secrets in file.'};
}

// Approval is bound to the exact reviewed draft bytes and current material facts.
 // Ignore informational countdown drift; deadlines' OPEN/CLOSED/UNKNOWN status,
 // evidence freshness, all risk reasons, event identity and required actions are material.
export function draftSafetyKey(d){
 if(!d||!Array.isArray(d.deadlines))throw new Error('Missing draft');
 return JSON.stringify({id:d.event_id,snapshot:d.snapshot_verified_at,freshness:d.evidence_freshness,status:d.advisory_status,hardBlocks:d.hard_blocks,openChecks:d.open_checks,deadlines:d.deadlines.map(({kind,utc,status,original,source})=>({kind,utc,status,original,source})),required:d.required_actions,sources:d.official_sources,evidenceRevision:d.evidence_revision??null});
}
export function clockDiverged(startWall,startMonotonic,wall,monotonic,tolerance=2000){
 if(![startWall,startMonotonic,wall,monotonic,tolerance].every(Number.isFinite)||tolerance<0)return true;
 return monotonic<startMonotonic||Math.abs((wall-startWall)-(monotonic-startMonotonic))>tolerance;
}
