import { doc, getDoc, setDoc } from "firebase/firestore";
import { db, isFirebaseConfigured } from "./firebase";
import type { DatabaseState } from "./types";

const STATE_COLLECTION = "fitifiti_app";
const STATE_DOC = "main_state";

/**
 * Firebase Firestore yapılandırıldıysa tüm sistem durumunu buluta senkronize eder.
 * Vercel gibi serverless ortamlarda verilerin kalıcı olmasını sağlar.
 */
export async function loadStateFromFirestore(): Promise<DatabaseState | null> {
  if (!isFirebaseConfigured || !db) return null;
  try {
    const snap = await getDoc(doc(db, STATE_COLLECTION, STATE_DOC));
    if (snap.exists()) {
      return snap.data() as DatabaseState;
    }
    return null;
  } catch {
    return null;
  }
}

export async function saveStateToFirestore(state: DatabaseState): Promise<void> {
  if (!isFirebaseConfigured || !db) return;
  try {
    await setDoc(doc(db, STATE_COLLECTION, STATE_DOC), state);
  } catch {
    // Firestore kuralları henüz açık değilse sessizce geç
  }
}
