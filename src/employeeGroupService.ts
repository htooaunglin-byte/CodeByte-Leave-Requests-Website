import { collection, doc, onSnapshot, runTransaction } from "firebase/firestore";
import { db } from "./firebase";
import { applyGroupChange, directoryLeadershipRank, emptyEmployeeGrouping, readEmployeeGrouping, type EmployeeGrouping, type GroupChange } from "./employeeGroups";

export function subscribeEmployeeGroups(next: (grouping: EmployeeGrouping, online: boolean) => void, error: (err: Error) => void) {
  if (!db) { error(new Error("Database unavailable.")); return () => {}; }
  return onSnapshot(doc(db, "team_settings", "groups"), { includeMetadataChanges: true }, snap => {
    try {
      next(snap.exists() ? readEmployeeGrouping(snap.data()) : emptyEmployeeGrouping(), !snap.metadata.fromCache && !snap.metadata.hasPendingWrites);
    } catch (err) { error(err instanceof Error ? err : new Error(String(err))); }
  }, error);
}

export function newEmployeeGroupId() {
  if (!db) throw new Error("Database unavailable.");
  return doc(collection(db, "team_settings")).id;
}

export async function changeEmployeeGroups(change: GroupChange): Promise<void> {
  if (!db) throw new Error("Database unavailable.");
  const firestore = db;
  const ref = doc(firestore, "team_settings", "groups");
  // Transactions read the latest settings so two admins cannot overwrite each other's changes.
  await runTransaction(firestore, async tx => {
    const snap = await tx.get(ref);
    const current = snap.exists() ? readEmployeeGrouping(snap.data()) : emptyEmployeeGrouping();
    if (change.type === "assign") {
      const ids = [...new Set(change.ids)];
      if (!ids.length || ids.length > 200) throw new Error("Select 1–200 employees at a time.");
      const roster = await Promise.all(ids.map(id => tx.get(doc(firestore, "team", id))));
      if (roster.some(member => !member.exists() || directoryLeadershipRank({ email: member.data()?.email }) <= 3)) {
        throw new Error("The selection contains a missing employee or a fixed leadership member. Refresh and select again.");
      }
    }
    tx.set(ref, applyGroupChange(current, change));
  });
}
