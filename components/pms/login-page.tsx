"use client"

import Link from "next/link"
import { useState } from "react"
import { ArrowLeft, ArrowRight, Check, Eye, EyeOff, FileText, LockKeyhole, Mail, Package, ShieldCheck } from "lucide-react"

const capabilities = [
  { icon: FileText, title: "Installation tracking", detail: "Keep job updates and site reports together." },
  { icon: Package, title: "Material accountability", detail: "Follow stock, issuance and field usage." },
  { icon: ShieldCheck, title: "Clear team workflows", detail: "Give administrators and installers the right workspace." },
]

export function LoginPage() {
  const [showPassword, setShowPassword] = useState(false)
  const [feedback, setFeedback] = useState("")

  function submitLogin(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setFeedback("Authentication is not connected in this preview. Your credentials were not sent or saved, and no session was created.")
  }

  return (
    <main className="grid min-h-dvh bg-white lg:grid-cols-[minmax(0,0.95fr)_minmax(500px,1.05fr)]">
      <aside className="relative hidden min-h-dvh overflow-hidden bg-[#171C1B] px-10 py-10 text-white lg:flex lg:flex-col lg:justify-between xl:px-16 xl:py-12">
        <div aria-hidden="true" className="pointer-events-none absolute -right-40 -top-36 size-[520px] rounded-full border border-white/[0.06]" />
        <div aria-hidden="true" className="pointer-events-none absolute -right-20 -top-16 size-[360px] rounded-full border border-white/[0.06]" />
        <div aria-hidden="true" className="pointer-events-none absolute -bottom-52 -left-44 size-[540px] rounded-full border border-[#F36B38]/20" />
        <div className="relative z-10 flex items-center gap-3">
          <BrandMark />
          <div>
            <p className="text-[11px] font-bold tracking-[0.18em]">ED ELEKTRIKS</p>
            <p className="mt-0.5 text-[9px] tracking-[0.12em] text-white/45">PROJECT OPERATIONS</p>
          </div>
        </div>

        <div className="relative z-10 max-w-lg py-12">
          <p className="text-[10px] font-bold tracking-[0.2em] text-[#F58A62]">ONE WORKSPACE, EVERY INSTALLATION</p>
          <h1 className="mt-5 text-4xl font-semibold leading-[1.13] tracking-[-0.055em] xl:text-[52px]">Keep every project moving.</h1>
          <p className="mt-5 max-w-md text-sm leading-7 text-white/60">A clearer view of installation work, materials and field updates for the whole team.</p>
          <div className="mt-10 flex flex-col gap-5">
            {capabilities.map(({ icon: Icon, title, detail }) => (
              <div key={title} className="flex items-start gap-3.5">
                <span className="flex size-9 shrink-0 items-center justify-center rounded-md border border-white/10 bg-white/[0.04] text-[#F58A62]"><Icon size={16} /></span>
                <div><p className="text-xs font-semibold text-white/90">{title}</p><p className="mt-1 text-[11px] leading-relaxed text-white/45">{detail}</p></div>
              </div>
            ))}
          </div>
        </div>

        <p className="relative z-10 text-[10px] tracking-wide text-white/35">ED Elektriks · Installation operations</p>
      </aside>

      <section className="flex min-h-dvh flex-col px-5 py-6 sm:px-10 sm:py-9 lg:px-12 xl:px-20">
        <header className="flex items-center justify-between lg:justify-end">
          <Link href="/" className="inline-flex items-center gap-2 text-[11px] font-medium text-[#737A75] transition hover:text-[#303733] lg:hidden">
            <BrandMark compact />
            <span>ED Elektriks</span>
          </Link>
          <span className="inline-flex items-center gap-1.5 rounded-full border border-[#E8E5DD] bg-[#FBFAF7] px-2.5 py-1.5 text-[9px] font-semibold tracking-[0.08em] text-[#737A75]"><span className="size-1.5 rounded-full bg-[#C88A45]" /> PREVIEW MODE</span>
        </header>

        <div className="mx-auto flex w-full max-w-[390px] flex-1 flex-col justify-center py-10">
          <Link href="/" className="mb-8 hidden w-fit items-center gap-1.5 text-[10px] font-medium text-[#858C87] transition hover:text-[#343B37] lg:inline-flex"><ArrowLeft size={13} /> Back to workspace</Link>
          <div>
            <p className="section-kicker">WELCOME BACK</p>
            <h2 className="mt-2 text-[32px] font-semibold tracking-[-0.055em] text-[#171C1B]">Sign in to your account</h2>
            <p className="mt-2 text-sm leading-relaxed text-[#737A75]">Use your work email to access your project workspace.</p>
          </div>

          <form onSubmit={submitLogin} className="mt-8 flex flex-col gap-5">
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
                <button type="button" aria-label={showPassword ? "Hide password" : "Show password"} aria-pressed={showPassword} onClick={() => setShowPassword((visible) => !visible)} className="absolute right-2 inline-flex size-8 items-center justify-center rounded text-[#858C87] transition hover:bg-[#F5F3ED] hover:text-[#343B37] focus-visible:outline-2 focus-visible:outline-[#F36B38]">
                  {showPassword ? <EyeOff size={15} /> : <Eye size={15} />}
                </button>
              </span>
            </label>

            <div className="flex items-center justify-between gap-3">
              <label className="inline-flex cursor-pointer items-center gap-2 text-[10px] text-[#68716A]">
                <input type="checkbox" className="size-3.5 accent-[#F36B38]" />
                Remember me
              </label>
              <button type="button" onClick={() => setFeedback("Password reset is not available until authentication is connected.")} className="text-[10px] font-semibold text-[#B55533] underline-offset-4 hover:underline">Forgot password?</button>
            </div>

            {feedback && <p role="status" aria-live="polite" className="rounded-md border border-[#E9E3D8] bg-[#FBF9F3] px-3 py-2.5 text-[10px] leading-relaxed text-[#686E69]">{feedback}</p>}

            <button type="submit" className="button-primary !min-h-11 !w-full !justify-between !rounded-md !px-4 !text-xs">
              <span>Sign in</span><ArrowRight size={15} />
            </button>
          </form>

          <div className="mt-6 flex items-start gap-2 rounded-md border border-[#E9E3D8] bg-[#FBF9F3] px-3 py-3 text-[10px] leading-relaxed text-[#737A75]">
            <Check size={14} aria-hidden="true" className="mt-px shrink-0 text-[#63816C]" />
            <p><strong className="font-semibold text-[#454D47]">UI preview only.</strong> Sign-in and password reset are not connected. No credentials are stored or sent.</p>
          </div>
        </div>

        <footer className="mx-auto flex w-full max-w-[390px] items-center justify-between gap-3 border-t border-[#ECEBE5] pt-4 text-[9px] text-[#929892]">
          <span>© {new Date().getFullYear()} ED Elektriks</span>
          <Link href="/" className="font-medium text-[#737A75] hover:text-[#343B37]">Return to workspace</Link>
        </footer>
      </section>
    </main>
  )
}

function BrandMark({ compact = false }: { compact?: boolean }) {
  return <span aria-hidden="true" className={`grid shrink-0 rotate-[-7deg] grid-cols-2 grid-rows-2 gap-[3px] ${compact ? "size-6" : "size-8"}`}>
    <span className="rounded-[2px] border-[1.5px] border-[#F36B38]" />
    <span className="rounded-[2px] border-[1.5px] border-[#F36B38] bg-[#F36B38]" />
    <span className="rounded-[2px] border-[1.5px] border-[#F36B38] bg-[#F36B38]" />
    <span className="rounded-[2px] border-[1.5px] border-[#F36B38]" />
  </span>
}
