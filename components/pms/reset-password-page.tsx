"use client"

import Link from "next/link"
import { useRouter, useSearchParams } from "next/navigation"
import { Suspense, useState } from "react"
import { ArrowRight, Eye, EyeOff, LockKeyhole } from "lucide-react"
import { useToast } from "./app-toast"
import { api, errorMessage } from "@/lib/api"

export function ResetPasswordPage() {
  return (
    <Suspense fallback={<ResetPasswordFrame><p className="text-sm text-[#737A75]">Loading…</p></ResetPasswordFrame>}>
      <ResetPasswordForm />
    </Suspense>
  )
}

function ResetPasswordForm() {
  const router = useRouter()
  const { success } = useToast()
  const searchParams = useSearchParams()
  const token = searchParams.get("token")?.trim() ?? ""
  const [pending, setPending] = useState(false)
  const [feedback, setFeedback] = useState("")
  const [showPassword, setShowPassword] = useState(false)

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const form = new FormData(event.currentTarget)
    const newPassword = String(form.get("password") ?? "")
    const confirm = String(form.get("confirm") ?? "")
    if (newPassword !== confirm) {
      setFeedback("New password and confirmation do not match.")
      return
    }
    if (!token) {
      setFeedback("This reset link is invalid or has expired.")
      return
    }
    setPending(true)
    setFeedback("")
    try {
      await api("/auth/password/reset", {
        method: "POST",
        body: JSON.stringify({ token, newPassword }),
      })
      success("Password updated")
      router.replace("/login")
    } catch (error) {
      setFeedback(errorMessage(error))
    } finally {
      setPending(false)
    }
  }

  return (
    <ResetPasswordFrame>
      <p className="section-kicker">RESET PASSWORD</p>
      <h2 className="mt-2 text-[32px] font-semibold tracking-[-0.055em] text-[#171C1B]">Choose a new password</h2>
      <p className="mt-2 text-sm leading-relaxed text-[#737A75]">Use at least 6 characters. You will sign in with this password afterwards.</p>
      <form onSubmit={submit} className="mt-8 flex flex-col gap-5">
        {feedback ? <p role="alert" className="rounded-md border border-[#F2C9BC] bg-[#FFF4F0] px-3 py-2.5 text-[10px] leading-relaxed text-[#A44323]">{feedback}</p> : null}
        <label htmlFor="reset-password" className="field-label !gap-2 text-[11px]">
          <span>New password</span>
          <span className="relative flex items-center">
            <LockKeyhole size={15} aria-hidden="true" className="pointer-events-none absolute left-3 text-[#8A908C]" />
            <input id="reset-password" name="password" type={showPassword ? "text" : "password"} autoComplete="new-password" required minLength={6} placeholder="At least 6 characters" className="field-input !min-h-11 !rounded-md !px-10 !text-[12px]" />
            <button type="button" aria-label={showPassword ? "Hide password" : "Show password"} onClick={() => setShowPassword((visible) => !visible)} className="absolute right-2 inline-flex size-8 items-center justify-center rounded text-[#858C87] transition hover:bg-[#F5F3ED] hover:text-[#343B37] focus-visible:outline-2 focus-visible:outline-[#F36B38]">
              {showPassword ? <EyeOff size={15} /> : <Eye size={15} />}
            </button>
          </span>
        </label>
        <label htmlFor="reset-confirm" className="field-label !gap-2 text-[11px]">
          <span>Confirm password</span>
          <input id="reset-confirm" name="confirm" type={showPassword ? "text" : "password"} autoComplete="new-password" required minLength={6} placeholder="Repeat the new password" className="field-input !min-h-11 !rounded-md !text-[12px]" />
        </label>
        <button type="submit" disabled={pending || !token} className="button-primary !min-h-11 !w-full !justify-between !rounded-md !px-4 !text-xs disabled:opacity-70">
          <span>{pending ? "Saving…" : "Update password"}</span><ArrowRight size={15} />
        </button>
        <Link href="/login" className="text-[11px] font-medium text-[#C65A32] hover:text-[#A44323]">Back to sign in</Link>
      </form>
    </ResetPasswordFrame>
  )
}

function ResetPasswordFrame({ children }: { children: React.ReactNode }) {
  return (
    <main className="flex min-h-dvh flex-col bg-white px-5 py-6 sm:px-10">
      <div className="mx-auto flex w-full max-w-[390px] flex-1 flex-col justify-center py-10">
        {children}
      </div>
    </main>
  )
}
