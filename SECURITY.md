# Security

## Reporting a vulnerability

Report it privately to the repository owner, [@SamyShaawat](https://github.com/SamyShaawat), through a private channel. Do not open an issue, a pull request or a discussion about it. Say what is affected, how to reproduce it with synthetic data, and what you think the impact is.

## What never goes into the repository or an issue

- Patient data in any form, including DICOM files, names, identifiers and dates.
- Institute hostnames, network addresses and other details of its systems.
- Credentials, keys and tokens.
- Screenshots of real studies.

This applies to commits, commit messages, branch names, issues, pull requests, comments, attachments and CI logs.

## If it happens

1. Tell the repository owner privately, at once. Do not repeat the data in the report.
2. Do not push further. Deleting the file in a new commit does not remove it from the history.
3. The owner removes it from the history and from GitHub, including cached views and pull request references (GitHub Support may be needed).
4. Change any exposed credential immediately.
5. For patient or institute data, the owner informs the institute so that its own rules can be followed.
