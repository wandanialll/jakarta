# Automatic deployment
- Assistant: ChatGPT · Date: 2026-12-14

## Discussed
Publish the itinerary at https://jakarta.wandanial.com/ independently of a personal computer. GitHub Pages remains available. Each origin has its own browser storage for proposals. Export proposals before switching sites.

## Changed (files)
The Droplet runs Caddy and a systemd timer. Every two minutes the timer checks the public main branch. A dedicated, unprivileged account builds changed revisions with Git, Python, PyYAML, Markdown and `scripts/build_site.py`. The service checks the rendered index, docs, contribution page, trip data and file types before switching the live directory. Keep secrets out of the repo because the site publishes raw files.

Compare [revision.txt](https://jakarta.wandanial.com/revision.txt) with main. Check `systemctl list-timers jakarta.timer` and `journalctl -u jakarta.service` if behind. Run `systemctl start jakarta.service` to retry. The build script lives at `/usr/local/bin/jakarta-build`. Caddy serves `/var/lib/jakarta/current`. The previous successful release is retained after the next publication. For a durable rollback, revert the offending change through a reviewed PR.

Verified HTTPS for the itinerary, four days of JSON data, contribution form, docs and llms.txt. A second build correctly skipped the unchanged revision. Updated decisions.md, docs/changelog.md and CONTEXT.md.

## Open questions
Should future contribution links use the new domain? The existing GitHub Pages links remain intact.
