import ExcelJS from "exceljs"
import { defaultCompanySettings } from "./company-settings"

const HEADER_FONT = "FFFFFF"

function hexArgb(value: string | undefined, fallback: string) {
  const hex = (value || fallback).replace("#", "").toUpperCase()
  return hex.length === 6 ? hex : fallback.replace("#", "")
}

function themeArgb() {
  const style = typeof document === "undefined" ? null : getComputedStyle(document.documentElement)
  return {
    ink: hexArgb(style?.getPropertyValue("--sidebar").trim() || style?.getPropertyValue("--foreground").trim(), defaultCompanySettings.inkColor),
    primary: hexArgb(style?.getPropertyValue("--primary").trim(), defaultCompanySettings.primaryColor),
  }
}

export async function downloadXlsx(
  filename: string,
  sheetName: string,
  headers: string[],
  rows: (string | number)[][],
  options?: { title?: string },
) {
  const { ink, primary } = themeArgb()
  const workbook = new ExcelJS.Workbook()
  if (options?.title) workbook.title = options.title
  const sheet = workbook.addWorksheet(sheetName)
  if (options?.title) {
    const titleRow = sheet.addRow([options.title])
    titleRow.height = 24
    if (headers.length > 1) sheet.mergeCells(1, 1, 1, headers.length)
    titleRow.getCell(1).font = { bold: true, name: "Calibri", size: 14, color: { argb: ink } }
    titleRow.getCell(1).alignment = { vertical: "middle", horizontal: "left" }
  }
  const header = sheet.addRow(headers)
  header.height = 22
  header.eachCell((cell, index) => {
    cell.fill = {
      type: "pattern",
      pattern: "solid",
      fgColor: { argb: index === 1 ? primary : ink },
    }
    cell.font = { bold: true, color: { argb: HEADER_FONT }, name: "Calibri", size: 11 }
    cell.alignment = { vertical: "middle", horizontal: "left" }
  })
  for (const row of rows) {
    sheet.addRow(row)
  }
  headers.forEach((_, index) => {
    const longest = rows.reduce((max, row) => Math.max(max, String(row[index] ?? "").length), String(headers[index]).length)
    sheet.getColumn(index + 1).width = Math.min(40, Math.max(18, longest + 4))
  })
  const buffer = await workbook.xlsx.writeBuffer()
  const blob = new Blob([buffer], {
    type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  })
  const url = URL.createObjectURL(blob)
  const link = document.createElement("a")
  link.href = url
  link.download = filename.endsWith(".xlsx") ? filename : `${filename}.xlsx`
  document.body.appendChild(link)
  link.click()
  link.remove()
  URL.revokeObjectURL(url)
}

export async function downloadThemedTemplate(
  filename: string,
  sheetName: string,
  headers: string[],
  sample: (string | number)[],
) {
  await downloadXlsx(filename, sheetName, headers, [sample])
}
