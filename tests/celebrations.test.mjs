import test from 'node:test';
import assert from 'node:assert/strict';
import {celebrationToday,isDateKey,nextCelebration,upcomingBirthdays,upcomingAnniversaries} from '../src/celebrations.mjs';
import endpoint from '../api/celebrations.js';
const today='2026-12-16';
const row=(employee_name,birth_month,birth_day,active=true)=>({employee_name,birth_month,birth_day,active,notes:'private note'});
test('Yangon calendar changes at midnight, independent of the browser zone',()=>{
  assert.equal(celebrationToday(new Date('2026-12-16T17:29:59Z')),today);
  assert.equal(celebrationToday(new Date('2026-12-16T17:30:00Z')),'2026-12-17');
});
test('birthdays: today, tomorrow, 30-day boundary and next year',()=>{
  const events=upcomingBirthdays([row('Today',12,16),row('Tomorrow',12,17),row('Next Year',1,5),row('Day 30',1,15),row('Day 31',1,16),row('Yesterday',12,15)],today);
  assert.deepEqual(events.map(e=>[e.name,e.daysAway,e.date]),[['Today',0,today],['Tomorrow',1,'2026-12-17'],['Next Year',20,'2027-01-05'],['Day 30',30,'2027-01-15']]);
});
test('inactive/invalid/duplicate records are excluded and private notes are not returned',()=>{
  const events=upcomingBirthdays([row('Alice',12,16),row(' Alice ',12,16),row('inactive',12,16,false),row('invalid',2,30),row('',12,16),row('bad',12,'16')],today);
  assert.equal(events.length,1);assert.equal(events[0].name,'Alice');assert.equal('notes' in events[0],false);assert.equal('birth_month' in events[0],false);assert.equal('years' in events[0],false);
});
test('February 29 is observed on February 28 in common years',()=>{
  assert.equal(nextCelebration(2,29,'2027-02-27').date,'2027-02-28');
  assert.equal(nextCelebration(2,29,'2028-02-27').date,'2028-02-29');
  assert.equal(isDateKey('2027-02-29'),false);assert.equal(isDateKey('2028-02-29'),true);
});
test('anniversaries require confirmed dates and at least one year of service',()=>{
  const member=(name,date,status='Active')=>({id:name,name,employmentStartDate:date,status});
  const events=upcomingAnniversaries([member('One','2025-12-16'),member('Two','2025-01-04'),member('New','2026-12-16'),member('Future','2027-01-02'),member('Former','2024-12-16','Deactivated'),member('Invalid','2023-02-30'),member('Unknown',null)],today);
  assert.deepEqual(events.map(e=>[e.name,e.years,e.date]),[['One',1,today],['Two',2,'2027-01-04']]);
});
const req=(token='test-token',method='GET')=>new Request('https://workspace.example/api/celebrations',{method,headers:token?{Authorization:`Bearer ${token}`}:{}});
const reply=(value,status=200)=>new Response(JSON.stringify(value),{status});
const memberDoc=(status='Active')=>[{document:{fields:{email:{stringValue:'employee@example.com'},status:{stringValue:status}}}}];
const mock=async(t,impl,fn)=>{const oldFetch=globalThis.fetch;const key=process.env.CODEBYTE_N8N_API_KEY;const hook=process.env.CODEBYTE_BIRTHDAY_WEBHOOK_URL;const secret=process.env.CODEBYTE_BIRTHDAY_WEBHOOK_SECRET;globalThis.fetch=impl;delete process.env.CODEBYTE_BIRTHDAY_WEBHOOK_URL;delete process.env.CODEBYTE_BIRTHDAY_WEBHOOK_SECRET;process.env.CODEBYTE_N8N_API_KEY='server-only-test-key';try{await fn();}finally{globalThis.fetch=oldFetch;for(const [k,v] of Object.entries({CODEBYTE_N8N_API_KEY:key,CODEBYTE_BIRTHDAY_WEBHOOK_URL:hook,CODEBYTE_BIRTHDAY_WEBHOOK_SECRET:secret})) {if(v===undefined) delete process.env[k];else process.env[k]=v;}}};
const account=()=>reply({users:[{email:'employee@example.com',emailVerified:true}]});
test('unauthenticated requests never reach upstream services',async t=>mock(t,()=>{throw Error('must not fetch')},async()=>{const r=await endpoint.fetch(req(''));assert.equal(r.status,401);assert.equal(r.headers.get('Cache-Control'),'private, no-store, max-age=0');assert.equal((await endpoint.fetch(req('','POST'))).status,405);}));
test('verified non-members and deactivated users cannot query the birthday roster',async t=>{for(const roster of [[],memberDoc('Deactivated')]) {let calls=0;await mock(t,(url)=>{calls++;return String(url).includes('identitytoolkit')?account():reply(roster);},async()=>assert.equal((await endpoint.fetch(req())).status,403));assert.equal(calls,2);}});
test('unverified accounts cannot reach roster lookup',async t=>mock(t,()=>reply({users:[{email:'employee@example.com',emailVerified:false}]}),async()=>assert.equal((await endpoint.fetch(req())).status,403)));
test('missing configuration reports unavailable without returning fake data',async t=>mock(t,(url)=>String(url).includes('identitytoolkit')?account():reply(memberDoc()),async()=>{delete process.env.CODEBYTE_N8N_API_KEY;const r=await endpoint.fetch(req());assert.equal(r.status,503);assert.deepEqual(await r.json(),{status:'not-configured'});}));
test('authenticated API reads paginate and return sanitized upcoming events only',async t=>{let count=0;const d=celebrationToday();const [year,month,day]=d.split('-').map(Number);await mock(t,(url,opts)=>{const u=String(url);if(u.includes('identitytoolkit'))return account();if(u.includes('firestore.googleapis'))return reply(memberDoc());assert.equal(opts.headers['X-N8N-API-KEY'],'server-only-test-key');assert.match(u,/\/api\/v1\/data-tables\/[^/]+\/rows/);count++;return reply(count===1?{data:[row('Birthday today',month,day)],nextCursor:'page2'}:{data:[row('Inactive',month,day,false)],nextCursor:null});},async()=>{const r=await endpoint.fetch(req());assert.equal(r.status,200);const data=await r.json();assert.equal(data.events.length,1);assert.equal(data.events[0].name,'Birthday today');assert.equal(data.events[0].daysAway,0);assert.ok(!JSON.stringify(data).includes('private note'));assert.ok(!JSON.stringify(data).includes('server-only-test-key'));});assert.equal(count,2);});
test('dedicated webhook mode sends only the scoped header, not the API key or Firebase token',async t=>mock(t,(url,opts)=>{const u=String(url);if(u.includes('identitytoolkit'))return account();if(u.includes('firestore.googleapis'))return reply(memberDoc());assert.equal(opts.headers['X-CodeByte-Birthday-Key'],'test-secret');assert.equal(opts.headers['X-N8N-API-KEY'],undefined);assert.equal(opts.headers.Authorization,undefined);return reply({rows:[]});},async()=>{process.env.CODEBYTE_BIRTHDAY_WEBHOOK_URL='https://n8n.example/webhook/birthdays';process.env.CODEBYTE_BIRTHDAY_WEBHOOK_SECRET='test-secret';assert.equal((await endpoint.fetch(req())).status,200);}));
