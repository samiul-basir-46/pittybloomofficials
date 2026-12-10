import { createContext, useContext, useEffect, useMemo, useState } from 'react'
import {
  getRedirectResult,
  onAuthStateChanged,
  signInWithEmailAndPassword,
  signInWithPopup,
  signInWithRedirect,
  signOut,
} from 'firebase/auth'
import { auth, firebaseConfigured, googleProvider, isIOS } from '../services/firebaseClient'

const AuthContext = createContext(null)
const ADMIN_EMAILS = new Set((import.meta.env.VITE_ADMIN_EMAILS || '').split(',').map((email) => email.trim().toLowerCase()).filter(Boolean))
const POPUP_FALLBACK_CODES = new Set([
  'auth/popup-blocked',
  'auth/operation-not-supported-in-this-environment',
])

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null)
  const [loading, setLoading] = useState(firebaseConfigured)

  useEffect(() => {
    if (!firebaseConfigured) return
    let active = true
    // Complete any pending Google redirect login (used automatically when iOS Safari blocks popups).
    getRedirectResult(auth).catch(() => {})
    const unsubscribe = onAuthStateChanged(auth, (nextUser) => {
      if (!active) return
      setUser(nextUser)
      setLoading(false)
    })
    return () => { active = false; unsubscribe() }
  }, [])

  const isAdmin = Boolean(user?.email && ADMIN_EMAILS.has(user.email.toLowerCase()))
  const value = useMemo(() => ({
    user, loading, configured: firebaseConfigured, isAdmin,
    signInWithPassword: async (email, password) => {
      if (!firebaseConfigured) throw new Error('Firebase config is missing. Add the VITE_FIREBASE_* values to .env.')
      return signInWithEmailAndPassword(auth, email.trim(), password)
    },
    signInWithGoogle: async () => {
      if (!firebaseConfigured) throw new Error('Firebase config is missing. Add the VITE_FIREBASE_* values to .env.')
      try {
        return await signInWithPopup(auth, googleProvider)
      } catch (error) {
        const shouldRedirect = POPUP_FALLBACK_CODES.has(error?.code)
          || (isIOS && error?.code === 'auth/cancelled-popup-request')
        if (shouldRedirect) {
          return signInWithRedirect(auth, googleProvider)
        }
        throw error
      }
    },
    signOut: async () => { if (firebaseConfigured) await signOut(auth) },
  }), [user, loading, isAdmin])

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

export const useAuth = () => useContext(AuthContext) ?? {
  user: null,
  loading: false,
  isAdmin: false,
  configured: firebaseConfigured,
  signInWithPassword: async () => { throw new Error('Wrap the app in AuthProvider before signing in.') },
  signInWithGoogle: async () => { throw new Error('Wrap the app in AuthProvider before signing in.') },
  signOut: async () => {},
}
