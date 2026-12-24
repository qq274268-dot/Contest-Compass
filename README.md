# Contest Compass — a portable competition evidence network

A browser-native, read-only workbench for comparing contest eligibility, deadlines, prizes and permitted AI assistance through versioned, attributable public rule records. A model summary is advisory; the independently verified receipt contains the actual source identity, check time, uncertainty and content digest.

- Caller / exchange: https://contest-compass-exchange.qq274268.workers.dev/
- Supporting evidence registry: https://contest-compass-evidence.qq274268.workers.dev/
- [Published evidence contract](deploy/peer/public/evidence-contract.json)
- [Public rule ledger and sources](deploy/peer/public/rules-ledger.json)
- [Source audit](deploy/peer/public/source-audit.json)
- [Caller network](deploy/caller/public/requester.network.json)
- [Registry network](deploy/peer/public/contest_compass.network.json)

Both origins are this project's publications, not organizer services or independent partner endorsements. The reviewed snapshot contains 16 contests and 160 rule records, including historical/closed, upcoming and uncertain cases. No automatic registration, payment, submission, live eligibility guarantee or private applicant-profile transfer.

## What this source release contains

V0.8.1 source candidate: local contest lookup, exact public request preview, immutable local request-policy capability, browser execution of the published network, explicit one-time peer consent, consent-bound verification of four peer artifacts, ten canonical rule records, and downloadable full receipt. Reading focus changes presentation only; unsupported or ambiguous text never becomes an arbitrary model prompt.

The optional visitor-funded route uses the visitor's own restricted, preferably disposable OpenAI API key, saved temporarily in tab memory only. Save and source-only read use no model. Run with my key explicitly sends a bounded selected public query to the fixed OpenAI Chat Completions HTTPS endpoint; it may incur the visitor's provider charges. The key is not sent to the peer or hosted router. Forget key or reload removes the configured key. The browser cap is not a provider billing guarantee. Do not paste passwords, shared keys or private profiles.

The caller checks exact public request-policy bytes before peer contact. After genuine consent it pins the exact manifest, graph, contract and ledger, uses the verified peer network in the browser, and compares the leaf action result to all ten canonical typed records before allowing model interpretation. Model inputs are rebuilt from the bounded public request, verified instructions and source records, not arbitrary peer or child text. Changed policy, changed peer artifacts, inconsistent tool receipts and unsafe provider responses stop without a successful receipt. Publisher policy is not official organizer evidence.

Both publisher activation flags remain off. V0.8.1 direct BYOK was tested offline with synthetic provider protocol responses and actual browser tools; no live V0.8.1 provider call or official Stage 1 PASS is claimed. Direct provider CORS and sustained free no-key judge access are unverified. Earlier V0.6.1 public trial completed six actual OpenAI responses, 36 consented peer reads and a verified receipt, then was disabled. The actual official scripted check on previous V0.7 public page failed network.grounded and page.runs; V0.8.1 addresses the diagnosed issues but the full official checker must be rerun on the served candidate. Source and current public served bytes may differ. The peer's evidence baseline is unchanged.

## Project structure

- `deploy/caller/`: public exchange, bounded publisher-funded Worker (two activation switches default false), local request policy and optional direct visitor-funded browser transport. No bundled key, alternate-paid-provider fallback or arbitrary prompt proxy.
- `deploy/peer/`: static evidence registry, portable data-only network, source records and typed read actions. The peer is supporting publication; the caller is the main runnable submission surface.
- `deploy/*/public/runtime/`: exact upstream reference runtime, original Apache-2.0 license and notices retained; see [third-party notices](THIRD_PARTY_NOTICES.md).
- `.github/workflows/official-scripted-conformance.yml`: optional manually dispatched public standard-runner checker workflow. It only checks, never deploys or modifies any site.

## Try the public workbench

1. Open the caller URL, select a contest and the current known digest.
2. Inspect exact request marker/destination; select a reading focus if desired.
3. Choose Read evidence (no AI); explicitly allow one public peer read. Inspect the four source checks and ten public rules, download JSON.
4. Try the older known digest; a mismatch does not itself prove official rule changes. A refused consent must not fetch peer evidence.
5. Hosted stays disabled when its route is disabled. Source-only evidence is not a successful hosted agent run. Optional BYOK is a separate explicitly visitor-funded choice; select it only if knowingly accepting possible provider cost. A local-only model read never claims remote evidence.

This repository's production config is pinned to the named public origins and exact ledger bytes. Rehosting needs intentional origin/manifest/config and digest updates, verified before deployment; this exact publication is not a generic local one-click environment. Use the public deterministic browser mode to inspect without a provider account. Do not remove credential, consent, quota or source-integrity guards to run a test.

## Official scripted checker workflow

Manual dispatch only in a **public** repository; standard `ubuntu-24.04` hosted runner, ten-minute job maximum. No real model keys, no secrets, no checkout/download of private files, no deployment, no custom runner. The checker fetches the organizer repository at immutable commit `287d599e180256b79786e30e5a435ef6de88050e`, verifies the exact checker SHA, then invokes the official script unmodified on the fixed public caller URL with `--scripted-only --json`. The actual process exit is retained even when unsuccessful, with a public sanitized summary of known check IDs/status and raw output SHA/size; raw reports and browser captures are not published or uploaded.

Hosted-mode-disabled preflight intentionally refuses to run if actual inference is enabled or status is uncertain, so running this no-model workflow does not consume publisher credits. An unavailable model UI may fail official page checks; visitor-funded model use is a genuine route, not a checker-only bypass. The narrow scripted run is not formal judged conformance and deliberately skips the real model check. Earlier local official check aborted before contacting the site because host interface enumeration was denied (`uv_interface_addresses EPERM`); no pass was claimed. We do not alter the organizer checker or bypass safeguards. The workflow checks the served page, not a source-tree mock. It reports whether served caller HTML matches V0.8.1, previous V0.7, or neither. It preserves actual checker exit and does not treat a source match as PASS.

See official [checker guide](https://github.com/cognizant-ai-labs/agentic-web/blob/287d599e180256b79786e30e5a435ef6de88050e/conformance/README.md), [GitHub standard hosted runner docs](https://docs.github.com/en/actions/reference/runners/github-hosted-runners) and [billing/usage](https://docs.github.com/en/actions/concepts/billing-and-usage). Standard hosted runners are free on public repos per current GitHub documentation. No paid/larger runner used.

## Specification and licensing

The publication is built around the organizer's [submission-start MVP 0.2 spec](https://github.com/cognizant-ai-labs/agentic-web/blob/e4a8727d5c6807233b8976f28494bbdac7bc1c6e/docs/worldwide_agentic_web_mvp_spec.md), public manifests and JSON graphs, browser orchestration, typed read-only evidence, explicit peer consent and source identity. It builds upon the later Apache-2.0 [reference runtime distribution at 287d599e](https://github.com/cognizant-ai-labs/agentic-web/tree/287d599e180256b79786e30e5a435ef6de88050e/skills/agentify-website/runtime) (39 exact upstream files at each origin); use of that distribution does not establish opening-profile conformance.

The proposed MIT license applies only to original project work upon authorized publication by the rights owner. Vendor files and embedded dependencies retain their own conditions; [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md). Rule records are attributed paraphrases of official public sources, not a claim of ownership of original third-party websites or marks. Extensive AI technical research, coding and review assistance was used; the entrant chose the central competition-evidence interoperability concept. No official acceptance, award or organizer affiliation is claimed.

[Official competition rules](https://cognizant-agenticweb.devpost.com/rules) and [overview](https://cognizant-agenticweb.devpost.com/) are authoritative; always verify current conditions.
