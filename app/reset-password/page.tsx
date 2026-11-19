import type { Metadata } from "next"
import { ResetPasswordPage } from "@/components/pms/reset-password-page"

export const metadata: Metadata = {
  title: "Reset password | ED Elektriks PMS",
  description: "Choose a new password for your ED Elektriks workspace account.",
}

export default function Page() {
  return <ResetPasswordPage />
}
