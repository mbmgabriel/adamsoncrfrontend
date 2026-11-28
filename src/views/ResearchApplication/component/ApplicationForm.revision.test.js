/* eslint-disable testing-library/no-unnecessary-act -- Native React roots require act; Testing Library is not used. */
import React, { act } from 'react';
import { createRoot } from 'react-dom/client';
import { MemoryRouter } from 'react-router-dom';
import ApplicationForm from './ApplicationForm';

let mockRevisionType;
let mockInvestigators;
let mockShowBudget;
const mockResubmit = jest.fn();
const mockUpload = jest.fn();
const mockInvestigator = { id_number: '123', first_name: 'Local', last_name: 'Researcher',
  mobile_number: '09123456789', email: 'local@example.test', college: 'COLLEGE OF SCIENCE', dept: 'BIOLOGY DEPARTMENT' };

jest.mock('../../../api/ResearchApplicationAPI', () => class { constructor() { return {
  fetchDepartments: async () => ({ ok: true, data: { Departments: [{ dept_desc: 'COLLEGE OF SCIENCE', dept_name: 'BIOLOGY DEPARTMENT' }] } }),
  fetchCategories: async () => ({ ok: true, data: { ResearchCategory: [{ id: 1, research_name: 'Science' }, { id: 2, research_name: 'Health' }, { id: 3, research_name: 'Environment' }] } }),
  fetchDocumentTypes: async () => ({ ok: true, data: { DocumentTypes: [{ id: 1, document_name: 'Letter of Intent' }, ...(mockShowBudget ? [{ id: 7, document_name: 'Detailed Budget Breakdown' }] : [])] } }),
  fetchResearchDetails: async () => ({ ok: true, data: { Details: { BudgetBreakdownDetails: mockShowBudget ? [{ id: 1, fund_name: 'Transportation' }] : [], EndorsementRepresentative: [] } } }),
  fetchWorkflow: async () => ({ ok: true, data: { workflow: { can_resubmit: true, revision_type: mockRevisionType }, research: {
    title: 'Returned research', category: '1,3', purpose_id: 1, version_number: '1', research_duration: '2',
    ethical_considerations: 0, submitted_by: 'Local Researcher', ResearchInvestigators: mockInvestigators, BudgetBreakdowns: mockShowBudget ? [{ fund_id: null, custom_name: 'Printing', amount: '275.00' }] : [],
    ResearchDocuments: [{ id: 10, document_title_id: 1, document_filepath: '/document_filepath/2/document_filepath-123-original.pdf' }, ...(mockShowBudget ? [{ id: 11, document_title_id: 7, document_filepath: '/budget.pdf' }] : [])],
  } } }),
  resubmitResearch: (...args) => mockResubmit(...args),
  createDocument: (...args) => mockUpload(...args),
}; } });

let container;
let root;
beforeEach(() => {
  global.IS_REACT_ACT_ENVIRONMENT = true;
  window.history.replaceState({}, '', '/new-research-application?revise=42');
  window.scrollTo = jest.fn();
  localStorage.clear();
  mockResubmit.mockReset().mockResolvedValue({ ok: true, data: { Research: { id: 42 } } });
  mockUpload.mockReset();
  mockRevisionType = "coordinator";
  mockInvestigators = [mockInvestigator];
  mockShowBudget = false;
  container = document.createElement('div');
  document.body.appendChild(container);
  root = createRoot(container);
});
afterEach(() => {
  act(() => root.unmount());
  container.remove();
  window.history.replaceState({}, '', '/');
});

test('revision selects Resubmission, restores original affiliations, and retains files unless replaced', async () => {
  await act(async () => root.render(<MemoryRouter><ApplicationForm /></MemoryRouter>));
  expect([...container.querySelectorAll('input[name="category"]')].map(input => input.checked)).toEqual([true, false, true]);
  expect(container.querySelector('#purpose-resubmission').checked).toBe(true);
  expect(container.querySelector('#purpose-initial').checked).toBe(false);
  expect(container.querySelector('input[name="version_number"]').value).toBe('2');
  expect(container.querySelector('select[name="researchers.0.college"]').value).toBe('COLLEGE OF SCIENCE');
  expect(container.querySelector('select[name="researchers.0.dept"]').value).toBe('BIOLOGY DEPARTMENT');
  const next = [...container.querySelectorAll('button')].find(button => button.textContent.trim() === 'Next');
  await act(async () => next.click());
  const link = [...container.querySelectorAll('a')].find(item => item.textContent === 'View current file');
  expect(link).toBeDefined();
  expect(link.getAttribute('href')).toContain('/document_filepath/2/document_filepath-123-original.pdf');
  expect(container.textContent).toContain('original.pdf');
  expect(container.textContent).toContain('Replace file (optional)');
  expect(container.querySelector('input[type="file"]').files.length).toBe(0);
  const submit = [...container.querySelectorAll('button')].find(button => button.textContent.includes('Resubmit Application'));
  await act(async () => submit.click());
  expect(mockResubmit).toHaveBeenCalledTimes(1);
  expect(mockResubmit.mock.calls[0][0]).toBe('42');
  expect(mockResubmit.mock.calls[0][1].category).toBe('1,3');
  expect(mockResubmit.mock.calls[0][1].research_investigators[0].dept).toBe('BIOLOGY DEPARTMENT');
  expect(mockUpload).not.toHaveBeenCalled();
});


test('minor URB revision retains the version and explains direct return to URB', async () => {
  mockRevisionType = 'urb_minor';
  await act(async () => root.render(<MemoryRouter><ApplicationForm /></MemoryRouter>));
  expect(container.querySelector('input[name="version_number"]').value).toBe('1');
  expect([...container.querySelectorAll('input[name="category"]')].map(input => input.checked)).toEqual([true, false, true]);
  expect(container.querySelector('#purpose-resubmission').checked).toBe(true);
  expect(container.textContent).toContain('The version stays the same.');
  expect(container.textContent).toContain('resubmit directly to the assigned URB reviewers');
  const next = [...container.querySelectorAll('button')].find(button => button.textContent.trim() === 'Next');
  await act(async () => next.click());
  const submit = [...container.querySelectorAll('button')].find(button => button.textContent.includes('Resubmit Application'));
  await act(async () => submit.click());
  expect(mockResubmit.mock.calls[0][1].version_number).toBe('1');
  expect(mockUpload).not.toHaveBeenCalled();
});

test('keeps revealing blank co-author inputs beyond the former limit', async () => {
  window.history.replaceState({}, '', '/new-research-application');
  await act(async () => root.render(<MemoryRouter><ApplicationForm /></MemoryRouter>));
  const addButton = () => [...container.querySelectorAll('button')].find(button => button.textContent.trim() === 'Add co-author');

  expect(container.querySelectorAll('.researcher-panel')).toHaveLength(1);
  for (let index = 1; index <= 6; index += 1) {
    act(() => addButton().click());
    expect(container.querySelectorAll('.researcher-panel')).toHaveLength(index + 1);
    const input = container.querySelector(`input[name="researchers.${index}.id_number"]`);
    expect(input.value).toBe('');
    expect(input.required).toBe(true);
  }
  expect(addButton()).toBeDefined();

  act(() => container.querySelector('button[aria-label="Remove co-author (Researcher 2)"]').click());
  expect(container.querySelectorAll('.researcher-panel')).toHaveLength(6);
  expect(addButton()).toBeDefined();
});

test('keeps a saved co-author’s fields and historical affiliation when another co-author is removed', async () => {
  mockInvestigators = [
    mockInvestigator,
    ...['456', '457', '458', '459', '460'].map(id_number => ({ ...mockInvestigator, id_number })),
    { ...mockInvestigator, id_number: '789', college: 'OLD COLLEGE', dept: 'OLD DEPARTMENT' },
  ];
  await act(async () => root.render(<MemoryRouter><ApplicationForm /></MemoryRouter>));
  expect(container.querySelectorAll('.researcher-panel')).toHaveLength(7);

  act(() => container.querySelector('button[aria-label="Remove co-author (Researcher 2)"]').click());
  expect(container.querySelector('input[name="researchers.5.id_number"]').value).toBe('789');
  expect(container.querySelector('select[name="researchers.5.dept"]').value).toBe('OLD DEPARTMENT');

  const next = [...container.querySelectorAll('button')].find(button => button.textContent.trim() === 'Next');
  await act(async () => next.click());
  const submit = [...container.querySelectorAll('button')].find(button => button.textContent.includes('Resubmit Application'));
  await act(async () => submit.click());

  const investigators = mockResubmit.mock.calls[0][1].research_investigators;
  expect(investigators.map(investigator => investigator.id_number)).toEqual(['123', '457', '458', '459', '460', '789']);
  expect(investigators[5].dept).toBe('OLD DEPARTMENT');
});

test('a typed Letter of Intent replaces an uploaded selection with a single PDF', async () => {
  mockUpload.mockResolvedValue({ ok: true });
  await act(async () => root.render(<MemoryRouter><ApplicationForm /></MemoryRouter>));
  const findButton = text => [...container.querySelectorAll('button')].find(button => button.textContent.trim() === text);
  await act(async () => findButton('Next').click());

  const input = container.querySelector('input[type="file"]');
  const uploadedFile = new File(['Existing selection'], 'letter.docx');
  Object.defineProperty(input, 'files', { value: [uploadedFile] });
  act(() => input.dispatchEvent(new Event('change', { bubbles: true })));

  const toggle = findButton('Write letter');
  const editor = container.querySelector('.document-requirement__letter-editor');
  expect(toggle.getAttribute('aria-expanded')).toBe('false');
  expect(editor.hidden).toBe(true);

  act(() => toggle.click());
  expect(toggle.getAttribute('aria-expanded')).toBe('true');
  expect(editor.hidden).toBe(false);
  expect(input.closest('[hidden]')).not.toBeNull();

  const textarea = editor.querySelector('textarea');
  act(() => {
    const setValue = Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, 'value').set;
    setValue.call(textarea, 'Dear CRD Executive Director,\n\nI intend to conduct the proposed study.');
    textarea.dispatchEvent(new Event('input', { bubbles: true }));
  });
  act(() => findButton('Upload a file instead').click());
  expect(input.closest('[hidden]')).toBeNull();
  act(() => findButton('Write letter').click());
  expect(textarea.value).toContain('I intend to conduct the proposed study.');

  const canvasContext = jest.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(null);
  try {
    await act(async () => findButton('Resubmit Application').click());
  } finally {
    canvasContext.mockRestore();
  }
  expect(mockResubmit).toHaveBeenCalledTimes(1);
  expect(mockUpload).toHaveBeenCalledTimes(1);
  const attachment = mockUpload.mock.calls[0][0];
  expect(attachment).toMatchObject({ research_id: 42, document_title_id: '1' });
  expect(attachment.file).toMatchObject({ name: 'Letter-of-Intent.pdf', type: 'application/pdf' });
  const pdf = await new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result);
    reader.onerror = reject;
    reader.readAsText(attachment.file);
  });
  expect(pdf).toContain('%PDF-');
  expect(pdf).toContain('I intend to conduct the proposed study.');
});

test('revisions restore custom budget items and include added rows in the total and submission', async () => {
  mockShowBudget = true;
  await act(async () => root.render(<MemoryRouter><ApplicationForm /></MemoryRouter>));
  const findButton = text => [...container.querySelectorAll('button')].find(button => button.textContent.trim() === text);
  await act(async () => findButton('Next').click());

  const budget = container.querySelector('.budget-breakdown');
  const custom = name => budget.querySelector(`[name="${name}"]`);
  const fill = (input, value) => act(() => {
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(input, value);
    input.dispatchEvent(new Event('input', { bubbles: true }));
  });
  expect(custom('customBudget.0.custom_name').value).toBe('Printing');
  expect(budget.querySelector('[aria-label="Overall total amount"]').value).toBe('275.00');

  act(() => findButton('Add budget item').click());
  fill(custom('customBudget.1.custom_name'), 'Transcription');
  fill(custom('customBudget.1.amount'), '1250.50');
  expect(budget.querySelector('[aria-label="Overall total amount"]').value).toBe('1,525.50');

  act(() => budget.querySelector('[aria-label="Remove budget item 1"]').click());
  expect(custom('customBudget.0.custom_name').value).toBe('Transcription');
  expect(budget.querySelector('[aria-label="Overall total amount"]').value).toBe('1,250.50');
  await act(async () => findButton('Resubmit Application').click());
  expect(mockResubmit.mock.calls[0][1].budget_breakdowns).toEqual([{ custom_name: 'Transcription', amount: 1250.50 }]);
});
