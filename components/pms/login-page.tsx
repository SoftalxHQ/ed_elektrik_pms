"use client"

import Link from "next/link"
import { useRouter } from "next/navigation"
import { useEffect, useState } from "react"
import { ArrowRight, Eye, EyeOff, FileText, LockKeyhole, Mail, Package, ShieldCheck } from "lucide-react"
import { useToast } from "./app-toast"
import { api, errorMessage } from "@/lib/api"
import { getToken, setToken, type AuthUser } from "@/lib/auth"
import { defaultCompanySettings, normalizeCompanySettings, type CompanySettings } from "@/lib/company-settings"
import { TurnstileField } from "./turnstile-field"

const capabilities = [
  { icon: FileText, title: "Installation tracking", detail: "Keep job updates and site reports together." },
  { icon: Package, title: "Material accountability", detail: "Follow stock, issuance and field usage." },
  { icon: ShieldCheck, title: "Clear team workflows", detail: "Give administrators and staff the right workspace." },
]

type TokenResponse = {
  accessToken?: string
  mfaRequired?: boolean
  challengeId?: string
}

export function LoginPage() {
  const router = useRouter()
  const { success } = useToast()
  const [showPassword, setShowPassword] = useState(false)
  const [feedback, setFeedback] = useState("")
  const [pending, setPending] = useState(false)
  const [challengeId, setChallengeId] = useState("")
  const [otpEmail, setOtpEmail] = useState("")
  const [forgotOpen, setForgotOpen] = useState(false)
  const [forgotSent, setForgotSent] = useState(false)
  const [forgotNotice, setForgotNotice] = useState("")
  const [turnstileToken, setTurnstileToken] = useState("")
  const [turnstileReset, setTurnstileReset] = useState(0)
  const [company, setCompany] = useState(defaultCompanySettings)

  useEffect(() => {
    api<CompanySettings>("/settings")
      .then((settings) => setCompany(normalizeCompanySettings(settings)))
      .catch(() => undefined)
  }, [])

  useEffect(() => {
    if (!getToken()) return
    api<AuthUser>("/me")
      .then(() => router.replace("/"))
      .catch(() => undefined)
  }, [router])

  async function completeSignIn(accessToken: string) {
    setToken(accessToken)
    await api<AuthUser>("/me")
    success("Signed in successfully")
    router.replace("/")
  }

  async function submitLogin(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const form = new FormData(event.currentTarget)
    const email = String(form.get("email") ?? "")
    const password = String(form.get("password") ?? "")
    const website = String(form.get("website") ?? "")
    if (!turnstileToken) {
      setFeedback("Please complete the verification check.")
      return
    }
    setPending(true)
    setFeedback("")
    try {
      const tokens = await api<TokenResponse>("/auth/token", {
        method: "POST",
        body: JSON.stringify({ email, password, website, turnstileToken }),
      })
      if (tokens.mfaRequired && tokens.challengeId) {
        setChallengeId(tokens.challengeId)
        setOtpEmail(email)
        return
      }
      if (!tokens.accessToken) {
        setFeedback("Sign-in did not return an access token.")
        setTurnstileReset((count) => count + 1)
        return
      }
      await completeSignIn(tokens.accessToken)
    } catch (error) {
      setFeedback(errorMessage(error))
      setTurnstileReset((count) => count + 1)
    } finally {
      setPending(false)
    }
  }

  async function submitForgot(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const form = new FormData(event.currentTarget)
    const email = String(form.get("email") ?? "")
    setPending(true)
    setFeedback("")
    setForgotNotice("")
    try {
      const result = await api<{ message: string }>("/auth/password/forgot", {
        method: "POST",
        body: JSON.stringify({ email }),
      })
      setForgotSent(true)
      setForgotNotice(result.message)
      success("Reset instructions sent")
    } catch (error) {
      setFeedback(errorMessage(error))
    } finally {
      setPending(false)
    }
  }

  async function submitOtp(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const form = new FormData(event.currentTarget)
    const code = String(form.get("code") ?? "").replace(/\D/g, "")
    const website = String(form.get("website") ?? "")
    setPending(true)
    setFeedback("")
    try {
      const tokens = await api<{ accessToken: string }>("/auth/otp", {
        method: "POST",
        body: JSON.stringify({ challengeId, code, website }),
      })
      await completeSignIn(tokens.accessToken)
    } catch (error) {
      setFeedback(errorMessage(error))
    } finally {
      setPending(false)
    }
  }

  return (
    <main className="grid min-h-dvh bg-white lg:grid-cols-[minmax(0,0.95fr)_minmax(500px,1.05fr)]">
      <aside className="relative hidden min-h-dvh overflow-hidden bg-[var(--sidebar)] px-10 py-10 text-white lg:flex lg:flex-col lg:justify-between xl:px-16 xl:py-12">
        <div aria-hidden="true" className="pointer-events-none absolute -right-40 -top-36 size-[520px] rounded-full border border-white/[0.06]" />
        <div aria-hidden="true" className="pointer-events-none absolute -right-20 -top-16 size-[360px] rounded-full border border-white/[0.06]" />
        <div aria-hidden="true" className="pointer-events-none absolute -bottom-52 -left-44 size-[540px] rounded-full border border-primary/20" />
        <div className="relative z-10 flex items-center gap-3">
          <BrandMark />
          <div>
            <p className="text-[11px] font-bold tracking-[0.18em]">{company.name.toUpperCase()}</p>
            <p className="mt-0.5 text-[9px] tracking-[0.12em] text-white/45">PROJECT OPERATIONS</p>
          </div>
        </div>

        <div className="relative z-10 max-w-lg py-12">
          <p className="text-[10px] font-bold tracking-[0.2em] text-primary">ONE WORKSPACE, EVERY INSTALLATION</p>
          <h1 className="mt-5 text-4xl font-semibold leading-[1.13] tracking-[-0.055em] xl:text-[52px]">Keep every project moving.</h1>
          <p className="mt-5 max-w-md text-sm leading-7 text-white/60">A clearer view of installation work, materials and field updates for the whole team.</p>
          <div className="mt-10 flex flex-col gap-5">
            {capabilities.map(({ icon: Icon, title, detail }) => (
              <div key={title} className="flex items-start gap-3.5">
                <span className="flex size-9 shrink-0 items-center justify-center rounded-md border border-white/10 bg-white/[0.04] text-primary"><Icon size={16} /></span>
                <div><p className="text-xs font-semibold text-white/90">{title}</p><p className="mt-1 text-[11px] leading-relaxed text-white/45">{detail}</p></div>
              </div>
            ))}
          </div>
        </div>

        <p className="relative z-10 text-[10px] tracking-wide text-white/35">{company.name} · Installation operations</p>
      </aside>

      <section className="flex min-h-dvh flex-col px-5 py-6 sm:px-10 sm:py-9 lg:px-12 xl:px-20">
        <header className="flex items-center justify-between lg:justify-end">
          <span className="inline-flex items-center gap-2 text-[11px] font-medium text-[#737A75] lg:hidden">
            <BrandMark compact />
            <span>{company.name}</span>
          </span>
        </header>

        <div className="mx-auto flex w-full max-w-[390px] flex-1 flex-col justify-center py-10">
          {forgotOpen ? (
            <>
              <div>
                <p className="section-kicker">RESET PASSWORD</p>
                <h2 className="mt-2 text-[32px] font-semibold tracking-[-0.055em] text-foreground">Forgot your password?</h2>
                <p className="mt-2 text-sm leading-relaxed text-[#737A75]">Enter the email on your staff account. If it is registered, we will send reset instructions.</p>
              </div>
              {forgotSent ? (
                <div className="mt-8 flex flex-col gap-5">
                  <p role="status" className="rounded-md border border-[#C9E3D1] bg-[#F3FAF5] px-3 py-2.5 text-[10px] leading-relaxed text-[#2F6B45]">{forgotNotice || "Reset email instructions have been sent successfully."}</p>
                  <button type="button" className="button-quiet self-start !px-0" onClick={() => { setForgotOpen(false); setForgotSent(false); setForgotNotice(""); setFeedback("") }}>Back to sign in</button>
                </div>
              ) : (
                <form onSubmit={submitForgot} className="mt-8 flex flex-col gap-5">
                  {feedback ? <p role="alert" aria-live="polite" className="rounded-md border border-[#F2C9BC] bg-[#FFF4F0] px-3 py-2.5 text-[10px] leading-relaxed text-[#A44323]">{feedback}</p> : null}
                  <label htmlFor="forgot-email" className="field-label !gap-2 text-[11px]">
                    <span>Email address</span>
                    <span className="relative flex items-center">
                      <Mail size={15} aria-hidden="true" className="pointer-events-none absolute left-3 text-[#8A908C]" />
                      <input id="forgot-email" name="email" type="email" autoComplete="username" required placeholder="you@company.com" className="field-input !min-h-11 !rounded-md !pl-10 !text-[12px]" />
                    </span>
                  </label>
                  <button type="submit" disabled={pending} className="button-primary !min-h-11 !w-full !justify-between !rounded-md !px-4 !text-xs disabled:opacity-70">
                    <span>{pending ? "Sending…" : "Send reset instructions"}</span><ArrowRight size={15} />
                  </button>
                  <button type="button" className="button-quiet self-start !px-0" onClick={() => { setForgotOpen(false); setFeedback("") }}>Back to sign in</button>
                </form>
              )}
            </>
          ) : challengeId ? (
            <>
              <div>
                <p className="section-kicker">VERIFY EMAIL</p>
                <h2 className="mt-2 text-[32px] font-semibold tracking-[-0.055em] text-foreground">Enter the 6-digit code</h2>
                <p className="mt-2 text-sm leading-relaxed text-[#737A75]">We sent a sign-in code to {otpEmail}. It expires in 10 minutes.</p>
              </div>
              <form onSubmit={submitOtp} className="mt-8 flex flex-col gap-5">
                {feedback ? <p role="alert" aria-live="polite" className="rounded-md border border-[#F2C9BC] bg-[#FFF4F0] px-3 py-2.5 text-[10px] leading-relaxed text-[#A44323]">{feedback}</p> : null}
                <HoneypotField />
                <label htmlFor="login-code" className="field-label !gap-2 text-[11px]">
                  <span>Verification code</span>
                  <input id="login-code" name="code" inputMode="numeric" autoComplete="one-time-code" required pattern="\d{6}" maxLength={6} placeholder="000000" className="field-input !min-h-11 !rounded-md !text-center !text-lg !tracking-[0.4em]" />
                </label>
                <button type="submit" disabled={pending} className="button-primary !min-h-11 !w-full !justify-between !rounded-md !px-4 !text-xs disabled:opacity-70">
                  <span>{pending ? "Verifying…" : "Verify and sign in"}</span><ArrowRight size={15} />
                </button>
                <button type="button" className="button-quiet self-start !px-0" onClick={() => { setChallengeId(""); setFeedback("") }}>Use a different account</button>
              </form>
            </>
          ) : (
            <>
              <div>
                <p className="section-kicker">WELCOME BACK</p>
                <h2 className="mt-2 text-[32px] font-semibold tracking-[-0.055em] text-foreground">Sign in to your account</h2>
                <p className="mt-2 text-sm leading-relaxed text-[#737A75]">Use your work email to access your project workspace.</p>
              </div>

              <form onSubmit={submitLogin} className="mt-8 flex flex-col gap-5">
                {feedback ? <p role="alert" aria-live="polite" className="rounded-md border border-[#F2C9BC] bg-[#FFF4F0] px-3 py-2.5 text-[10px] leading-relaxed text-[#A44323]">{feedback}</p> : null}
                <HoneypotField />
                <label htmlFor="login-email" className="field-label !gap-2 text-[11px]">
                  <span>Email address</span>
                  <span className="relative flex items-center">
                    <Mail size={15} aria-hidden="true" className="pointer-events-none absolute left-3 text-[#8A908C]" />
                    <input id="login-email" name="email" type="email" autoComplete="username" required placeholder="you@company.com" className="field-input !min-h-11 !rounded-md !pl-10 !text-[12px]" />
                  </span>
                </label>

                <label htmlFor="login-password" className="field-label !gap-2 text-[11px]">
                  <span>Password</span>
                  <span className="relative flex items-center">
                    <LockKeyhole size={15} aria-hidden="true" className="pointer-events-none absolute left-3 text-[#8A908C]" />
                    <input id="login-password" name="password" type={showPassword ? "text" : "password"} autoComplete="current-password" required placeholder="Enter your password" className="field-input !min-h-11 !rounded-md !px-10 !text-[12px]" />
                    <button type="button" aria-label={showPassword ? "Hide password" : "Show password"} aria-pressed={showPassword} onClick={() => setShowPassword((visible) => !visible)} className="absolute right-2 inline-flex size-8 items-center justify-center rounded text-[#858C87] transition hover:bg-background hover:text-[#343B37] focus-visible:outline-2 focus-visible:outline-primary">
                      {showPassword ? <EyeOff size={15} /> : <Eye size={15} />}
                    </button>
                  </span>
                </label>

                <button type="button" className="self-start text-[11px] font-medium text-[#C65A32] hover:text-[#A44323]" onClick={() => { setForgotOpen(true); setFeedback(""); setForgotSent(false); setForgotNotice("") }}>Forgot password?</button>

                <TurnstileField action="login" onToken={setTurnstileToken} resetSignal={turnstileReset} />

                <button type="submit" disabled={pending || !turnstileToken} className="button-primary !min-h-11 !w-full !justify-between !rounded-md !px-4 !text-xs disabled:opacity-70">
                  <span>{pending ? "Signing in…" : "Sign in"}</span><ArrowRight size={15} />
                </button>
              </form>
            </>
          )}
        </div>

        <footer className="mx-auto flex w-full max-w-[390px] items-center justify-between gap-3 border-t border-[#ECEBE5] pt-4 text-[9px] text-[#929892]">
          <span>© {new Date().getFullYear()} {company.name}</span>
          <Link href="/" className="font-medium text-[#737A75] hover:text-[#343B37]">Return to workspace</Link>
        </footer>
      </section>
    </main>
  )
}

function HoneypotField() {
  return (
    <div className="absolute -left-[10000px] h-0 w-0 overflow-hidden" aria-hidden="true">
      <label htmlFor="company-website">Company website</label>
      <input id="company-website" name="website" tabIndex={-1} autoComplete="off" />
    </div>
  )
}

function BrandMark({ compact = false }: { compact?: boolean }) {
  return <span aria-hidden="true" className={`grid shrink-0 rotate-[-7deg] grid-cols-2 grid-rows-2 gap-[3px] ${compact ? "size-6" : "size-8"}`}>
    <span className="rounded-[2px] border-[1.5px] border-primary" />
    <span className="rounded-[2px] border-[1.5px] border-primary bg-primary" />
    <span className="rounded-[2px] border-[1.5px] border-primary bg-primary" />
    <span className="rounded-[2px] border-[1.5px] border-primary" />
  </span>
}
