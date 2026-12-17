export interface CelebrationEvent { id: string; name: string; kind: 'birthday' | 'anniversary'; date: string; daysAway: number; years?: number; }
export function celebrationToday(now?:Date): string;
export function isDateKey(value:unknown): value is string;
export function nextCelebration(month:number, day:number, today:string, startYear?:number): {date:string;daysAway:number;years?:number}|null;
export function upcomingBirthdays(rows:unknown[], today:string): CelebrationEvent[];
export function upcomingAnniversaries(members: {id?:string; name:string; status?:string; employmentStartDate?:string|null}[], today:string): CelebrationEvent[];
export function compareEvents(a:CelebrationEvent,b:CelebrationEvent):number;

export function nextAnnualMilestone(startDate:unknown,today:string): {date:string;daysAway:number;years:number}|null;
