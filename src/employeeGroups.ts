// Employee directory organization only. Neither groups nor ranks grant access.
import { isDateKey, celebrationToday } from "./celebrations.mjs";

export interface EmployeeGroup { id: string; name: string; anniversaryStartDate?: string | null }
export interface EmployeeGrouping {
  groups: EmployeeGroup[];
  assignments: Record<string, string>;
}
export const emptyEmployeeGrouping = (): EmployeeGrouping => ({ groups: [], assignments: {} });

// Only the three designated leaders are fixed in the employee directory.
const leadershipEmails = ["samson@code-byte.io", "ju.zaw@code-byte.io", "yehtet.zaw@code-byte.io"];
export function directoryLeadershipRank(member: { email?: string }): number {
  const index = leadershipEmails.indexOf((member.email || "").trim().toLowerCase());
  return index === -1 ? 100 : index + 1;
}
export function directoryGroupId(member: { id: string; email?: string }, grouping: EmployeeGrouping): string | null {
  if (directoryLeadershipRank(member) <= 3) return null;
  const id = Object.hasOwn(grouping.assignments, member.id) ? grouping.assignments[member.id] : undefined;
  return grouping.groups.some(group => group.id === id) ? id! : null;
}
export function directorySection(member: { id: string; email?: string }, grouping: EmployeeGrouping): string {
  if (directoryLeadershipRank(member) <= 3) return "leadership";
  const id = directoryGroupId(member, grouping);
  return id ? `group:${id}` : "ungrouped";
}
export function directorySectionName(section: string, grouping: EmployeeGrouping): string {
  if (section === "leadership") return "Leadership";
  return grouping.groups.find(g => `group:${g.id}` === section)?.name || "Ungrouped";
}
export function sortDirectoryMembers<T extends { id: string; name: string; email?: string }>(members: T[], grouping: EmployeeGrouping): T[] {
  const sections = new Map(["leadership", ...grouping.groups.map(g => `group:${g.id}`), "ungrouped"].map((key, index) => [key, index]));
  return [...members].sort((a, b) => {
    const rank = directoryLeadershipRank(a) - directoryLeadershipRank(b);
    if (rank) return rank;
    const section = sections.get(directorySection(a, grouping))! - sections.get(directorySection(b, grouping))!;
    return section || a.name.localeCompare(b.name, undefined, { sensitivity: "base" });
  });
}
export type GroupChange =
  | { type: "create"; id: string; name: string }
  | { type: "rename"; id: string; name: string }
  | { type: "move"; id: string; direction: -1 | 1 }
  | { type: "reorder"; id: string; targetId: string }
  | { type: "delete"; id: string }
  | { type: "assign"; ids: string[]; groupId: string | null }
  | { type: "set-anniversary-date"; id: string; date: string | null }
  | { type: "import-anniversary-dates"; entries: {name: string; date: string}[] }; 

const validStart = (date: unknown) => isDateKey(date) && date <= celebrationToday();
export function parseCohortDates(text: string): {name: string; date: string}[] {
  const entries = text.split(/\r?\n/).filter(line => line.trim()).map(line => {
    const parts = line.split(',').map(part => part.trim());
    if (parts.length !== 2 || !parts[0] || !validStart(parts[1])) throw new Error("Use one group name,YYYY-MM-DD per line, with a confirmed past or current date.");
    return {name:parts[0], date:parts[1]};
  });
  if (!entries.length || entries.length > 200 || new Set(entries.map(e=>e.name.toLowerCase())).size !== entries.length) throw new Error("Enter 1–200 unique group names.");
  return entries;
}

export function applyGroupChange(current: EmployeeGrouping, change: GroupChange): EmployeeGrouping {
  const groups = current.groups.map(group => ({ ...group }));
  const assignments = { ...current.assignments };
  if (change.type === "assign") {
    if (change.groupId !== null && !groups.some(g => g.id === change.groupId)) throw new Error("That group no longer exists. Choose another group.");
    for (const id of change.ids) {
      if (change.groupId === null) delete assignments[id];
      else Object.defineProperty(assignments, id, {value: change.groupId, enumerable: true, writable: true, configurable: true});
    }
    if (Object.keys(assignments).length > 2000) throw new Error("Employee group assignment limit reached (2,000).");
    return { groups, assignments };
  }
  if (change.type === "import-anniversary-dates") {
    const entries = parseCohortDates(change.entries.map(e => `${e.name},${e.date}`).join("\n"));
    for (const entry of entries) {
      const matches = groups.filter(g => g.name.trim().toLowerCase() === entry.name.toLowerCase());
      if (matches.length !== 1) throw new Error(`Group not found or ambiguous: ${entry.name}. Check the exact group name.`);
      const group = matches[0];
      if (group.anniversaryStartDate && group.anniversaryStartDate !== entry.date) throw new Error(`${group.name} already has a different date. Edit it individually to replace it.`);
      group.anniversaryStartDate = entry.date;
    }
    return {groups, assignments};
  }
  const index = groups.findIndex(g => g.id === change.id);
  if (change.type === "create" || change.type === "rename") {
    const name = change.name.trim();
    if (!name || name.length > 80) throw new Error("Enter a group name of 1–80 characters.");
    if (["leadership", "ungrouped", "all groups"].includes(name.toLowerCase())) throw new Error("Choose a different name; that label is reserved for directory navigation.");
    if (groups.some(g => g.id !== change.id && g.name.toLowerCase() === name.toLowerCase())) throw new Error("A group with that name already exists.");
    if (change.type === "create") {
      if (groups.length >= 200) throw new Error("Group limit reached (200).");
      if (index !== -1) throw new Error("Group ID already exists.");
      groups.push({ id: change.id, name });
    } else {
      if (index === -1) throw new Error("That group no longer exists.");
      groups[index].name = name;
    }
  } else {
    if (index === -1) throw new Error("That group no longer exists.");
    if (change.type === "set-anniversary-date") {
      if (change.date !== null && !validStart(change.date)) throw new Error("Choose a valid past or current joining date.");
      groups[index].anniversaryStartDate = change.date;
    } else if (change.type === "delete") {
      groups.splice(index, 1);
      for (const id of Object.keys(assignments)) if (assignments[id] === change.id) delete assignments[id];
    } else if (change.type === "reorder") {
      const target = groups.findIndex(g => g.id === change.targetId);
      if (target === -1) throw new Error("The destination group no longer exists.");
      if (index !== target) { const [moved] = groups.splice(index, 1); groups.splice(target, 0, moved); }
    } else {
      const target = index + change.direction;
      if (target >= 0 && target < groups.length) [groups[index], groups[target]] = [groups[target], groups[index]];
    }
  }
  return { groups, assignments };
}

// Reject invalid stored data instead of overwriting it with an empty configuration.
export function readEmployeeGrouping(data: unknown): EmployeeGrouping {
  if (!data || typeof data !== "object") throw new Error("Invalid employee group settings.");
  const { groups, assignments } = data as EmployeeGrouping;
  if (!Array.isArray(groups) || !assignments || typeof assignments !== "object" || Array.isArray(assignments) ||
      groups.some(g => !g || typeof g.id !== "string" || typeof g.name !== "string" || !g.id || !g.name) ||
      new Set(groups.map(g => g.id)).size !== groups.length || Object.values(assignments).some(id => typeof id !== "string")) {
    throw new Error("Invalid employee group settings. Please contact an administrator.");
  }
  return { groups, assignments };
}
