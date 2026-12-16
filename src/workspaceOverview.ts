import type { CompanyAsset, LeaveRequest } from './types';
import { getDaysDifference } from './types';
import { getBurmeseHoliday, getBurmeseHolidaysInRange, type HolidayOverrides } from './data/burmeseHolidays';

const normalized = (email?: string | null) => (email || '').trim().toLowerCase();
export function workspaceAssets(assets: CompanyAsset[], isAdmin: boolean, email: string) {
  return assets.filter(a => !(a as CompanyAsset & {deletedAt?: unknown}).deletedAt && (isAdmin || (a.status === "Assigned" && !!normalized(email) && normalized(a.assignedEmployeeEmail) === normalized(email))));
}
export function dateKey(date: Date) {
  const parts = new Intl.DateTimeFormat('en-CA', {timeZone: 'Asia/Yangon', year: 'numeric', month: '2-digit', day: '2-digit'}).formatToParts(date);
  const part = (name:string) => parts.find(p=>p.type===name)?.value;
  return `${part('year')}-${part('month')}-${part('day')}`;
}
// Calendar arithmetic uses date-only UTC values, not the browser's local timezone.
export function shiftDate(date: string, days: number): string {
  const value = new Date(`${date}T00:00:00Z`);
  value.setUTCDate(value.getUTCDate() + days);
  return value.toISOString().slice(0, 10);
}
export type OfficeAbsence = {
  key: string;
  requestorName: string;
  dayType: 'Full Day' | 'AM' | 'PM';
  endDate: string;
  // Preserve the leave category and half-day coverage when records overlap.
  leavePeriods: {leaveType: LeaveRequest['leaveType']; dayType: 'Full Day' | 'AM' | 'PM'}[];
  // Last recorded end date of a multi-working-day request covering this date.
  multiDayEndDate: string | null;
};
export type OfficeDay = {
  date: string;
  closedReason: string | null;
  absences: OfficeAbsence[];
};
function officeClosedReason(date: string, overrides: HolidayOverrides): string | null {
  if (getDaysDifference(date, date, overrides) > 0) return null;
  const holiday = getBurmeseHoliday(date, overrides);
  return holiday ? `Office holiday: ${holiday.nameEn}` : 'Office closed · Weekend';
}
export function officeDay(requests: LeaveRequest[], date: string, overrides: HolidayOverrides): OfficeDay {
  const closedReason = officeClosedReason(date, overrides);
  const people = new Map<string, OfficeAbsence>();
  if (!closedReason) {
    for (const r of requests) {
      if (r.status !== 'Approved' || !r.startDate || !r.endDate || r.startDate > date || r.endDate < date) continue;
      const key = normalized(r.requestorEmail) || r.id;
      const name = r.requestorName?.trim() || r.requestorEmail || 'Employee';
      const dayType = r.dayType === 'AM' || r.dayType === 'PM' ? r.dayType : 'Full Day';
      const previous = people.get(key);
      // Use the shared working-day calculation, not elapsed calendar days.
      // Keep the label visible on the final day of a multi-day request, too.
      const multiDayEndDate = getDaysDifference(r.startDate, r.endDate, overrides) > 1 ? r.endDate : null;
      const previousMultiDayEnd = previous?.multiDayEndDate ?? null;
      const leavePeriods: OfficeAbsence['leavePeriods'] = [...(previous?.leavePeriods ?? [])];
      const typeIndex = leavePeriods.findIndex(period => period.leaveType === r.leaveType);
      if (typeIndex < 0) leavePeriods.push({leaveType: r.leaveType, dayType});
      else if (leavePeriods[typeIndex].dayType !== dayType) leavePeriods[typeIndex] = {leaveType: r.leaveType, dayType: 'Full Day'};
      // An AM and PM record for the same person together cover the full day.
      people.set(key, {key, requestorName: previous?.requestorName || name,
        dayType: previous && previous.dayType !== dayType ? 'Full Day' : dayType,
        endDate: previous && previous.endDate > r.endDate ? previous.endDate : r.endDate,
        leavePeriods,
        multiDayEndDate: previousMultiDayEnd && (!multiDayEndDate || previousMultiDayEnd > multiDayEndDate) ? previousMultiDayEnd : multiDayEndDate});
    }
  }
  return {date, closedReason, absences: [...people.values()].sort((a,b)=>a.requestorName.localeCompare(b.requestorName))};
}
export function officeAbsenceEndLabel(person: OfficeAbsence, date: string): string | null {
  if (!person.multiDayEndDate) return null;
  const end = person.multiDayEndDate;
  const label = new Intl.DateTimeFormat('en-US', {
    day: 'numeric', month: 'short', timeZone: 'UTC',
    ...(end.slice(0, 4) !== date.slice(0, 4) ? {year: 'numeric'} : {}),
  }).format(new Date(`${end}T00:00:00Z`));
  return `Until ${label}`;
}
export function officeSchedule(requests: LeaveRequest[], today: string, overrides: HolidayOverrides) {
  const todayOffice = officeDay(requests, today, overrides);
  const tomorrow = shiftDate(today, 1);
  const tomorrowOffice = officeDay(requests, tomorrow, overrides);
  // Keep tomorrow visible even when closed, and give a useful next-workday preview.
  let nextOffice: OfficeDay | null = null;
  if (tomorrowOffice.closedReason) {
    for (let offset = 2; offset <= 366; offset++) {
      const date = shiftDate(today, offset);
      if (!officeClosedReason(date, overrides)) {
        nextOffice = officeDay(requests, date, overrides);
        break;
      }
    }
  }
  return {todayOffice, tomorrowOffice, nextOffice};
}
export function overviewData(requests: LeaveRequest[], email: string, overrides: HolidayOverrides, today: string) {
  const my = requests.filter(r => normalized(r.requestorEmail) === normalized(email));
  const currentYear = today.slice(0,4);
  // Same balance semantics as the existing leave balance widget (includes pending leave).
  const active = my.filter(r => r.status !== 'Denied' && (r.startDate?.slice(0,4) === currentYear || r.endDate?.slice(0,4) === currentYear));
  const weight = (types: string[]) => active.reduce((total,r) => total + (types.includes(r.leaveType) ? getDaysDifference(r.startDate,r.endDate,overrides) * ((r.dayType === 'AM' || r.dayType === 'PM') ? .5 : 1) : 0),0);
  const pending = requests.filter(r => r.status === 'Pending').sort((a,b) => a.startDate.localeCompare(b.startDate));
  // Submission already records Approved leave; only scheduled, confirmed records belong here.
  const teamUpcoming = requests.filter(r => r.status === 'Approved' && r.endDate >= today).sort((a,b) => a.startDate.localeCompare(b.startDate) || a.endDate.localeCompare(b.endDate));
  const upcoming = teamUpcoming.filter(r => normalized(r.requestorEmail) === normalized(email));
  const office = officeSchedule(requests, today, overrides);
  const outOfOffice = office.todayOffice.absences;
  const end = new Date(`${today}T00:00:00Z`); end.setUTCDate(end.getUTCDate()+90);
  return {pending, myPending: pending.filter(r => normalized(r.requestorEmail) === normalized(email)), upcoming, teamUpcoming, outOfOffice, ...office, holidays: getBurmeseHolidaysInRange(today,end.toISOString().slice(0,10),overrides), balances: [{name:'Annual',used:weight(['Annual Leave']),limit:10},{name:'Casual',used:weight(['Casual Leave','Urgent Leave']),limit:6},{name:'Medical',used:weight(['Medical Leave']),limit:24}]};
}
