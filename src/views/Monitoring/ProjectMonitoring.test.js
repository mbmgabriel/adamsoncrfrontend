/* eslint-disable testing-library/no-unnecessary-act -- Uses native React roots. */
import React, { act } from 'react';
import { createRoot } from 'react-dom/client';
import { MemoryRouter, Route } from 'react-router-dom';
import ProjectMonitoring from './ProjectMonitoring';
import MonitoringAPI from '../../api/MonitoringAPI';
import { createMonitoringPdf } from '../../utils/monitoringDocuments';
import { renderMonitoringPdf } from '../../utils/renderMonitoringPdf';
import { monitoringToday } from '../../utils/monitoringDates';
jest.mock('../../components/Layout/MainContainer', () => ({ children }) => <div>{children}</div>);
jest.mock('../../utils/renderMonitoringPdf', () => ({ renderMonitoringPdf: jest.fn() }));
jest.mock('../../utils/monitoringDocuments', () => ({ createMonitoringPdf: jest.fn() }));
jest.mock('../../api/MonitoringAPI', () => {
  const api = { list: jest.fn(), detail: jest.fn(), update: jest.fn(), upload: jest.fn(), download: jest.fn(), exportChecklist: jest.fn() };
  return { __esModule: true, default: jest.fn(() => api) };
});
const api = new MonitoringAPI();
const progress = { completed: 1, applicable: 3, excluded: 1, percent: 33, submitted: 0, changes: 1, finished: false };
const project = { id: 1, research_id: 23, form_version: 'F-CRD-003', snapshot: { title: 'Community research', researchers: ['Local Researcher'], college: 'Science', department: 'Biology', duration: '12 months' }, progress };
const item = { id: 10, key: 'draft', section: 'clearance', label: 'Review of the submitted draft manuscript', requires_file: true, conditional: false, status: 'changes', remarks: 'Revise the abstract.', submitted_on: '2026-10-26', returned_on: '2026-10-27', revision: 2, attachments: [] };
let root, container;
beforeEach(() => {
  global.IS_REACT_ACT_ENVIRONMENT = true; localStorage.clear(); jest.clearAllMocks();
  renderMonitoringPdf.mockResolvedValue(['data:image/png;base64,cGFnZQ==']);
  createMonitoringPdf.mockReturnValue({ save: jest.fn(), output: jest.fn(() => new Blob([], { type: 'application/pdf' })) });
  api.detail.mockResolvedValue({ ok: true, data: { project, progress, items: [item], events: [] } });
  api.list.mockResolvedValue({ ok: true, data: { projects: [project] } });
  api.update.mockResolvedValue({ ok: true, data: { message: 'Checklist saved.' } });
  api.upload.mockResolvedValue({ ok: true, data: { message: 'File submitted for CRD review.' } });
  container = document.createElement('div'); document.body.appendChild(container); root = createRoot(container);
});
afterEach(() => { act(() => root.unmount()); container.remove(); localStorage.clear(); });
const render = async (role, url = '/project-monitoring/1') => {
  localStorage.setItem('role_id', String(role));
  await act(async () => root.render(<MemoryRouter initialEntries={[url]}><Route path="/project-monitoring/:id?"><ProjectMonitoring /></Route></MemoryRouter>));
};
test('researcher sees feedback and progress, with upload access but no checklist editing', async () => {
  await render(2);
  expect(container.textContent).toContain('Revise the abstract.');
  expect(container.querySelector('progress').value).toBe(33);
  expect(container.querySelector('input[type=file]')).not.toBeNull();
  expect(container.querySelector('form[aria-label="Edit checklist"]')).toBeNull();
});
test.each([6, 7])('role %s can save the checklist with its current revision', async role => {
  await render(role);
  expect(container.querySelector('input[type=file]')).toBeNull();
  await act(async () => container.querySelector('form[aria-label="Edit checklist"]').dispatchEvent(new Event('submit', { bubbles: true, cancelable: true })));
  expect(api.update).toHaveBeenCalledWith('1', 10, { status: 'changes', remarks: 'Revise the abstract.', submitted_on: '2026-10-26', returned_on: '2026-10-27', revision: 2 });
  expect(container.textContent).toContain('Checklist saved.');
});
test('CRD can mark a standard requirement not applicable and must enter a reason', async () => {
  api.detail.mockResolvedValueOnce({ ok: true, data: { project, progress, items: [{ ...item, status: 'pending', remarks: '' }], events: [] } });
  await render(6);
  const editor = container.querySelector('form[aria-label="Edit checklist"]');
  const select = editor.querySelector('select');
  expect(select.querySelector('option[value="na"]').textContent).toBe('Not applicable');
  act(() => {
    select.value = 'na';
    select.dispatchEvent(new Event('change', { bubbles: true }));
  });
  const remarks = editor.querySelector('textarea');
  expect(remarks.required).toBe(true);
  expect(editor.checkValidity()).toBe(false);
});

test('file submission carries the requirement revision and waits for server progress', async () => {
  await render(2);
  const file = new File(['%PDF-1.4'], 'draft-v2.pdf', { type: 'application/pdf' });
  const input = container.querySelector('input[type=file]');
  Object.defineProperty(input, 'files', { value: [file] });
  await act(async () => input.dispatchEvent(new Event('change', { bubbles: true })));
  await act(async () => container.querySelector('form[aria-label="Submit requirement"]').dispatchEvent(new Event('submit', { bubbles: true, cancelable: true })));
  expect(api.upload).toHaveBeenCalledWith('1', 10, file, 2);
  expect(container.querySelector('progress').value).toBe(33);
  expect(container.textContent).toContain('File submitted for CRD review.');
});
test('unsupported roles cannot load monitoring data', async () => {
  await render(8); expect(api.detail).not.toHaveBeenCalled(); expect(container.querySelector('[role=alert]').textContent).toContain('available to researchers');
});
test('the project list displays saved progress and the project link', async () => {
  await render(2, '/project-monitoring');
  expect(container.textContent).toContain('Community research');
  expect(container.querySelector('a[href="/project-monitoring/1"]')).not.toBeNull();
  expect(container.querySelector('progress').value).toBe(33);
});
test('failed API requests show a retry action', async () => {
  api.detail.mockResolvedValue({ ok: false, data: { message: 'This project does not belong to you.' } });
  await render(2); expect(container.querySelector('[role=alert]').textContent).toContain('does not belong to you'); expect(container.textContent).toContain('Retry');
});
test('opening a project from the list loads its detail without rendering stale list data', async () => {
  await render(2, '/project-monitoring');
  await act(async () => container.querySelector('a[href="/project-monitoring/1"]').dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true, button: 0 })));
  expect(api.detail).toHaveBeenCalledWith('1');
  expect(container.querySelector('form[aria-label="Submit requirement"]')).not.toBeNull();
  expect(container.textContent).toContain('Revise the abstract.');
});
test('completed monitoring unlocks the PDF and final clearance actions', async () => {
  const complete = { ...progress, finished: true, percent: 100 };
  api.detail.mockResolvedValue({ ok: true, data: { project, progress: complete, items: [item], events: [] } });
  api.exportChecklist.mockResolvedValue({ ok: true, data: { project, progress: complete, items: [item] } });
  await render(2);
  expect(container.querySelector('a[href="/project-monitoring/1/clearance"]').textContent).toContain('Fill out clearance form');
  await act(async () => Array.from(container.querySelectorAll('button')).find(button => button.textContent.includes('Download monitoring PDF')).click());
  expect(api.exportChecklist).toHaveBeenCalledWith('1');
});
test('incomplete monitoring keeps the final documents locked', async () => {
  await render(2);
  expect(container.querySelector('a[href="/project-monitoring/1/clearance"]')).toBeNull();
  expect(container.textContent).toContain('become available when all applicable monitoring requirements are complete');
});
test('projects paginate in groups of six with no duplicates or skipped records', async () => {
  const projects = Array.from({ length: 14 }, (_, i) => ({ ...project, id: i + 1, research_id: i + 101, snapshot: { ...project.snapshot, title: `Project ${i + 1}` } }));
  api.list.mockResolvedValue({ ok: true, data: { projects } });
  await render(6, '/project-monitoring');
  expect(container.querySelectorAll('.monitoring-project-card')).toHaveLength(6);
  expect(container.querySelector('[aria-label="Previous page"]').disabled).toBe(true);
  expect(container.querySelector('.monitoring-pagination').textContent).toContain('Showing 1–6 of 14 projects');
  await act(async () => container.querySelector('[aria-label="Next page"]').click());
  expect(container.querySelectorAll('.monitoring-project-card')).toHaveLength(6);
  expect(container.querySelector('.monitoring-project-card h2').textContent).toBe('Project 7');
  expect(container.querySelector('.monitoring-pagination').textContent).toContain('Page 2 of 3');
  await act(async () => container.querySelector('[aria-label="Next page"]').click());
  expect(container.querySelectorAll('.monitoring-project-card')).toHaveLength(2);
  expect(container.querySelector('.monitoring-project-card h2').textContent).toBe('Project 13');
  expect(container.querySelector('[aria-label="Next page"]').disabled).toBe(true);
  await act(async () => container.querySelector('[aria-label="Previous page"]').click());
  expect(container.querySelector('.monitoring-project-card h2').textContent).toBe('Project 7');
});
test('single-page cards preserve full long text for hover and accessible reading', async () => {
  const title = 'Very long research title '.repeat(20), names = ['Researcher with a very long full name '.repeat(10)];
  api.list.mockResolvedValue({ ok: true, data: { projects: [{ ...project, snapshot: { ...project.snapshot, title, researchers: names } }] } });
  await render(2, '/project-monitoring');
  expect(container.querySelector('.monitoring-project-card h2').title).toBe(title);
  expect(container.querySelector('.monitoring-project-names').title).toBe(names[0]);
  expect(container.querySelector('[aria-label="Next page"]').disabled).toBe(true);
  expect(container.querySelector('[aria-label="Previous page"]').disabled).toBe(true);
});
test('saving refreshes server values without unmounting the checklist or selected editor', async () => {
  await render(6);
  const formElement = container.querySelector('form[aria-label="Edit checklist"]');
  const row = container.querySelector('.monitoring-checklist-row');
  const progressElement = container.querySelector('progress');
  let resolveDetail;
  api.detail.mockImplementationOnce(() => new Promise(resolve => { resolveDetail = resolve; }));
  await act(async () => formElement.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true })));
  expect(container.querySelector('form[aria-label="Edit checklist"]')).toBe(formElement);
  expect(container.querySelector('.monitoring-checklist-row')).toBe(row);
  expect(formElement.querySelector('fieldset').disabled).toBe(true);
  expect(container.textContent).not.toContain('Loading project monitoring');
  await act(async () => resolveDetail({ ok: true, data: { project, progress: { ...progress, percent: 67 }, items: [{ ...item, status: 'complete', revision: 3 }], events: [] } }));
  expect(container.querySelector('form[aria-label="Edit checklist"]')).toBe(formElement);
  expect(container.querySelector('progress')).toBe(progressElement);
  expect(progressElement.value).toBe(67);
  expect(formElement.querySelector('select').value).toBe('complete');
  expect(formElement.querySelector('fieldset').disabled).toBe(false);
  await act(async () => formElement.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true })));
  expect(api.update.mock.calls[1][2].revision).toBe(3);
});
test('conflicting edits refresh in place and retain the conflict message', async () => {
  await render(7);
  const formElement = container.querySelector('form[aria-label="Edit checklist"]');
  api.update.mockResolvedValueOnce({ ok: false, status: 409, data: { message: 'This requirement changed. Reload the project before saving.' } });
  api.detail.mockResolvedValueOnce({ ok: true, data: { project, progress, items: [{ ...item, status: 'complete', revision: 4 }], events: [] } });
  await act(async () => formElement.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true })));
  expect(container.querySelector('form[aria-label="Edit checklist"]')).toBe(formElement);
  expect(formElement.querySelector('select').value).toBe('complete');
  expect(container.querySelector('[role=alert]').textContent).toContain('This requirement changed');
});
test('marking an undated requirement complete fills and saves the Philippine submitted date', async () => {
  api.detail.mockResolvedValue({ ok: true, data: { project, progress, items: [{ ...item, status: 'pending', submitted_on: '', returned_on: '' }], events: [] } });
  await render(6);
  const formElement = container.querySelector('form[aria-label="Edit checklist"]');
  const select = formElement.querySelector('select');
  await act(async () => { select.value = 'complete'; select.dispatchEvent(new Event('change', { bubbles: true })); });
  expect(formElement.querySelector('input[type=date]').value).toBe(monitoringToday());
  await act(async () => formElement.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true })));
  expect(api.update).toHaveBeenCalledWith('1', 10, expect.objectContaining({ status: 'complete', submitted_on: monitoringToday() }));
});
test('completing a requirement preserves an already recorded submitted date', async () => {
  await render(7);
  const formElement = container.querySelector('form[aria-label="Edit checklist"]');
  const select = formElement.querySelector('select');
  await act(async () => { select.value = 'complete'; select.dispatchEvent(new Event('change', { bubbles: true })); });
  expect(formElement.querySelector('input[type=date]').value).toBe('2026-10-26');
  await act(async () => formElement.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true })));
  expect(api.update).toHaveBeenCalledWith('1', 10, expect.objectContaining({ status: 'complete', submitted_on: '2026-10-26' }));
});
test.each(['liquidation_1', 'liquidation_2', 'liquidation_3'])('%s provides the Excel liquidation template download', async key => {
  api.detail.mockResolvedValue({ ok: true, data: { project, progress, items: [{ ...item, key, section: 'implementation', label: 'Liquidation of the operational budget' }], events: [] } });
  await render(2);
  const link = container.querySelector('a[download="Liquidation-Template.xlsx"]');
  expect(link).not.toBeNull(); expect(link.getAttribute('href')).toBe('/templates/liquidation-template.xlsx');
  expect(link.textContent).toContain('Download liquidation template');
  expect(container.querySelector('input[type=file]').accept).toContain('.xls,.xlsx');
});
test('other requirements do not show the liquidation download', async () => {
  await render(7); expect(container.querySelector('a[download="Liquidation-Template.xlsx"]')).toBeNull();
});
test('researchers can submit Excel workbooks for liquidation', async () => {
  api.detail.mockResolvedValue({ ok: true, data: { project, progress, items: [{ ...item, key: 'liquidation_1', section: 'implementation' }], events: [] } });
  await render(2);
  const file = new File(['Excel fixture'], 'liquidation.xlsx', { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
  const input = container.querySelector('input[type=file]'); Object.defineProperty(input, 'files', { value: [file] });
  await act(async () => input.dispatchEvent(new Event('change', { bubbles: true })));
  await act(async () => container.querySelector('form[aria-label="Submit requirement"]').dispatchEvent(new Event('submit', { bubbles: true, cancelable: true })));
  expect(api.upload).toHaveBeenCalledWith('1', 10, file, 2);
});
test('Excel uploads remain unavailable for other requirements', async () => {
  await render(2);
  const file = new File(['Excel fixture'], 'unexpected.xlsx');
  const input = container.querySelector('input[type=file]'); Object.defineProperty(input, 'files', { value: [file] });
  expect(input.accept).not.toContain('.xlsx');
  await act(async () => input.dispatchEvent(new Event('change', { bubbles: true })));
  await act(async () => container.querySelector('form[aria-label="Submit requirement"]').dispatchEvent(new Event('submit', { bubbles: true, cancelable: true })));
  expect(api.upload).not.toHaveBeenCalled(); expect(container.querySelector('[role=alert]').textContent).toContain('Choose a PDF');
});
test.each(['itso', 'fund_1', 'consultation'])('%s accepts supporting attachments even when a file is not mandatory', async key => {
  api.detail.mockResolvedValue({ ok: true, data: { project, progress, items: [{ ...item, key, requires_file: false, status: 'pending' }], events: [] } });
  await render(2);
  const input = container.querySelector('input[type=file]'); expect(input).not.toBeNull();
  const file = new File(['%PDF-1.4'], 'supporting-document.pdf', { type: 'application/pdf' });
  Object.defineProperty(input, 'files', { value: [file] });
  await act(async () => input.dispatchEvent(new Event('change', { bubbles: true })));
  await act(async () => container.querySelector('form[aria-label="Submit requirement"]').dispatchEvent(new Event('submit', { bubbles: true, cancelable: true })));
  expect(api.upload).toHaveBeenCalledWith('1', 10, file, 2);
});
const excludedItem = { ...item, id: 11, section: 'proposal', label: 'External evaluator review', status: 'na', conditional: true };
const excludedEvent = { id: 1, item_id: excludedItem.id, action: 'checklist_updated' };

test('the project card previews an incomplete checklist and leaves out researcher-hidden rows', async () => {
  const originalCreate = URL.createObjectURL;
  const originalRevoke = URL.revokeObjectURL;
  URL.createObjectURL = jest.fn(() => 'blob:monitoring-preview');
  URL.revokeObjectURL = jest.fn();
  try {
    api.detail.mockResolvedValue({ ok: true, data: { project, progress, items: [item, excludedItem], events: [] } });
    await render(2, '/project-monitoring');
    const button = [...container.querySelectorAll('button')].find(element => element.textContent.includes('View monitoring PDF'));
    await act(async () => button.click());
    expect(api.detail).toHaveBeenCalledWith(project.id);
    expect(api.exportChecklist).not.toHaveBeenCalled();
    expect(createMonitoringPdf).toHaveBeenCalledWith(expect.objectContaining({ progress, items: [item] }), { preview: true });
    expect(document.querySelector('img[alt="Monitoring checklist, page 1 of 1"]')).not.toBeNull();
    expect(document.querySelector('a[download="monitoring-checklist-1.pdf"]').getAttribute('href')).toBe('blob:monitoring-preview');
    await act(async () => document.querySelector('.modal-header button').click());
    expect(URL.revokeObjectURL).toHaveBeenCalledWith('blob:monitoring-preview');
  } finally {
    URL.createObjectURL = originalCreate;
    URL.revokeObjectURL = originalRevoke;
  }
});

test('researchers do not see excluded rows, their details, or their history', async () => {
  api.detail.mockResolvedValue({ ok: true, data: { project, progress, items: [excludedItem, item], events: [excludedEvent] } });
  await render(2);
  expect(container.querySelector('.monitoring-detail h3').textContent).toBe(item.label);
  expect(container.textContent).not.toContain(excludedItem.label);

  act(() => container.querySelector('.monitoring-tabs button').click());
  expect(container.querySelector('.monitoring-checklist-row')).toBeNull();
  expect(container.querySelector('.monitoring-detail')).toBeNull();
  expect(container.textContent).toContain('No applicable requirements in this section.');
});

test('researchers select the next applicable row when the first item in a section is excluded', async () => {
  const applicable = { ...item, id: 12, section: 'proposal', label: 'Applicable proposal check', status: 'pending' };
  api.detail.mockResolvedValue({ ok: true, data: { project, progress, items: [excludedItem, applicable, item], events: [] } });
  await render(2);
  act(() => container.querySelector('.monitoring-tabs button').click());
  expect(container.querySelectorAll('.monitoring-checklist-row')).toHaveLength(1);
  expect(container.querySelector('.monitoring-checklist-row').getAttribute('aria-pressed')).toBe('true');
  expect(container.querySelector('.monitoring-detail h3').textContent).toBe(applicable.label);
});

test.each([1, 6, 7])('role %s can inspect shaded not-applicable rows and their history', async role => {
  api.detail.mockResolvedValue({ ok: true, data: { project, progress, items: [excludedItem], events: [excludedEvent] } });
  await render(role);
  expect(container.querySelector('.monitoring-checklist-row.is-na').textContent).toContain(excludedItem.label);
  expect(container.querySelector('.monitoring-detail .monitoring-badge').textContent).toBe('Not applicable');
  expect(container.querySelector('.monitoring-history-content').textContent).toContain(excludedItem.label);
  expect(container.querySelector('form[aria-label="Submit requirement"]')).toBeNull();
  expect(Boolean(container.querySelector('form[aria-label="Edit checklist"]'))).toBe(role !== 1);
});

test('history shows the person’s full name and role instead of a username', async () => {
  api.detail.mockResolvedValue({ ok: true, data: { project, progress, items: [item], events: [{ id: 1, actor_id: 7, actor_name: 'sample_staff2', actor_display_name: 'Jaspher Ocfemia', actor_role: 'CRD Staff', action: 'checklist_updated', item_id: item.id, created_at: '2026-10-29T04:00:00Z' }] } });
  await render(6);
  expect(container.querySelector('.monitoring-history-actor').textContent).toContain('Jaspher Ocfemia · CRD Staff');
  expect(container.textContent).not.toContain('sample_staff2');
});

test('save checklist shows an accessible busy state while saving', async () => {
  let resolveSave;
  api.update.mockImplementationOnce(() => new Promise(resolve => { resolveSave = resolve; }));
  await render(6);
  const form = container.querySelector('form[aria-label="Edit checklist"]');
  const button = form.querySelector('button[type="submit"]');
  expect(button.classList.contains('monitoring-submit')).toBe(true);
  await act(async () => form.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true })));
  expect(button.disabled).toBe(true);
  expect(button.getAttribute('aria-busy')).toBe('true');
  expect(button.textContent).toBe('Saving…');
  await act(async () => resolveSave({ ok: true, data: { message: 'Checklist saved.' } }));
  expect(button.disabled).toBe(false);
  expect(button.textContent).toBe('Save checklist');
});


test('admin can inspect monitoring without checklist edits or file uploads', async () => {
  await render(1);
  expect(api.detail).toHaveBeenCalledWith('1');
  expect(container.textContent).toContain('Read-only access');
  expect(container.querySelector('form[aria-label="Edit checklist"]')).toBeNull();
  expect(container.querySelector('input[type="file"]')).toBeNull();
  expect(container.querySelector('a[href="/admin/monitoring"]')).not.toBeNull();
  expect(container.querySelector('a[href="/admin/applications"]')).not.toBeNull();
});

test('admin completed monitoring links to its read-only clearance route', async () => {
  api.detail.mockResolvedValue({ok:true,data:{project,items:[item],events:[],progress:{...progress,finished:true,percent:100}}});
  await render(1);
  expect(container.querySelector('a[href="/admin/monitoring/1/clearance"]').textContent).toContain('View clearance form');
  expect(container.textContent).toContain('Download monitoring PDF');
});
