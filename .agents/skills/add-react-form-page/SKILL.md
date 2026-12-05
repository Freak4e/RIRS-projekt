---
name: add-react-form-page
description: Add or revise a MohorjevaManager React form or management page with Slovenian copy, permissions, field guidance, responsive CSS Modules, and UI tests. Use for interactive frontend pages, not API-only changes.
---

# Add a React form page

Read `AGENTS.md`, the relevant specification and a neighboring page before
editing. Reuse `apiFetch` and `usePermissions`; the UI may hide actions but the
API remains the authority.

1. Model response and form data with explicit TypeScript types. Keep loading,
   empty, error, submitting and success behavior understandable in Slovenian.
2. Use semantic headings, real labels, tables for record overviews, visible focus
   states and `aria-live`/`role="alert"` where status changes. Explain unfamiliar
   fields with helper text or an accessible info control and useful placeholders.
3. Disable only actions the current user cannot perform. Confirm destructive
   actions and surface the API's error message.
4. Keep page styles in its CSS Module, responsive down to 320 px, and consistent
   with shared colors and spacing in `frontend/src/index.css`.
5. Add Testing Library coverage for the main interaction, validation/error state
   and permission-dependent action.
6. Run `npm.cmd run lint --prefix frontend`, `npm.cmd run test --prefix frontend`
   and `npm.cmd run build --prefix frontend`.
