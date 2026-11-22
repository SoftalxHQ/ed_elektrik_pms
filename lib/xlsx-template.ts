import ExcelJS from "exceljs"

const HEADER_FILL = "171C1B"
const ACCENT = "F36B38"
const HEADER_FONT = "FFFFFF"

export async function downloadThemedTemplate(
  filename: string,
  sheetName: string,
  headers: string[],
  sample: (string | number)[],
) {
  const workbook = new ExcelJS.Workbook()
  const sheet = workbook.addWorksheet(sheetName)
  const header = sheet.addRow(headers)
  header.height = 22
  header.eachCell((cell, index) => {
    cell.fill = {
      type: "pattern",
      pattern: "solid",
      fgColor: { argb: index === 1 ? ACCENT : HEADER_FILL },
    }
    cell.font = { bold: true, color: { argb: HEADER_FONT }, name: "Calibri", size: 11 }
    cell.alignment = { vertical: "middle", horizontal: "left" }
  })
  sheet.addRow(sample)
  headers.forEach((_, index) => {
    sheet.getColumn(index + 1).width = Math.max(18, String(headers[index]).length + 6)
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
