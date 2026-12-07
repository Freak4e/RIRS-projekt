---
name: add-mcp-server
description: Add or revise the MohorjevaManager MCP server that exposes the existing Express API through validated tools and useful resources. Use for work in mcp-server/ or its agent configuration; not for ordinary backend endpoints.
---

# Add a MohorjevaManager MCP server

Read `AGENTS.md`, the assignment requirements, the neighboring Express routes,
and `mcp-server/README.md` when it exists. Keep the MCP server in its own
`mcp-server/` package and call the existing HTTP API; never import Prisma or
duplicate backend business rules.

1. Use the current stable official TypeScript MCP server SDK and a transport
   supported by the target agent. For local `stdio`, reserve stdout for MCP
   JSON-RPC and send diagnostics only to stderr.
2. Read the backend URL and the dedicated agent account's email and password
   from environment variables. Never commit, log, return, or embed credentials,
   cookies, authorization headers, or real `.env` values.
3. Authenticate through `/api/auth/login`, retain only the returned HttpOnly
   cookie in memory, and retry a request at most once after a `401`. Surface a
   concise Slovenian API error without exposing response headers.
4. Give every tool a specific Slovenian name and description, a strict Zod
   input schema, bounded text/number fields, and a handler that calls one clear
   API operation. Include at least one read and one write tool. Mark backend and
   network failures with `isError: true`.
5. Register at least one read-only resource with stable URI, title,
   description, MIME type, and context that helps an agent choose tools and
   understand the domain model. Do not copy secrets or runtime data into it.
6. Make the HTTP client injectable so tests can cover login, cookie reuse,
   validation, successful reads/writes, one re-authentication, and safe errors
   without a live backend.
7. Add `.env.example`, agent configuration, and a README that documents setup,
   every tool/resource, required permissions, and a realistic example with at
   least two tool calls.
8. Run the package lint, tests, and build. Also start it through its documented
   stdio command or an MCP client and verify tool/resource discovery before
   handing it off.
