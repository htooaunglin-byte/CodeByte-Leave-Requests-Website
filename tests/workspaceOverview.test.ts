import assert from 'node:assert/strict';
import {test} from 'node:test';
import { overviewData, workspaceAssets, dateKey } from '../src/workspaceOverview';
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
