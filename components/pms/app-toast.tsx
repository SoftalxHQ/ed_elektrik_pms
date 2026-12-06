"use client"

import { Check, X } from "lucide-react"
import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from "react"
import { api } from "@/lib/api"
import { applyCompanyTheme, applyStoredCompanyTheme } from "@/lib/company-theme"
import { normalizeCompanySettings, type CompanySettings } from "@/lib/company-settings"

type ToastContextValue = {
  success: (message: string) => void
}

const ToastContext = createContext<ToastContextValue | null>(null)
const TOAST_MS = 4200
const EXIT_MS = 280

export function useToast() {
  const value = useContext(ToastContext)
  if (!value) {
    throw new Error("useToast must be used within ToastProvider")
  }
  return value
}

export function ToastProvider({ children }: { children: ReactNode }) {
  const [toast, setToast] = useState<{ id: number; message: string } | null>(null)
  const [leaving, setLeaving] = useState(false)
  const hideTimer = useRef<number | null>(null)
  const exitTimer = useRef<number | null>(null)
  const idRef = useRef(0)

  const clearTimers = useCallback(() => {
    if (hideTimer.current) window.clearTimeout(hideTimer.current)
    if (exitTimer.current) window.clearTimeout(exitTimer.current)
  }, [])

  const dismiss = useCallback(() => {
    if (hideTimer.current) window.clearTimeout(hideTimer.current)
    setLeaving(true)
    exitTimer.current = window.setTimeout(() => {
      setToast(null)
      setLeaving(false)
    }, EXIT_MS)
  }, [])

  const success = useCallback((message: string) => {
    clearTimers()
    setLeaving(false)
    idRef.current += 1
    setToast({ id: idRef.current, message })
    hideTimer.current = window.setTimeout(dismiss, TOAST_MS)
  }, [clearTimers, dismiss])

  useEffect(() => () => clearTimers(), [clearTimers])

  return (
    <ToastContext.Provider value={{ success }}>
      {children}
      {toast ? (
        <div className="pointer-events-none fixed inset-x-0 top-5 z-[80] flex justify-center px-4">
          <div
            key={toast.id}
            role="status"
            aria-live="polite"
            className={`app-toast ${leaving ? "app-toast-out" : "app-toast-in"}`}
          >
            <span className="app-toast-icon" aria-hidden="true">
              <Check size={13} strokeWidth={2.6} />
            </span>
            <p className="min-w-0 flex-1 text-[13px] font-medium leading-snug tracking-[-0.02em] text-white">
              {toast.message}
            </p>
            <button type="button" className="app-toast-dismiss" onClick={dismiss} aria-label="Dismiss notification">
              <X size={13} strokeWidth={2.2} />
            </button>
            <span className="app-toast-progress" aria-hidden="true" />
          </div>
        </div>
      ) : null}
    </ToastContext.Provider>
  )
}

export function FormCardError({ message, className = "" }: { message: string; className?: string }) {
  if (!message) return null
  return (
    <p role="alert" className={`rounded-md border border-[#F2C9BC] bg-[#FFF4F0] px-3 py-2.5 text-xs text-[#A44323] ${className}`.trim()}>
      {message}
    </p>
  )
}

function ThemeApplier() {
  useEffect(() => {
    applyStoredCompanyTheme()
    api<CompanySettings>("/settings")
      .then((settings) => applyCompanyTheme(normalizeCompanySettings(settings)))
      .catch(() => applyStoredCompanyTheme())
  }, [])
  return null
}

export function AppProviders({ children }: { children: ReactNode }) {
  return (
    <ToastProvider>
      <ThemeApplier />
      {children}
    </ToastProvider>
  )
}
