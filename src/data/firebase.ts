import { initializeApp } from 'firebase/app'
import { connectAuthEmulator, getAuth } from 'firebase/auth'
import { connectFirestoreEmulator, getFirestore, setLogLevel } from 'firebase/firestore'

// Valores vêm do .env.local (nunca no repositório). Veja .env.example na Tarefa 10.
const app = initializeApp({
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY,
  authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN,
  projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID ?? 'demo-casamento',
  appId: import.meta.env.VITE_FIREBASE_APP_ID,
})

export const db = getFirestore(app)
// No modo demonstração não há chaves do Firebase: getAuth falharia.
export const auth = import.meta.env.VITE_DEMO === '1' ? (null as never) : getAuth(app)

if (import.meta.env.PROD) setLogLevel('silent') // o SDK escreveria caminhos com o token no console

if (import.meta.env.VITE_EMULADOR === '1') {
  connectFirestoreEmulator(db, '127.0.0.1', 8080)
  connectAuthEmulator(auth, 'http://127.0.0.1:9099', { disableWarnings: true })
}
