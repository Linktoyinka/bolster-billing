# Progress billing concept

A working concept of progress billing for residential renovation. The contractor approves finished work, the payment request goes to the homeowner by itself, and signed change orders ride on the next invoice. Both sides look at the same record.

**Live:** https://bolster-billing-concept.vercel.app

Built with Vue 3, TypeScript, Pinia and Vite. Sample data only: payments, QuickBooks sync and email are simulated in the browser. Not affiliated with Bolster.

## Try it

Open the link. A welcome screen explains the idea in three steps and offers a two-minute guided tour. You play both sides of one kitchen remodel: **Sam**, the contractor, and **Dana**, the homeowner.

The guide bar at the top tells you the one thing to do next and highlights it on the page:

1. As Sam, approve the finished countertops.
2. Mark the sink done, as the crew would on site.
3. Approve the sink. That finishes the stage, so the bill goes to Dana by itself.
4. Switch to Dana. Review the extra she asked for, with its new price and finish date, and sign it.
5. Pay the bill, after checking exactly which finished work it covers.
6. Back as Sam: the payment, what he keeps after fees, and his accounts updated.

The current step is worked out from the job itself (`src/stores/tour.ts`), so the guide stays right after a reload, out-of-order clicks or **Reset demo**. **Take the tour** in the header starts it again.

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
  components/tour/  welcome screen and guide bar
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
- **Guided tour** (Playwright): a first-time visitor is walked through all six steps; the tour resumes after a reload and can be skipped and restarted.
- **Accessibility:** axe (WCAG 2.2 AA) on both views and every dialog, error states included, and no sideways scroll at phone width. Native `<dialog>` hands focus back to the button that opened it; errors are announced and focus moves to the first field to fix.
- **PageSpeed** (median of 3 runs, live site): 100 for performance, accessibility and best practices on mobile and desktop.
- **Responsive:** the whole tour is run at 320, 360, 390 and 430 px phones, 768 and 1024 px tablets and a 1280 px laptop. At every size: no sideways scroll, every dialog fits with its buttons reachable, tap targets big enough for a finger, and each highlighted step lands on screen below the pinned guide bar.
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
