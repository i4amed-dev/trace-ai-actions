# Trace — Reliable Action Experience

An independent product design exploration by Hamed Bahadori for TensorPass AI Connect, informed by three public issue reports. Trace separates approval, execution and outcome so an interrupted AI response does not become a duplicate purchase or a misleading success state.

**[Interactive prototype](https://trace-ai-actions.vercel.app/#product) · [Case study](https://trace-ai-actions.vercel.app/#case-study) · [Intent map](https://trace-ai-actions.vercel.app/#case-intents) · [Behaviour spec](https://trace-ai-actions.vercel.app/#case-behaviour) · [Executable evaluations](https://trace-ai-actions.vercel.app/#case-evals)**

## What to explore

1. **Action uncertainty:** approve the sample order, let its response drop, check the original request, and verify the receipt without creating a second order.
2. **Unanswered turns:** in the playground, trigger a failed question, ask another, and retry the original read-only question.
3. **Limits and recovery:** test the illustrative three-request allowance, session reload, unsupported prompts, and an unavailable status lookup.
4. **AI-facing product design artifacts:** eight user intents, ten behavior rules, and sixteen executable acceptance scenarios with expected and observed results.

The product view separates user-facing interaction from the scenario playground. English, Arabic, Persian and Turkish, light/dark themes, responsive layout and reduced motion are supported. Arabic and Persian use logical right-to-left layout. The five-state approval/lookup flow retained its composer position in desktop and a 390 px Persian browser frame.

## Run locally

```sh
npm ci
npm test
npm run dev
npm run build
```

Node 22 is used for the preview build. Open the printed dev URL. The default scenario is a lost response after the simulated order commits.

## Architecture

- React 19 + Vite 6; pinned AI Connect SDK and design tokens 0.1.27.
- `src/model.js`: deterministic action reducer, synthetic receipt ledger, constrained prompt parser, versioned in-tab state.
- `src/evals.js`: executable acceptance criteria; `docs/acceptance-results.json`: captured local fixture results.
- `src/BehaviourStudy.jsx`: intent map, behavior contract and evaluation console.
- `src/live.jsx`: optional official AI Connect SDK entry exposing a read-only synthetic receipt lookup. No registered site key or verified real wallet connection.

## Validation and limitations

39 automated checks (22 prior state tests, 16 acceptance cases, one traceability integrity test) pass. In the case study's evaluation console, run all scenarios and filter critical or failed checks. These checks execute the deterministic prototype model, not a real LLM benchmark. No actual orders, purchases, provider charges or user outcomes are measured. Production would require authoritative host status, durable server journal, idempotency, permissions, live provider evaluation and usability/accessibility testing.

IranYekan is preferred if a licensed local font is installed; the bundled fallback Vazirmatn is distributed under OFL-1.1 (see `public/fonts`). The optional connection is separate from the synthetic playground and may be subject to the user's AI provider's own limits and costs.

## Public issue evidence and scope

- [#1113](https://github.com/tensorpass/aiconnect/issues/1113): action outcome labels. The maintainer already completed a label fix in [PR 1358](https://github.com/tensorpass/aiconnect/pull/1358); Trace independently explores reconciliation and durable action context.
- [#1122](https://github.com/tensorpass/aiconnect/issues/1122): unanswered turns.
- [#1091](https://github.com/tensorpass/aiconnect/issues/1091): selected chat entry/limits; related follow-ups [#1322](https://github.com/tensorpass/aiconnect/issues/1322) and [#1188](https://github.com/tensorpass/aiconnect/issues/1188).

The complete case study links the [AI Connect docs](https://tensorpass.app/docs/quickstart/react), [IBM Carbon AI Chat](https://chat.carbondesignsystem.com/tag/latest/docs/documents/Overview.html), [Microsoft HAX](https://www.microsoft.com/en-us/haxtoolkit/ai-guidelines/), [Stripe lifecycle](https://docs.stripe.com/payments/paymentintents/lifecycle), [Shopify Polaris](https://shopify.dev/docs/api/customer-account-ui-extensions/2025-07/ui-components/feedback-and-status-indicators/badge) and [WCAG 2.2](https://www.w3.org/TR/WCAG22/).

Independent, AI-assisted portfolio prototype; not official TensorPass software, an upstream contribution, or an assertion that any upstream issue has been fixed by this project. No company code, customer data or credentials are included.
