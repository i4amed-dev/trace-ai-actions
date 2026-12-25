import test from 'node:test';
import assert from 'node:assert/strict';
import {initial,addRequest,approve,decline,finish,stop,check,addFollowup,addFailedQuestion,restore} from './model.js';
const start=(scenario)=>approve(addRequest(initial(),scenario),'D-001');
test('no execution before approval',()=>{let s=addRequest(initial());assert.equal(finish(s,'D-001'),s);assert.equal(Object.keys(s.ledger).length,0)});
test('only one pending action and repeat approval ignored',()=>{let s=start('success');assert.equal(addRequest(s),s);assert.equal(approve(s,'D-001'),s)});
test('success produces one receipt',()=>{let s=finish(start('success'),'D-001');assert.equal(s.turns[0].status,'done');assert.equal(Object.keys(s.ledger).length,1);assert.equal(finish(s,'D-001'),s)});
test('known failure has no receipt',()=>{let s=finish(start('failed'),'D-001');assert.equal(s.turns[0].status,'failed');assert.equal(Object.keys(s.ledger).length,0)});
test('lost response after committing stays unknown until lookup',()=>{let s=finish(start('lost_after_commit'),'D-001');assert.equal(s.turns[0].status,'unknown');let r=check(s,'D-001');assert.equal(r.turns[0].status,'done');assert.equal(Object.keys(r.ledger).length,1);assert.equal(check(r,'D-001'),r)});
test('lost response before commit resolves to known failure',()=>{let s=check(finish(start('lost_before_commit'),'D-001'),'D-001');assert.equal(s.turns[0].status,'failed');assert.equal(Object.keys(s.ledger).length,0)});
test('stopping is not cancelling the action',()=>{let s=stop(start('lost_after_commit'),'D-001');assert.equal(s.turns[0].status,'unknown');assert.equal(check(s,'D-001').turns[0].status,'done')});
test('declined action cannot execute',()=>{let s=decline(addRequest(initial()),'D-001');assert.equal(s.turns[0].status,'declined');assert.equal(finish(s,'D-001'),s)});
test('next question preserves previous failed turn',()=>{let s=addFollowup(addFailedQuestion(initial()));assert.equal(s.turns[0].status,'failed');assert.equal(s.turns[1].status,'done')});
test('retry read-only question after failure',()=>{let s=restore(addFailedQuestion(initial()),'Q-001');assert.equal(s.turns[0].status,'done');assert.equal(s.remaining,1)});
test('demo answer limit is enforced',()=>{let s=addFollowup(addFollowup(addFollowup(initial())));assert.equal(s.remaining,0);assert.equal(addRequest(s),s);assert.equal(addFollowup(s),s)});
test('unknown action survives followup and read-only check',()=>{let s=addFollowup(finish(start('lost_after_commit'),'D-001'));assert.equal(s.turns[0].status,'unknown');assert.equal(check(s,'D-001').turns[0].status,'done');assert.equal(Object.keys(s.ledger).length,1)});

test('unresolved outcome blocks a second simulated order',()=>{let s=finish(start('lost_after_commit'),'D-001');assert.equal(addRequest(s),s);let r=check(s,'D-001');assert.notEqual(addRequest(r),r)});


import {selectPendingScenario, serializeSession, readSession} from './model.js';
test('changing a pending scenario preserves approval and quota',()=>{
 let s=addRequest(initial(),'lost_after_commit');let next=selectPendingScenario(s,'lost_before_commit');
 assert.equal(next.turns[0].scenario,'lost_before_commit');assert.equal(next.turns[0].id,s.turns[0].id);assert.equal(next.remaining,s.remaining);
 next=approve(next,next.active);assert.equal(selectPendingScenario(next,'success'),next);
});
test('session roundtrip retains unknown outcome and receipt evidence',()=>{
 let s=addRequest(initial(),'lost_after_commit');s=finish(approve(s,s.active),s.active);
 let restored=readSession(serializeSession(s));assert.deepEqual(restored,s);
 assert.equal(check(restored,restored.turns[0].id).turns[0].status,'done');
});
test('reload during running becomes unknown, not success or a replay',()=>{
 let s=addRequest(initial(),'lost_before_commit');s=approve(s,s.active);let restored=readSession(serializeSession(s));
 assert.equal(restored.turns[0].status,'unknown');assert.equal(restored.active,null);assert.equal(addRequest(restored,'success'),restored);
 assert.equal(check(restored,restored.turns[0].id).turns[0].status,'failed');
});
test('invalid or incompatible session data is rejected',()=>{
 assert.equal(readSession('{'),null);assert.equal(readSession(JSON.stringify({version:99,state:initial()})),null);
 assert.equal(readSession(serializeSession({...initial(),remaining:9})),null);
});

import {parseSandboxPrompt,submitSandboxPrompt} from './model.js';
test('unsupported and negated prompt never run an order or consume quota',()=>{
 let s=initial();for(const prompt of ["don't order The Art of Noticing","cancel the book order","how much is my bank balance"]){
  assert.equal(submitSandboxPrompt(s,prompt,'success').state,s);assert.equal(parseSandboxPrompt(prompt),null);
 }
});
test('recognized prompts create a canonical fixture and retain approval gate',()=>{
 let s=initial();let r=submitSandboxPrompt(s,'Can you order a copy of The Art of Noticing for me?','success');
 assert.equal(r.reason,'accepted');assert.equal(r.state.turns[0].status,'pending');assert.equal(Object.keys(r.state.ledger).length,0);
 let q=submitSandboxPrompt(s,'Sunday delivery','success').state;assert.equal(q.turns[0].topic,'sunday');assert.equal(q.turns[0].status,'done');
});
test('inconclusive status lookup cannot resolve or allow a duplicate action',()=>{
 let s=addRequest(initial(),'lookup_unavailable');s=finish(approve(s,s.active),s.active);
 let r=check(s,s.turns[0].id);assert.equal(r.turns[0].status,'unknown');assert.equal(r.turns[0].lastCheck,'unavailable');
 assert.equal(r.turns[0].checks,1);assert.equal(r.remaining,s.remaining);assert.equal(submitSandboxPrompt(r,'Order the book','success').state,r);
 assert.equal(submitSandboxPrompt(r,'Opening hours','success').reason,'accepted');
});
test('prompt availability respects an active approval and exhausted allowance',()=>{
 let s=addRequest(initial(),'success');assert.equal(submitSandboxPrompt(s,'Opening hours','success').reason,'active');
 s=addFollowup(addFollowup(addFollowup(initial())));assert.equal(submitSandboxPrompt(s,'Opening hours','success').reason,'limit');
});

test('Persian and Turkish quick prompts are canonical, negation stays unsupported',()=>{
 const fa=['لطفاً کتاب The Art of Noticing را سفارش بده.','ساعات کاری شما چیست؟','یکشنبه‌ها ارسال دارید؟'];
 const tr=['The Art of Noticing kitabını sipariş eder misin?','Çalışma saatleriniz nedir?','Pazar günleri teslimat yapıyor musunuz?'];
 for(const prompts of [fa,tr]){
  const order=submitSandboxPrompt(initial(),prompts[0],'success');
  assert.equal(order.reason,'accepted'); assert.equal(order.state.turns[0].status,'pending');
  assert.equal(submitSandboxPrompt(initial(),prompts[1],'success').state.turns[0].topic,'hours');
  assert.equal(submitSandboxPrompt(initial(),prompts[2],'success').state.turns[0].topic,'sunday');
 }
 for(const prompt of ['کتاب را سفارش نده','Kitabı sipariş etme']){
  const result=submitSandboxPrompt(initial(),prompt,'success');assert.equal(result.reason,'unsupported');assert.equal(result.state.remaining,3);
 }
});
