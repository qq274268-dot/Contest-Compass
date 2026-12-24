// Explicit visitor-funded OpenAI route. No bundled keys, no provider detection,
// no hidden check mode, no automatic provider fallback. The vendored Agentic
// Web Engine stays unchanged; this adapter bounds only its model transport.
import {Engine} from './runtime/engine.js';
import {AgentNetwork,validateNetwork,filterConfig,ChatMessageType} from './runtime/kernel.js';
import {LlmClient} from './runtime/llm.js';
import {schemaFor,runAgent,toolFailure} from './runtime/runner.js';
import {RemoteRegistry} from './runtime/remote.js';
import {registerRemoteActions} from './runtime/action-transport.js';
import {AUTHORITIES,REQUESTER_GRAPH,PEER_ACTIONS} from './byok-source-policy.js';
import {expectedRequestBasis,stable,basisInput} from './request-policy.js';
export const BYOK_ROUTER='https://api.openai.com/v1';
export const BYOK_MODEL='gpt-5.4-mini-2026-03-17';
const ENDPOINT=BYOK_ROUTER+'/chat/completions';
const MAX_CALLS=8, MAX_REQUEST=65536, MAX_REPLY=262144;
const LOCAL='website_inspect_public_request';
const TOOL_NAMES=new Set([LOCAL,'contest_compass','compliance_review','website_read_rule_evidence']);
const plain=v=>v!==null&&typeof v==='object'&&!Array.isArray(v);
const has=(v,k)=>Object.hasOwn(v,k);
const fail=()=>{throw Error('BYOK response or request refused by the bounded public-evidence transport.');};
const exact=(v,keys)=>plain(v)&&Object.keys(v).length===keys.length&&keys.every(k=>has(v,k));
export function validKey(key){return typeof key==='string'&&/^sk-[A-Za-z0-9_-]{20,508}$/.test(key)&&!key.startsWith('sk-or-')&&!key.startsWith('sk-ant-');}
function secretIn(v,key){
 if(typeof v==='string')return v.includes(key);
 if(Array.isArray(v))return v.some(x=>secretIn(x,key));
 if(plain(v))return Object.entries(v).some(([k,x])=>k.includes(key)||secretIn(x,key));
 return false;
}
export function cleanExport(v,key){
 if(secretIn(v,key))return null;
 return v;
}
function scopedArgs(name,args,scope){
 if(name===LOCAL||name==='website_read_rule_evidence')return exact(args,['id','knownDigest'])&&args.id===scope.id&&args.knownDigest===scope.known;
 return exact(args,['request'])&&args.request===scope.request;
}
async function boundedText(response,signal){
 if(!response.body)fail();
 const reader=response.body.getReader(), dec=new TextDecoder('utf-8',{fatal:true});
 let bytes=0,raw='';
 try{
  for(;;){signal?.throwIfAborted();const {done,value}=await reader.read();if(done)break;bytes+=value.byteLength;if(bytes>MAX_REPLY)fail();raw+=dec.decode(value,{stream:true});}
  raw+=dec.decode();
 }catch(e){await reader.cancel().catch(()=>{});throw e;}
 finally{reader.releaseLock();}
 return raw;
}
export function decodeReply(raw,key,tools,scope){
 if(typeof raw!=='string'||raw.includes(key)||raw.length>MAX_REPLY)fail();
 let done=false,role=null,finish=null,content='',tool=null,usage=null;
 for(const line of raw.split(/\r?\n/)){
  const l=line.trim();if(!l||l.startsWith(':'))continue;
  if(!l.startsWith('data:')||done)fail();
  const s=l.slice(5).trim();if(s==='[DONE]'){done=true;continue;}
  let x;try{x=JSON.parse(s);}catch{fail();}
  if(!plain(x)||secretIn(x,key)||x.model!==BYOK_MODEL||!Array.isArray(x.choices)||x.choices.length>1||x.error)fail();
  if(x.usage){if(!plain(x.usage))fail();usage=x.usage;}
  if(x.choices.length===0)continue;
  if(finish!==null)fail();
  const c=x.choices[0];
  if(!plain(c)||c.index!==0||!plain(c.delta))fail();
  const d=c.delta;
  if(d.role!=null){if(d.role!=='assistant'||role&&role!==d.role)fail();role=d.role;}
  if(d.refusal)fail();
  if(d.content!=null){if(typeof d.content!=='string')fail();content+=d.content;}
  if(d.tool_calls!=null){
   if(!Array.isArray(d.tool_calls)||d.tool_calls.length!==1)fail();
   const t=d.tool_calls[0];if(!plain(t)||t.index!==0||t.type!=null&&t.type!=='function'||!plain(t.function))fail();
   tool ||= {id:'',type:'function',function:{name:'',arguments:''}};
   if(t.id!=null){if(typeof t.id!=='string'||tool.id&&tool.id!==t.id)fail();tool.id=t.id;}
   if(t.function.name!=null){if(typeof t.function.name!=='string')fail();tool.function.name+=t.function.name;}
   if(t.function.arguments!=null){if(typeof t.function.arguments!=='string')fail();tool.function.arguments+=t.function.arguments;}
  }
  if(c.finish_reason!=null){if(!['stop','tool_calls'].includes(c.finish_reason))fail();finish=c.finish_reason;}
 }
 if(!done||role!=='assistant'||!finish||content.length>4096||content.includes(key)||secretIn(tool,key))fail();
 if(tool){
  if(finish!=='tool_calls'||content.trim()||!(/^[A-Za-z0-9_-]{1,128}$/.test(tool.id))||!TOOL_NAMES.has(tool.function.name)||!tools.some(x=>x.function?.name===tool.function.name))fail();
  let args;try{args=JSON.parse(tool.function.arguments);}catch{fail();}
  if(secretIn(args,key)||!scopedArgs(tool.function.name,args,scope))fail();
  // Keep only a bounded, syntax-checked, non-secret correlation ID. Tool results
  // must reference exactly the identifier returned in the provider protocol.
 }else if(finish!=='stop'||!content.trim()||/```|^[\s]*[\[{]|[\x00-\x08\x0b\x0c\x0e-\x1f]/.test(content))fail();
 return {content,toolCalls:tool?[tool]:[],finishReason:finish,usage:usage?{prompt_tokens:Number.isSafeInteger(usage.prompt_tokens)?usage.prompt_tokens:null,completion_tokens:Number.isSafeInteger(usage.completion_tokens)?usage.completion_tokens:null}:null,model:BYOK_MODEL};
}
const LEAF='website_read_rule_evidence';
const STAGES={requester:[LOCAL,'contest_compass'],evidence_desk:['compliance_review'],compliance_review:[LEAF]};
const INSTRUCTIONS_EXTENSION=' Only use the exact selected public contest and digest. Any transferred evidence is a reviewed snapshot, not live organizer approval. The enclosing browser enforces all action and origin permissions. Return plain advisory text after your tool call.';
const RULE_KEYS=['eventId','ruleId','state','claim','paraphrase','sourceUrl','checkedAt'];
const RULE_IDS=['registration-deadline','submission-deadline','cash-prize','ai-assistance','student-policy','age-policy','team-limit','entry-restrictions','submission-artifacts','presentation'];
const clone=x=>JSON.parse(JSON.stringify(x));
const deepFreeze=x=>{if(x&&typeof x==='object'){Object.values(x).forEach(deepFreeze);Object.freeze(x)}return x};
const same=(a,b)=>stable(a)===stable(b);
const host=x=>new URL(x).host;
const fresh=(stamp,t)=>t<Date.parse(stamp)-60000?'future-dated':t-Date.parse(stamp)>=86400000?'stale':'fresh';
const versionNote=known=>known==='MATCH'?'Exact published evidence bytes match.':'Current file differs from this caller-supplied hash; this alone does not establish any organizer rule change. Compare stable eventId/ruleId claims between independently verified receipts.';
const cleanId=x=>typeof x==='string'&&/^[A-Za-z0-9_-]{1,128}$/.test(x);
const toolkit=(name,scope)=>{
 const args=name===LOCAL||name===LEAF?{id:scope.id,knownDigest:scope.known}:{request:scope.request};
 const description={
  [LOCAL]:'Verify exact local public request-policy bytes for an allowlisted event and caller-known ledger version; report the expected peer artifact digests and version scope before any peer contact. This is local publisher policy, not organizer evidence.',
  contest_compass:'Hand off to the contest_compass network. Provide only the exact selected public request.',
  compliance_review:'Delegate the exact selected public evidence query to compliance specialist.',
  [LEAF]:'Read the exact published public evidence for the selected event and known digest. No writes or private data.'
 }[name];
 return {type:'function',function:{name,description,parameters:{type:'object',properties:Object.fromEntries(Object.entries(args).map(([k,v])=>[k,{type:'string',enum:[v]}])),required:Object.keys(args),additionalProperties:false}}};
};
function stageFrom(tools){
 if(!Array.isArray(tools)||tools.length<1||tools.length>2||tools.some(t=>!plain(t)||t.type!=='function'||!plain(t.function)||!TOOL_NAMES.has(t.function.name)))fail();
 const names=tools.map(t=>t.function.name);
 for(const [stage,expected] of Object.entries(STAGES))if(same(names,expected))return stage;
 fail();
}
// Only bounded factual protocol fields are observable in BYOK trace. Raw peer,
// graph, provider or tool text is not exported, including after rejection.
export function publicTrace(events,key,callerOrigin,peerOrigin){
 const allowedOrigins=new Set([host(callerOrigin),host(peerOrigin),callerOrigin,peerOrigin]);
 const knownNames=new Set([...TOOL_NAMES,...Object.keys(STAGES),'contest_compass','requester']);
 if(!Array.isArray(events))return [];
 const clean=[];
 const kinds=new Set(['compile','action_catalog','run','tool','model_call','remote_fetch','remote_call','agent','consent','tool_result','presentation_proposal','agent_result']);
 for(const e of events){
  if(!plain(e)||!kinds.has(e.kind)||!['start','end','note','update'].includes(e.phase))continue;
  if(secretIn(e,key))continue;
  const a={kind:e.kind,phase:e.phase};
  for(const n of ['id','parent'])if(typeof e[n]==='string'&&/^s\d+$/.test(e[n]))a[n]=e[n];
  for(const n of ['seq','t','wall','durationMs','contentChars','httpStatus','count','answerChars'])if(Number.isFinite(e[n]))a[n]=e[n];
  for(const n of ['origin','peerOrigin'])if(allowedOrigins.has(e[n]))a[n]=e[n];
  for(const n of ['agent','tool','network'])if(knownNames.has(e[n]))a[n]=e[n];
  if(['running','ok','error','steered'].includes(e.status))a.status=e.status;
  if(e.method==='fetch-and-run-locally')a.method=e.method;
  if(e.routeKind==='openai-direct-byok')a.routeKind=e.routeKind;
  if(e.respModel===BYOK_MODEL)a.respModel=e.respModel;
  if(e.model===BYOK_MODEL)a.model=e.model;
  if(typeof e.protocolReply==='boolean')a.protocolReply=e.protocolReply;
  if(typeof e.mock==='boolean')a.mock=e.mock;
  if(typeof e.verifiedReal==='boolean')a.verifiedReal=e.verifiedReal;
  if(['stop','tool_calls'].includes(e.finishReason))a.finishReason=e.finishReason;
  if(['allow','decline','declined'].includes(e.decision))a.decision=e.decision;
  if(Array.isArray(e.toolCalls)&&e.toolCalls.every(n=>TOOL_NAMES.has(n)))a.toolCalls=e.toolCalls;
  if(e.status==='error')a.error='Bounded public-evidence protocol stopped.';
  clean.push(a);
 }
 return clean;
}
function expectedTopGraph(basis){
 const graph=clone(REQUESTER_GRAPH);graph.tools.find(t=>t.name==='requester').tools[1]=basis.expectedTarget;
 return {...graph,links:{}};
}
function actionEnvelope(r,ref){
 return exact(r,['action','requestId','status','result'])&&r.action===ref&&r.status==='succeeded'&&typeof r.requestId==='string'&&/^[a-f0-9-]{36}:0$/i.test(r.requestId);
}
export class BoundedByokEngine extends Engine{
 constructor({originUrl,sandboxWorkerUrl,key,scope}){
  if(!validKey(key)||!scope||typeof scope.id!=='string'||scope.request!=='CC-EVIDENCE/1 event='+scope.id+' digest='+scope.known||!/^([0-9a-f]{64})$/.test(scope.known))fail();
  super({originUrl,sandboxWorkerUrl,byokKey:key,modelOverride:BYOK_MODEL});
  this.scope=Object.freeze({...scope});this.calls=0;this.localBasisVerified=false;this.peerReceiptVerified=false;
  this.basis=deepFreeze(expectedRequestBasis({id:scope.id,knownDigest:scope.known}));
  this.peerDecision=null;this.pinned=null;this.integrityFailed=false;this.emitted=new Map();this.finalTexts=new Map();
 }
 rejectIntegrity(){this.integrityFailed=true;this.peerReceiptVerified=false;}
 denyPeer(){if(this.peerDecision!==null)fail();this.peerDecision='decline'}
 async loadTop(){
  const top=await super.loadTop();
  const expected={name:'inspect_public_request',description:toolkit(LOCAL,this.scope).function.description,inputSchema:basisInput,effect:'read',availability:'local-only',ref:this.originUrl+'/requester#inspect_public_request'};
  if(!same(this.actions.catalog({base:this.originUrl,network:'requester'}),[expected])){this.rejectIntegrity();fail();}
  const action=this.actions.entries.get(expected.ref);
  if(action.slyData.reads.length||action.slyData.writes.length||action.outputSchema){this.rejectIntegrity();fail();}
  return top;
 }
 pinPeer(snapshot){
  if(this.peerDecision!==null||this.integrityFailed||!this.localBasisVerified||!plain(snapshot)||!plain(snapshot.receipt)||!same(snapshot.receipt.localRequestBasis,this.basis))fail();
  const r=snapshot.receipt,b=this.basis,ledger=snapshot.ledger;
  if(r.eventId!==this.scope.id||r.callerDigest!==this.scope.known||r.peerOrigin!==b.expectedPeerOrigin||r.baselineSHA256!==b.currentLedgerSHA256||r.version!==b.version||r.baselineId!==ledger?.baselineId||snapshot.contract?.contractId!=='contest-compass/evidence/v1'||snapshot.contract?.identity?.baselineId!==ledger.baselineId||snapshot.contract?.transport?.network!=='contest_compass')fail();
  const expectedPaths=['agent-manifest.json','contest_compass.network.json','evidence-contract.json','rules-ledger.json'];
  const digests=[b.expectedPeerArtifacts.manifest,b.expectedPeerArtifacts.network,b.expectedPeerArtifacts.contract,b.expectedPeerArtifacts.ledger];
  if(!Array.isArray(r.artifactFetches)||r.artifactFetches.length!==4||r.artifactFetches.some((f,i)=>f.url!==b.expectedPeerOrigin+'/'+expectedPaths[i]||f.sha256!==digests[i]||f.expected!==digests[i]||f.status!=='MATCH'))fail();
  const selected=ledger.records.filter(x=>x.eventId===this.scope.id);
  if(selected.length!==10||!same(selected.map(x=>x.ruleId),RULE_IDS)||!selected.every(x=>exact(x,RULE_KEYS)&&AUTHORITIES[x.eventId+'|'+x.sourceUrl])||!same(selected,r.rules.map(x=>Object.fromEntries(RULE_KEYS.map(k=>[k,x[k]])))))fail();
  this.pinned=deepFreeze(clone(snapshot));this.peerDecision='allow';
 }
 pinnedReceipt(){return this.peerReceiptVerified&&!this.integrityFailed&&this.pinned?clone(this.pinned.receipt):null}
 // Preserve the upstream Engine, registry, AgentNetwork, runner, action bridge
 // and visitor-consent machinery. This restricted peer compiler consumes only
 // the exact verified graph/manifest bytes pinned at the consent boundary.
 async _compile(base,manifest,entry,options={}){
  let result;
  if(options.isTop){
   result=await super._compile(base,manifest,entry,options);
   if(base!==this.originUrl||entry.name!=='requester'||!same(result.network.config,filterConfig(expectedTopGraph(this.basis)))){this.rejectIntegrity();fail();}
  }else{
   if(this.peerDecision!=='allow'||!this.pinned||this.integrityFailed||base!==this.basis.expectedPeerOrigin||entry.name!=='contest_compass'||entry.hocon!=='./contest_compass.network.json'||!same(manifest,this.pinned.manifest)||manifest.coded_tools||this.pinned.graph.links||this.pinned.graph.link_slots){this.rejectIntegrity();fail();}
   const network=new AgentNetwork({...clone(this.pinned.graph),links:{}},entry.name),validation=validateNetwork(network);
   if(validation.errors?.length){this.rejectIntegrity();fail();}
   result={network,bundleUrl:null,integrity:null,llm:new LlmClient({baseUrl:BYOK_ROUTER,apiKey:this.byokKey,trace:this.trace,mock:false,publisherFunded:false}),hoconUrl:base+'/contest_compass.network.json',validation};
  }
  if(result.llm.baseUrl!==BYOK_ROUTER||result.llm.mock||result.llm.publisherFunded||result.llm.apiKey!==this.byokKey){this.rejectIntegrity();fail();}
  this.installTransport(result.llm);
  return result;
 }
 async resolveRemote(ref,chain,parentSpan,sourceManifest,sourceBase=this.top.base){
  // No second manifest/network GET. Build the same vendor network/context
  // directly from the authenticated public bytes already fetched on consent.
  if(this.integrityFailed||this.peerDecision!=='allow'||!this.pinned||ref!==this.basis.expectedTarget||sourceBase!==this.originUrl){this.rejectIntegrity();fail();}
  let span;
  try{
   const {folder:base,name}=RemoteRegistry.peerOf(ref,sourceBase);
   if(base!==this.basis.expectedPeerOrigin||name!=='contest_compass')fail();
   this._assertAllowedPeer(base,sourceManifest);this.registry.checkCycle(chain,base,name);
   const cached=this.registry.get(base,name);if(cached)return cached;
   span=this.trace.start('remote_fetch',{parent:parentSpan,origin:host(this.originUrl),peerOrigin:host(base),url:ref});
   const manifest=this.pinned.manifest,entry=manifest.networks.find(n=>n.name===name);
   if(!entry)fail();
   const {network,bundleUrl,integrity,llm}=await this._compile(base,manifest,entry);
   await registerRemoteActions(this.actions,{base,network:network.name},manifest);
   const expected=PEER_ACTIONS.map(x=>({...clone(x),ref:this.basis.expectedTarget+'#'+x.name}));
   if(!same(this.actions.catalog({base,network:network.name}),expected))fail();
   for(const x of expected){const action=this.actions.entries.get(x.ref);if(!action||action.effect!=='read'||action.availability!=='bridge'||action.slyData?.reads?.length||action.slyData?.writes?.length||action.outputSchema)fail();}
   const fetchedUrls={manifest:base+'/agent-manifest.json',hocon:base+'/contest_compass.network.json',toolBundle:null};
   this.trace.end(span,{network:network.name,fetchedUrls,peerOrigin:host(base),brand:manifest.brand});
   const self=this;
   // Session adapter is deliberately narrower than upstream generic Session.
   // Actual vendor runner executes the pinned AgentNetwork, not a mock reply.
   const session={network,base,brand:manifest.brand,manifest,llm,
    func:async()=>network.getAgentSpec(network.findFrontMan())?.function||{description:network.name},
    invoke:async(request,{parentSpan,chain=[],composition}={})=>{
     const span=self.trace.start('remote_call',{parent:parentSpan,origin:host(self.originUrl),peerOrigin:host(base),method:'fetch-and-run-locally',fetchedUrls,network:network.name,brand:manifest.brand});
     try{
      if(self.integrityFailed||self.peerInvoked||!exact(request,['user_message','sly_data','chat_filter'])||!exact(request.user_message,['type','text'])||request.user_message.type!==ChatMessageType.HUMAN||request.user_message.text!==self.scope.request||!same(request.sly_data,{})||!same(request.chat_filter,{chat_filter_type:'MINIMAL'}))fail();
      self.peerInvoked=true;
      const invocationChain=[...chain,RemoteRegistry.keyOf(base,network.name)];
      const ctx=self._makeCtx({network,base,bundleUrl,integrity,manifest,llm,slyData:{},chain:invocationChain,composition,isTop:false});
      const result=await runAgent(ctx,network.findFrontMan(),request.user_message.text,span,invocationChain);
      if(self.integrityFailed||!same(self.upstreamSlyData(network,ctx.slyData),{}))fail();
      self.trace.end(span,{type:ChatMessageType.AGENT});
      return {result,slyData:{}};
     }catch(e){self.rejectIntegrity();self.trace.fail(span,Error('Pinned peer execution stopped.'));throw toolFailure('Pinned peer execution stopped.');}
    }};
   this.registry.set(base,name,session);return session;
  }catch(e){this.rejectIntegrity();if(span)this.trace.fail(span,Error('Pinned peer discovery stopped.'));fail();}
 }
 validateLeaf(r){
  if(this.peerDecision!=='allow'||!this.pinned||!actionEnvelope(r,this.basis.expectedTarget+'#read_rule_evidence'))fail();
  const v=r.result,p=this.pinned,rr=p.receipt,b=this.basis;
  const ts=Date.parse(v?.evaluatedAt),pre=Date.parse(rr.evaluatedAt);
  if(!exact(v,['schemaVersion','kind','scope','publisher','baselineId','baselineSHA256','eventId','evaluatedAt','rules','version','contract'])||v.schemaVersion!==1||v.kind!=='contest-compass-evidence-receipt'||v.scope!=='PUBLIC REVIEWED BASELINE ONLY — no visitor imports'||v.publisher!=='Contest Compass independent evidence workbench; not an organizer or sponsor'||v.baselineId!==rr.baselineId||v.baselineSHA256!==b.currentLedgerSHA256||v.eventId!==this.scope.id||v.contract!=='./evidence-contract.json'||!Number.isFinite(ts)||new Date(ts).toISOString()!==v.evaluatedAt||ts<pre-1000||ts>Date.now()+1000)fail();
  const version={state:b.version,currentSHA256:b.currentLedgerSHA256,callerDigest:this.scope.known,note:versionNote(b.version)};
  if(!same(v.version,version)||!Array.isArray(v.rules)||v.rules.length!==10)fail();
  const selected=p.ledger.records.filter(x=>x.eventId===this.scope.id);
  for(let i=0;i<selected.length;i++){
   const act=v.rules[i],exp=selected[i],authority=AUTHORITIES[exp.eventId+'|'+exp.sourceUrl];
   if(!exact(act,[...RULE_KEYS,'authority','freshness'])||!same(Object.fromEntries(RULE_KEYS.map(k=>[k,act[k]])),exp)||!same(act.authority,authority)||act.freshness!==fresh(exp.checkedAt,ts))fail();
  }
  // Retain only the independent consent snapshot, never incoming bridge data.
  this.peerReceiptVerified=true;
  return {schemaVersion:1,kind:'contest-compass-evidence-receipt',scope:v.scope,publisher:v.publisher,baselineId:rr.baselineId,baselineSHA256:b.currentLedgerSHA256,eventId:this.scope.id,evaluatedAt:rr.evaluatedAt,rules:selected.map(x=>({...clone(x),authority:clone(AUTHORITIES[x.eventId+'|'+x.sourceUrl]),freshness:fresh(x.checkedAt,pre)})),version,contract:'./evidence-contract.json'};
 }
 validateNested(msg,agent){
  let r;try{r=JSON.parse(msg.content)}catch{fail()}
  const expectedHost=host(this.basis.expectedPeerOrigin);
  if(!this.peerReceiptVerified||!this.pinned||!exact(r,['cruse','text','presentation','source'])||r.cruse!==1||r.presentation!==null||typeof r.text!=='string'||r.text.trim()!==this.finalTexts.get(agent)?.trim()||!exact(r.source,['origin','network','agent','invocation'])||r.source.origin!==expectedHost||r.source.network!=='contest_compass'||r.source.agent!==agent||!/^cruse-\d+$/.test(r.source.invocation))fail();
  // Replace child prose and all protocol metadata with verified local facts.
  // A model's interpretation is not input evidence for its parent.
  return {kind:'contest-compass-canonical-peer-stage',status:'succeeded',agent,scope:'Exact selected peer bytes; child advisory text omitted.',eventId:this.scope.id,baselineSHA256:this.basis.currentLedgerSHA256,callerDigest:this.scope.known,version:this.basis.version,rules:clone(this.pinned.receipt.rules)};
 }
 sanitizeMessages(stage,messages,origin,key){
  const allowed=STAGES[stage], expectedOrigin=stage==='requester'?host(this.originUrl):host(this.basis.expectedPeerOrigin);
  if(this.integrityFailed||origin!==expectedOrigin||!Array.isArray(messages)||![2,4,6].includes(messages.length)||stage!=='requester'&&messages.length>4||!exact(messages[0],['role','content'])||messages[0].role!=='system'||typeof messages[0].content!=='string'||!exact(messages[1],['role','content'])||messages[1].role!=='user'||messages[1].content!==this.scope.request||secretIn(messages,key))fail();
  if(stage!=='requester'&&(this.peerDecision!=='allow'||!this.pinned))fail();
  const graph=stage==='requester'?expectedTopGraph(this.basis):this.pinned.graph;
  const instructions=graph.tools.find(t=>t.name===stage)?.instructions;
  if(typeof instructions!=='string'||messages[0].content!==instructions.trim())fail();
  // Rebuild from independently pinned declared instructions, not runtime text.
  const clean=[{role:'system',content:instructions+INSTRUCTIONS_EXTENSION},{role:'user',content:this.scope.request}];
  for(let i=2;i<messages.length;i+=2){
   const a=messages[i],m=messages[i+1];
   if(!exact(a,['role','content','tool_calls'])||a.role!=='assistant'||a.content!==null||!Array.isArray(a.tool_calls)||a.tool_calls.length!==1||!exact(m,['role','name','tool_call_id','content'])||m.role!=='tool'||typeof m.content!=='string'||m.content.length>32768)fail();
   const t=a.tool_calls[0];
   if(!exact(t,['id','type','function'])||t.type!=='function'||!cleanId(t.id)||!exact(t.function,['name','arguments'])||typeof t.function.arguments!=='string'||m.name!==t.function.name||m.tool_call_id!==t.id||!allowed.includes(m.name)||this.emitted.get(t.id)!==stage+':'+m.name)fail();
   const expected=stage==='requester'?(i===2?LOCAL:'contest_compass'):allowed[0];if(m.name!==expected)fail();
   let args;try{args=JSON.parse(t.function.arguments)}catch{fail()}
   if(!scopedArgs(m.name,args,this.scope))fail();
   const canonicalArgs=m.name===LOCAL||m.name===LEAF?{id:this.scope.id,knownDigest:this.scope.known}:{request:this.scope.request};
   let output;
   if(m.name===LOCAL){
    let r;try{r=JSON.parse(m.content)}catch{fail()}
    if(!actionEnvelope(r,this.originUrl+'/requester#inspect_public_request')||!same(r.result,this.basis))fail();
    this.localBasisVerified=true;output={action:this.originUrl+'/requester#inspect_public_request',status:'succeeded',result:clone(this.basis)};
   }else if(m.name===LEAF){
    let r;try{r=JSON.parse(m.content)}catch{fail()}
    output={action:this.basis.expectedTarget+'#read_rule_evidence',status:'succeeded',result:this.validateLeaf(r)};
   }else if(m.name==='contest_compass'&&this.peerDecision==='decline'){
    if(m.content!==`The user declined to contact ${host(this.basis.expectedPeerOrigin)}. Proceed without it and note that to the user.`)fail();
    output={status:'declined',scope:'Visitor declined peer contact; no peer read'};
   }else output=this.validateNested(m,m.name==='contest_compass'?'evidence_desk':'compliance_review');
   clean.push({role:'assistant',content:null,tool_calls:[{id:t.id,type:'function',function:{name:m.name,arguments:JSON.stringify(canonicalArgs)}}]},{role:'tool',name:m.name,tool_call_id:t.id,content:JSON.stringify(output)});
  }
  if(secretIn(clean,key))fail();
  return clean;
 }
 installTransport(llm){
  const self=this,key=this.byokKey;
  llm.chat=async function({model,messages,tools,origin,parentSpan,signal}){
   const span=this.trace?.start('model_call',{parent:parentSpan,origin,model:BYOK_MODEL,routerHost:'api.openai.com',endpoint:ENDPOINT,keySource:'visitor key in memory (not shown)',mock:false,toolNames:(tools||[]).map(t=>t.function?.name)});
   try{
    if(self.integrityFailed||model!==BYOK_MODEL||self.calls>=MAX_CALLS||secretIn(tools,key))fail();
    const stage=stageFrom(tools);
    const leaf=PEER_ACTIONS.find(x=>x.name==='read_rule_evidence');
    const runtimeExpected=stage==='requester'?[schemaFor(LOCAL,{description:toolkit(LOCAL,self.scope).function.description,parameters:basisInput}),schemaFor('contest_compass',{description:'Hand off to the contest_compass network. Provide a natural-language request.'})]:stage==='evidence_desk'?[schemaFor('compliance_review',self.pinned?.graph?.tools.find(t=>t.name==='compliance_review')?.function)]:[schemaFor(LEAF,{description:leaf.description,parameters:leaf.inputSchema})];
    if(!same(tools,runtimeExpected))fail();
    const cleanMessages=self.sanitizeMessages(stage,messages,origin,key);
    const cleanTools=STAGES[stage].map(n=>toolkit(n,self.scope));
    const body={model:BYOK_MODEL,messages:cleanMessages,tools:cleanTools,tool_choice:'auto',stream:true,stream_options:{include_usage:true},parallel_tool_calls:false,max_completion_tokens:512,reasoning_effort:'none',service_tier:'default',store:false};
    if(secretIn(body,key))fail();
    const json=JSON.stringify(body);if(new TextEncoder().encode(json).byteLength>MAX_REQUEST)fail();
    self.calls++;
    const response=await fetch(ENDPOINT,{method:'POST',headers:{'content-type':'application/json','authorization':'Bearer '+key},body:json,credentials:'omit',redirect:'error',referrerPolicy:'no-referrer',signal});
    if(!response.ok||!/^text\/event-stream(?:;|$)/i.test(response.headers.get('content-type')||''))fail();
    const raw=await boundedText(response,signal),result=decodeReply(raw,key,cleanTools,self.scope);
    if(result.toolCalls.length){
     const t=result.toolCalls[0];
     const next=stage==='requester'?(cleanMessages.length===2?LOCAL:cleanMessages.length===4?'contest_compass':null):cleanMessages.length===2?STAGES[stage][0]:null;
     if(!next||t.function.name!==next||self.emitted.has(t.id)||next==='contest_compass'&&!self.localBasisVerified)fail();
     self.emitted.set(t.id,stage+':'+next);
    }else{
     if(!self.localBasisVerified||stage!=='requester'&&!self.peerReceiptVerified||stage!=='requester'&&cleanMessages.length!==4||stage==='requester'&&cleanMessages.length===2||stage==='requester'&&self.peerDecision==='allow'&&!self.peerReceiptVerified)fail();
     self.finalTexts.set(stage,result.content);
    }
    this.trace?.end(span,{respModel:BYOK_MODEL,routeKind:'openai-direct-byok',verifiedReal:false,protocolReply:true,finishReason:result.finishReason,contentChars:result.content.length,toolCalls:result.toolCalls.map(t=>t.function.name),usage:result.usage});
    return result;
   }catch(e){
    self.rejectIntegrity();this.trace?.fail(span,Error('BYOK provider request failed or was refused.'));
    throw Error('BYOK provider request failed or was refused.');
   }
  };
 }
}
