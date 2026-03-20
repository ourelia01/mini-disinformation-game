# Completed tasks

## Hosting strategy and cost assessment
- Documented why the current Hetzner CPX22 + Cloudflare + managed Postgres stack is the most predictable option compared with Vercel/Neon or shared hosting. The cost/risk calculations (SSE load, Prisma concurrency, serverless overages) are now implemented in production, so this section is archived for reference only.

## Deployment architecture decisions
- Finalised the “VPS with Cloudflare in front” architecture, including Nginx reverse proxy, PM2 process manager, Prisma migrations, and `.env` secret management. These items are baked into the current infrastructure.

## Captured backlog tickets
- Deployment-blocking content sourcing effort (topics + paired articles) is tracked in the active backlog so it is no longer duplicated here.
- Article formatting upgrades (headings, subheadings, spacing) have been recorded once in the backlog for UI polish.
- Stage 2 threaded commenting revamp, referencing reliable patterns like Reddit threads, is now a single ticket in the backlog to prevent redundant tracking.
- Admin credential hardening plus payment-gateway purchase blueprint lives in one backlog item covering credential lifecycle + manual wiring considerations.
- Session join UX (session code + QR generation, console launchable presentation view, JPEG export/copy) is tracked as a unified backlog ticket for facilitator tooling.

## GitHub credential workflow
- The `app` user stores GitHub HTTPS credentials via `git config credential.helper store` + `~/.git-credentials`, enabling private repo pulls without interactive prompts.

## Perimeter baseline
- Hetzner Cloud firewall + UFW guard SSH (22/tcp) and HTTP/S (80/443). Cloudflare now proxies both domains with origin access locked to Cloudflare IP ranges, so direct-to-IP traffic is blocked by default.
