export const scenarios = ['success','failed','lost_after_commit','lost_before_commit','lookup_unavailable','declined'];
export const status = {pending:'pending',running:'running',done:'done',failed:'failed',unknown:'unknown',declined:'declined'};
export const initial = () => ({turns:[],ledger:{},next:1,active:null,remaining:3});
export function addRequest(s,scenario='success'){
 if(s.active!==null || s.remaining<=0 || s.turns.some(t=>t.kind==='action'&&t.status==='unknown') || !scenarios.includes(scenario))return s;
 const id='D-'+String(s.next).padStart(3,'0');
 return {...s,next:s.next+1,active:id,remaining:s.remaining-1,turns:[...s.turns,{id,kind:'action',status:'pending',scenario,checks:0}]};
}
const change=(s,id,updates)=>({...s,turns:s.turns.map(t=>t.id===id?{...t,...updates}:t)});
export function approve(s,id){
 const t=s.turns.find(t=>t.id===id);if(!t||t.status!=='pending'||s.active!==id)return s;
 return change(s,id,{status:'running'});
}
export function decline(s,id){
 const t=s.turns.find(t=>t.id===id);if(!t||t.status!=='pending'||s.active!==id)return s;
 return {...change(s,id,{status:'declined'}),active:null};
}
export function finish(s,id){
 const t=s.turns.find(t=>t.id===id);if(!t||t.status!=='running'||s.active!==id)return s;
 const committed=t.scenario==='success'||t.scenario==='lost_after_commit';
 const ledger=committed?{...s.ledger,[id]:{id,amount:18,receipt:'R-'+id.slice(2)}}:s.ledger;
 const result=t.scenario==='success'?'done':t.scenario==='failed'?'failed':'unknown';
 return {...change(s,id,{status:result,interrupted:result==='unknown'}),ledger,active:null};
}
export function stop(s,id){
 const t=s.turns.find(t=>t.id===id);if(!t||t.status!=='running'||s.active!==id)return s;
 const ledger=t.scenario==='lost_after_commit'||t.scenario==='success'?{...s.ledger,[id]:{id,amount:18,receipt:'R-'+id.slice(2)}}:s.ledger;
 return {...change(s,id,{status:'unknown',interrupted:true}),ledger,active:null};
}
export function check(s,id){
 const t=s.turns.find(t=>t.id===id);if(!t||t.status!=='unknown')return s;
 // A read-only deterministic lookup, not a replay of the original action.
 if(t.scenario==='lookup_unavailable')return change(s,id,{checks:t.checks+1,lastCheck:'unavailable',resolved:false});
 return change(s,id,{status:s.ledger[id]?'done':'failed',checks:t.checks+1,lastCheck:'confirmed',resolved:true});
}
export function addQuestion(s,topic='hours',failure=false){
 if(s.active!==null||s.remaining<=0||!['hours','sunday'].includes(topic))return s;
 const id='Q-'+String(s.next).padStart(3,'0');
 return {...s,next:s.next+1,remaining:s.remaining-1,turns:[...s.turns,{id,kind:'question',topic,status:failure?'failed':'done'}]};
}
export function addFollowup(s){return addQuestion(s,'hours',false)}
export function addFailedQuestion(s){return addQuestion(s,'sunday',true)}

// Explicit fixture prompts only; not an LLM or an open-ended order parser.
const normalizePrompt=text=>typeof text==='string'?text.trim().toLowerCase().normalize('NFKC').replace(/[?!.,؟،]/g,'').replace(/\s+/g,' '):'';
const prompts={
 order:['order the book','order the art of noticing','can you order a copy of the art of noticing for me','please order the art of noticing','أريد طلب كتاب the art of noticing','اطلب الكتاب','لطفاً کتاب the art of noticing را سفارش بده','سفارش کتاب','the art of noticing kitabını sipariş eder misin','kitabı sipariş et'],
 hours:['opening hours','what are your opening hours','ask about opening hours','ما ساعات العمل','ساعات العمل','ساعات کاری شما چیست','ساعات کاری','çalışma saatleriniz nedir','çalışma saatleri'],
 sunday:['sunday delivery','do you deliver on sundays','هل يتم التوصيل يوم الأحد','التوصيل يوم الأحد','یکشنبه‌ها ارسال دارید','ارسال یکشنبه','pazar günleri teslimat yapıyor musunuz','pazar teslimatı']
};
export function parseSandboxPrompt(text){
 const normalized=normalizePrompt(text);
 return Object.keys(prompts).find(k=>prompts[k].includes(normalized))??null;
}
export function submitSandboxPrompt(s,text,scenario){
 if(!normalizePrompt(text))return {state:s,reason:'empty'};
 if(s.active!==null)return {state:s,reason:'active'};
 if(s.remaining<=0)return {state:s,reason:'limit'};
 const kind=parseSandboxPrompt(text);
 if(!kind)return {state:s,reason:'unsupported'};
 if(kind==='order'&&s.turns.some(t=>t.kind==='action'&&t.status==='unknown'))return {state:s,reason:'unresolved'};
 const next=kind==='order'?addRequest(s,scenario):addQuestion(s,kind,false);
 return {state:next,reason:next===s?'unsupported':'accepted'};
}
export function restore(s,id){
 const t=s.turns.find(t=>t.id===id);
 if(!t||t.kind!=='question'||t.status!=='failed'||s.active!==null||s.remaining<=0)return s;
 return change({...s,remaining:s.remaining-1},id,{status:'done',resolved:true});
}

// Scenario changes are allowed until the user submits their approval.
export function selectPendingScenario(s,scenario){
 const action=s.turns.find(t=>t.id===s.active&&t.kind==='action'&&t.status==='pending');
 return action&&scenarios.includes(scenario)?change(s,action.id,{scenario}):s;
}
export const SESSION_VERSION=1;
export function serializeSession(s){return JSON.stringify({version:SESSION_VERSION,state:s});}
export function readSession(raw){
 if(typeof raw!=='string'||raw.length>100000)return null;
 try{
  const {version,state:s}=JSON.parse(raw);
  if(version!==SESSION_VERSION||!s||!Array.isArray(s.turns)||!s.ledger||typeof s.ledger!=='object'||Array.isArray(s.ledger)||!Number.isInteger(s.remaining)||s.remaining<0||s.remaining>3||!Number.isInteger(s.next)||s.next<1||s.turns.length>3)return null;
  const ids=new Set();let active=null;
  for(const t of s.turns){
   if(!t||typeof t.id!=='string'||!(/^[DQ]-\d{3,}$/.test(t.id))||ids.has(t.id))return null;
   ids.add(t.id);
   if(t.kind==='action'){
    if(!t.id.startsWith('D-')||!scenarios.includes(t.scenario)||!Object.hasOwn(status,t.status)||!Number.isInteger(t.checks)||t.checks<0)return null;
    if(t.status==='pending'||t.status==='running'){if(active!==null)return null;active=t.id;}
   }else if(t.kind!=='question'||!t.id.startsWith('Q-')||!['done','failed'].includes(t.status)||(t.topic!==undefined&&!['hours','sunday'].includes(t.topic)))return null;
  }
  if(s.active!==active||s.turns.some(t=>Number(t.id.slice(2))>=s.next))return null;
  for(const [id,receipt] of Object.entries(s.ledger)){
   const action=s.turns.find(t=>t.id===id&&t.kind==='action');
   if(!action||!['done','unknown'].includes(action.status)||receipt?.id!==id||receipt?.amount!==18||receipt?.receipt!=='R-'+id.slice(2))return null;
  }
  const running=s.turns.find(t=>t.status==='running');
  // Reload interrupted an in-memory simulated request. Preserve uncertainty.
  return running?stop(s,running.id):s;
 }catch{return null;}
}
