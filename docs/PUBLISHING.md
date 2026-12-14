# Publication plan: GitHub Pages

## Decision

Publish the course as a GitHub Pages project site backed by a test-gated GitHub Actions workflow.

The expected public URL is:

    https://tdj-oc.github.io/ai-curriculum/

A Gist is not the site host. GitHub describes Gists as repositories for sharing code snippets, and a “secret” Gist is unlisted rather than private. A Gist can later share a small lesson, command, or deployment example that links to the Pages site; it should not become a third-party-rendered copy of the application.

## Why this repository fits Pages

- The deliverable is static HTML, CSS, SVG, and JavaScript.
- Every stylesheet, script, and image URL is relative, so the project path /ai-curriculum/ does not break assets.
- Lesson navigation uses URL fragments such as #/module/mental-model/lesson/pipeline and #/module/mental-model/quiz. A fragment is not sent to the server, so refreshing a lesson does not require rewrite rules.
- There are no server APIs, pathname routes, remote fonts, analytics scripts, or runtime package dependencies. The one service worker (`sw.js`) is a same-origin offline cache: it precaches the files it lists and passes every other same-origin request, including the static renditions below, straight to the network. The fonts are local files in `fonts/` (with their licence) and must be staged with the rest of the site.
- The deployable files are small and can be allowlisted rather than publishing the whole repository.

## Phase 0: pre-publication decisions

Before enabling Pages:

1. Licences are chosen and added (2026-12-14): course content under CC BY-SA 4.0 and code under MIT, stated in `LICENSE` with the full texts in `LICENSES/`. Check that `package.json` still declares `(MIT AND CC-BY-SA-4.0)` and that the third-party exceptions in `LICENSE` (fonts, model output captured under `output/`) are still accurate.
2. Review model names, links, screenshots, and examples for third-party trademark and license implications.
3. Confirm that no real credentials, private endpoints, internal model locations, learner records, or personal data exist in the Git history or deployable files.
4. Decide who owns version reviews for Docker, Ollama, llama.cpp, Open WebUI, vLLM, model formats, and security guidance.
5. Approve this privacy wording in the site:
   - The course code sends no analytics and stores progress only in this browser's localStorage.
   - GitHub Pages may log visitor IP addresses and request metadata for hosting security.
   - Clearing site data, changing browser, or later moving to a custom domain makes local progress unavailable.

## Phase 1: establish a green release

From main:

    corepack enable
    pnpm install --frozen-lockfile
    pnpm check
    ./repo-git diff --check

Confirm:

- package.json pins the intended pnpm version;
- pnpm-lock.yaml is committed;
- the seven-day package age policy remains strict with no exclusions;
- the branch contains only reviewed work;
- opening the course through pnpm dev produces no console errors.

## Phase 2: use the test-gated Pages workflow

After explicit deployment approval, **.github/workflows/pages.yml** performs three responsibilities:

1. Verify on pull requests and pushes to main.
2. Package only public runtime files.
3. Deploy only a verified main-branch artifact.

Use immutable full commit SHAs for every action (their tag revisions were last re-checked against the official repositories on 2026-08-31; re-check them during future updates). The workflow file is the source of truth; this is its shape, in order:

1. **Check out repository**, **Set up Node** (22.22.1), **Enable the repository-pinned pnpm**, then **Verify lockfile and curriculum**: `pnpm install --frozen-lockfile` and `pnpm check`.
2. **Configure Pages** (`id: pages`). This runs before staging because its `base_url` output (for this project, `https://tdj-oc.github.io/ai-curriculum`) feeds the generator.
3. **Stage public files only**:
   - `install` the allowlisted runtime files into `_site/`: `index.html`, `styles.css`, `favicon.svg`, `manifest.webmanifest`, `sw.js`, `app.js`, `lms-adapters.js`, `LICENSE` and `LICENSES/` (the licence files; `LICENSE` is also copied into `_site/exercises/` so the lab archive carries the MIT notice), the four font files in `fonts/` (two WOFF2 files and their licences), an empty `.nojekyll`, and the learner exercises (`exercises/GUIDE.md`, compose and server files, `eval-skeleton/`, and `agent-skeleton/` with its scripts and workspace);
   - pack the staged `_site/exercises/` tree (with `serve.sh` made executable) into `_site/exercises.zip` and write its SHA-256 to `_site/exercises.zip.sha256`, then check that pair with `sha256sum -c`; the archive adds no file that is not already staged, and the tools-and-route lesson in the local-setup module teaches learners to download and check both;
   - run `node scripts/export-course.mjs --site --out _export --base-url "<base_url>/"`, copy `_export/` into `_site/` and delete it (see "Static renditions");
   - `test -f` every file that must exist and `test ! -e` for `_site/AGENTS.md`, `CLAUDE.md`, `README.md` and `tests`.
4. **Upload Pages artifact** (`path: _site`).
5. A separate **deploy** job, only on pushes to main and manual runs, with `pages: write` and `id-token: write`, runs **Deploy** with `actions/deploy-pages`.

The complete file, as implemented (keep this copy in step with `.github/workflows/pages.yml`):

    name: Verify and deploy Pages

    on:
      push:
        branches: [main]
      pull_request:
        branches: [main]
      workflow_dispatch:

    permissions:
      contents: read

    jobs:
      package:
        runs-on: ubuntu-24.04
        steps:
          - name: Check out repository
            uses: actions/checkout@d23441a48e516b6c34aea4fa41551a30e30af803 # v6
            with:
              persist-credentials: false

          - name: Set up Node
            uses: actions/setup-node@249970729cb0ef3589644e2896645e5dc5ba9c38 # v6
            with:
              node-version: "22.22.1"

          - name: Enable the repository-pinned pnpm
            run: corepack enable

          - name: Verify lockfile and curriculum
            run: |
              pnpm install --frozen-lockfile
              pnpm check

          - name: Configure Pages
            id: pages
            uses: actions/configure-pages@983d7736d9b0ae728b81ab479565c72886d7745b # v5

          - name: Stage public files only
            env:
              PAGES_BASE_URL: ${{ steps.pages.outputs.base_url }}
            run: |
              install -d _site
              install -m 0644 index.html styles.css favicon.svg manifest.webmanifest sw.js app.js lms-adapters.js _site/
              install -d _site/data
              install -m 0644 data/persona-data.js data/course-data*.js _site/data/
              install -d _site/fonts
              install -m 0644 fonts/figtree-var.woff2 fonts/geist-mono-var.woff2 fonts/Figtree-OFL.txt fonts/GeistMono-OFL.txt _site/fonts/
              install -m 0644 /dev/null _site/.nojekyll
              install -d _site/exercises/eval-skeleton
              install -m 0644 exercises/GUIDE.md exercises/serve.sh exercises/compose.yaml exercises/compose.llama-1gpu.yaml exercises/compose.llama-2gpu.yaml exercises/litellm_config.yaml exercises/ports.mjs exercises/front-door.mjs _site/exercises/
              install -m 0644 exercises/eval-skeleton/cases.json exercises/eval-skeleton/run-eval.mjs _site/exercises/eval-skeleton/
              # secret.txt holds only the fake marker FAKE-SECRET-MARKER-0000-not-a-real-credential used by the injection drill.
              install -d _site/exercises/agent-skeleton/scripts _site/exercises/agent-skeleton/workspace/notes _site/exercises/agent-skeleton/workspace/src _site/exercises/agent-skeleton/workspace/test
              install -m 0644 -t _site/exercises/agent-skeleton/ exercises/agent-skeleton/README.md exercises/agent-skeleton/agent.mjs exercises/agent-skeleton/eval-cases.json exercises/agent-skeleton/loop.mjs exercises/agent-skeleton/mcp-server.mjs exercises/agent-skeleton/mock-server.mjs exercises/agent-skeleton/policy.mjs exercises/agent-skeleton/schema.mjs exercises/agent-skeleton/secret.txt exercises/agent-skeleton/tools.mjs exercises/agent-skeleton/trace-eval.mjs
              install -m 0644 -t _site/exercises/agent-skeleton/scripts/ exercises/agent-skeleton/scripts/happy-path.json exercises/agent-skeleton/scripts/injection.json exercises/agent-skeleton/scripts/malformed-arguments.json exercises/agent-skeleton/scripts/path-escape.json exercises/agent-skeleton/scripts/repeat-call.json exercises/agent-skeleton/scripts/run-tests.json exercises/agent-skeleton/scripts/unknown-tool.json
              install -m 0644 -t _site/exercises/agent-skeleton/workspace/ exercises/agent-skeleton/workspace/README.md exercises/agent-skeleton/workspace/package.json
              install -m 0644 -t _site/exercises/agent-skeleton/workspace/notes/ exercises/agent-skeleton/workspace/notes/untrusted.md
              install -m 0644 -t _site/exercises/agent-skeleton/workspace/src/ exercises/agent-skeleton/workspace/src/average.js
              install -m 0644 -t _site/exercises/agent-skeleton/workspace/test/ exercises/agent-skeleton/workspace/test/average.test.js
              # One archive of the lab files staged above, and its SHA-256 beside it, for the download-and-check step
              # in the local-setup module's tools-and-route lesson. It holds only what is already in _site/exercises/.
              # serve.sh is made executable first so it keeps that mode after unzip.
              chmod 0755 _site/exercises/serve.sh
              (cd _site && python3 -I -m zipfile -c exercises.zip exercises && sha256sum exercises.zip > exercises.zip.sha256)
              (cd _site && sha256sum -c exercises.zip.sha256)
              test -f _site/index.html
              test -f _site/data/persona-data.js
              test -f _site/data/course-data-figures.js
              test -f _site/data/course-data-resources.js
              test -f _site/data/course-data-quiz-bank.js
              test -f _site/data/course-data-plain-companion.js
              test -f _site/data/course-data-lens-examples.js
              test -f _site/fonts/figtree-var.woff2
              test -f _site/fonts/geist-mono-var.woff2
              test -f _site/fonts/Figtree-OFL.txt
              test -f _site/fonts/GeistMono-OFL.txt
              # Static renditions for readers that do not run JavaScript (Markdown, plain HTML, llms.txt, sitemap.xml,
              # robots.txt, course.json). They are generated from the course data into a clean directory and then copied
              # in, so nothing from the repository root (AGENTS.md, README, tests) can reach the site. Sitemap and llms.txt
              # need absolute URLs, so the base URL comes from the Pages configuration, with a trailing slash.
              test -n "$PAGES_BASE_URL"
              node scripts/export-course.mjs --site --out _export --base-url "${PAGES_BASE_URL%/}/" --date "$(date -u +%F)"
              cp -R _export/. _site/
              rm -rf _export
              test -f _site/llms.txt
              test -f _site/llms-full.txt
              test -f _site/sitemap.xml
              test -f _site/robots.txt
              test -f _site/html/index.html
              test -f _site/html/mental-model/primer.html
              test -f _site/md/mental-model/primer.md
              test ! -e _site/AGENTS.md
              test ! -e _site/CLAUDE.md
              test ! -e _site/README.md
              test ! -e _site/tests

          - name: Upload Pages artifact
            uses: actions/upload-pages-artifact@7b1f4a764d45c48632c6b24a0339c27f5614fb0b # v4
            with:
              path: _site

      deploy:
        if: github.ref == 'refs/heads/main' && github.event_name != 'pull_request'
        needs: package
        runs-on: ubuntu-24.04
        concurrency:
          group: github-pages
          cancel-in-progress: false
        permissions:
          pages: write
          id-token: write
        environment:
          name: github-pages
          url: ${{ steps.deployment.outputs.page_url }}
        steps:
          - name: Deploy
            id: deployment
            uses: actions/deploy-pages@d6db90164ac5ed86f2b6aed7e0febac5b3c0c03e # v4

The explicit artifact allowlist keeps package files, tests, agent instructions, repository wrappers, and future maintainer-only files off the public website. `llms.txt` is generated, never copied from the repository.

### Static renditions for readers that do not run JavaScript

The interactive course is a single-page application, so a crawler, text tool or AI assistant that does not run scripts sees an empty shell. The staging step therefore also publishes a static tree generated from the course data by `scripts/export-course.mjs` (never committed):

- `md/<module>/<lesson>.md`, `md/<module>/index.md` and `md/<module>/quiz.md`: one Markdown file per lesson, module overview and knowledge check (questions and options only; answer keys, explanations and hints are never published);
- `html/index.html` (the contents page a reader without JavaScript starts from) and `html/<module>/<lesson>.html`, `index.html`, `quiz.html`: the same pages as plain HTML that uses `styles.css` and carries its own strict Content-Security-Policy and no script;
- `companion/` and `lens-examples/`: the plain-language companions and the lens worked examples, as separate labelled files;
- `llms.txt` (index and licence statement), `llms-full.txt` (whole course in one file, several MB), `course.json` (structured data), `sitemap.xml` and `robots.txt`.

The generator needs an absolute base URL ending in `/`, because the sitemap and `llms.txt` contain absolute links. The workflow takes it from the **Configure Pages** step output `base_url` and appends the slash; nothing hard-codes a host. To build the tree by hand: `node scripts/export-course.mjs --site --out <empty dir> --base-url https://example.org/ai-curriculum/`. The generator refuses a non-empty output directory, which is why the workflow generates into `_export` first. The static HTML pages link `../../styles.css` and `../../index.html#/module/...`, so they work only when the tree is merged into the site root, as the workflow does. They are ungated: unlike the interactive course, they do not require earlier knowledge checks to be passed.

`index.html` points to the tree with a `<noscript>` link to `html/index.html` and a `rel="alternate"` link to `llms.txt`. Its JSON-LD deliberately has no `url` or `hasPart`: schema.org wants absolute URLs and the host is a deployment parameter. The links resolve only on the published site, not under `pnpm dev`, and the SCORM and cartridge exports do not include the tree.

The export states the licence (CC BY-SA 4.0 for content, MIT for code) in `llms.txt`, `course.json` (field `licence`), the contents page and the reader note that opens every Markdown and HTML file. `robots.txt` carries only a licence comment, the allow rule and the sitemap: a Creative Commons licence cannot carry an extra ban on particular uses, so the earlier per-crawler Disallow groups and the training refusal were removed on 2026-12-14. Reuse with credit and share-alike is permitted.



## Phase 3: configure GitHub

An administrator must perform these external settings:

1. Open **Settings → Pages → Build and deployment** and select **GitHub Actions** as the source.
2. In **Settings → Environments → github-pages**, allow deployments only from main. Add a required reviewer if production approval is desired.
3. Protect main:
   - require the package/check job;
   - require pull-request review when more than one maintainer contributes;
   - block force pushes and branch deletion.
4. Set the default GITHUB_TOKEN permission to read-only.
5. Restrict actions to GitHub-owned actions or an explicit allowlist and require full SHA pinning if organization policy supports it.

No repository secret is required for standard Pages deployment. The deploy job receives only pages:write and id-token:write; all other jobs remain read-only.

## Phase 4: acceptance test

Test both:

    https://tdj-oc.github.io/ai-curriculum/
    https://tdj-oc.github.io/ai-curriculum/#/module/mental-model/lesson/primer
    https://tdj-oc.github.io/ai-curriculum/#/module/mental-model/quiz

Acceptance criteria:

- all HTML, CSS, SVG, and JavaScript requests return 200;
- no browser-console error or mixed-content warning appears;
- previous/next moves through one lesson at a time, then the quiz, then the next module;
- search opens the matching lesson, and quizzes, theme, diagrams, calculators, and command palette work;
- the exact current lesson and completion progress persist after a reload on the same origin;
- keyboard use, focus order, status announcements, and reduced motion work;
- the layout has no page-level horizontal scroll at 320 px;
- the privacy and educational disclaimers are visible and accurate.

Run one clean-browser test so existing localStorage does not hide an initialization problem.

## Phase 5: optional custom domain

Wait until the github.io URL is stable.

1. Verify domain ownership in the tdj-oc organization before changing DNS. This reduces takeover risk.
2. Enter the custom domain in the repository's Pages settings.
3. For a subdomain such as learn.example.com, point its CNAME to tdj-oc.github.io without the repository path.
4. Avoid wildcard DNS.
5. Enable **Enforce HTTPS** after GitHub provisions the certificate.
6. Re-run the acceptance test and explain that browser-local progress does not move to the new origin.

For an Actions deployment, manage the domain through repository settings rather than relying on a deployed CNAME file.

## Security and operational disclaimers

- Pages is public hosting, including when plan features allow a private source repository. Publish no secrets or private data.
- The course is educational. Generated model output and copied commands can be incomplete, destructive, or version-sensitive; users must verify commands, licenses, model provenance, runtime documentation, network exposure, and backups.
- Do not add authentication, password collection, payments, health records, or other sensitive transactions to this static Pages site.
- SCORM and Common Cartridge packages carry no Content-Security-Policy: `scripts/build-scorm.mjs` strips the meta tag from the packaged `index.html` because the LMS origin and the xAPI record store are not known when the package is built, so the policy cannot name them, and the launcher page uses an inline script. Set a policy at the LMS or web server instead. An xAPI `auth` value placed in `window.LOCAL_AI_COURSE_CONFIG.xapi` is sent as the `Authorization` header and is readable by every learner (view-source), so it must be a scoped, write-only statement key for that course, never an admin or read credential. The same applies to the quiz answer key, which ships inside every package (see `docs/CLAIMS.md`).
- Keep dependencies at zero unless justified. Continue the seven-day cooldown, lockfile review, provenance checks, and pinned action SHAs.
- GitHub Pages hosting has its own availability, request logging, and platform limits. “No analytics in the course code” must not be presented as “no server logs exist.”

## Shared origin, service worker and framing

Added 2026-12-14 after the security review.

- Project sites under one `github.io` account (`<owner>.github.io/<repository>`) share one web origin. Cache Storage and `localStorage` belong to the origin, not to the path, so another project site of the same owner can read and overwrite this course's progress record and can write into its caches. The progress record holds only done flags, answer positions, counts and timestamps (no free text, no identity), so reading it is low risk, but a sibling page could still alter it. A custom domain, or a separate account or organisation for the course, removes the sharing.
- For that reason `sw.js` deletes only caches whose names start with `ai-curriculum-` (never another site's) and looks files up only in its own cache. A sibling site that writes into the `ai-curriculum-<n>` cache could plant a file, and could do so again after a bump (the cache name is public in `sw.js`); a bump only removes what was planted. Only a dedicated origin prevents it, so a sibling with scripts on the same origin is a risk to accept knowingly.
- Bump `CACHE_NAME` in `sw.js` whenever any precached file changes. The check is manual (a test pins only its pattern); if the bump is forgotten, returning learners keep the old files, including a lesson you corrected for safety.
- Kill switch, to retire a bad deploy: publish an `sw.js` that calls `self.skipWaiting()` on `install`, on `activate` deletes every cache whose name starts with `ai-curriculum-` and calls `self.clients.claim()`, and has no `fetch` handler, so every request goes to the network. Do not unregister the worker and do not reload pages: `app.js` registers `sw.js` on every page load, so a worker that unregisters itself and reloads pages would be registered again and loop. A tab that is already open reloads itself once when the new worker takes over (`app.js` does this on every page except the quiz step, where it shows a notice instead), and the reload fetches from the network because the caches are gone. The kill-switch worker leaves offline support off until a normal `sw.js` with a new cache name is published. Browsers re-check the worker script on navigation, so returning learners pick it up. This recipe is not tested by the course (documented, not run, 2026-12-14).
- The offline copy and rollback: a plain revert can leave the cache name unchanged if the bad commit did not bump it, and clients whose cache name did not change keep the bad copy. Roll back with a new commit that restores the good content and bumps the cache name forward, never back.
- Framing: the page's Content-Security-Policy is a `<meta>` element, and browsers ignore the `frame-ancestors` directive there (it works only in a real HTTP response header; the same is true of `report-uri` and `sandbox`). GitHub Pages does not let a site set response headers, so this site cannot refuse to be framed. The risk is low (no sign-in, no payments, progress is local). A custom domain behind a service that adds headers would allow `frame-ancestors`. Do not add frame-busting script: the LMS packages depend on framing.

## Rollback

If the deployed site is broken:

1. Disable or pause the Pages source in repository settings if content is unsafe.
2. Revert the faulty commit through a normal reviewed commit, and bump `CACHE_NAME` in `sw.js` forward in the same commit (a revert alone can leave returning learners on the bad cached copy); do not rewrite main.
3. Confirm the revert passes pnpm check.
4. Let the workflow deploy the last known-good artifact.
5. Record the failure mode and add a regression test before resuming content changes.

## Official references

- GitHub Pages overview: https://docs.github.com/en/pages/getting-started-with-github-pages/what-is-github-pages
- Custom Pages workflows: https://docs.github.com/en/pages/getting-started-with-github-pages/using-custom-workflows-with-github-pages
- Secure use of GitHub Actions: https://docs.github.com/en/actions/reference/security/secure-use
- Creating and sharing Gists: https://docs.github.com/en/get-started/writing-on-github/editing-and-sharing-content-with-gists/creating-gists
- Verify a Pages custom domain: https://docs.github.com/en/pages/configuring-a-custom-domain-for-your-github-pages-site/verifying-your-custom-domain-for-github-pages
- Secure Pages with HTTPS: https://docs.github.com/en/pages/getting-started-with-github-pages/securing-your-github-pages-site-with-https

This file is the operational release plan. The test-gated workflow is present, but GitHub Pages still requires the repository setting described in Phase 3. The workflow does not create a Gist or change repository settings by itself.
