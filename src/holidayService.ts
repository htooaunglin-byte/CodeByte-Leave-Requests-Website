import { collection, doc, onSnapshot, runTransaction, serverTimestamp } from "firebase/firestore";
import { auth, db } from "./firebase";
import { type BurmeseHoliday, type HolidayChanges, type HolidayOverrides, holidayCategories, isHolidayDate, sameHoliday, getBurmeseHoliday } from "./data/burmeseHolidays";

const COLLECTION = "holiday_overrides";

function decodeHoliday(data: Record<string, unknown>): BurmeseHoliday | null {
  if (data.enabled === false) return null;
  if (data.enabled !== true || typeof data.nameEn !== "string" || !data.nameEn.trim() ||
      typeof data.nameMm !== "string" || !holidayCategories.includes(data.category as BurmeseHoliday["category"])) {
    throw new Error("Invalid saved holiday. Ask an administrator to review the holiday calendar.");
  }
  return { nameEn: data.nameEn, nameMm: data.nameMm, category: data.category as BurmeseHoliday["category"] };
}

export const holidayService = {
  subscribe(onUpdate: (overrides: HolidayOverrides, ready: boolean) => void, onError: (error: unknown) => void) {
    if (!db) { onError(new Error("Database unavailable")); return () => {}; }
    return onSnapshot(collection(db, COLLECTION), { includeMetadataChanges: true }, snapshot => {
      try {
        const result: Record<string, BurmeseHoliday | null> = {};
        snapshot.forEach(item => {
          if (!isHolidayDate(item.id)) throw new Error("Invalid holiday date in database");
          result[item.id] = decodeHoliday(item.data());
        });
        onUpdate(result, !snapshot.metadata.fromCache && !snapshot.metadata.hasPendingWrites);
      } catch (error) { onError(error); }
    }, onError);
  },

  // Atomic move: suppress old date and add new date together. Refuse to overwrite
  // a date changed by another admin since the editor was opened.
  async save(changes: HolidayChanges, expected: HolidayOverrides) {
    const firestore = db;
    const email = auth?.currentUser?.email?.trim().toLowerCase();
    if (!firestore || !email) throw new Error("Sign in to save holidays.");
    const entries = Object.entries(changes);
    if (!entries.length || entries.length > 2) throw new Error("Invalid calendar change.");
    for (const [date, holiday] of entries) {
      if (!isHolidayDate(date) || (holiday && (!holiday.nameEn.trim() || holiday.nameEn.length > 120 || holiday.nameMm.length > 120 || !holidayCategories.includes(holiday.category)))) throw new Error("Enter a valid holiday date and name (up to 120 characters).");
    }
    await runTransaction(firestore, async transaction => {
      const refs = entries.map(([date]) => doc(firestore, COLLECTION, date));
      const existing = await Promise.all(refs.map(ref => transaction.get(ref)));
      entries.forEach(([date], index) => {
        const snapshot = existing[index];
        const actual = snapshot.exists() ? decodeHoliday(snapshot.data()) : undefined;
        if (!sameHoliday(actual, expected[date])) throw new Error("This holiday changed in another session. Close the editor and try again.");
      });
      entries.forEach(([date, holiday], index) => {
        if (holiday === undefined) {
          transaction.delete(refs[index]);
        } else if (holiday === null && !getBurmeseHoliday(date)) {
          // No default to suppress: delete the custom holiday entirely.
          transaction.delete(refs[index]);
        } else {
          transaction.set(refs[index], {
            enabled: holiday !== null,
            nameEn: holiday?.nameEn ?? "",
            nameMm: holiday?.nameMm ?? "",
            category: holiday?.category ?? "national",
            updatedAt: serverTimestamp(),
            updatedByEmail: email,
          });
        }
      });
    });
  },
};
