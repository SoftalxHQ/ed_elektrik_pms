"use client"

import { createContext, useContext } from "react"
import { defaultCompanySettings, type CompanySettings } from "@/lib/company-settings"

const CompanySettingsContext = createContext<CompanySettings>(defaultCompanySettings)

export function CompanySettingsProvider({
  value,
  children,
}: {
  value: CompanySettings
  children: React.ReactNode
}) {
  return <CompanySettingsContext.Provider value={value}>{children}</CompanySettingsContext.Provider>
}

export function useCompanySettings() {
  return useContext(CompanySettingsContext)
}
