import assert from 'node:assert/strict';
import {test} from 'node:test';
import {applyGroupChange, parseCohortDates, readEmployeeGrouping, type EmployeeGrouping} from '../src/employeeGroups';
import {cohortMilestones} from '../src/cohortAnniversaries';
import {nextAnnualMilestone} from '../src/celebrations.mjs';
import type {TeamMember} from '../src/types';
const today='2026-12-16';
const group:EmployeeGrouping={groups:[{id:'a',name:'Example 1',anniversaryStartDate:'2025-08-03'},{id:'b',name:'Example 2',anniversaryStartDate:'2026-02-04'},{id:'c',name:'Example 3',anniversaryStartDate:'2026-10-03'},{id:'d',name:'Example 4',anniversaryStartDate:'2026-10-07'}],assignments:{}};
const member=(id:string, date?:string, status:'Active'|'Deactivated'='Active',email=`${id}@example.com`):TeamMember=>({id,name:id,email,role:'',employmentStartDate:date,status});
test('one annual milestone per cohort, including beyond 30 days, sorted by next date',()=>{
  const members=[member('a1'),member('b1'),member('b2'),member('b3'),member('b4'),member('b5'),member('c1'),member('d1')];
  const grouping={...group,assignments:{a1:'a',b1:'b',b2:'b',b3:'b',b4:'b',b5:'b',c1:'c',d1:'d'}};
  const events=cohortMilestones(grouping,members,today);
  assert.deepEqual(events.map(e=>[e.name,e.date,e.years,e.members.length]),[['Example 2','2027-02-04',1,5],['Example 1','2027-08-03',2,1],['Example 3','2027-10-03',1,1],['Example 4','2027-10-07',1,1]]);
  assert.equal(events[0].daysAway,50);
  assert.deepEqual(events[0].members.map(m=>m.name),['b1','b2','b3','b4','b5']);
  assert.equal(cohortMilestones(grouping,members,'2027-02-04')[0].daysAway,0);
  assert.equal(cohortMilestones(grouping,members,'2028-02-04')[0].years,2);
});
test('membership follows live groups, excluding leaders and deactivated employees, with no empty cards',()=>{
  const g={...group,assignments:{a1:'a',a2:'a',a3:'a',a4:'b'}};
  const members=[member('a1'),member('a2',undefined,'Deactivated'),member('a3',undefined,'Active','samson@code-byte.io'),member('a4')];
  const events=cohortMilestones(g,members,today);
  assert.deepEqual(events.map(e=>[e.id,e.members.map(m=>m.id)]),[['b',['a4']],['a',['a1']]]);
  const changed=applyGroupChange(g,{type:'assign',ids:['a4'],groupId:'a'});
  assert.deepEqual(cohortMilestones(changed,members,today).map(e=>[e.id,e.members.map(m=>m.id)]),[['a',['a1','a4']]]);
});
test('unanimous confirmed member dates can be reused, but conflicting or missing dates are not guessed',()=>{
  const g={groups:[{id:'g',name:'Group'}],assignments:{a:'g',b:'g'}};
  const people=[member('a','2025-01-05'),member('b','2025-01-05')];
  assert.equal(cohortMilestones(g,people,today)[0].date,'2027-01-05');
  assert.equal(cohortMilestones(g,[people[0],member('b','2025-01-06')],today).length,0);
  assert.equal(cohortMilestones(g,[people[0],member('b')],today).length,0);
  const disabled=applyGroupChange(g,{type:'set-anniversary-date',id:'g',date:null});
  assert.equal(cohortMilestones(disabled,people,today).length,0);
  const explicit=applyGroupChange(g,{type:'set-anniversary-date',id:'g',date:'2025-07-01'});
  assert.equal(cohortMilestones(explicit,people,today)[0].date,'2027-07-01');
});
test('first anniversary, leap day and annual rollover use date-only arithmetic',()=>{
  assert.equal(nextAnnualMilestone(today,today)?.date,'2027-12-16');
  assert.equal(nextAnnualMilestone('2024-02-29','2027-02-28')?.years,3);
  assert.equal(nextAnnualMilestone('2024-02-29','2027-03-01')?.date,'2028-02-29');
  assert.equal(nextAnnualMilestone('2027-01-01',today),null);
  assert.equal(nextAnnualMilestone('2026-02-30',today),null);
});
test('date import is atomic, preserves group IDs and membership, rejects conflicts and unknown groups',()=>{
  const g:EmployeeGrouping={groups:[{id:'a',name:'Example 1'},{id:'b',name:'Example 2'}],assignments:{a1:'a',b1:'b'}};
  const entries=parseCohortDates('Example 1,2025-08-03\r\nExample 2,2026-02-04');
  const updated=applyGroupChange(g,{type:'import-anniversary-dates',entries});
  assert.deepEqual(updated.assignments,g.assignments);
  assert.equal(updated.groups[1].anniversaryStartDate,'2026-02-04');
  assert.deepEqual(readEmployeeGrouping(updated),updated);
  assert.equal(g.groups[0].anniversaryStartDate,undefined);
  assert.throws(()=>applyGroupChange(updated,{type:'import-anniversary-dates',entries:[{name:'Example 1',date:'2025-07-01'}]}),/different date/);
  assert.throws(()=>applyGroupChange(g,{type:'import-anniversary-dates',entries:[entries[0],{name:'Missing',date:'2025-02-01'}]}),/not found/);
  assert.throws(()=>parseCohortDates('Example 1,2025-02-30'),/confirmed/);
  assert.throws(()=>parseCohortDates('Example 1,2025-01-01\nexample 1,2025-01-01'),/unique/);
  assert.equal(applyGroupChange(updated,{type:'rename',id:'b',name:'New name'}).groups[1].anniversaryStartDate,'2026-02-04');
});
