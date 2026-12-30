---
name: public-repo-scan
description: Review staged changes and every outgoing commit for secrets and private data before publishing to a public or unknown-visibility Git repository, including direct GitHub file uploads.
---

1. Verify the intended owner, repository, visibility, branch and exact paths. Treat unknown visibility as public. Stage only intended files. For API uploads, prepare the same paths and bytes in a local Git index first.
2. From the repository root run `python3 <skill-directory>/scripts/scan.py --staged` before committing. Before pushing, fetch the current destination head and run `python3 <skill-directory>/scripts/scan.py BASE..TIP` with immutable commit IDs. For a first publication pass TIP alone to include all reachable history. Check every outgoing branch and tag. Stop if the base is unavailable or the history incomplete.
3. Inspect the outgoing file list, text diff, commit messages, author metadata, URLs, workflow permissions and binary provenance. Look for private identifiers, logs, embedded metadata, credentials and accidental artifacts beyond the pattern checks. Avoid echoing sensitive content in reports. Run a local dedicated secrets scanner as well when available.
4. Block publication on findings, unreadable content or unresolved uncertainty. Report path, rule and revision without the value. Remove sensitive material from every affected outgoing commit and rescan. Obtain authorization before rewriting shared history. Verify the scanned commit or exact upload bytes again if anything changed. Publish only the reviewed scope.

