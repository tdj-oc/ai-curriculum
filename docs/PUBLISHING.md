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
- There are no server APIs, pathname routes, remote fonts, analytics scripts, service workers, or runtime package dependencies. The fonts are local files in `fonts/` (with their licence) and must be staged with the rest of the site.
- The deployable files are small and can be allowlisted rather than publishing the whole repository.

## Phase 0: pre-publication decisions

Before enabling Pages:

1. Choose and add an explicit content and code license. Public visibility does not itself grant reuse rights.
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

Use immutable full commit SHAs for every action. The following is the implemented workflow shape. Its action tag revisions were re-checked against the official repositories on 2026-08-31; re-check them during future updates.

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

          - name: Stage public files only
            run: |
              install -d _site
              install -m 0644 index.html styles.css favicon.svg manifest.webmanifest sw.js app.js lms-adapters.js persona-data.js course-data*.js _site/
              install -d _site/fonts
              install -m 0644 fonts/figtree-var.woff2 fonts/geist-mono-var.woff2 fonts/Figtree-OFL.txt fonts/GeistMono-OFL.txt _site/fonts/
              install -m 0644 /dev/null _site/.nojekyll
              install -d _site/exercises/eval-skeleton
              install -m 0644 exercises/GUIDE.md exercises/serve.sh exercises/compose.yaml exercises/compose.llama-1gpu.yaml exercises/compose.llama-2gpu.yaml exercises/litellm_config.yaml exercises/ports.mjs _site/exercises/
              install -m 0644 exercises/eval-skeleton/cases.json exercises/eval-skeleton/run-eval.mjs _site/exercises/eval-skeleton/
              test -f _site/index.html
              test -f _site/persona-data.js
              test -f _site/course-data-resources.js
              test -f _site/course-data-quiz-bank.js
              test -f _site/course-data-plain-companion.js
              test -f _site/course-data-lens-examples.js
              test -f _site/fonts/figtree-var.woff2
              test -f _site/fonts/geist-mono-var.woff2
              test -f _site/fonts/Figtree-OFL.txt
              test -f _site/fonts/GeistMono-OFL.txt

          - name: Configure Pages
            uses: actions/configure-pages@983d7736d9b0ae728b81ab479565c72886d7745b # v5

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

The explicit artifact allowlist keeps package files, tests, agent instructions, repository wrappers, and future maintainer-only files off the public website.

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
- Keep dependencies at zero unless justified. Continue the seven-day cooldown, lockfile review, provenance checks, and pinned action SHAs.
- GitHub Pages hosting has its own availability, request logging, and platform limits. “No analytics in the course code” must not be presented as “no server logs exist.”

## Rollback

If the deployed site is broken:

1. Disable or pause the Pages source in repository settings if content is unsafe.
2. Revert the faulty commit through a normal reviewed commit; do not rewrite main.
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
