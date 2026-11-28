/* eslint-disable testing-library/no-unnecessary-act -- Native React roots require act. */
import React, { act } from 'react';
import { createRoot } from 'react-dom/client';
import { MemoryRouter, Route, useHistory } from 'react-router-dom';
import Form from './ResearchApplicationReviewForm';
const mockGet = jest.fn();
const mockWorkflow = jest.fn();
const mockReview = jest.fn();
jest.mock('../../../api/ResearchApplicationAPI', () => class {
  getResearchById(id) { return mockGet(id); }
  fetchWorkflow(id) { return mockWorkflow(id); }
  reviewResearch(...args) { return mockReview(...args); }
  getAllEndorsementComments() { return Promise.resolve({ ok: true, data: { Endorsements: [] } }); }
});
let root, container, history;
function Probe() { history = useHistory(); return null; }
beforeEach(() => {
  global.IS_REACT_ACT_ENVIRONMENT = true;
  window.scrollTo = jest.fn();
  container = document.createElement('div');
  document.body.appendChild(container);
  root = createRoot(container);
  localStorage.clear();
  mockReview.mockReset();
  mockReview.mockResolvedValue({ ok: true });
  mockGet.mockReset();
  mockWorkflow.mockReset();
});
afterEach(() => { act(() => root.unmount()); container.remove(); localStorage.clear(); });
const denied = { ok: false, status: 404, data: { message: 'Application is unavailable.' } };
async function renderReview() {
  await act(async () => root.render(<MemoryRouter initialEntries={['/review-form/92']}><Probe /><Route path="/review-form/:id" component={Form} /></MemoryRouter>));
}
test('an inaccessible notification target shows an unavailable state without proposal fields', async () => {
  mockGet.mockResolvedValue(denied);
  mockWorkflow.mockResolvedValue(denied);
  await renderReview();
  expect(container.querySelector('[role="alert"]').textContent).toContain('no longer have access');
  expect(container.querySelector('textarea')).toBeNull();
});
test('switching to a removed target never leaves the previous proposal visible', async () => {
  mockGet.mockResolvedValueOnce({ ok: true, data: { Research: { title: 'Previous private proposal', category: [], submitted_date: '2026-10-25T12:00:00Z', research_investigators: [], budget_breakdowns: [], endorsements: [] } } }).mockResolvedValue(denied);
  mockWorkflow.mockResolvedValueOnce({ ok: true, data: { workflow: { stage: 'coordinator_review', assigned_urb: [] } } }).mockResolvedValue(denied);
  await renderReview();
  expect(container.querySelector('textarea').value).toBe('Previous private proposal');
  await act(async () => history.push('/review-form/93'));
  expect(container.querySelector('textarea')).toBeNull();
  expect(container.textContent).toContain('This application is unavailable');
});

function allowReview(role) {
  localStorage.setItem('role_id', String(role));
  localStorage.setItem('role', ({ 3: 'Research Coordinator', 4: 'Department Chairperson', 5: 'College Dean', 6: 'CRD Staff', 7: 'CRD Director', 8: 'URB Member' })[role]);
  mockGet.mockResolvedValue({ ok: true, data: { Research: { title: 'Checklist proposal', submitted_date: '2026-11-28T12:00:00Z', version_number: '1', category: [], research_investigators: [], budget_breakdowns: [], endorsements: [] } } });
  mockWorkflow.mockResolvedValue({ ok: true, data: { workflow: { stage: role === 8 ? 'urb_review' : 'coordinator_review', assigned_urb: [], version_number: '1', can_endorse: [3, 4, 5, 6].includes(role), can_approve_urb: role === 8, can_complete: role === 7 } } });
}
const reviewBoxes = () => [...container.querySelectorAll('input[aria-label^="Reviewed "]')];
const clickButton = text => act(() => [...container.querySelectorAll('button')].find(button => button.textContent.trim() === text).click());

test.each([3, 4, 5, 8])('role %s must review all sections across both steps before acting', async role => {
  allowReview(role);
  await renderReview();
  expect(reviewBoxes()).toHaveLength(4);
  act(() => reviewBoxes().slice(0, 3).forEach(input => input.click()));
  clickButton('Next');
  expect(reviewBoxes()).toHaveLength(4);
  act(() => reviewBoxes().forEach(input => input.click()));
  const actionLabel = role === 8 ? 'Approve research' : 'Endorse';
  const action = () => [...container.querySelectorAll('button')].find(button => button.textContent.trim() === actionLabel);
  expect(action().disabled).toBe(true);
  await act(async () => container.querySelector('form').dispatchEvent(new Event('submit', { bubbles: true, cancelable: true })));
  expect(mockReview).not.toHaveBeenCalled();
  expect(document.querySelector('.endorsement-dialog')).toBeNull();
  clickButton('Back');
  expect(reviewBoxes().filter(input => input.checked)).toHaveLength(3);
  act(() => reviewBoxes()[3].click());
  clickButton('Next');
  expect(action().disabled).toBe(false);
  act(() => reviewBoxes()[0].click());
  expect(action().disabled).toBe(true);
  act(() => reviewBoxes()[0].click());
  await act(async () => action().click());
  const confirm = [...document.querySelectorAll('button')].find(button => button.textContent.trim() === (role === 8 ? 'Yes, approve' : 'Yes, endorse'));
  await act(async () => confirm.click());
  expect(mockReview).toHaveBeenCalledTimes(1);
  const [id, actionName, , sections] = mockReview.mock.calls[0];
  expect(id).toBe('92');
  expect(actionName).toBe(role === 8 ? 'approve_urb' : 'endorse');
  expect(new Set(sections).size).toBe(8);
  expect(sections).not.toContain("review_remarks");
});

test.each([6, 7])('CRD role %s has no checklist gate', async role => {
  allowReview(role);
  await renderReview();
  expect(reviewBoxes()).toHaveLength(0);
  clickButton('Next');
  expect(reviewBoxes()).toHaveLength(0);
  const action = [...container.querySelectorAll('button')].find(button => button.textContent.trim() === (role === 6 ? 'Endorse' : 'Approve proposal'));
  expect(action.disabled).toBe(false);
});

test('section confirmations reset when another application is opened', async () => {
  allowReview(3);
  await renderReview();
  act(() => reviewBoxes().forEach(input => input.click()));
  expect(container.querySelector('progress').value).toBe(4);
  await act(async () => history.push('/review-form/93'));
  expect(container.querySelector('progress').value).toBe(0);
  expect(reviewBoxes().every(input => !input.checked)).toBe(true);
});
