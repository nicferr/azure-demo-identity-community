# Contributing

Feedback, bug reports, and pull requests are welcome.

## Report an issue

Please include the extension version, browser/version, portal name, masking mode, and steps to reproduce the issue. If a specific identifier is missed, describe how it is displayed. A small sanitized HTML fragment can be useful.

Do not publish real account names, email addresses, tenant or subscription IDs, tokens, credentials, or screenshots that contain sensitive information. Replace these with invented values.

## Submit changes

1. Fork the repository and create a feature branch.
2. Make changes in the `azure-demo-identity/` folder.
3. Keep the extension self-contained and use English for interface text, comments, and documentation.
4. Run `npm test` from the repository root using Node.js 18 or later.
5. If possible, test the extension in Edge and Chrome on an appropriate test tenant.
6. Describe the behavior, limitations, and tests in your pull request.

Preserve the project's local-only design. Avoid broadening site permissions or modifying actual input values, navigation destinations, or administrative operations without a clear, documented justification.
