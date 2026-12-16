import assert from 'node:assert/strict';
import {test} from 'node:test';
import { overviewData, workspaceAssets, dateKey, officeSchedule, shiftDate, officeAbsenceEndLabel } from '../src/workspaceOverview';
import type {LeaveRequest, CompanyAsset} from '../src/types';
const me='person@example.com';
const request=(id:string, email=me, status:LeaveRequest['status']='Approved', dayType:LeaveRequest['dayType']='Full Day', startDate='2026-12-15', endDate=startDate):LeaveRequest=>({id,requestorEmail:email,requestorName:id,leaveType:'Annual Leave',status,dayType,startDate,endDate,reason:''});
test('overview uses the shared calendar, includes pending balances, and deduplicates out of office',()=>{
 const rows=[request('approved'),request('half',me,'Pending','AM','2026-12-16'),request('denied',me,'Denied','Full Day','2026-12-17'),request('other','other@example.com'),request('same-person')];
 const result=overviewData(rows,me,{},'2026-12-15');
 assert.equal(result.pending.length,1);assert.equal(result.myPending.length,1);assert.equal(result.outOfOffice.length,2);assert.equal(result.balances[0].used,2.5);
 const overridden=overviewData(rows,me,{'2026-12-15':{nameEn:'Company Holiday',nameMm:'',category:'company'}},'2026-12-15');
 assert.equal(overridden.outOfOffice.length,0);assert.equal(overridden.balances[0].used,.5);assert.equal(overridden.holidays[0].dateStr,'2026-12-15');
});
test('asset search and overview preserve non-admin visibility',()=>{
 const rows=[{id:'own',status:'Assigned',assignedEmployeeEmail:me},{id:'other',status:'Assigned',assignedEmployeeEmail:'other@example.com'},{id:'available',status:'Available',assignedEmployeeEmail:me},{id:'removed',status:'Assigned',assignedEmployeeEmail:me,deletedAt:1}] as CompanyAsset[];
 assert.deepEqual(workspaceAssets(rows,false,me).map(a=>a.id),['own']);assert.deepEqual(workspaceAssets(rows,true,me).map(a=>a.id),['own','other','available']);assert.deepEqual(workspaceAssets(rows,false,'').map(a=>a.id),[]);
});
test('Yangon date rolls over at local midnight',()=>assert.equal(dateKey(new Date('2026-12-14T18:00:00Z')),'2026-12-15'));

test('scheduled leave includes automatically recorded future and ongoing leave, not pending, denied or ended records',()=>{
 const rows=[request('later',me,'Approved','PM','2026-12-21'),request('old',me,'Approved','Full Day','2026-12-11'),request('pending',me,'Pending','Full Day','2026-12-16'),request('denied','other@example.com','Denied','Full Day','2026-12-16'),request('other','other@example.com','Approved','Full Day','2026-12-17'),request('ongoing',' PERSON@example.com ','Approved','Full Day','2026-12-14','2026-12-16'),request('today',me,'Approved','AM','2026-12-15')];
 const before=rows.map(r=>r.id);
 const result=overviewData(rows,me,{},'2026-12-15');
 assert.deepEqual(result.teamUpcoming.map(r=>r.id),['ongoing','today','other','later']);
 assert.deepEqual(result.upcoming.map(r=>r.id),['ongoing','today','later']);
 assert.deepEqual(rows.map(r=>r.id),before);
 assert.equal(result.pending.length,1); // Existing historical statuses are retained.
});


test('today and tomorrow count distinct employees, ongoing leave and half-day coverage',()=>{
 const rows=[request('Alice',me,'Approved','AM','2026-12-16'),request('Alice',' PERSON@example.com ','Approved','PM','2026-12-16'),request('Bob','bob@example.com','Approved','Full Day','2026-12-16','2026-12-18'),request('Carol','carol@example.com','Approved','AM','2026-12-17'),request('Dan','dan@example.com','Approved','PM','2026-12-17'),request('Pending','pending@example.com','Pending','Full Day','2026-12-17'),request('Denied','denied@example.com','Denied','Full Day','2026-12-17')];
 const before=JSON.stringify(rows);
 const result=officeSchedule(rows,'2026-12-16',{});
 assert.deepEqual(result.todayOffice.absences.map(x=>[x.requestorName,x.dayType]),[['Alice','Full Day'],['Bob','Full Day']]);
 assert.deepEqual(result.tomorrowOffice.absences.map(x=>[x.requestorName,x.dayType]),[['Bob','Full Day'],['Carol','AM'],['Dan','PM']]);
 assert.equal(result.nextOffice,null);
 assert.equal(JSON.stringify(rows),before);
});
test('Friday previews Monday and skips the weekend without counting spanning leave on closed days',()=>{
 const rows=[request('spanning',me,'Approved','Full Day','2026-12-18','2026-12-21')];
 const result=officeSchedule(rows,'2026-12-18',{});
 assert.equal(result.todayOffice.absences.length,1);
 assert.equal(result.tomorrowOffice.date,'2026-12-19');
 assert.match(result.tomorrowOffice.closedReason!,/Weekend/);
 assert.equal(result.tomorrowOffice.absences.length,0);
 assert.equal(result.nextOffice?.date,'2026-12-21');
 assert.equal(result.nextOffice?.absences.length,1);
});
test('dynamic company holidays are respected for both days and next working day',()=>{
 const rows=[request('Alice',me,'Approved','Full Day','2026-12-16','2026-12-21')];
 const holiday={nameEn:'Company Closure',nameMm:'',category:'company'} as const;
 const result=officeSchedule(rows,'2026-12-16',{'2026-12-16':holiday,'2026-12-17':holiday,'2026-12-18':holiday});
 assert.match(result.todayOffice.closedReason!,/Company Closure/);
 assert.match(result.tomorrowOffice.closedReason!,/Company Closure/);
 assert.equal(result.todayOffice.absences.length,0);
 assert.equal(result.tomorrowOffice.absences.length,0);
 assert.equal(result.nextOffice?.date,'2026-12-21');
 assert.equal(result.nextOffice?.absences.length,1);
 const reopened=officeSchedule(rows,'2026-12-16',{'2026-12-17':null});
 assert.equal(reopened.tomorrowOffice.closedReason,null);
 assert.equal(reopened.tomorrowOffice.absences.length,1);
});
test('date arithmetic crosses month, year and Yangon midnight',()=>{
 assert.equal(shiftDate('2026-12-31',1),'2027-01-01');
 assert.equal(shiftDate('2028-02-28',1),'2028-02-29');
 assert.equal(dateKey(new Date('2026-12-16T17:29:59Z')),'2026-12-16');
 assert.equal(dateKey(new Date('2026-12-16T17:30:00Z')),'2026-12-17');
});
test('all absentees are returned, including lists longer than six',()=>{
 const rows=Array.from({length:12},(_,i)=>request(`Person ${i}`,`person${i}@example.com`,'Approved','Full Day','2026-12-17'));
 const data=overviewData(rows,me,{},'2026-12-16');
 assert.equal(data.todayOffice.absences.length,0);
 assert.equal(data.tomorrowOffice.absences.length,12);
});


test('multi-day leave shows the actual requested end date on both daily lists and on its final day',()=>{
 const rows=[request('Alice',me,'Approved','Full Day','2026-12-16','2026-12-29'),request('Bob','bob@example.com','Approved','Full Day','2026-12-17'),request('Carol','carol@example.com','Approved','AM','2026-12-17')];
 const schedule=officeSchedule(rows,'2026-12-16',{});
 assert.equal(officeAbsenceEndLabel(schedule.todayOffice.absences[0],schedule.todayOffice.date),'Until Dec 29');
 assert.deepEqual(schedule.tomorrowOffice.absences.map(p=>[p.requestorName,officeAbsenceEndLabel(p,schedule.tomorrowOffice.date)]),[['Alice','Until Dec 29'],['Bob',null],['Carol',null]]);
 const final=officeSchedule(rows,'2026-12-29',{});
 assert.equal(officeAbsenceEndLabel(final.todayOffice.absences[0],final.todayOffice.date),'Until Dec 29');
 assert.equal(final.tomorrowOffice.absences.length,0);
});
test('single working day across a weekend or holiday has no multi-day label',()=>{
 const rows=[request('Friday',me,'Approved','Full Day','2026-12-18','2026-12-20'),request('Holiday span','other@example.com','Approved','Full Day','2026-12-17','2026-12-18')];
 const data=officeSchedule(rows,'2026-12-17',{'2026-12-18':{nameEn:'Company Closure',nameMm:'',category:'company'}});
 assert.equal(officeAbsenceEndLabel(data.todayOffice.absences[0],data.todayOffice.date),null);
 const friday=officeSchedule(rows,'2026-12-18',{});
 assert.equal(officeAbsenceEndLabel(friday.todayOffice.absences.find(p=>p.requestorName==='Friday')!,friday.todayOffice.date),null);
});
test('overlapping records retain the latest multi-day end date and cross-year labels include the year',()=>{
 const rows=[request('Alice',me,'Approved','Full Day','2026-12-16','2026-12-21'),request('Alice',me,'Approved','Full Day','2026-12-16','2026-12-29'),request('Alice',me,'Approved','AM','2026-12-16')];
 const data=officeSchedule(rows,'2026-12-16',{});
 assert.equal(data.todayOffice.absences.length,1);
 assert.equal(officeAbsenceEndLabel(data.todayOffice.absences[0],data.todayOffice.date),'Until Dec 29');
 const cross=officeSchedule([request('Alice',me,'Approved','Full Day','2026-12-30','2027-01-05')],'2026-12-30',{});
 assert.equal(officeAbsenceEndLabel(cross.todayOffice.absences[0],cross.todayOffice.date),'Until Jan 5, 2027');
});

test('office cards retain actual leave categories and half-day coverage without double counting employees',()=>{
 const rows:LeaveRequest[]=[
  {...request('Alice',me,'Approved','AM','2026-12-16'),leaveType:'Annual Leave'},
  {...request('Alice',me,'Approved','PM','2026-12-16'),leaveType:'Medical Leave'},
  {...request('Bob','bob@example.com','Approved','AM','2026-12-16'),leaveType:'Casual Leave'},
  {...request('Bob','bob@example.com','Approved','PM','2026-12-16'),leaveType:'Casual Leave'},
 ];
 const before=JSON.stringify(rows);
 const {todayOffice}=officeSchedule(rows,'2026-12-16',{});
 assert.equal(todayOffice.absences.length,2);
 assert.equal(todayOffice.absences[0].dayType,'Full Day');
 assert.deepEqual(todayOffice.absences[0].leavePeriods,[{leaveType:'Annual Leave',dayType:'AM'},{leaveType:'Medical Leave',dayType:'PM'}]);
 assert.deepEqual(todayOffice.absences[1].leavePeriods,[{leaveType:'Casual Leave',dayType:'Full Day'}]);
 assert.equal(JSON.stringify(rows),before);
});
