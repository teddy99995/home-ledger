import { initializeApp } from 'firebase/app';
import {
  getAuth,
  signInAnonymously,
  signInWithCustomToken,
  onAuthStateChanged
} from 'firebase/auth';
import {
  initializeFirestore,
  persistentLocalCache,
  persistentMultipleTabManager,
  collection,
  addDoc,
  onSnapshot,
  serverTimestamp,
  doc,
  deleteDoc,
  updateDoc,
  setDoc,
  arrayUnion,
  writeBatch
} from 'firebase/firestore';

/* global __firebase_config, __app_id, __initial_auth_token */

const firebaseConfig =
  typeof __firebase_config !== 'undefined'
    ? JSON.parse(__firebase_config)
    : {
        apiKey: import.meta.env.VITE_FIREBASE_API_KEY || '',
        authDomain: 'our-home-ledger-2254a.firebaseapp.com',
        projectId: 'our-home-ledger-2254a',
        storageBucket: 'our-home-ledger-2254a.firebasestorage.app',
        messagingSenderId: '862648863577',
        appId: '1:862648863577:web:c72fe356874881ce429a48'
      };

export const app = initializeApp(firebaseConfig);
export const auth = getAuth(app);

// 啟動無縫離線記帳模式 (支援多開分頁與快取)
export const db = initializeFirestore(app, {
  localCache: persistentLocalCache({ tabManager: persistentMultipleTabManager() })
});

const isCanvas = typeof __app_id !== 'undefined';
const safeAppId = isCanvas ? String(__app_id) : '';

export const getCol = (colName) => {
  return isCanvas
    ? collection(db, 'artifacts', safeAppId, 'public', 'data', String(colName))
    : collection(db, String(colName));
};

export const getDocRef = (colName, docId) => {
  if (!docId) throw new Error('無效的資料 ID');
  return isCanvas
    ? doc(db, 'artifacts', safeAppId, 'public', 'data', String(colName), String(docId))
    : doc(db, String(colName), String(docId));
};

export const initFirebaseAuth = async () => {
  if (typeof __initial_auth_token !== 'undefined' && __initial_auth_token) {
    return signInWithCustomToken(auth, __initial_auth_token);
  }
  return signInAnonymously(auth);
};

// 安全分批寫入工具 (Firestore 單次 writeBatch 上限 500 筆，留安全餘量 400 筆)
export const commitInBatches = async (operations) => {
  const CHUNK_SIZE = 400;
  for (let i = 0; i < operations.length; i += CHUNK_SIZE) {
    const batch = writeBatch(db);
    const slice = operations.slice(i, i + CHUNK_SIZE);
    slice.forEach((op) => {
      if (op.type === 'set') {
        batch.set(op.ref, op.data, op.options || {});
      } else if (op.type === 'update') {
        batch.update(op.ref, op.data);
      } else if (op.type === 'delete') {
        batch.delete(op.ref);
      }
    });
    await batch.commit();
  }
};

export {
  onAuthStateChanged,
  addDoc,
  onSnapshot,
  serverTimestamp,
  doc,
  deleteDoc,
  updateDoc,
  setDoc,
  arrayUnion,
  writeBatch
};
