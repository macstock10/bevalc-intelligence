# bevalcintel.com

This repo is generated. Do not edit it here.

The site is built on the Mac mini from `~/Documents/local-browser/preshelf`
(colas.db -> export.py -> shape.py -> build.py) and pushed here by
`preshelf/publish.py`, which runs after the daily 6:30 AM Preshelf pipeline.
Cloudflare Pages deploys `web/` (and `functions/` for the signup form) on every push.

Signups: Cloudflare KV namespace bound as `LEADS`.
