import React from 'react';
import { render, screen, fireEvent } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import Breadcrumbs, { routeBreadcrumbs, applicationBreadcrumbs } from './Breadcrumbs';

const trail = (path, roleId = 2, search = '', title) => routeBreadcrumbs(path, search, roleId === 1 ? 'Administrator' : 'Researcher', roleId, title);

test('proposal details point to the appropriate role workspace', () => {
  expect(trail('/review-form/81', 2)[1].to).toBe('/research');
  expect(trail('/review-form/81', 3)[1].to).toBe('/research-application-review');
  expect(trail('/review-form/81', 8)[1].to).toBe('/urb-review');
  expect(trail('/review-form/81', 7, '', 'A proposal')[2].label).toBe('A proposal');
});

test('monitoring clearance has working project and list parents for each workspace', () => {
  expect(trail('/project-monitoring/21/clearance', 2, '', 'Project title').map(item => item.label)).toEqual(['Dashboard', 'Project monitoring', 'Project title', 'Clearance form']);
  expect(trail('/admin/monitoring/21/clearance', 1).map(item => item.to)).toEqual(['/admin', '/admin/monitoring', '/admin/monitoring/21', undefined]);
  expect(trail('/admin/users', 1).map(item => item.label)).toEqual(['Admin overview', 'Users & roles']);
  expect(trail('/notifications', 1)[0].to).toBe('/admin');
});

test('URB assignments use proposal titles and top level modules have labels', () => {
  expect(trail('/urb-review', 6, '?research_id=81', 'Proposal title')[2].label).toBe('Proposal title');
  for (const path of ['/research', '/research-application-review', '/research-incentive-request', '/research-incentive-review', '/research-presentation-assistance', '/research-presentation-assistance-review', '/project-monitoring', '/notifications', '/faqs', '/about-crd', '/new-research-application']) {
    expect(trail(path).length).toBeGreaterThan(1);
  }
});

test('entry, landing and unknown pages do not display a breadcrumb', () => {
  for (const path of ['/', '/register', '/dashboard', '/admin', '/admin/overview', '/unknown']) expect(trail(path)).toEqual([]);
});

test('current page is text and parents are accessible links with full titles', () => {
  render(<MemoryRouter initialEntries={['/project-monitoring/21/clearance']}><Breadcrumbs title="A long project title" /></MemoryRouter>);
  expect(screen.getByRole('navigation', { name: 'Breadcrumb' })).toBeTruthy();
  expect(screen.getByRole('link', { name: 'A long project title' }).getAttribute('href')).toBe('/project-monitoring/21');
  expect(screen.getByText('Clearance form').getAttribute('aria-current')).toBe('page');
  expect(screen.queryByRole('link', { name: 'Clearance form' })).toBeNull();
});

test('grouped application parents use callbacks so table state survives navigation', () => {
  const onModule = jest.fn(), onResearcher = jest.fn();
  const items = applicationBreadcrumbs({ moduleLabel: 'Incentive requests', researcher: 'Mia Cruz', application: 'Published study', onModule, onResearcher });
  render(<MemoryRouter><Breadcrumbs items={items} /></MemoryRouter>);
  fireEvent.click(screen.getByRole('button', { name: 'Mia Cruz' }));
  expect(onResearcher).toHaveBeenCalledTimes(1);
  fireEvent.click(screen.getByRole('button', { name: 'Incentive requests' }));
  expect(onModule).toHaveBeenCalledTimes(1);
  expect(screen.getByText('Published study').getAttribute('aria-current')).toBe('page');
  expect(applicationBreadcrumbs({ moduleLabel: 'Presentation assistance', creating: true }).map(item => item.label)).toEqual(['Dashboard', 'Presentation assistance', 'New application']);
});
