# Jakarta setup and release guide

14 December 2026 · [Remaining work](implementation.md) · [Repository](https://github.com/wandanialll/jakarta)

## Start a Claude or Codex session

Use an authorized GitHub connection. Work from the latest main. The repository is public. Read AGENTS.md first, then README.md, todo.md, decisions.md, recent notes and implementation.md. Check for overlapping branches, issues and pull requests. Choose one work package and one person or assistant to own the release. A chat handoff does not transfer server access, GitHub permissions or browser sessions.

**Live addresses**

| Purpose | Location |
| --- | --- |
| Installed app and member login | https://jakarta.wandanial.com/preview/ |
| Component catalogue | https://jakarta.wandanial.com/preview/components/ |
| Public itinerary | https://jakarta.wandanial.com/ |
| API readiness | https://jakarta.wandanial.com/api/health |
| Published static revision | https://jakarta.wandanial.com/revision.txt |

GitHub Pages is static. Use the Droplet domain for member features. Do not create a replacement Droplet or initialize another production owner.

## Traveller setup

1. Open the app in Safari. On iOS 16.4 or later choose Share → Add to Home Screen. Enable Open as Web App if offered. Launch from the icon.
2. A new member uses an owner-issued single-use invitation in Profile. Open the link or paste it into Invitation link or code. Enter a display name, verify and create a passkey. Existing members choose Sign in with passkey. Standalone iOS can require a separate sign-in.
3. On a laptop without a passkey choose Profile → Sign in with phone. Use the phone camera or Profile → Approve a sign-in. Match the six digits on your own screen and approve with the passkey. Codes expire after two minutes. Revoke browsers in Trusted devices.
4. Open the bell and choose Enable notifications. Allow the system prompt. Test with another member’s activity. If disabled, check OS settings and sign-in. The feed works independently.
5. Use Itinerary → Add stop, or tap a stop → Edit. Type the place, optionally search Google inside the same field, and set the time; the stop is placed by its time. It saves at once for everyone, with Undo for 10 seconds and History after that. Members who aren't editors get Suggest a stop and Suggest a change, which go to Ideas. Editors review a suggestion from the lilac bar above the day. Only the owner can change a protected stop or switch Protected on or off. The owner makes someone an editor or removes them under Profile → Members.
6. For an update, save work and tap Update now, or use Check for updates at the bottom. If the app predates the checker, first close and reopen it online. Preserve the installed app and its login. Record the revision, OS, browser, install mode and error without credentials before escalating.

## Local development

Linux reference environment uses Python 3.12 with venv, Node 24 with npm, Git and Chromium. backend/smoke.py currently uses /usr/bin/chromium and disables the Chromium sandbox for isolated automation. Use a disposable test machine with no sensitive browser profile. Adapt the executable path for other systems. Never use a real member database in tests.

~~~bash
git clone https://github.com/wandanialll/jakarta.git
cd jakarta
git fetch origin
git switch -c claude/wallet-contract origin/main
python3.12 -m venv .venv
source .venv/bin/activate
python -m pip install -r backend/requirements.txt playwright PyYAML Markdown
(cd prototype && npm ci && npm run preview:publish)
python backend/smoke.py
~~~

Pick an unused branch name for your topic. The publish command runs the parser tests, TypeScript check, trip seed and Vite build and copies files to site/preview/. Smoke tests use temporary SQLite state, synthetic accounts, virtual passkeys and mocked provider boundaries. Stop other local listeners on port 8766 before running the suite.

### Interactive local login

Run these from the same checkout and activated environment after the tests. Keep the state directory outside git. Use the same directory on subsequent starts. Running the owner command again replaces an unused invitation.

~~~bash
umask 077
export JAKARTA_STATE="$(mktemp -d)"
export JAKARTA_ORIGIN=http://localhost:8766
python backend/api.py owner
python backend/local.py
~~~

Open the printed **local** link on that machine. Use localhost consistently for WebAuthn. The local launcher serves the built preview and API together on loopback. Rebuild after edits. For fast guest-only layout iteration use npm run dev in prototype/. Vite alone does not serve the member API. Production passkeys and restricted Google keys are domain-specific. Use mocks or a separate authorized dev project. Do not relax Mana restrictions.

## Pull request checklist

- Keep application code in prototype/ and backend/. Edit the source, then regenerate site/preview/. Review superseded assets against both entry HTML files. Keep the stable manifest identity, /preview/ scope and network-first navigation (the worker answers from a kept copy only for members who turned it on, see ARCHITECTURE.md). Keep old manifest links compatible.
- Test the requested change and failure paths. Run npm run preview:publish, python -m unittest discover -s backend -p 'test_*.py' and python backend/smoke.py. Verify mobile and desktop widths, light/dark mode, update dismissal, permissions and anonymous denial. Record actual device coverage separately.
- Update docs/changelog.md, decisions.md when appropriate and notes/YYYY-MM-DD-assistant-topic.md. Run python scripts/build_context.py. For trip changes also update matching plan Markdown and data/trip.yaml. Keep private member edits out of those files.
- Inspect git status and the staged diff for credentials and personal data. The static builder copies tracked and nonignored files into public raw output. Never run it over private files. It rewrites site/index.html. Test the staged tree in a disposable checkout instead.

~~~bash
# Stage reviewed paths before running this block from the repository root.
git diff --cached --check
scratch="$(mktemp -d)"
git checkout-index -a --prefix="$scratch/"
(
  cd "$scratch"
  git init -q
  git add .
  git -c user.name=Smoke -c user.email=smoke@localhost commit -qm Smoke
  python scripts/build_site.py
)
~~~

Open an audit PR against main. Include tests, schema compatibility, backups and rollback. Follow AGENTS.md for merge authority. Codex and Claude Code merge their own checked PRs; the PR is the audit trail. Recheck main before release. The context workflow may create a later commit.

## Existing production system

Ubuntu 24.04 in Singapore, DigitalOcean Droplet named jakarta. The owner controls Cloudflare DNS. Direct SSH as root from the owner's own computer works and was used for the 15 December 2026 API release. It failed only from a cloud environment, which is why the DigitalOcean Web Console was used before; it remains a fallback. Never paste private SSH keys, VAPID material, sign-in tokens, API credentials or owner links into issues or handoffs.

| Component | Configuration |
| --- | --- |
| Static delivery | jakarta.timer checks main about every two minutes. jakarta.service builds as jakarta-build and switches /var/lib/jakarta/current. Build the frontend off-server. |
| Caddy | /etc/caddy/Caddyfile. HTTPS serves static files and proxies /api/* to 127.0.0.1:8765. Local static health on 127.0.0.1:9080. API responses are private and uncompressed. HTTP/3 was disabled during Safari investigation. |
| Member service | jakarta-api.service, restricted jakarta-api user, /opt/jakarta-api/api.py, ledger.py, initial-days.json and venv. One Uvicorn process. SQLite WAL in /var/lib/jakarta-api/members.sqlite. Live schema 8 (shared checklist) since 26 December 2026. |
| Private configuration | /var/lib/jakarta-api/push.pem is a stable P-256 signing key. maps-browser-key in the same directory is the website-restricted browser key shared temporarily with Mana. Both are private files outside the release. Never include key values in git. |
| Backups | jakarta-backup.timer runs daily. Seven AES-GCM snapshots under /var/lib/jakarta-api/backups/. The root-only 32-byte key is /etc/jakarta-private/snapshot. The key and snapshots are on this same machine. The owner declined an off-host copy (15 December 2026). |

### Release procedure for the authorized operator

**A merge publishes static files only.** Never give the unprivileged static timer access to private state or automatic backend installation privileges. For API changes, coordinate one operator and an approved maintenance window. Test migrations against synthetic state first.

1. Record the live main revision, installed API checksum, schema and service health. Check the prior compatible code, memory and disk. Create an encrypted backup and copy it to a separate private timestamped file because another run the same day replaces the daily snapshot. Preserve the old API, dependencies and configuration. Verify that the key and restore path work.
2. Stage the reviewed commit by full SHA. Verify file checksums against the tested tree. Install required dependencies in an isolated venv, run pip check and stage backend source and seed together. Do not reseed existing days. Never run unreviewed repository code as root.
3. For a backwards-compatible release, deploy the API before the frontend. Restart jakarta-api. Startup runs migrations. Verify health, SQLite integrity and previous sessions. Take a post-migration snapshot. If an old UI can lose new fields, gate writes or stage a compatible transition first.
4. Merge the tested PR under the applicable rules. Wait for the timer or start jakarta.service. Check revision.txt against main, both preview paths, hashed files, worker, manifest and icons. Confirm unauthenticated member endpoints still return 401. Check the release on a signed-in test device with owner approval.

Read-only checks on the host or over HTTPS as applicable

~~~bash
systemctl is-active caddy jakarta-api jakarta.timer jakarta-backup.timer
systemctl list-timers jakarta.timer jakarta-backup.timer --no-pager
sha256sum /opt/jakarta-api/api.py
curl -fsS https://jakarta.wandanial.com/api/health
curl -fsS https://jakarta.wandanial.com/revision.txt
curl -fsSI https://jakarta.wandanial.com/preview/sw.js
curl -fsSI https://jakarta.wandanial.com/preview/manifest.json
curl -sS -o /dev/null -w '%{http_code}\n' https://jakarta.wandanial.com/api/activity
~~~

### Recovery

For UI-only rollback revert source and generated bundle together via PR. For API rollback stop writes and preserve the current database with its WAL and SHM files. Follow the exact schema notes in ARCHITECTURE.md. Do not point an older binary at a newer schema or overwrite live state to test a restore.

To inspect an authorized snapshot on the Droplet, set SNAPSHOT to an existing encrypted file. Run in a root-only shell. Keep the restored plaintext isolated and dispose of it securely after review.

~~~bash
cd /opt/jakarta-api
umask 077
restore_dir="$(mktemp -d /root/jakarta-restore.XXXXXXXX)"
CREDENTIALS_DIRECTORY=/etc/jakarta-private venv/bin/python backup.py restore "${SNAPSHOT:?choose an encrypted snapshot}" "$restore_dir/check.sqlite"
venv/bin/python - "$restore_dir/check.sqlite" <<'PY'
import sqlite3, sys
c = sqlite3.connect(sys.argv[1])
assert c.execute("pragma integrity_check").fetchall() == [("ok",)]
assert not c.execute("pragma foreign_key_check").fetchall()
print("Schema", c.execute("pragma user_version").fetchone()[0])
PY
~~~

A production restore needs an explicit data-loss decision. Stop the API, preserve the old state, invalidate sessions, challenges, pairs, invitations and subscriptions on the restored copy, then install the verified database with service-only ownership and permissions in a clean directory. Preserve the separate configuration files and backup history. Restart a compatible API and verify login and member privacy. Never run the owner initializer to recover an existing account.
