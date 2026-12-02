export const proposalSections = [
  "AdU 5-Point Research Agenda",
  "UN-SDG Alignment",
  "Ethical Considerations",
  "Research Typology",
  "Research Type by Methodology",
  "Executive Summary",
  "Research Description and Rationale",
  "Research Objectives",
  "Significance of the Study",
  "Theoretical Framework / Conceptual Framework",
  "Proposed Methodology",
  "Expected Outputs / Deliverables",
  "Research Utilization and Expected Outcomes of the Study",
  "Literature Cited",
];

export async function createItemizedProposalFile(title, answers) {
  const { jsPDF } = await import("jspdf");
  const pdf = new jsPDF({ format: "a4" });
  const margin = 20;
  const width = pdf.internal.pageSize.getWidth() - 2 * margin;
  const bottom = pdf.internal.pageSize.getHeight() - margin;
  let y = margin;

  function write(text, { size = 11, bold = false } = {}) {
    pdf.setFont("helvetica", bold ? "bold" : "normal");
    pdf.setFontSize(size);
    for (const paragraph of text.split(/\r?\n/)) {
      for (const line of pdf.splitTextToSize(paragraph, width)) {
        if (y > bottom) {
          pdf.addPage();
          y = margin;
        }
        pdf.text(line, margin, y);
        y += 6;
      }
    }
  }

  pdf.setProperties({ title: "Research Proposal" });
  write("Research Proposal", { size: 16, bold: true });
  write(title);
  y += 6;
  proposalSections.forEach((label, index) => {
    if (y > bottom - 18) {
      pdf.addPage();
      y = margin;
    }
    write(label, { bold: true });
    write(answers[index].trim());
    y += 5;
  });

  return new File([pdf.output("blob")], "Itemized-Research-Proposal.pdf", { type: "application/pdf" });
}
