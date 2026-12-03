# Progress billing concept

A working concept of progress billing for residential renovation. The contractor approves finished work, the payment request goes to the homeowner by itself, and signed change orders ride on the next invoice. Both sides look at the same record.

**Live:** https://bolster-billing-concept.vercel.app

Built with Vue 3, TypeScript, Pinia and Vite. Sample data only: payments, QuickBooks sync and email are simulated in the browser. Not affiliated with Bolster.

## Try it

1. **Contractor view.** Approve _Quartz countertops_, then mark the sink done (as the crew) and approve it. That finishes _Cabinets and counters_, so the 35% payment request goes to the homeowner on its own.
2. **Homeowner portal.** Review the waterfall change order, see what it does to the contract and the finish date, and sign it with your name. Or decline it with a reason.
3. Open the payment request, expand the work it covers (crew notes and photo counts), and pay by bank transfer or card. The request turns into a receipt.
4. Back in the contractor view: the payout after the processing fee, the QuickBooks sync, and the signed change on the next request.

**Reset demo** in the header puts the sample job back.

## How the billing works

- Money is whole cents and percentages are basis points (`src/domain/money.ts`).
- The terms add up to the contract exactly; the last term takes the rounding (`termAmount`).
- Approving the last task in a phase raises one request for every term now due, plus any signed changes not yet billed (`approveTask`, `raiseRequest`).
- A signed change goes on the next request, or on its own if every term is already billed (`signChangeOrder`).
- 5% GST, due in 7 days, at most one reminder a day (`raiseRequest`, `remind`).
- The contractor pays the processing fee: bank 1% (min $2, max $15), card 2.99% (`processingFee`).
- Every action is logged once for both sides; the homeowner does not see internal crew entries (`log`, `ActivityFeed.vue`).

The sample job is built by replaying those same actions (`src/domain/seed.ts`), so the starting state can never disagree with the rules.

## Structure

```
src/
  domain/       billing rules, money, dates, sample job (pure TypeScript, unit tested)
  stores/       Pinia store: applies actions, saves to localStorage, reports refused actions
  components/
    contractor/ summary, work approvals, payment requests, change order form
    portal/     payment request and receipt, change order review
    shared/     payment schedule, activity feed, try-it guide
    ui/         dialog, badge, notice
  views/        ContractorView, PortalView
e2e/            Playwright flows and axe checks, desktop and mobile
```

## Quality

- **Unit tests** (Vitest): money and rounding, term reconciliation, approval-triggered requests, change orders, fees, the store.
- **End-to-end** (Playwright) on a desktop and a Pixel 7 viewport, against the production build: approve and bill, sign and pay, decline with a reason, change order validation, the reminder limit, reload and reset.
- **Accessibility:** axe (WCAG 2.2 AA) on both views and every dialog, error states included, and no sideways scroll at phone width. Native `<dialog>` hands focus back to the button that opened it; errors are announced and focus moves to the first field to fix.
- **PageSpeed** (median of 3 runs, live site): 100 for performance, accessibility and best practices on mobile and desktop.
- **CI** on every push: format, lint, typecheck, unit tests and build, then the end-to-end suite.

## Run it

```bash
npm ci
npm run dev          # http://localhost:4671
npm test             # unit tests
npm run test:e2e     # builds, then runs Playwright (PW_CHANNEL=chrome uses an installed Chrome)
npm run lint && npm run typecheck && npm run format:check
```

Node 22 (see `.nvmrc`).
