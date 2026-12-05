---
name: add-api-endpoint
description: Add or change a MohorjevaManager Express API endpoint with route validation, authorization, Prisma service logic, and tests. Use for backend HTTP behavior; not for database-schema-only work.
---

# Add an API endpoint

Read `AGENTS.md`, the relevant user story, and the existing neighboring route and
service. Keep transport concerns in `backend/src/routes/` and Prisma access in
`backend/src/services/`.

1. Define the allowed caller and failure statuses before coding. Enforce every
   protected operation on the backend, not only in React.
2. Parse IDs and validate every body field. Reject unknown enum values, invalid
   types and empty required text with `400`; use `401`, `403`, `404` and `409`
   consistently with neighboring routes.
3. Select only fields safe for clients. Never return `gesloHash` or secrets.
4. Put reusable database logic in a service and handle expected Prisma errors in
   the route. Do not edit migrations unless the user explicitly approves it.
5. Add API tests for success, malformed input, anonymous access and insufficient
   role. Add a database test when relations or access filtering change.
6. Run `npm.cmd run lint --prefix backend`, `npm.cmd run test --prefix backend`
   and `npm.cmd run build --prefix backend`.
