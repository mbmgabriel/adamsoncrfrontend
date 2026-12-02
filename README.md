# Local Admin Portal

The admin portal runs at [http://localhost:3002/admin](http://localhost:3002/admin).
Use the local test account **local_admin** with password **password**. These credentials are for the local fixture database.

Start the backend first in `../adamsoncr` using its README, then start this frontend:

```bash
npm start
```

The ignored `.env.development.local` should contain:

```dotenv
REACT_APP_ENV=development
REACT_APP_API_URL=http://localhost:3000
PORT=3002
HOST=127.0.0.1
BROWSER=none
```

Create the ignored `.env.development.local` with the settings above. Environment files and templates are not tracked in Git. `npm start` uses development configuration and the local API by default. `npm run build` validates production configuration; it does not load `.env.development.local`. Production builds reject development/staging targets, HTTP API URLs, and loopback API addresses. `REACT_APP_API_URL` overrides the API URL for the selected environment.

Run the backend with `npm run start:development` in `../adamsoncr` for automatic reloads. Both local services listen on the loopback interface. Restart the frontend after changing environment values. The local backend uses the persistent Docker database `adamsoncr_local`; admin edits survive page reloads and service restarts. This configuration does not change hosted data.

Administration includes live totals, user creation and existing-role assignment, colleges, departments, application inspection, website content, and CSV reports. Create a college before its departments, then assign user affiliations. Edit a record and turn **Active** off to deactivate it. Colleges with active departments cannot be deactivated. Historical submissions retain their original affiliation text. Application approval decisions remain with assigned reviewers and directors. Audit records remain stored by the backend.

Content types include homepage, About CRD, FAQs, and announcements. Save with **Published on website** off for a draft; turn it on to publish. Content is plain text. Announcements appear on the dashboard. FAQs and About CRD navigation currently shows an under-development toast, controlled by `src/config/features.js`.

Run frontend checks with:

```bash
CI=true npm test -- --watchAll=false --runInBand
npm run build
```

The backend README documents migration and local integration tests.

## Project monitoring

Researchers, CRD staff, and directors have a **Project monitoring** dashboard card at `/project-monitoring`. Completed approvals appear once, with the F-CRD-003 checklist and a shared progress bar. Researchers submit PDF, PNG, or JPEG files up to 20 MB; CRD staff and directors update dates, remarks, status, and conditional applicability. Submissions await review before contributing to completion. Earlier file versions and monitoring changes remain available.

Once every applicable requirement is complete, **Download monitoring PDF** exports the saved checklist and **Fill out clearance form** opens F-CRD-006. The researcher saves completion date, college/department, and faculty/student names, then downloads the populated PDF or prints the form. CRD staff and directors can view and print saved clearance details. A blank clearance form can also be printed before saving details, for completion on paper. Office checks, signatures, and dates remain blank for the responsible offices. New requirement submissions can reopen monitoring and lock document exports until review is complete again. Apply both backend monitoring migrations, including `20261029000000-monitoring-clearance.js`.

Liquidation requirements for Tranches 1–3 include **Download liquidation template** in the selected requirement panel and accept `.xls` and `.xlsx` uploads alongside PDF/images (20 MB maximum). Deploy the matching backend upload changes to enable Excel submissions against production. The workbook under `public/templates/liquidation-template.xlsx` is the exact supplied finance workbook, including its original entries, formulas, formatting, and print settings.

For local testing, use the local environment settings above and the backend's `adamsoncr_local` database. Fixture usernames are `local_researcher`, `local_crd_staff`, and `local_crd_director`, with password `password`. Apply the backend monitoring migration first. The backend's `docs/project-monitoring.md` describes the APIs, progress calculation, and private file storage.

## Production release

Create the ignored `.env.production.local` with `REACT_APP_ENV=production` and `REACT_APP_API_URL` set to the deployed HTTPS API URL. These values are embedded in the browser bundle at build time. Never put passwords, database settings, JWT secrets, or other credentials in frontend environment files.

The committed lockfile fixes dependency versions. The repository's `.npmrc` retains legacy peer resolution because the existing `react-table-v6` package declares older React peers; use the same configuration for installation and CI.

```bash
npm ci
CI=true npm test -- --watchAll=false --runInBand
npm run build
```

Deploy the resulting `build/` directory to your HTTPS static host. Source maps are disabled for production releases. Configure the host to serve `index.html` for application routes such as `/admin/users` and `/dashboard`, so direct navigation and reloads work. Missing files under `/static/` should return 404. Serve `index.html` with `Cache-Control: no-cache`; hashed files under `/static/` may use `Cache-Control: public, max-age=31536000, immutable`. Revalidate other public files. Do not use `npm start` as the production web server.

Set the backend's production `FRONTEND_URL` to the exact frontend HTTPS origin for CORS. Follow `../adamsoncr/docs/production-environment.md` for backend secrets, database TLS, reviewed migrations, persistent upload storage, and process management. Keep local fixture accounts and the `adamsoncr_local` database in development only. Frontend changes do not apply backend migrations or deploy either service.

Before release, verify login, admin authorization, application submissions, attachment access, CSV exports, and direct-route reloads against the deployed environment. FAQs and About CRD remain under development until their feature flag is deliberately changed. Production configuration and build checks do not replace a full security review of the backend and hosting environment.

### Preview against the production API locally

To sign in with production accounts from localhost, set `REACT_APP_ENV=production`, `REACT_APP_API_URL=https://adamsoncr.tekteachlms.com`, and `REACT_APP_USE_API_PROXY=true` in `.env.development.local`, then restart `npm start`. The development server forwards `/api` requests over HTTPS, avoiding production browser CORS restrictions. Uploaded document URLs still target the API host. This flag has no effect in production builds. Requests in this mode use live production data.

## URB invitations

URB registration is available only through **Admin → Users & roles → Invite URB member**, or by creating a user with the existing URB role. The administrator enters the member's email and receives a private registration link **once**. Copy it before closing the dialog and send it privately. The link authorizes registration for that email, expires after 72 hours, and works once. Mailbox ownership is not separately verified.

The URB invitations list shows issuer, recipient, expiry, and status. Revoke a pending invitation to cancel it. Replace a link to invalidate its predecessor and generate a fresh 72-hour invitation. Existing emails, including inactive accounts, must be managed in Users rather than invited again. URB members set their own credentials and may omit academic affiliation. Invitations do not assign members to research projects.

Deploy the backend migration `20261130000000-urb-invitations.js` and matching backend before deploying this frontend. The backend must have `FRONTEND_URL` set to this frontend's exact origin (HTTPS in production).

The static host **must** return `Cache-Control: no-store` and `Referrer-Policy: no-referrer` for `/register/urb` and serve the SPA entry point for direct navigation. For Nginx, add this invitation-route location alongside the normal SPA/static configuration:

```nginx
location ~ ^/register/urb/?$ {
    add_header Cache-Control "no-store" always;
    add_header Referrer-Policy "no-referrer" always;
    try_files /index.html =404;
}
```

Apply equivalent rules to any CDN in front of the host. The development server applies these headers through `src/setupProxy.js` (restart it after changing that file). Invitation API responses are also non-cacheable. The token travels in the link fragment and POST bodies, is removed from the address bar, and stays only in page memory. If the page is reloaded before completion, reopen the original invitation link. Do not add analytics or third-party resources to the invitation page or log invitation request/response bodies.
