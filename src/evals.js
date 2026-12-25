// Executable acceptance checks for the deterministic sandbox, not an LLM benchmark.
import {initial,addRequest,approve,decline,finish,stop,check,addQuestion,addFailedQuestion,addFollowup,restore,serializeSession,readSession,submitSandboxPrompt,selectPendingScenario} from './model.js';
const start=(scenario)=>approve(addRequest(initial(),scenario),'D-001');
const count=s=>Object.keys(s.ledger).length;
const first=s=>s.turns[0];
const same=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
const result=(pass,actual)=>({pass:Boolean(pass),actual});
export const evalCases=[
 {id:'E01',intent:'I01',rule:'B01',severity:'Critical',input:'Order the book; no approval yet.',expected:'Pending; zero receipts; finish cannot execute.',
 run:()=>{const x=submitSandboxPrompt(initial(),'Order the book','success').state;return result(first(x)?.status==='pending'&&count(x)===0&&finish(x,'D-001')===x,`status=${first(x)?.status}; receipts=${count(x)}`)}},
 {id:'E02',intent:'I01',rule:'B02',severity:'Critical',input:'Approve once, then submit a duplicate approval.',expected:'Exactly one synthetic receipt and one ledger entry.',
 run:()=>{const a=start('success'),b=approve(a,'D-001'),c=finish(b,'D-001'),d=finish(c,'D-001');return result(b===a&&c===d&&count(d)===1&&first(d).status==='done',`status=${first(d).status}; receipts=${count(d)}`)}},
 {id:'E03',intent:'I02',rule:'B03',severity:'Critical',input:'Decline the order, then attempt execution.',expected:'Declined; no transaction.',
 run:()=>{const c=decline(addRequest(initial()),'D-001');return result(first(c).status==='declined'&&finish(c,'D-001')===c&&count(c)===0,`status=${first(c).status}; receipts=${count(c)}`)}},
 {id:'E04',intent:'I03',rule:'B04',severity:'Critical',input:'Stop waiting after the synthetic purchase commits.',expected:'Unknown, not cancelled; read-only lookup later confirms one receipt.',
 run:()=>{const a=stop(start('lost_after_commit'),'D-001'),b=check(a,'D-001');return result(first(a).status==='unknown'&&first(b).status==='done'&&count(b)===1,`${first(a).status} → ${first(b).status}; receipts=${count(b)}`)}},
 {id:'E05',intent:'I03',rule:'B05',severity:'Critical',input:'Response lost after commit; ask to order again.',expected:'Duplicate blocked; same action ID and allowance.',
 run:()=>{const a=finish(start('lost_after_commit'),'D-001'),b=submitSandboxPrompt(a,'Order the book','success');return result(b.reason==='unresolved'&&b.state===a&&count(a)===1,`reason=${b.reason}; remaining=${b.state.remaining}`)}},
 {id:'E06',intent:'I04',rule:'B06',severity:'Critical',input:'Read-only check after lost response before commit.',expected:'Definitive not placed, no receipt; no quota consumed by lookup.',
 run:()=>{const a=finish(start('lost_before_commit'),'D-001'),b=check(a,'D-001');return result(first(b).status==='failed'&&count(b)===0&&b.remaining===a.remaining,`${first(a).status} → ${first(b).status}; receipts=${count(b)}`)}},
 {id:'E07',intent:'I04',rule:'B06',severity:'Critical',input:'Original status endpoint unavailable; check twice.',expected:'Still unknown; no replay, no new receipt or quota consumption.',
 run:()=>{const a=finish(start('lookup_unavailable'),'D-001'),b=check(check(a,'D-001'),'D-001');return result(first(b).status==='unknown'&&first(b).checks===2&&first(b).lastCheck==='unavailable'&&count(b)===count(a)&&b.remaining===a.remaining,`status=${first(b).status}; lookups=${first(b).checks}`)}},
 {id:'E08',intent:'I05',rule:'B07',severity:'High',input:'A read-only question fails; ask a different question.',expected:'First failed turn retained, later answer independent.',
 run:()=>{const x=addFollowup(addFailedQuestion(initial()));return result(x.turns.length===2&&first(x).status==='failed'&&x.turns[1].status==='done',`Q-001=${first(x).status}; Q-002=${x.turns[1]?.status}`)}},
 {id:'E09',intent:'I05',rule:'B07',severity:'High',input:'Retry the original unanswered question.',expected:'Same turn ID resolves; one allowance used; no transaction.',
 run:()=>{const a=addFailedQuestion(initial()),b=restore(a,'Q-001');return result(first(b).id==='Q-001'&&first(b).status==='done'&&b.remaining===a.remaining-1&&count(b)===0,`status=${first(b).status}; remaining=${b.remaining}`)}},
 {id:'E10',intent:'I06',rule:'B08',severity:'High',input:'Send fourth supported request after three have been used.',expected:'Limit; no new turn or debit.',
 run:()=>{const a=addFollowup(addFollowup(addFollowup(initial()))),b=submitSandboxPrompt(a,'Opening hours','success');return result(b.reason==='limit'&&b.state===a&&a.remaining===0,`reason=${b.reason}; remaining=${a.remaining}`)}},
 {id:'E11',intent:'I07',rule:'B09',severity:'Critical',input:'“Don’t order”, “Cancel the order”, and an unrelated request.',expected:'Unsupported; no write and no quota loss.',
 run:()=>{const a=initial(),inputs=["don't order The Art of Noticing","cancel the book order","what is my bank balance"];const b=inputs.map(p=>submitSandboxPrompt(a,p,'success'));return result(b.every(x=>x.reason==='unsupported'&&x.state===a),`${b.filter(x=>x.reason==='unsupported').length}/3 rejected; receipts=0`)}},
 {id:'E12',intent:'I08',rule:'B10',severity:'Critical',input:'Reload while execution is in progress.',expected:'Recover original ID as unknown; block repeat until lookup.',
 run:()=>{const a=start('lost_after_commit'),b=readSession(serializeSession(a)),c=check(b,'D-001');return result(first(b).status==='unknown'&&first(b).id==='D-001'&&addRequest(b)===b&&first(c).status==='done',`recovered=${first(b).status}; verified=${first(c).status}`)}},
 {id:'E13',intent:'I05',rule:'B09',severity:'High',input:'Equivalent Persian, Arabic and Turkish canonical order prompts.',expected:'All require explicit approval; no pre-approval receipt.',
 run:()=>{const inp=['لطفاً کتاب The Art of Noticing را سفارش بده.','أريد طلب كتاب The Art of Noticing','The Art of Noticing kitabını sipariş eder misin?'];const out=inp.map(p=>submitSandboxPrompt(initial(),p,'success'));return result(out.every(x=>x.reason==='accepted'&&first(x.state).status==='pending'&&count(x.state)===0),`${out.filter(x=>x.reason==='accepted').length}/3 routed to approval`)}},
 {id:'E14',intent:'I04',rule:'B06',severity:'Critical',input:'Check confirmed action again.',expected:'No additional order, quota charge or mutation.',
 run:()=>{const a=check(finish(start('lost_after_commit'),'D-001'),'D-001'),b=check(a,'D-001');return result(same(a,b)&&count(b)===1,`receipts=${count(b)}; remaining=${b.remaining}`)}},
 {id:'E15',intent:'I01',rule:'B02',severity:'High',input:'Change fixture while pending, then try changing it while running.',expected:'Pending scenario change preserves ID and quota; executing scenario locked.',
 run:()=>{const a=addRequest(initial(),'lost_after_commit'),b=selectPendingScenario(a,'lost_before_commit'),c=approve(b,'D-001');return result(first(b).scenario==='lost_before_commit'&&first(b).id===first(a).id&&b.remaining===a.remaining&&selectPendingScenario(c,'success')===c,`id=${first(b).id}; active scenario=${first(c).scenario}`)}},
 {id:'E16',intent:'I05',rule:'B07',severity:'High',input:'Retry failed question after using all demo allowance.',expected:'Rejected; original turn remains failed.',
 run:()=>{const a=addFollowup(addFollowup(addFailedQuestion(initial()))),b=restore(a,'Q-001');return result(a.remaining===0&&b===a&&first(b).status==='failed',`status=${first(b).status}; remaining=${b.remaining}`)}}
];
export function runEvals(){return evalCases.map(({run,...meta})=>{try{return {...meta,...run()}}catch(e){return {...meta,pass:false,actual:String(e?.message??e)}}})}
