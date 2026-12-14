# Setup and implementation handoff

## Discussed
Share development between Claude and Codex during usage resets. Keep a single release operator.

## Changed
implementation.md and SETUP.md capture release state, outstanding work and acceptance tests. CLAUDE.md points to both. backend/local.py serves the built preview and local API together. prototype/ and site/preview/ use a JSON manifest URL for MIME compatibility and retain the previous path. Updated docs/changelog.md and CONTEXT.md.

## Open questions
Physical iPhone notification and upgrade tests, shared Maps quota and off-host backups are still open. Next proposed feature is the wallet contract and settlement tests.
