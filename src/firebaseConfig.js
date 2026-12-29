import { initializeApp } from "firebase/app";
import { initializeAppCheck, ReCaptchaEnterpriseProvider } from "firebase/app-check";
import { initializeFirestore, persistentLocalCache, persistentMultipleTabManager } from "firebase/firestore";
import { getAuth, setPersistence, browserLocalPersistence, GoogleAuthProvider } from "firebase/auth";
import { getStorage } from "firebase/storage";

const firebaseConfig = {
  apiKey: "AIzaSyAPvEB-CkQyRRFvr3O_FZcNxho1XHSslis", 
  authDomain: "celebre-9f5c9.firebaseapp.com",
  projectId: "celebre-9f5c9",
  storageBucket: "celebre-9f5c9.firebasestorage.app",
  messagingSenderId: "863903211417",
  appId: "1:863903211417:web:bfbb153d3d4b148f5fbd08"
};

const app = initializeApp(firebaseConfig);

// 🛡️ Firebase App Check (reCAPTCHA Enterprise / Google Cloud Fraud Defense) — protege Firestore e Storage contra bots em produção
if (
  import.meta.env.PROD &&
  typeof window !== "undefined" &&
  (window.location.hostname === "celebrefesta.com.br" ||
    window.location.hostname === "www.celebrefesta.com.br")
) {
  try {
    initializeAppCheck(app, {
      provider: new ReCaptchaEnterpriseProvider("6LeCHFQuAAAAAE6ERRrMtGdhnK8gpOayF8vaYPuH"),
      isTokenAutoRefreshEnabled: true
    });
  } catch (err) {
    console.warn("Aviso ao inicializar Firebase App Check:", err);
  }
}

// Inicializa Firestore com persistência de cache moderna multi-abas e auto-detecção resiliente de rede
export const db = initializeFirestore(app, {
  localCache: persistentLocalCache({
    tabManager: persistentMultipleTabManager()
  }),
  experimentalAutoDetectLongPolling: true
});

export const auth = getAuth(app); 

// 🛡️ Salva a sessão de autenticação permanentemente no navegador e no celular (estilo Instagram / Facebook)
setPersistence(auth, browserLocalPersistence).catch((err) => {
  console.warn("Aviso ao ativar persistência local do Firebase Auth:", err);
});

export const storage = getStorage(app);
export const googleProvider = new GoogleAuthProvider();