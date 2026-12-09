import { randomUUID } from "node:crypto";
import { initializeApp, deleteApp } from "firebase/app";
import { getAuth, inMemoryPersistence, setPersistence, signInWithEmailAndPassword, signOut, connectAuthEmulator } from "firebase/auth";
import { getFirestore, connectFirestoreEmulator, doc, getDocFromServer, setDoc, terminate } from "firebase/firestore";
import { firebaseConfig } from "../admin/config.js";

export const ANALYTICS_WRITER_UID = "analytics-sync-7e87c55a2d4ee217dc3c0e27";

function loopbackHost(value) {
  return /^(localhost|127\.0\.0\.1):\d+$/.test(value || "");
}

export async function connectAnalyticsWriter({
  email = process.env.ANALYTICS_WRITER_EMAIL,
  password = process.env.ANALYTICS_WRITER_PASSWORD,
  config = firebaseConfig,
  authEmulatorHost = process.env.FIREBASE_AUTH_EMULATOR_HOST,
  firestoreEmulatorHost = process.env.FIRESTORE_EMULATOR_HOST,
} = {}) {
  if (!email || !password) throw new Error("Faltan credenciales de la identidad técnica.");
  const emulated = Boolean(authEmulatorHost || firestoreEmulatorHost);
  if (emulated) {
    if (!loopbackHost(authEmulatorHost) || !loopbackHost(firestoreEmulatorHost) || !config.projectId.startsWith("demo-")) {
      throw new Error("Los emuladores deben ser de loopback y usar un proyecto demo.");
    }
  } else if (config.projectId !== firebaseConfig.projectId || config.projectId !== "casa-minndara") {
    throw new Error("Proyecto Firebase incorrecto.");
  }
  const app = initializeApp(config, `analytics-writer-${randomUUID()}`);
  let db;
  try {
    const auth = getAuth(app);
    await setPersistence(auth, inMemoryPersistence);
    if (emulated) connectAuthEmulator(auth, `http://${authEmulatorHost}`, { disableWarnings: true });
    const credential = await signInWithEmailAndPassword(auth, email, password);
    const token = await credential.user.getIdTokenResult(true);
    if (credential.user.uid !== ANALYTICS_WRITER_UID || token.claims.analyticsWriter !== true || token.claims.admin === true) {
      throw new Error("La identidad técnica no tiene el UID y claim esperados.");
    }
    db = getFirestore(app);
    if (emulated) {
      const [host, port] = firestoreEmulatorHost.split(":");
      connectFirestoreEmulator(db, host, Number(port));
    }
    const ref = (id) => doc(db, "analyticsSnapshots", id);
    return {
      async readStatus() {
        const snapshot = await getDocFromServer(ref("_status"));
        return snapshot.exists() ? snapshot.data() : null;
      },
      writeSnapshot: (id, snapshot) => setDoc(ref(id), snapshot),
      writeStatus: (status) => setDoc(ref("_status"), status, { merge: true }),
      async close() {
        await signOut(auth);
        await terminate(db);
        await deleteApp(app);
      },
    };
  } catch (error) {
    if (db) await terminate(db).catch(() => {});
    await deleteApp(app).catch(() => {});
    throw error;
  }
}
