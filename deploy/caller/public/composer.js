// Local, finite contest lookup. Never sends a raw query to a network service.
// Aliases are navigation labels only, not official contest names or proof.
const ALIASES=Object.freeze({
 'open-web':['agentic web','开放智能体网络','开放智能体网络挑战'],
 'forge':['forgehacks','forge hacks'],
 'future':['future agi'],
 'modelscope':['魔搭','modelscope'],
 'twilio-voice-2027':['twilio voice'],
 'pico-space-2027':['pico space'],
 'cloud9-jetbrains-2027':['cloud9','jetbrains'],
 'cosmo-2027':['cosmo'],
 'machine-age-2027':['machine age'],
 'developerweek-2027':['developerweek','developer week'],
 'united-hacks-v8':['united hacks'],
 'hackrise-2027':['hackrise'],
 'mozilla-speaking-2027':['mozilla','speaking fast and slow'],
 'nasa-data-discovery-2027':['nasa','data to discovery','美国宇航局数据'],
 'social-science-predictions-2027':['social science','prediction league'],
 'qnx-global-2026':['qnx']
});
const n=s=>s.normalize('NFKC').toLocaleLowerCase('en-US').replace(/[^\p{L}\p{N}]+/gu,' ').trim();
const labels=e=>[e.id,e.name,...(Object.hasOwn(ALIASES,e.id)?ALIASES[e.id]:[])].map(n);
export function lookupContests(raw,events){
 if(typeof raw!=='string'||raw.length>80||/[\u0000-\u001f\u007f<>@]/u.test(raw)||/https?:\/\//iu.test(raw))return {kind:'invalid',ids:[]};
 if(!raw.trim())return {kind:'empty',ids:[]};
 const q=n(raw);
 if(!q||Array.from(q).length<2)return {kind:'too-short',ids:[]};
 const exact=events.filter(e=>labels(e).includes(q));
 const hits=exact.length?exact:events.filter(e=>q.split(' ').every(tok=>labels(e).some(label=>label.includes(tok))));
 return {kind:hits.length===0?'none':hits.length===1?'unique':'ambiguous',ids:hits.map(e=>e.id)};
}
export const VIEW_LABELS=Object.freeze({overview:'All evidence',deadline:'Deadline & prize',eligibility:'AI use & eligibility',version:'Version identity'});
export const VIEW_RULES=Object.freeze({
 overview:Object.freeze([]),
 deadline:Object.freeze(['registration-deadline','submission-deadline','cash-prize']),
 eligibility:Object.freeze(['ai-assistance','entry-restrictions','student-policy','age-policy','team-limit']),
 version:Object.freeze([])
});
export function viewIntent(id){return Object.hasOwn(VIEW_LABELS,id)?id:'overview'}
