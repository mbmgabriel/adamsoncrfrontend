import React from 'react';
import { Link, useLocation } from 'react-router-dom';
import { FiChevronRight } from 'react-icons/fi';
import { isAdministrator } from '../../utils/userLanding';
import './breadcrumbs.scss';

const modules = {
  '/research': 'Research proposals',
  '/research-application-review': 'Application review',
  '/urb-review': 'URB review',
  '/research-incentive-request': 'Incentive requests',
  '/research-incentive-review': 'Incentive review',
  '/research-presentation-assistance': 'Presentation assistance',
  '/research-presentation-assistance-review': 'Assistance review',
  '/project-monitoring': 'Project monitoring',
  '/notifications': 'Notifications',
  '/faqs': 'FAQs',
  '/about-crd': 'About CRD',
};
const adminSections = {
  users: 'Users & roles', colleges: 'Colleges', departments: 'Departments',
  applications: 'Applications', monitoring: 'Project monitoring',
  content: 'Website content', reports: 'Reports',
};

export function routeBreadcrumbs(pathname, search, role, roleId, title) {
  const admin = isAdministrator(role) || Number(roleId) === 1;
  const root = { label: admin ? 'Admin overview' : 'Dashboard', to: admin ? '/admin' : '/dashboard' };
  if (['/', '/register', '/dashboard', '/admin', '/admin/', '/admin/overview'].includes(pathname)) return [];
  if (pathname.startsWith('/admin/')) {
    const [, , section, id, detail] = pathname.split('/');
    if (!adminSections[section]) return [];
    return [root, { label: adminSections[section], to: `/admin/${section}` },
      ...(id ? [{ label: title || `Project #${id}`, to: `/admin/monitoring/${id}` }] : []),
      ...(detail === 'clearance' ? [{ label: 'Clearance form' }] : [])];
  }
  if (pathname === '/new-research-application') return [root, { label: 'Research proposals', to: '/research' }, { label: 'New application' }];
  if (pathname.startsWith('/review-form/')) {
    const parent = Number(roleId) === 2 ? '/research' : Number(roleId) === 8 ? '/urb-review' : '/research-application-review';
    return [root, { label: modules[parent], to: parent }, { label: title || `Proposal #${pathname.split('/')[2]}` }];
  }
  if (pathname.startsWith('/project-monitoring/')) {
    const [, , id, detail] = pathname.split('/');
    return [root, { label: 'Project monitoring', to: '/project-monitoring' },
      { label: title || `Project #${id}`, to: `/project-monitoring/${id}` },
      ...(detail === 'clearance' ? [{ label: 'Clearance form' }] : [])];
  }
  if (modules[pathname]) {
    const items = [root, { label: modules[pathname], to: pathname }];
    const query = new URLSearchParams(search);
    if (pathname === '/urb-review' && query.get('research_id')) items.push({ label: title || `Proposal #${query.get('research_id')}` });
    return items;
  }
  return [];
}

// Local navigation callbacks keep the grouped table's search, filters and page intact.
export function applicationBreadcrumbs({ moduleLabel, researcher, application, creating, onModule, onResearcher }) {
  const items = [{ label: 'Dashboard', to: '/dashboard' }, { label: moduleLabel, onClick: onModule }];
  if (researcher) items.push({ label: researcher, onClick: onResearcher });
  if (application) items.push({ label: application });
  else if (creating) items.push({ label: 'New application' });
  return items;
}

export default function Breadcrumbs({ items, title, contained = false }) {
  const location = useLocation();
  const trail = items || routeBreadcrumbs(location.pathname, location.search, localStorage.getItem('role'), localStorage.getItem('role_id'), title);
  if (!trail.length) return null;
  return <nav className={`portal-breadcrumbs${contained ? ' portal-breadcrumbs--contained' : ''}`} aria-label="Breadcrumb">
    <ol>{trail.map((item, index) => <li key={index}>
      {index > 0 && <FiChevronRight aria-hidden="true" />}
      {index === trail.length - 1 ? <span aria-current="page" title={item.label}>{item.label}</span>
        : item.onClick ? <button type="button" onClick={item.onClick} title={item.label}>{item.label}</button>
          : <Link to={item.to} title={item.label}>{item.label}</Link>}
    </li>)}</ol>
  </nav>;
}
