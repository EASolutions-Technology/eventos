import { getRedirectResult, GoogleAuthProvider, onAuthStateChanged, signInWithPopup, signInWithRedirect, signOut, type User } from 'firebase/auth'
import { doc, getDoc } from 'firebase/firestore'
import { useEffect, useState } from 'react'
import { abertoComoApp, ehIOS } from '../instalacao'
import { auth, db } from './firebase'
import { usarEventoAtual } from './escopo'

export type Papel = 'noivo' | 'portaria'
export type Sessao =
  | { estado: 'carregando' }
  | { estado: 'deslogado'; erro?: string }
  | { estado: 'logado'; email: string; papel: Papel | null; erro?: string }

const MSG_FALHA = 'Não foi possível entrar. Tente de novo.'

type Login = { estado: 'carregando' } | { estado: 'deslogado'; erro?: string } | { estado: 'logado'; email: string; verificado: boolean }

/** Quem está logado. O papel é o do evento que o painel está gerenciando (eventos/{evento}/acessos/{email}). */
export function usarSessao(): Sessao {
  const evento = usarEventoAtual()
  const [login, setLogin] = useState<Login>({ estado: 'carregando' })
  const [papel, setPapel] = useState<{ de: string; papel: Papel | null; erro?: string } | null>(null)

  useEffect(() => {
    let ativo = true
    // Volta do login por redirecionamento (app instalado no iPhone): o usuário chega pelo onAuthStateChanged;
    // aqui só aparece o erro, se houver.
    getRedirectResult(auth).catch(() => {
      if (ativo) setLogin((s) => (s.estado === 'logado' ? s : { estado: 'deslogado', erro: MSG_FALHA }))
    })
    const parar = onAuthStateChanged(auth, (user: User | null) => {
      if (!user) return setLogin((s) => (s.estado === 'deslogado' ? s : { estado: 'deslogado' }))
      const email = (user.email ?? '').toLowerCase()
      const verificado = user.emailVerified && user.providerData.some((p) => p.providerId === 'google.com')
      setLogin({ estado: 'logado', email, verificado: Boolean(verificado && email) })
    })
    return () => {
      ativo = false
      parar()
    }
  }, [])

  useEffect(() => {
    if (login.estado !== 'logado' || !login.verificado) return
    const chave = `${evento}/${login.email}`
    let vivo = true
    getDoc(doc(db, `eventos/${evento}/acessos/${login.email}`))
      .then((snap) => {
        const p = snap.exists() ? snap.data().papel : null
        if (vivo) setPapel({ de: chave, papel: p === 'noivo' || p === 'portaria' ? p : null })
      })
      .catch(() => {
        if (vivo) setPapel({ de: chave, papel: null, erro: 'Não foi possível verificar o acesso.' })
      })
    return () => {
      vivo = false
    }
  }, [login, evento])

  if (login.estado === 'carregando') return { estado: 'carregando' }
  if (login.estado === 'deslogado') return { estado: 'deslogado', erro: login.erro }
  if (!login.verificado) return { estado: 'logado', email: login.email, papel: null }
  const atual = papel && papel.de === `${evento}/${login.email}` ? papel : null
  if (!atual) return { estado: 'carregando' }
  return { estado: 'logado', email: login.email, papel: atual.papel, erro: atual.erro }
}

export function usarPapel(): 'carregando' | Papel | null {
  const s = usarSessao()
  if (s.estado === 'carregando') return 'carregando'
  return s.estado === 'logado' ? s.papel : null
}

export async function entrarComGoogle(): Promise<string | null> {
  const provedor = new GoogleAuthProvider()
  provedor.setCustomParameters({ prompt: 'select_account' })
  try {
    // O app instalado no iPhone não devolve o resultado do popup para a janela do app.
    if (abertoComoApp() && ehIOS()) {
      await signInWithRedirect(auth, provedor)
      return null
    }
    await signInWithPopup(auth, provedor)
    return null
  } catch (e) {
    const codigo = (e as { code?: string }).code
    if (codigo === 'auth/popup-closed-by-user' || codigo === 'auth/cancelled-popup-request') return null
    if (codigo === 'auth/popup-blocked') return 'Permita pop-ups neste site e tente de novo.'
    return MSG_FALHA
  }
}

export const sair = () => signOut(auth)
