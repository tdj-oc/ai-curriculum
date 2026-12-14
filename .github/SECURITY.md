# Security policy

## Reporting a vulnerability

Use GitHub's private vulnerability reporting: open the repository's **Security** tab and choose **Report a vulnerability**. This keeps the report private until it is fixed. There is no email address for reports.

## Scope

In scope:

- the course site (`index.html`, `app.js`, `sw.js`, `lms-adapters.js`, `styles.css`) and its offline cache;
- the lab code and configuration in `exercises/` and the scripts in `scripts/`;
- the course's own security guidance: a lesson, command or lab that would lead a learner to expose a service, leak a secret, or run something unsafe.

Out of scope: vulnerabilities in third-party software the course teaches about (report those to its maintainers), and the behaviour of model output.

## What not to include in a public issue

Do not post exploit details, working proof-of-concept code, real credentials, tokens, private endpoints, personal data or logs that contain any of these. If in doubt, report privately. A public issue is fine for a wording error that carries no risk.

The course has no accounts and collects no learner data; see the privacy page on the site.
