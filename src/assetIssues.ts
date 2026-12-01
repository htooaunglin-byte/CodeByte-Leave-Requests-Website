import { addDoc, collection, doc, getDocFromServer, onSnapshot, query, runTransaction, serverTimestamp, where } from "firebase/firestore";
import { db, auth } from "./firebase";
import { AssetIssue, AssetIssueInput, AssetIssueStatus, assetIssuePriorities, assetIssueStatuses, assetIssueTypes } from "./types";

const COLL = "asset_issues";
const signedInEmail = () => {
  const account = auth?.currentUser;
  if (!account?.email || !account.emailVerified) throw new Error("Sign in with your verified Google account first.");
  return account.email.trim().toLowerCase();
};

export function issueTimestamp(value: any): number {
  return typeof value?.toMillis === "function" ? value.toMillis() : typeof value?.seconds === "number" ? value.seconds * 1000 : 0;
}

export const assetIssueService = {
  subscribe(isAdmin: boolean, email: string, next: (issues: AssetIssue[]) => void, fail: (error: Error) => void) {
    if (!db) { fail(new Error("Database unavailable")); return () => {}; }
    const base = collection(db, COLL);
    const ref = isAdmin ? query(base) : query(base, where("reporterEmail", "==", email.trim().toLowerCase()));
    // Wait for server authorization on each subscription before exposing cached reports.
    let authorized = false;
    return onSnapshot(ref, {includeMetadataChanges: true}, snap => {
      if (!snap.metadata.fromCache) authorized = true;
      if (!authorized) return;
      const issues = snap.docs.map(d => ({ ...d.data(), id: d.id }) as AssetIssue);
      issues.sort((a, b) => issueTimestamp(b.createdAt) - issueTimestamp(a.createdAt));
      next(issues);
    }, fail);
  },
  async create(input: AssetIssueInput) {
    if (!db) throw new Error("Database unavailable");
    const reporterEmail = signedInEmail();
    const description = input.description.trim();
    const affectedItem = input.affectedItem.trim();
    if (!description || description.length > 2000 || !affectedItem || affectedItem.length > 200 || !assetIssueTypes.includes(input.issueType) || !assetIssuePriorities.includes(input.priority)) {
      throw new Error("Select the affected equipment and provide a description of up to 2,000 characters.");
    }
    // Read the latest asset snapshot, not a user-supplied name or code. Rules also check ownership on the server.
    const asset = await getDocFromServer(doc(db, "assets", input.assetId));
    if (!asset.exists() || asset.data().deletedAt) throw new Error("This asset is no longer in inventory.");
    await addDoc(collection(db, COLL), {
      assetId: asset.id, assetCode: asset.data().assetCode, assetName: asset.data().assetName,
      reporterEmail, affectedItem, issueType: input.issueType, priority: input.priority, description,
      status: "Reported", adminResponse: "", createdAt: serverTimestamp(), updatedAt: serverTimestamp(), updatedByEmail: reporterEmail,
    });
  },
  async update(issue: AssetIssue, status: AssetIssueStatus, response: string) {
    if (!db) throw new Error("Database unavailable");
    const email = signedInEmail();
    const adminResponse = response.trim();
    if (!assetIssueStatuses.includes(status) || adminResponse.length > 2000 || (status === "Resolved" && !adminResponse)) {
      throw new Error("A resolution note is required when closing a report (maximum 2,000 characters).");
    }
    const ref = doc(db, COLL, issue.id);
    await runTransaction(db, async tx => {
      const snap = await tx.get(ref);
      if (!snap.exists() || snap.data().status === "Resolved") throw new Error("This report is already resolved or no longer exists.");
      if (snap.data().status !== issue.status || snap.data().adminResponse !== issue.adminResponse || issueTimestamp(snap.data().updatedAt) !== issueTimestamp(issue.updatedAt)) {
        throw new Error("This report changed. Close it and review the latest version before updating.");
      }
      tx.update(ref, {status, adminResponse, updatedAt: serverTimestamp(), updatedByEmail: email});
    });
  },
};
