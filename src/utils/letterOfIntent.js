export async function createLetterOfIntentFile(text) {
  const { jsPDF } = await import('jspdf');
  const pdf = new jsPDF({ format: 'a4' });
  const margin = 22;
  const lineHeight = 6;
  const pageBottom = pdf.internal.pageSize.getHeight() - margin;

  pdf.setProperties({ title: 'Letter of Intent' });
  pdf.setFont('helvetica', 'bold');
  pdf.setFontSize(16);
  pdf.text('Letter of Intent', margin, margin);
  pdf.setFont('helvetica', 'normal');
  pdf.setFontSize(11);

  const paragraphs = text.trim().replace(/\r\n?/g, '\n').split('\n');
  const width = pdf.internal.pageSize.getWidth() - margin * 2;
  const lines = paragraphs.flatMap(paragraph => pdf.splitTextToSize(paragraph, width));
  let y = margin + 12;
  for (const line of lines) {
    if (y > pageBottom) {
      pdf.addPage();
      y = margin;
    }
    if (line) pdf.text(line, margin, y);
    y += lineHeight;
  }

  return new File([pdf.output('blob')], 'Letter-of-Intent.pdf', { type: 'application/pdf' });
}
