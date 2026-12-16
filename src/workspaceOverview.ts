import type { CompanyAsset, LeaveRequest } from './types';
import { getDaysDifference } from './types';
import { getBurmeseHolidaysInRange, type HolidayOverrides } from './data/burmeseHolidays';

const normalized = (email?: string | null) => (email || '').trim().toLowerCase();
export function workspaceAssets(assets: CompanyAsset[], isAdmin: boolean, email: string) {
  return assets.filter(a => !(a as CompanyAsset & {deletedAt?: unknown}).deletedAt && (isAdmin || (a.status === "Assigned" && !!normalized(email) && normalized(a.assignedEmployeeEmail) === normalized(email))));
}
export function dateKey(date: Date) {
  const parts = new Intl.DateTimeFormat('en-CA', {timeZone: 'Asia/Yangon', year: 'numeric', month: '2-digit', day: '2-digit'}).formatToParts(date);
  const part = (name:string) => parts.find(p=>p.type===name)?.value;
  return `${part('year')}-${part('month')}-${part('day')}`;
}
export function overviewData(requests: LeaveRequest[], email: string, overrides: HolidayOverrides, today: string) {
  const my = requests.filter(r => normalized(r.requestorEmail) === normalized(email));
  const currentYear = today.slice(0,4);
  // Same balance semantics as the existing leave balance widget (includes pending leave).
  const active = my.filter(r => r.status !== 'Denied' && (r.startDate?.slice(0,4) === currentYear || r.endDate?.slice(0,4) === currentYear));
  const weight = (types: string[]) => active.reduce((total,r) => total + (types.includes(r.leaveType) ? getDaysDifference(r.startDate,r.endDate,overrides) * ((r.dayType === 'AM' || r.dayType === 'PM') ? .5 : 1) : 0),0);
  const pending = requests.filter(r => r.status === 'Pending').sort((a,b) => a.startDate.localeCompare(b.startDate));
  const upcoming = my.filter(r => r.status !== 'Denied' && r.endDate >= today).sort((a,b) => a.startDate.localeCompare(b.startDate));
  const out = requests.filter(r => r.status === 'Approved' && r.startDate <= today && r.endDate >= today && getDaysDifference(today,today,overrides) > 0);
  const outOfOffice = [...new Map(out.map(r => [normalized(r.requestorEmail),r])).values()];
  const end = new Date(`${today}T00:00:00Z`); end.setUTCDate(end.getUTCDate()+90);
  return {pending, myPending: pending.filter(r => normalized(r.requestorEmail) === normalized(email)), upcoming, outOfOffice, holidays: getBurmeseHolidaysInRange(today,end.toISOString().slice(0,10),overrides), balances: [{name:'Annual',used:weight(['Annual Leave']),limit:10},{name:'Casual',used:weight(['Casual Leave','Urgent Leave']),limit:6},{name:'Medical',used:weight(['Medical Leave']),limit:24}]};
}
