# waste-obligations-journey-tests

End-to-end Playwright tests for the EPR waste obligations CSOC submission journey, packaged for the DEFRA CDP Portal.

- [Local development](#local-development)
  - [Requirements](#requirements)
  - [Setup](#setup)
  - [Running locally](#running-locally)
  - [Profiles](#profiles)
  - [Accounts](#accounts)
  - [Debugging locally](#debugging-locally)
  - [Running locally in Docker](#running-locally-in-docker)
- [Production (CDP Portal)](#production-cdp-portal)
- [Running on GitHub](#running-on-github)
- [Reporting](#reporting)
- [Licence](#licence)

## Local development

### Requirements

Node.js `>= 22.23.4` (matching `.nvmrc`). Use [nvm](https://github.com/creationix/nvm) to pick up the pinned version:

```bash
nvm use
```

Docker is required for the containerised flows (`docker:test:local`, building the CDP image).

### Secret scanning

This repository is public: a secret is exposed as soon as it is **pushed**, so checks have to stop it before the push.
A check after the push (for example in CI) is too late.

- **Before each commit:** the pre-commit hook scans the staged changes with
  [gitleaks](https://github.com/gitleaks/gitleaks) and `.gitleaks.toml`: gitleaks' default rules, GOV.UK Notify keys,
  and passwords written into code or data (`password: '…'`). Install it once with `brew install gitleaks`. Without it
  the commit fails; `SKIP_GITLEAKS=1 git commit …` skips the scan for one commit, deliberately.
- **On every push:** GitHub secret scanning with push protection is enabled for this repository and rejects pushes
  that contain known token formats. A custom pattern for password values extends it to readable passwords
  (repository admins: see below).
- **Credentials** belong in `.env` or other gitignored files, never in code, test data or docs. If one is committed
  or pushed, treat it as exposed and rotate it: rewriting history doesn't make it private again.

#### Custom push-protection pattern (repository admins)

Settings → Advanced Security → Secret Protection → Custom patterns → **New pattern**:

| Field          | Value                                                                                                                                           |
| -------------- | ----------------------------------------------------------------------------------------------------------------------------------------------- |
| Pattern name   | `Hardcoded password value`                                                                                                                      |
| Secret format  | `[^"'\s]{6,}`                                                                                                                                   |
| Before secret  | `([Pp]assword\|PASSWORD\|[Pp]asswd\|PASSWD\|[Pp]wd\|PWD)["']?\s*[:=]\s*["']`                                                                    |
| After secret   | `["']`                                                                                                                                          |
| Must not match | `^\$\{[^}]*\}$`, `^\{\{[^}]*\}\}$`, `^<[^>]*>$`, `^(REDACTED\|[Cc]hangeme\|[Ee]xample\|[Pp]laceholder\|x{3,}\|\*{3,})$` and `^[a-z]+-password$` |

Each "must not match" expression is checked against the whole value, so a placeholder or template is allowed but a
password that only contains `$`, `xxx` or `example` is not. Test the pattern before saving it:

- should match: `password: 'example123'` <!-- gitleaks:allow -->
- should match: `password: 'hello$hello'` <!-- gitleaks:allow -->
- should not match: `password: 'REDACTED'` and `password: '${PASSWORD}'`

Save it, then turn on **push protection** for the pattern.

### Setup

Install dependencies and download the Chromium binary used by Playwright:

```bash
npm install
npm run install:browsers
```

The Chromium install above supports the pipeline's `chrome-android` project.
For the full matrix on the host, also install the configured browser channels:

```bash
npx playwright install chromium webkit chrome msedge
```

The CDP Docker image installs all these browsers during its build.

Copy the example env file and fill in test credentials:

```bash
cp .env.example .env
# edit .env to set EPR_USER_EMAIL, EPR_USER_PASSWORD, and optionally EPR_BASE_URL
```

The local config (`playwright.local.config.js`) reads `EPR_BASE_URL`; without it, Packaging defaults to `https://localhost:7084` and the direct Waste Obligations entry point to `https://localhost:8015`.

### Entry point

`JOURNEY_ENTRY_POINT` controls which application receives the first browser request:

| Value                 | Start route                                                                                                                  | Intended use                                    |
| --------------------- | ---------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------- |
| `packaging` (default) | Packaging `/report-data`, then the Manage recycling obligations link                                                         | Full Azure/CDP journey or epr-local-environment |
| `waste-obligations`   | DP: `/producer/{organisationId}/compliance/certificate?year={year}`; CSO: `/cso/{schemeId}/compliance/statement?year={year}` | CDP-only Docker pipeline through the proxy      |

`EPR_BASE_URL` overrides the frontend URL for either entry point. `WASTE_OBLIGATIONS_API_BASE_URL` similarly overrides the lifecycle API URL; use it when the frontend and API are deployed to different hosts. Local scripts now set `ENVIRONMENT=local` automatically.

For local runs against deployed CDP services, connect to the Azure VPN and set
`WASTE_OBLIGATIONS_API_BASE_URL=https://waste-obligations.api.dev.cdp-int.defra.cloud`
(use the appropriate environment). Set `WASTE_OBLIGATIONS_API_TOKEN_URL`,
`WASTE_OBLIGATIONS_API_CLIENT_ID` and `WASTE_OBLIGATIONS_API_CLIENT_SECRET` in
your local `.env`. With all three configured, API helpers obtain a token using
the OAuth client-credentials grant and send `Authorization: Bearer <token>`
for reads, status changes and cleanup. The client needs permission for all these
operations, and the gateway must expose the admin cleanup route
(`DELETE /compliance-declarations/{id}`). Successful token acquisition and reads
alone do not establish that a full run is possible. A fresh token is requested
for each API call. Token exchanges are excluded from Playwright tracing; service
requests and browser traces can still contain sensitive authentication data.
Partial configuration fails explicitly; leaving all three empty preserves the existing Basic auth.
The base URL remains a separate setting; OAuth does not rewrite it.
For the full E2E matrix against deployed dev, override the local browser defaults
as well as configuring the API gateway values above:

```bash
ENVIRONMENT=dev JOURNEY_ENTRY_POINT=packaging EPR_BASE_URL=https://rwd-dev9.azure.defra.cloud PROFILE=e2e npm test
```

This is a local run against deployed services, not a run inside CDP. Azure must
be available and its journey feature flags enabled.

### Running locally

Headed (recommended for development):

```bash
npm run test:local
```

Headless against the local config:

```bash
npx playwright test --config=playwright.local.config.js
```

Open the most recent Allure report after a run:

```bash
npm run report
```

### Profiles

The suite runs one profile at a time, selected by the `PROFILE` env var. The CDP Portal injects this from the **Profile** field on the test-suite run page; locally you set it yourself.

| `PROFILE`       | Specs run                                                                                                                                                                                                                                                                                                                                                |
| --------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `e2e` (default) | `tests/cookies-banner.spec.js`, `tests/csoc-submission-dp.spec.js`, `tests/csoc-submission-cso.spec.js`, `tests/obligations-choose-year-dp.spec.js`, `tests/prns-list-journey-dp.spec.js`, `tests/prns-list-journey-cso.spec.js`, `tests/prns-list-sort-filter-journey-dp.spec.js`, `tests/prn-accepted-view.spec.js`, `tests/prn-rejected-view.spec.js` |
| `accessibility` | `tests/accessibility.spec.js`                                                                                                                                                                                                                                                                                                                            |
| `security`      | `tests/security.spec.js`                                                                                                                                                                                                                                                                                                                                 |

Unset → `e2e` (so `npm test` and `npm run test:local` keep working as before). Any other value throws at config load and names the valid options.

Convenience scripts:

```bash
npm run test:e2e                 # PROFILE=e2e (headless, CDP config)
npm run test:accessibility       # PROFILE=accessibility (headless, CDP config)
npm run test:security            # PROFILE=security (headless, CDP config)
npm run test:local:e2e           # PROFILE=e2e (headed, local config)
npm run test:local:accessibility # PROFILE=accessibility (headed, local config)
npm run test:local:security      # PROFILE=security (headed, local config)
```

#### Security profile (OWASP ZAP)

`PROFILE=security` walks the CSOC journey and the CDP rebuild pages (Choose a year, Manage obligations, a material calculation, the compliance record and its download, the PRNs list, a PRN or PERN and the accept and reject questions; on LOCAL also accepting, rejecting and accepting selected notes) through an OWASP ZAP daemon that runs **inside the test container** — no extra services to spin up. `entrypoint.sh` starts ZAP, points Playwright at it via `HTTP_PROXY`, and after the journey writes an HTML report to `./security-report/index.html`.

High or Medium ZAP alerts fail the security profile, as do journey failures. Low and Informational alerts are reported without failing the scan.

| Env var      | Effect                                                                                                               |
| ------------ | -------------------------------------------------------------------------------------------------------------------- |
| `ZAP_ACTIVE` | Set to `1` to run a ZAP active scan against in-scope URLs after the journey. Default = passive (baseline) scan only. |

Run an active scan locally:

```bash
ZAP_ACTIVE=1 PROFILE=security npm run docker:test:local
```

The ZAP scope holds the Azure host and the CDP rebuild frontend (`WASTE_OBLIGATIONS_FRONTEND_BASE_URL`, or the CDP entry point with `JOURNEY_ENTRY_POINT=waste-obligations`), and an active scan attacks each in turn.

Active scans send attack payloads at the target environment — only enable against shared envs (`tst1`/`dev9`) after the security team has signed off.

**Local outside Docker:** `npm run test:local:security` does NOT start ZAP — it just runs the security spec as a plain headed Playwright run (useful for iterating on the journey itself). Use `npm run docker:test:local` whenever you need real ZAP coverage; the entrypoint inside the container does the orchestration.

### Multi-select PRN journeys and local reset

Two spec files cover the multi-select PRNs flow for the direct producer and the compliance scheme. Each has two describe blocks:

| Spec                                                | Describe block                                                     | What it does                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                   |
| --------------------------------------------------- | ------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `tests/prns-multiple-selection-journey-dp.spec.js`  | `Producer PRNs check selection go back (DP)`                       | MO-470: selects paper/board, fibre and glass PRNs, removes the glass PRN, checks the remaining table and its total, goes back, and checks nothing is still selected on any list page. Accepts nothing, so it runs in every profile.                                                                                                                                                                                                                                                                                                                                            |
| `tests/prns-multiple-selection-journey-dp.spec.js`  | `Producer accepts several PRNs and PERNs … (DP) @accept`           | MO-471 AC1–AC6: reads manage obligations, selects PRN128 (paper/board), PRN132 (fibre), PRN126 (glass other) and PRN129 (glass re-melt), checks Accept sits below them, accepts, and checks the heading, one tile per material (paper and fibre share one), an axe scan, the "Search PRNs and PERNs" link (no filters) and the progress button. Back on manage obligations it checks each row, Glass and Totals moved from awaiting to accepted and the awaiting count dropped by four, then that the notes left the list and read back from the API as accepted for the year. |
| `tests/prns-multiple-selection-journey-cso.spec.js` | `Compliance scheme PRNs check selection go back (CSO)`             | The same review-and-go-back journey, using the compliance scheme login.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                        |
| `tests/prns-multiple-selection-journey-cso.spec.js` | `Compliance scheme accepts several PRNs and PERNs … (CSO) @accept` | The same journey for the compliance scheme, with PRN459 (paper/board), PRN460 (fibre), PRN461 (glass other) and the aluminium PERN458.                                                                                                                                                                                                                                                                                                                                                                                                                                         |

The `@accept` blocks change data, so they run only when:

- `ENVIRONMENT=local` (`process.env.ENVIRONMENT`), and
- the entry point is CDP, not Packaging (`JOURNEY_ENTRY_POINT`).

The helpers in `utils/awaiting-prns.js` seed and remove the awaiting PRNs in the
local `EprPrnBackend` database only when `ENVIRONMENT=local` and `IS_CI` is not
`true`. Each spec seeds in `beforeEach`, go-back blocks included, so the local
fixture supplies a PRN per material. Elsewhere nothing is seeded, and a material
with no awaiting PRN skips its go-back test. `IS_CI=true` is set by the shared
action (`run-journey-tests/action.yml`) for every profile, whichever service calls
it; leave it unset locally (see `.env.example`). The seeded issue dates follow the
compliance year: each fixture date is placed between 1 February and now.

The "Search PRNs and PERNs" link goes to the Azure Packaging search page while CDP
has none. The journey always checks the link's path and that it has no query. It
follows the link only when it points at Packaging's `/report-data/`, as on the full
LOCAL stack; otherwise it reports the step under `SKIPPED STEPS`.

`playwright.config.js` also sets `grepInvert: /@accept/` outside the `e2e` profile, so they never run under `accessibility` or `security`. The go-back blocks run in every profile.

#### CI

On CI the same `@accept` blocks run against the CI WireMock stack. The shared action sets `WIREMOCK_ADMIN_URL=http://localhost:9092/__admin` (WireMock.Net's admin API on the published port) in the e2e step, and each spec's `afterEach` calls `resetAwaitingPrns`. That resets the `journey-producer-bulk-accept` and `journey-compliance-scheme-prn-accept` scenarios, so retries and each browser project start clean. The stubs belong to waste-obligations (`compose/journey-tests/helpers/obligation-mappings.mjs`). Only a status update that accepts exactly the journey's four notes (`ACCEPT_JOURNEY_PRN_NUMBERS` in `data/prns.data.js`), each towards the obligation year, moves the scenario into `JourneyPrnsAccepted`: the obligation calculation then counts them as accepted, and the awaiting and accepted searches move them across. Any other update falls back to the older single paper/board state, so a different selection or year fails the journey's checks.

### Accounts

The suite covers two accounts in parallel — both run on every `npm run test:*` invocation, no env flag needed.

| Spec                                | Account                          | Login env vars                                | Backend org / submitter env vars                                                               | Storage state               |
| ----------------------------------- | -------------------------------- | --------------------------------------------- | ---------------------------------------------------------------------------------------------- | --------------------------- |
| `tests/csoc-submission-dp.spec.js`  | DP (direct producer)             | `EPR_USER_EMAIL`, `EPR_USER_PASSWORD`         | `WASTE_OBLIGATION_ORG_ID`, `WASTE_OBLIGATION_SUBMITTER_ID`, `WASTE_OBLIGATION_SUBMITTER_EMAIL` | `playwright/.auth/dp.json`  |
| `tests/csoc-submission-cso.spec.js` | CSO (compliance scheme operator) | `EPR_CSO_USER_EMAIL`, `EPR_CSO_USER_PASSWORD` | `WASTE_OBLIGATION_CSO_ORG_ID`                                                                  | `playwright/.auth/cso.json` |

Both `*.setup.js` files run unconditionally, producing `dp.json` and `cso.json`. Each spec pins its own `storageState` via `test.use({ storageState })` and threads the account string (`'dp'` or `'cso'`) into the API helpers so backend ops target the right org and submitter. The submission page object auto-detects the CSO variant from the rendered DOM (presence of a "Compliance scheme" summary row and a "Regulation 43" radio fieldset).

`tests/basic-user-prns.spec.js` signs in as basic users of the same producer and scheme, who can accept and reject notes as approved users can: `EPR_BASIC_USER_EMAIL` / `EPR_BASIC_USER_PASSWORD` and `EPR_CSO_BASIC_USER_EMAIL` / `EPR_CSO_BASIC_USER_PASSWORD`. It runs only with the Packaging entry point, because basic users start at Packaging account home, and skips while an account's variables are unset. Set them in `.env` for LOCAL, or as the test suite's secrets in the CDP Portal. The GitHub workflow starts at the waste-obligations entry point and has no Azure Packaging, so it never runs this spec and needs no basic-user secrets.

The certificate-for-year and PRNs-list journeys sign in independently with `EPR_USER_EMAIL` / `EPR_USER_PASSWORD` from empty browser contexts. With the Packaging entry point, each explicitly navigates account home and selects a year when that tile is present. There is no snapshot restore of CSOC data: `resetOrgDeclarations` deletes the org's declarations for the year through the admin API, and the certificate-for-year scenario then submits a new certificate and views it. The PRNs scenario follows `FEATURE_SHOW_PRNS_ON_CDP` in Packaging mode (Azure Packaging `FeatureManagement__ShowPrnsOnCdp`): when that flag is on it clicks through from obligations to the CDP list; when it is off it opens the CDP PRNs URL directly. At the waste-obligations entry point the DP scenario follows `FEATURE_MANAGE_OBLIGATIONS` instead: when it is on, it starts on the CDP obligations page and clicks "Accept or reject PRNs and PERNs"; when it is off, it opens the CDP PRNs URL directly. `FEATURE_SHOW_PRNS` on Waste Obligations frontend enables those CDP pages. Enable both together to connect the apps and show PRNs. Currently both are false on every deployed environment while the feature is in development. Cookie banner and GA tests also use the CDP frontend; they are public pages and do not go through Azure. `WASTE_OBLIGATIONS_FRONTEND_BASE_URL` is required in Packaging mode (public frontend/proxy base URL including any routing prefix) for PRNs, cookies and GA. In the pipeline, each scenario enters its own CDP destination through `EPR_BASE_URL`, omitting only its Azure steps. PRNs never visits or checks a certificate. These scenarios run in the E2E profile only.

Journeys follow the flags configured for the runner. CI Compose, the CI action and each deployed env can differ. Explicit `false` skips that journey. A missing CSOC card, year tile, PRNs list, cookie banner or certificate page is a failure when the flag is not false.

Cookie banner and GA assertions read the GTM and measurement IDs from the rendered page. CI Compose sets `GOOGLE_TAG_MANAGER_KEY=GTM-TEST0001` and `GOOGLE_ANALYTICS_MEASUREMENT_ID=G-TEST000001`. When both are set the frontend loads GTM and gtag.js independently, and every page sends a denied Consent Mode default before the user chooses. Deployed Dev and Test receive keys through CI/CD. The runner records that as `FEATURE_ANALYTICS`.

Shared backend admin credentials (`WASTE_OBLIGATION_USERNAME` / `WASTE_OBLIGATION_PASSWORD` / `JOURNEY_USER` / `JOURNEY_PASSWORD`) are tenant-agnostic and used for both accounts.

### Debugging locally

Step through tests in the Playwright Inspector:

```bash
npm run test:debug
```

Or use the interactive UI mode:

```bash
npm run test:ui
```

### Running locally in Docker

Local Compose loads credentials from `.env` at container runtime. The image
build excludes `.env`, saved browser authentication state and local reports;
do not copy these into a published image.

Build the container and run the suite end-to-end (skipping the S3 publish step):

```bash
npm run docker:test:local
```

Allure results and report are volume-mounted into `./allure-results` and `./allure-report` so you can browse them after the run.

## Production (CDP Portal)

Tests run from the CDP Portal under **Test Suites**. Each push to `main` builds a new Docker image via `.github/workflows/publish.yml`. Select and record the published suite image version for the run; local changes are not included in an already published image.

The container's flow (`entrypoint.sh`):

1. Logs the portal-injected `RUN_ID` and resolved `PROFILE` (defaults to `e2e`) so the run is traceable in the container logs.
2. If `PROFILE=security`, runs authentication setup before starting OWASP ZAP, excludes third-party login providers, then exports `HTTP_PROXY` so the authenticated browser journeys use ZAP.
3. Runs Playwright headlessly against the configured `baseURL`, with specs selected by `PROFILE`. Security reuses the completed authentication setup.
4. If `PROFILE=security`, optionally runs a ZAP active scan (when `ZAP_ACTIVE=1`), then fetches the HTML report to `./security-report/index.html` and shuts ZAP down.
5. Publishes the run via `bin/publish-tests.sh` (see [Reporting](#reporting)): Allure goes to the S3 root for every profile (the Portal report link opens it directly), and accessibility/security profiles also upload their findings to `accessibility-report/` or `security-report/`. `test-results/` (Playwright traces/screenshots) uploads alongside in every case.
6. Preserves Playwright failures and also fails on High/Medium ZAP alerts, a `FAILED` marker or report-publication failure.

`baseURL` is resolved from `ENVIRONMENT` and `JOURNEY_ENTRY_POINT`, unless `EPR_BASE_URL` is supplied explicitly. The CDP Portal can continue to use the Packaging entry point, or set `JOURNEY_ENTRY_POINT=waste-obligations` when it needs to begin at the direct frontend route.

Outbound HTTP from the container goes through the CDP proxy at `localhost:3128`. Any target host outside CDP-internal must be on your test suite's outbound allowlist; otherwise Chromium fails with `ERR_TUNNEL_CONNECTION_FAILED`.

Helper regression tests run with `npm run test:unit` and are also executed by
the PR checks and shared CI action. They cover backend authentication, PRN URL
routing and skipped-scenario reporting without requiring deployed services.

## Running on GitHub

The repository workflow runs the `e2e`, `accessibility` and `security` profiles with the Playwright `chrome-android` project. It starts a dedicated Docker Compose stack from [ci/compose.yml](ci/compose.yml), accessed locally through the packaging waste proxy at `https://localhost:8015/manage-recycling-obligations/` and the API at `http://localhost:8007`. It does not start, check out or depend on an `epr-local-environment` profile. The security profile runs its passive ZAP scan in a short-lived container on the runner host network, explicitly including loopback browser traffic so it can inspect the same local stack as the browser.

The CI frontend enables `FEATURE_SHOW_PRNS` so the PRNs route is exercised, and `FEATURE_MANAGE_OBLIGATIONS` so the DP PRNs-list journey reaches the list from the CDP obligations page. The CI runner sets both to `true` to match. Application browser requests use the TLS ingress and `packaging-waste-proxy`, including the certificate and PRNs pages; the frontend is not exposed on a host port.

The stack contains only the journey's runtime dependencies:

- `waste-obligations` and `waste-obligations-frontend`;
- MongoDB, Redis, Floci, an Nginx TLS ingress and `packaging-waste-proxy`;
- service-owned WireMock contracts for the Azure-hosted Backend Account API, PRN common backend and GOV.UK Notify; and
- journey-owned Waste Organisations WireMock fixtures for the DP and CSO accounts.

Waste Organisations is stubbed only in this Docker stack. Both the frontend and
backend use `http://wiremock/` for its API. The one-shot
`waste-organisations-wiremock-init` service generates organisation lookups and an
unfiltered organisation list from the configured DP/CSO IDs, with the same names,
empty addresses and current-year registrations as the previous API seed. It also
provides `/health/authorized`. Lookups accept the two application Basic-auth
clients; unknown IDs return 404 and missing/incorrect credentials return 401.
There are no organisation write mocks: the journeys do not change these records.
The list fixture supports unfiltered reads only; it does not implement search
filters. Declarations, status changes and audit history still use the real Waste
Obligations service. Deployed journeys continue to use the configured real
services.

The fixture shape follows the Waste Organisations OpenAPI snapshot at revision
`8db38c583acb6830c488d9f4471fc0c92dac4217`; this spike does not yet automate
OpenAPI validation or provider-image contract checks. The generator and scenario
data belong to this repository, while the other WireMock contracts remain owned
by their consuming services.

The runner checks out the backend and frontend at their resolved revisions for CI setup assets, using `main` assets when a matching branch is absent. The workflow is available through **Run workflow** and as a reusable workflow. The [Waste Obligations](https://github.com/DEFRA/waste-obligations#journey-tests) and [Waste Obligations frontend](https://github.com/DEFRA/waste-obligations-frontend#journey-tests) pull-request workflows use the composite runner directly. It requires the two B2C login accounts, `WASTE_OBLIGATIONS_FRONTEND_B2C_CLIENT_SECRET`, and `GOVUK_NOTIFY_API_KEY` as GitHub secrets. The journey's organisation and submitter identifiers are non-secret scenario data defined in the workflow.

The shared stack includes `packaging-waste-proxy`. For each of the backend, frontend and proxy, an explicit SHA takes precedence; otherwise the action resolves a branch matching the caller and builds that revision locally. Only services without a matching branch use published images. Matching service images are built in parallel with pulling disabled. The journey repository also runs this stack for trusted pull requests. All browser journeys use `/manage-recycling-obligations/`; the B2C application must allow `https://localhost:8015/manage-recycling-obligations/signin-oidc` as a redirect URI.

#### GitHub Actions secrets

For repository-secret setup, see [Journey tests in Confluence](https://eaflood.atlassian.net/wiki/spaces/EDIA/pages/6597640835/Journey+tests).

Configure these repository secrets for manual runs. A repository calling the reusable workflow must provide the same names, either explicitly or through `secrets: inherit`.

The composite action used by service pull requests executes in the calling repository, so secrets configured here are not automatically available to it. Configure the same names in all calling service repositories, or preferably as organisation-level Actions secrets restricted to this repository and all calling service repositories. The service-repository READMEs link here as the canonical contract; do not duplicate the values in source control.

| Secret                                         | Purpose                                                                                           |
| ---------------------------------------------- | ------------------------------------------------------------------------------------------------- |
| `EPR_USER_EMAIL`                               | Direct producer journey-account email address.                                                    |
| `EPR_USER_PASSWORD`                            | Direct producer journey-account password.                                                         |
| `EPR_CSO_USER_EMAIL`                           | Compliance-scheme journey-account email address.                                                  |
| `EPR_CSO_USER_PASSWORD`                        | Compliance-scheme journey-account password.                                                       |
| `WASTE_OBLIGATIONS_FRONTEND_B2C_CLIENT_SECRET` | Azure AD B2C application client secret used by the frontend.                                      |
| `GOVUK_NOTIFY_API_KEY`                         | Format-valid dummy GOV.UK Notify key injected into the WireMock-backed Waste Obligations service. |

The caller's journey job also needs `contents: read` and `id-token: write`. Docker login derives the CDP role name from the caller repository, so the roles `github-waste-obligations-build-role`, `github-waste-obligations-frontend-build-role` and `github-packaging-waste-proxy-build-role` must be available to their respective workflows. These role permissions are not GitHub secrets.

#### Calling from service pull requests

The service pull-request jobs are independent of their repositories' normal validation jobs. They look for a branch with the same name in this repository and pass it as `journey-tests-ref`; if it does not exist, they use `main`. They then pass their own PR head SHA as the relevant service input. This lets a coordinated change exercise altered journey tests without publishing a test image. Pull requests from forks are excluded because GitHub does not make repository secrets available to them.

The backend, frontend and proxy workflows check out the selected journey branch (falling back to `main`) and invoke `./journey-tests-action/run-journey-tests`. This lets the action and tests use the coordinated branch. `journey-tests-ref` selects the test checkout and its CI-stack assets. Confirm the caller workflow when validating another revision.

### Service-owned CI setup

The journey-test repository owns the shared topology and test scenario; it does not copy a service's setup logic. Waste Obligations owns [its Compose fragment](../waste-obligations/compose/journey-tests.compose.yml), which runs its existing `compose/init-floci.sh` to create and verify the analytics SNS topic, SQS queue, queue policy and subscription before the API starts. It also provides the Account `organisation-with-persons`, GOV.UK Notify and populated producer PRNs-list mappings it consumes. The PRNs mapping belongs to its existing WireMock initialiser, not a separate journey service. Use the matching backend branch (or an explicit backend revision containing the mapping) when validating these journeys before the backend change reaches `main`. The frontend owns [its Compose fragment](../waste-obligations-frontend/compose/journey-tests.compose.yml), which provides Account token, user-organisation and compliance-scheme mappings. Those mappings mirror the relevant epr-local-environment account seed: POP QUEST LTD, Organisation Name, and Compliance Scheme Name.

Every source-owned fragment extends the shared target service with a one-shot dependency. For example, a fragment that contributes WireMock mappings adds its generator as a `wiremock.depends_on` entry; a fragment that contributes Floci resources adds its initialiser to the consuming service's `depends_on`. A later service can use the same convention for additional Floci or WireMock setup without changing `ci/compose.yml`; the runner only needs to check out and merge that service's fragment when it is added to the stack.

No test-support images are built or published. When neither an explicit revision nor a matching service branch is available, the action uses setup assets from `main` with the published `latest` image; those assets must remain compatible. An explicit revision or matching branch provides both the runtime source and setup assets.

```yaml
jobs:
  waste-obligations-e2e:
    uses: DEFRA/waste-obligations-journey-tests/.github/workflows/journey-tests.yml@main
    with:
      waste-obligations-frontend: ${{ github.sha }}
      # Pass this when the calling repository is waste-obligations itself.
      # waste-obligations: ${{ github.sha }}
    secrets: inherit
```

`run-journey-tests/action.yml` provides the same runner as a composite action when a caller needs to place it among other workflow steps. Explicit backend, frontend or proxy SHA inputs select those source revisions. Otherwise, the action builds matching branches when available and uses published images only for services without a matching branch.

## Reporting

Skipped scenarios print an explicit `SKIPPED SCENARIO` warning with the project,
scenario name and skip reason, followed by a warning total at the end of each
Playwright run. GitHub Actions also displays these as warning annotations.
Whole-scenario skips remain non-failing, but neither the certificate-for-year
nor the PRNs-list scenario is skipped for direct entry. Their Azure-only steps
are marked skipped in the report and logged as `SKIPPED STEPS`; the remaining
scenario still executes and fails normally if an assertion fails.

The CDP Portal's report viewer only renders the `index.html` at the run's S3 root, so Allure always lives there — that's what the Portal "report" link opens for every profile. Profile-specific reports sit at predictable sub-paths and are reachable from the Portal's "report folder contents" listing (or by knowing the URL).

| `PROFILE`       | `$RESULTS_OUTPUT_S3_PATH/` root | Additional sub-paths                                                  |
| --------------- | ------------------------------- | --------------------------------------------------------------------- |
| `e2e` (default) | Allure                          | `test-results/` (Playwright traces, screenshots, videos)              |
| `accessibility` | Allure                          | `accessibility-report/index.html` (WCAG findings) and `test-results/` |
| `security`      | Allure                          | `security-report/index.html` (ZAP HTML) and `test-results/`           |

Sources:

- **Allure** — `allure-results/` (written by `allure-playwright` during the run) → `allure-report/` (via `npm run report`, allure-commandline).
- **WCAG findings** — `tests/accessibility-checking.js` writes `./reports/` during the accessibility spec's `afterAll`.
- **ZAP HTML** — `entrypoint.sh:stop_zap` pulls `/OTHER/core/other/htmlreport/` from the ZAP API at end of run.

If the `security` ZAP report is missing (a `REPORT_MISSING` marker is left when the fetch fails), `bin/publish-tests.sh` logs a warning and skips the S3 upload — Allure is still published so the run's pass/fail story is intact.

## Licence

THIS INFORMATION IS LICENSED UNDER THE CONDITIONS OF THE OPEN GOVERNMENT LICENCE found at:

<http://www.nationalarchives.gov.uk/doc/open-government-licence/version/3>

The following attribution statement MUST be cited in your products and applications when using this information.

> Contains public sector information licensed under the Open Government licence v3

### About the licence

The Open Government Licence (OGL) was developed by the Controller of Her Majesty's Stationery Office (HMSO) to enable information providers in the public sector to license the use and re-use of their information under a common open licence.

It is designed to encourage use and re-use of information freely and flexibly, with only a few conditions.

Journey console logs have blank lines and explicit `START` / `END` boundaries. The heading lists the scenario, browser, attempt and spec location on separate lines. Subsequent messages use a compact identifier such as `[W1.2]` (worker 1, second scenario in that worker), keeping interleaved logs attributable without repeating the heading. Skipped steps and their reason appear on separate lines. Playwright’s result line remains the source of the final test outcome.

For `ENVIRONMENT=local` (including the shared Docker pipeline), the PRNs journey reads an awaiting-acceptance PRN from the backend and requires a matching rendered row: number, material, issuer and tonnage. CI supplies the populated backend-owned WireMock mapping. For deployed targets, PRN data is diagnostic only: the test reads the rendered list, logs PRN numbers, materials and tonnages, and warns in the console/report if rows are absent or cannot be read. It does not make an extra backend request for that diagnostic or require seeded deployed data. Login, navigation and the page-heading assertion remain mandatory in both modes. Names and free-text notes are excluded from diagnostic logs. The list API currently does not filter by obligation year; this check does not establish year filtering.

The rejected PRN view journey (`tests/prn-rejected-view.spec.js`, MO-469, DP and CSO) never rejects anything. Each account opens a different type from the backend's `status=Rejected` list, so every run covers both: DP the first rejected PRN, CSO the first rejected PERN. It opens that page directly, checks there is no confirmation banner, the Rejected tag, the download at the base of the page and both follow-on buttons, then clicks "Accept or reject more PRNs and PERNs" and checks it lands on the PRNs list for that year. Clicking "Yes, reject" is covered by the frontend integration journeys, which use an isolated WireMock scenario. For `ENVIRONMENT=local` a rejected PRN and PERN are required. Deployed targets warn and skip when none exists. The accessibility profile scans the same rejected view for DP and CSO.

The accepted PRN view journey (`tests/prn-accepted-view.spec.js`, DP and CSO) never accepts anything. Each account opens a different type from the backend's `status=Accepted` list, so every run covers both: DP the first accepted PRN, CSO the first accepted PERN. Selecting by type rather than by number works with the CI WireMock data and with a full local stack. It opens that page directly with the saved session and the PRN's own `?year`, checks the success banner names the type and year, then clicks "Accept or reject more PRNs and PERNs" and checks it lands on the PRNs list for that year. The view's detailed content (the full banner, the inset, the Status tag, which buttons show, the obligations-progress button against `FEATURE_MANAGE_OBLIGATIONS`, and the year when `?year` is absent or different) is covered by the route tests in `waste-obligations-frontend` (`src/server/routes/prns.routes.test.js`), not here. For `ENVIRONMENT=local` an accepted PRN and PERN are required; the shared Docker pipeline gets them from the backend-owned WireMock mappings. Deployed targets warn and skip when none exists. The accessibility profile scans the same accepted view for DP and CSO.

The PRN PDF download journeys (`tests/prn-pdf-download.spec.js`, MO-442) cover the "Download this … as a PDF" control on the awaiting acceptance, accepted and rejected views for DP (PRN) and CSO (PERN). Each opens a note chosen by type from the backend, checks where the control sits (at the base of the page on the awaiting, accepted and rejected views), clicks it and checks the browser downloads `<PRN number>.pdf` and that the file is a PDF. The page is turned into a PDF from a picture of the page, so the PDF holds no selectable text; its content (the number, the tonnage, "Accepted towards YYYY recycling obligations" on the accepted view, and nothing of the buttons or the link) is read back with OCR when `pdftoppm` and `tesseract` are installed (`brew install poppler tesseract`), and the report says when it was not checked. A fourth journey accepts a standard awaiting PRN and checks the green confirmation banner; it changes data and the PRNs list journeys rely on a standard awaiting note, so it only runs with `JOURNEY_ACCEPT_PRN=true` on LOCAL, and the seeded notes must be reset afterwards (`apply-extra-prn-scenarios.sh` in `epr-local-environment`). Deployed targets skip when they have no note for a view. The PDF layout (page breaks, margins) is not asserted here.
