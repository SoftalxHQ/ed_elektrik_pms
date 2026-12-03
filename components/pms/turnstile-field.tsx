"use client"

import { useEffect, useRef } from "react"
import { TURNSTILE_SITE_KEY } from "@/lib/turnstile-site"

declare global {
  interface Window {
    turnstile?: {
      render: (el: HTMLElement, options: Record<string, unknown>) => string
      reset: (id: string) => void
      remove: (id: string) => void
    }
  }
}

export function TurnstileField({
  action,
  onToken,
  resetSignal = 0,
}: {
  action: string
  onToken: (token: string) => void
  resetSignal?: number
}) {
  const hostRef = useRef<HTMLDivElement>(null)
  const widgetId = useRef<string | null>(null)
  const onTokenRef = useRef(onToken)
  onTokenRef.current = onToken

  useEffect(() => {
    if (!hostRef.current) return

    function renderWidget() {
      if (!hostRef.current || !window.turnstile || widgetId.current) return
      widgetId.current = window.turnstile.render(hostRef.current, {
        sitekey: TURNSTILE_SITE_KEY,
        action,
        callback: (token: string) => onTokenRef.current(token),
        "expired-callback": () => onTokenRef.current(""),
        "error-callback": () => onTokenRef.current(""),
      })
    }

    if (window.turnstile) {
      renderWidget()
    } else {
      const src = "https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit"
      const existing = document.querySelector<HTMLScriptElement>(`script[src="${src}"]`)
      if (!existing) {
        const script = document.createElement("script")
        script.src = src
        script.async = true
        script.defer = true
        script.onload = renderWidget
        document.head.appendChild(script)
      } else {
        existing.addEventListener("load", renderWidget)
      }
    }

    return () => {
      if (widgetId.current && window.turnstile) {
        window.turnstile.remove(widgetId.current)
        widgetId.current = null
      }
    }
  }, [action])

  useEffect(() => {
    if (!resetSignal || !widgetId.current || !window.turnstile) return
    window.turnstile.reset(widgetId.current)
    onTokenRef.current("")
  }, [resetSignal])

  return <div className="cf-turnstile min-h-[65px]" ref={hostRef} data-sitekey={TURNSTILE_SITE_KEY} data-action={action} />
}
