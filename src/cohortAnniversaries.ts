import { directoryGroupId, type EmployeeGroup, type EmployeeGrouping } from './employeeGroups';
import { isDateKey, nextAnnualMilestone } from './celebrations.mjs';
import type { TeamMember } from './types';

export type CohortMilestone = {id:string; name:string; date:string; daysAway:number; years:number; startDate:string; members:{id:string;name:string}[]};
export function cohortMembers(group:EmployeeGroup, grouping:EmployeeGrouping, members:TeamMember[]) {
  const unique = new Map<string,TeamMember>();
  for (const member of members) if (member.status !== 'Deactivated' && directoryGroupId(member,grouping)===group.id) unique.set(member.id,member);
  return [...unique.values()].sort((a,b)=>a.name.localeCompare(b.name,undefined,{sensitivity:'base'}));
}
export function cohortStartDate(group:EmployeeGroup, members:TeamMember[]):string|null {
  // Explicit configuration wins; a cleared date means do not celebrate this group.
  if (group.anniversaryStartDate !== undefined) return isDateKey(group.anniversaryStartDate)?group.anniversaryStartDate:null;
  // Reuse previously entered employee dates only when every active member agrees.
  const first=members[0]?.employmentStartDate;
  return isDateKey(first)&&members.every(member=>member.employmentStartDate===first)?first:null;
}
export function cohortMilestones(grouping:EmployeeGrouping,members:TeamMember[],today:string):CohortMilestone[] {
  const events:CohortMilestone[]=[];
  for (const group of grouping.groups) {
    const people=cohortMembers(group,grouping,members);
    const startDate=cohortStartDate(group,people);
    const event=nextAnnualMilestone(startDate,today);
    if (!people.length || !startDate || !event) continue;
    events.push({id:group.id,name:group.name,startDate,...event,members:people.map(({id,name})=>({id,name}))});
  }
  return events.sort((a,b)=>a.date.localeCompare(b.date)||a.name.localeCompare(b.name));
}
