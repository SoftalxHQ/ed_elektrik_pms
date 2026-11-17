import type { Metadata } from "next"
import { LoginPage } from "@/components/pms/login-page"

export const metadata: Metadata = {
  title: "Sign in | ED Elektriks PMS",
  description: "Sign-in interface preview for ED Elektriks project operations.",
}

export default function Page() {
  return <LoginPage />
}
