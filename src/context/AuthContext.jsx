import { createContext, useContext, useEffect, useState } from 'react'
import { supabase } from '../lib/supabase'

const AuthContext = createContext(null)

// Únic usuari autoritzat a escriure al Blog-personal i al blog d'articles.
// Ha de coincidir amb l'UID comprovat a public.is_admin() (migració 017).
export const ADMIN_UID = 'fe3c1ff7-a818-4df3-bc51-f7e1810a7f55'

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null)
  const [loading, setLoading] = useState(true)

  async function ensureProfile(user) {
    if (!user) return
    await supabase.from('profiles').upsert(
      { id: user.id, email: user.email },
      { onConflict: 'id' }
    )
  }

  useEffect(() => {
    supabase.auth.getSession().then(({ data: { session } }) => {
      setUser(session?.user ?? null)
      ensureProfile(session?.user)
      setLoading(false)
    })

    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, session) => {
      setUser(session?.user ?? null)
      ensureProfile(session?.user)
    })

    return () => subscription.unsubscribe()
  }, [])

  const signIn = (email, password) =>
    supabase.auth.signInWithPassword({ email, password })

  const signUp = (email, password) =>
    supabase.auth.signUp({ email, password })

  const signOut = () => supabase.auth.signOut()

  const isAdmin = user?.id === ADMIN_UID

  return (
    <AuthContext.Provider value={{ user, loading, signIn, signUp, signOut, isAdmin }}>
      {children}
    </AuthContext.Provider>
  )
}

export function useAuth() {
  return useContext(AuthContext)
}
