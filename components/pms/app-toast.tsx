"use client"

import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from "react"

type ToastContextValue = {
  success: (message: string) => void
}

const ToastContext = createContext<ToastContextValue | null>(null)

export function useToast() {
  const value = useContext(ToastContext)
  if (!value) {
    throw new Error("useToast must be used within ToastProvider")
  }
  return value
}

export function ToastProvider({ children }: { children: ReactNode }) {
  const [message, setMessage] = useState("")
  const timer = useRef<number | null>(null)

  const success = useCallback((next: string) => {
    if (timer.current) window.clearTimeout(timer.current)
    setMessage(next)
    timer.current = window.setTimeout(() => setMessage(""), 4000)
  }, [])

  useEffect(() => () => {
    if (timer.current) window.clearTimeout(timer.current)
  }, [])

  return (
    <ToastContext.Provider value={{ success }}>
      {children}
      {message ? (
        <div className="pointer-events-none fixed inset-x-0 top-4 z-[70] flex justify-center px-4">
          <p role="status" aria-live="polite" className="pointer-events-auto rounded-md border border-[#C9DCCF] bg-[#F3F8F4] px-3.5 py-2.5 text-xs font-medium text-[#2F6B45] shadow-sm">
            {message}
          </p>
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

export function AppProviders({ children }: { children: ReactNode }) {
  return <ToastProvider>{children}</ToastProvider>
}
