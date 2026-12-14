import { getApps, initializeApp } from "firebase/app";
import { connectAuthEmulator, getAuth } from "firebase/auth";
import { connectFirestoreEmulator, getFirestore } from "firebase/firestore";

// This checkout is only a preview. No inherited NEXT_PUBLIC_* project or API keys.
const existing = getApps().find((app) => app.name === "mithra-preview");
const app =
  existing ??
  initializeApp(
    {
      projectId: "demo-mithra-v2",
      apiKey: "demo-key",
      authDomain: "localhost",
    },
    "mithra-preview",
  );
export const db = getFirestore(app);
export const auth = getAuth(app);
if (
  !existing &&
  typeof window !== "undefined" &&
  ["127.0.0.1", "localhost"].includes(window.location.hostname)
) {
  connectAuthEmulator(auth, "http://127.0.0.1:9194", { disableWarnings: true });
  connectFirestoreEmulator(db, "127.0.0.1", 8184);
}
