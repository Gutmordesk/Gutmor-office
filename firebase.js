// ─────────────────────────────────────────────────────────────
// GUTMORDESK — Configuración Firebase
// ─────────────────────────────────────────────────────────────
// INSTRUCCIONES:
//  1. Ve a https://console.firebase.google.com
//  2. Crea un proyecto (ej. "gutmordesk")
//  3. En el proyecto: Configuración ⚙ → Agregar app → Web (</>)
//  4. Copia los valores de firebaseConfig y pégalos abajo
//  5. En Firebase Console: Build → Firestore Database → Crear base de datos
//     Selecciona "Iniciar en modo de prueba" (30 días gratis, después ajusta reglas)
// ─────────────────────────────────────────────────────────────

import { initializeApp } from "firebase/app";
import { getFirestore, collection, doc, onSnapshot,
         setDoc, deleteDoc, serverTimestamp } from "firebase/firestore";

// ▼▼▼ PEGA AQUÍ TU CONFIGURACIÓN DE FIREBASE ▼▼▼
const firebaseConfig = {
  apiKey: "AIzaSyDPW8CfpSLNfkBvldWB07hYThsU_TG-oxk",
  authDomain: "gutmordesk.firebaseapp.com",
  projectId: "gutmordesk",
  storageBucket: "gutmordesk.firebasestorage.app",
  messagingSenderId: "358901823403",
  appId: "1:358901823403:web:be5ae2d7aa4fbf9f3ac4ee"
};
// ▲▲▲ FIN DE CONFIGURACIÓN ▲▲▲

const app = initializeApp(firebaseConfig);
export const db = getFirestore(app);

// ─── Helpers de Firestore ──────────────────────────────────────

// Escucha en tiempo real una colección completa
// Retorna la función unsubscribe
export function listenCollection(colName, callback) {
  return onSnapshot(collection(db, colName), snap => {
    const docs = snap.docs.map(d => ({ ...d.data(), id: d.id }));
    callback(docs);
  });
}

// Guarda/actualiza un documento (usa el id del objeto como doc ID)
export async function saveDoc(colName, obj) {
  const { id, ...data } = obj;
  await setDoc(doc(db, colName, String(id)), {
    ...data,
    _updatedAt: serverTimestamp()
  }, { merge: true });
}

// Elimina un documento
export async function deleteDocument(colName, id) {
  await deleteDoc(doc(db, colName, String(id)));
}
