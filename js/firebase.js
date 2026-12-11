import { initializeApp } from "https://www.gstatic.com/firebasejs/11.10.0/firebase-app.js";
import {
  getAuth, GoogleAuthProvider, onAuthStateChanged,
  signInWithPopup, createUserWithEmailAndPassword,
  signInWithEmailAndPassword, signOut, updateProfile
} from "https://www.gstatic.com/firebasejs/11.10.0/firebase-auth.js";
import {
  getFirestore, collection, doc, getDocs, setDoc, deleteDoc,
  writeBatch
} from "https://www.gstatic.com/firebasejs/11.10.0/firebase-firestore.js";
import { firebaseConfig } from "./firebase-config.js";

const configured = firebaseConfig.apiKey !== "YOUR_FIREBASE_API_KEY" &&
  firebaseConfig.projectId !== "YOUR_PROJECT_ID" &&
  firebaseConfig.appId !== "YOUR_FIREBASE_APP_ID";

let auth;
let db;

export function firebaseReady() { return configured; }

export function initializeFirebase() {
  if (!configured) throw new Error("Add your Firebase Web App config in js/firebase-config.js first.");
  const app = initializeApp(firebaseConfig);
  auth = getAuth(app);
  db = getFirestore(app);
  return { auth, db };
}

export function watchAuth(callback) {
  if (!auth) throw new Error("Firebase has not been initialized.");
  return onAuthStateChanged(auth, callback);
}

export async function signInGoogle() {
  const provider = new GoogleAuthProvider();
  provider.setCustomParameters({ prompt: "select_account" });
  return signInWithPopup(auth, provider);
}

export async function signInEmail(email, password) {
  return signInWithEmailAndPassword(auth, email, password);
}

export async function registerEmail(name, email, password) {
  const credential = await createUserWithEmailAndPassword(auth, email, password);
  if (name) await updateProfile(credential.user, { displayName: name });
  return credential;
}

export async function signOutUser() {
  return signOut(auth);
}

function userCollection(uid, name) {
  return collection(db, "users", uid, name);
}

export async function loadWorkspace(uid) {
  const [domains, drafts, sent, settings] = await Promise.all([
    getDocs(userCollection(uid, "domains")),
    getDocs(userCollection(uid, "drafts")),
    getDocs(userCollection(uid, "sent")),
    getDocs(collection(db, "users", uid, "settings"))
  ]);
  const read = snapshot => snapshot.docs.map(item => ({ id: item.id, ...item.data() }));
  const settingDoc = settings.docs.find(item => item.id === "workspace");
  return {
    domains: read(domains),
    drafts: read(drafts),
    sent: read(sent),
    endpoint: settingDoc?.data()?.endpoint || ""
  };
}

async function replaceCollection(uid, name, records) {
  const target = userCollection(uid, name);
  const existing = await getDocs(target);
  const getId = item => String(item.id || (name === "domains" ? item.domain : ""));
  const nextIds = new Set(records.map(getId).filter(Boolean));
  let batch = writeBatch(db);
  let operations = 0;

  for (const item of existing.docs) {
    if (!nextIds.has(item.id)) {
      batch.delete(item.ref);
      operations++;
    }
  }
  for (const record of records) {
    const id = getId(record);
    if (!id) continue;
    const data = { ...record };
    delete data.id;
    batch.set(doc(target, id), data);
    operations++;
    if (operations >= 400) {
      await batch.commit();
      batch = writeBatch(db);
      operations = 0;
    }
  }
  if (operations) await batch.commit();
}

export async function saveWorkspace(uid, workspace) {
  await Promise.all([
    replaceCollection(uid, "domains", workspace.domains || []),
    replaceCollection(uid, "drafts", workspace.drafts || []),
    replaceCollection(uid, "sent", workspace.sent || [])
  ]);
  await setDoc(doc(db, "users", uid, "settings", "workspace"), {
    endpoint: workspace.endpoint || "",
    updatedAt: new Date().toISOString()
  }, { merge: true });
}
