const PDF_LOADED = { jspdf: false, html2canvas: false }

async function ensureLoaded() {
  if (!PDF_LOADED.jspdf) {
    await import('jspdf')
    PDF_LOADED.jspdf = true
  }
  if (!PDF_LOADED.html2canvas) {
    await import('html2canvas')
    PDF_LOADED.html2canvas = true
  }
}

export async function exportReportPDF(reportElement, batchData) {
  const { default: jsPDF } = await import('jspdf')
  const { default: html2canvas } = await import('html2canvas')

  const canvas = await html2canvas(reportElement, {
    scale: 2,
    backgroundColor: '#ffffff',
    logging: false,
    useCORS: true,
  })

  const imgData = canvas.toDataURL('image/png')
  const pdf = new jsPDF('p', 'mm', 'a4')
  const pageWidth = pdf.internal.pageSize.getWidth()
  const pageHeight = pdf.internal.pageSize.getHeight()
  const margin = 15
  const usableWidth = pageWidth - margin * 2
  const imgHeight = (canvas.height * usableWidth) / canvas.width

  let heightLeft = imgHeight
  let position = margin

  pdf.addImage(imgData, 'PNG', margin, position, usableWidth, imgHeight)
  heightLeft -= pageHeight

  while (heightLeft > 0) {
    position = heightLeft - imgHeight + margin
    pdf.addPage()
    pdf.addImage(imgData, 'PNG', margin, position, usableWidth, imgHeight)
    heightLeft -= pageHeight
  }

  pdf.save(`trace-report-${batchData.batch_id || 'batch'}.pdf`)
}
