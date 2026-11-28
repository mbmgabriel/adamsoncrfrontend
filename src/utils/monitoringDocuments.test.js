/** @jest-environment node */
import { createClearancePdf, createMonitoringPdf, clearancePrintHtml } from './monitoringDocuments';

const payload = {
  project: { form_version: 'F-CRD-003 (09-01-23)', snapshot: { title: 'Research <script>alert(1)</script>', researchers: ['Maria Dela Cruz'], college: 'Science', department: 'Biology', duration: '2' } },
  progress: { finished: true },
  items: [{ section: 'proposal', label: 'Final manuscript', status: 'complete', submitted_on: '2026-10-26', returned_on: '2026-10-27', remarks: 'Verified' }],
  clearance: { saved: true, form_version: 'F-CRD-006 Rev 1 (08-01-19)', form: { date_completed: '2026-10-27', college_department: 'Science / Biology', faculty_researchers: ['Maria Dela Cruz', ''], student_researchers: ['', '', '', '', ''] } },
};
test('completed checklist PDF includes saved research and checklist values', () => {
  const pdf = createMonitoringPdf(payload).output();
  expect(pdf).toContain('Maria Dela Cruz'); expect(pdf).toContain('Verified'); expect(pdf).toContain('Final manuscript');
});
test('an incomplete checklist preview shows draft progress and real statuses', () => {
  const pdf = createMonitoringPdf({
    ...payload,
    progress: { finished: false, percent: 25, completed: 1, applicable: 4 },
    items: ['complete', 'pending', 'submitted', 'changes', 'na'].map(status => ({ ...payload.items[0], status })),
  }, { preview: true }).output();
  expect(pdf).toContain('DRAFT - MONITORING IN PROGRESS');
  expect(pdf).toContain('25% - 1 of 4 applicable requirements complete');
  for (const status of ['Complete', 'Pending', 'For review', 'Changes requested', 'Not applicable']) {
    expect(pdf).toContain(`(${status}) Tj`);
  }
  expect(pdf).not.toContain('[x]');
});

test('clearance PDF fits a normal form on one page and contains no electronic signatures', () => {
  const pdf = createClearancePdf(payload);
  expect(pdf.getNumberOfPages()).toBe(1);
  expect(pdf.output()).toContain('Maria Dela Cruz'); expect(pdf.output()).toContain('Signature above printed name:');
});
test('clearance print and PDF show the project’s approved researcher names', () => {
  const clearance = {
    ...payload,
    project: { ...payload.project, snapshot: { ...payload.project.snapshot, researchers: ['Maria Dela Cruz', 'Ana & Reyes'] } },
  };
  expect(clearancePrintHtml(clearance)).toContain('<th>Approved Researcher(s)</th><td>Maria Dela Cruz, Ana &amp; Reyes</td>');
  expect(createClearancePdf(clearance).output()).toContain('Maria Dela Cruz, Ana & Reyes');
});

test('print and PDF include recorded approver names with blank signature lines', () => {
  const approvers = {
    coordinator: 'Maria & Reyes', chair: 'Daniel Santos', dean: 'Elena Cruz',
    staff: 'Ana Garcia', director: 'Jose Lopez',
  };
  const withApprovers = { ...payload, clearance: { ...payload.clearance, approvers } };
  const html = clearancePrintHtml(withApprovers);
  expect(html).toContain('<strong>Maria &amp; Reyes</strong>');
  expect(html).toContain('<strong>Daniel Santos (Chair)</strong><strong>Elena Cruz (Dean)</strong>');
  const pdf = createClearancePdf(withApprovers);
  expect(pdf.getNumberOfPages()).toBe(1);
  const text = pdf.output();
  for (const name of Object.values(approvers)) expect(text).toContain(name);

  const blank = { ...withApprovers, clearance: { ...withApprovers.clearance, saved: false } };
  expect(clearancePrintHtml(blank)).toContain('Jose Lopez');
  expect(clearancePrintHtml(payload)).toContain('<div><span>College Research Coordinator</span></div>');
});

test('printable clearance escapes research text and preserves blank office checks', () => {
  const html = clearancePrintHtml(payload);
  expect(html).not.toContain('<script>'); expect(html).toContain('&lt;script&gt;'); expect(html).toContain('[ ] Full budget liquidation');
  expect(html).toContain('Maria Dela Cruz'); expect(html).not.toContain('[x]');
});
test('incomplete projects and unsaved clearance forms cannot produce documents', () => {
  expect(() => createMonitoringPdf({ ...payload, progress: { finished: false } })).toThrow('complete');
  const unsaved = { ...payload, clearance: { ...payload.clearance, saved: false } };
  expect(() => createClearancePdf(unsaved)).toThrow('Save');
  expect(clearancePrintHtml(unsaved)).toContain('RESEARCHER/s CLEARANCE FORM');
  expect(() => clearancePrintHtml({ ...payload, progress: { finished: false } })).toThrow('Complete monitoring');
});
