// Date-only arithmetic: celebrations follow the Yangon calendar, independent of DST.
const DAY = 86400000;
const iso = (date) => date.toISOString().slice(0, 10);
export function celebrationToday(now = new Date()) {
  const parts = new Intl.DateTimeFormat('en-CA', {timeZone:'Asia/Yangon', year:'numeric', month:'2-digit', day:'2-digit'}).formatToParts(now);
  const get = (key) => parts.find(p => p.type === key)?.value;
  return `${get('year')}-${get('month')}-${get('day')}`;
}
export function isDateKey(value) {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(`${value}T00:00:00Z`);
  return Number.isFinite(date.getTime()) && iso(date) === value;
}
function occurrence(year, month, day) {
  // Feb 29 is observed on Feb 28 in non-leap years.
  const last = new Date(Date.UTC(year, month, 0)).getUTCDate();
  return iso(new Date(Date.UTC(year, month - 1, Math.min(day, last))));
}
export function nextCelebration(month, day, today, startYear) {
  if (!isDateKey(today) || !Number.isInteger(month) || !Number.isInteger(day) || month < 1 || month > 12 || day < 1 || day > new Date(Date.UTC(2000, month, 0)).getUTCDate()) return null;
  const year = Number(today.slice(0,4));
  let date = occurrence(year, month, day);
  if (date < today) date = occurrence(year + 1, month, day);
  const daysAway = Math.round((Date.parse(date) - Date.parse(today)) / DAY);
  const years = startYear === undefined ? undefined : Number(date.slice(0,4)) - startYear;
  if (daysAway < 0 || daysAway > 30 || (years !== undefined && years < 1)) return null;
  return {date, daysAway, ...(years === undefined ? {} : {years})};
}
const cleanName = value => typeof value === 'string' ? value.trim().replace(/\s+/g,' ').slice(0,180) : '';
export function upcomingBirthdays(rows, today) {
  const events = new Map();
  for (const row of rows) {
    if (!row || row.active !== true) continue;
    const name = cleanName(row.employee_name);
    const event = nextCelebration(row.birth_month, row.birth_day, today);
    if (!name || !event) continue;
    const key = `${name.toLowerCase()}|${event.date}`;
    events.set(key, {id: `birthday:${key}`, name, kind:'birthday', ...event});
  }
  return [...events.values()].sort(compareEvents);
}
export function upcomingAnniversaries(members, today) {
  const events = new Map();
  for (const member of members) {
    if (!member || member.status === 'Deactivated' || !isDateKey(member.employmentStartDate) || member.employmentStartDate > today) continue;
    const [year,month,day] = member.employmentStartDate.split('-').map(Number);
    const event = nextCelebration(month,day,today,year);
    const name = cleanName(member.name);
    if (!name || !event) continue;
    const key = `${member.id || name}|${event.date}`;
    events.set(key, {id:`anniversary:${key}`,name,kind:'anniversary',...event});
  }
  return [...events.values()].sort(compareEvents);
}
export function compareEvents(a,b) { return a.date.localeCompare(b.date) || a.name.localeCompare(b.name) || a.kind.localeCompare(b.kind); }

// Cohort milestones are not limited to the birthday reminder window.
export function nextAnnualMilestone(startDate,today) {
  if (!isDateKey(startDate) || !isDateKey(today) || startDate > today) return null;
  const [startYear,month,day] = startDate.split('-').map(Number);
  let year = Math.max(startYear+1,Number(today.slice(0,4)));
  let date = occurrence(year,month,day);
  if (date < today) date = occurrence(++year,month,day);
  return {date,daysAway:Math.round((Date.parse(date)-Date.parse(today))/DAY),years:year-startYear};
}
