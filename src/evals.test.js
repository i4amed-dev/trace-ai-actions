import test from 'node:test';
import assert from 'node:assert/strict';
import {evalCases,runEvals} from './evals.js';
for(const c of evalCases)test('Acceptance '+c.id+' · '+c.input,()=>{const r=c.run();assert.equal(r.pass,true,r.actual)});
test('Every acceptance case has a unique ID, intent, rule and observed result',()=>{const rows=runEvals();assert.equal(new Set(rows.map(x=>x.id)).size,evalCases.length);assert.ok(rows.every(x=>x.intent&&x.rule&&x.expected&&x.actual&&typeof x.pass==='boolean'))});
