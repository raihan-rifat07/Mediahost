# MediaHost v2.0.0 — reverse engineering report

Date: 2026-11-30. Original: MediaHost v1.1.0 (Node.js, zero runtime deps, PicList-style UI, imgup upload engine). Task: keep the UI identical, fully reverse-engineer every host, make **no API key necessary for any site**, add every other host of this type that can work keyless, and make it feature rich.

## What v1.1.0 was

- 30 hosts in `src/core/providers.js`: 8 anonymous (beeimg, catbox, fastpic, gofile, imgbox, kappa, pixhost, sxcu), 1 optional-key (imgur, public client id fallback), 21 key-required.
- `POST /api/upload` (multipart / raw body / JSON, remote URLs, thumbnails via sharp), `GET /api/hosts`, `GET /api/config`, `GET /api/health`. UI precompiled in `public/` from `src/web/` (`npm run build`).
- Keys could come from server env or the browser (`X-Host-Keys`).

## Live probe results (2026-11-30, this VM, real uploads of a 200×200 PNG)

### Keyed hosts that became keyless (web-flow reverse engineering)

| Host | Anonymous path found | Proof |
|---|---|---|
| freeimage.host | Chevereto web flow: `GET /` → guest `auth_token` (32 hex) + session cookie → `POST /json` multipart (`action=upload`, `source`=file, `type=file`, `nsfw=0`) | `https://iili.io/oCnf8L7.png` |
| imgbb.com | Same Chevereto web flow | `https://i.ibb.co/LXYDhnZy/real.png` |
| uploadcare | Official public demo key `demopublickey` (from Uploadcare docs) with `STORE=0` | `{"file": "<uuid>"}` → CDN URL, byte-identical on GET |
| thumbsnap | **No.** Web upload answers `[Upload error - No key request]` | dropped |
| pixvid.org | **No.** Guest token + session cookie still `401 Request denied` | dropped |
| postimages.org | **No.** `/json` answers `403 Automated uploads are not allowed via the website` | dropped |
| imageban.ru | **No.** `POST /up` with CSRF token returns empty `200`, no link | dropped |
| zpic.biz → zpic.org | **No.** Site moved; guest token flow fails with `500` | dropped |
| lensdump.com | **No.** Chevereto v4 JS uploader, no mappable anonymous endpoint from here | dropped |
| pixeldrain.com | **No.** `POST /api/file` without key → `401 authentication_required` | dropped |
| gyazo / imagekit / tixte / filepost / imghippo | **No.** API `401` without key; no guest web upload (imghippo `/upload` is 404) | dropped |
| imgchest.com | **No.** API redirects to `/login` without a key | dropped |
| redacted.sh | **No.** Invite-only tracker host, key-only by design | dropped |
| cloudinary.com | **No.** No public unsigned upload preset on the demo cloud (`ml_default`, `sample` both `400 Upload preset not found`) | dropped |

Notes: the first Chevereto `/json` attempt failed with `401` because the token was taken from a different session than the cookie jar — token and cookies must come from the same home-page fetch. That is exactly how `chevereto()` in `src/core/providers.js` is implemented.

### New keyless hosts added (all verified with a real upload)

| Host | Flow | Proof |
|---|---|---|
| tmpfiles.org | `POST /api/v1/upload`, field `file` | `https://tmpfiles.org/wuABYgGsFqR6/test-image.png` (1 h retention) |
| temp.sh | `POST /upload`, field `file` | `https://temp.sh/riJIH/t.png` (3 days) |
| litterbox.catbox.moe | `POST /resources/internals/api.php`, `reqtype=fileupload`, `time=1h`, `fileNameLength=16`, `fileToUpload` | `https://litter.catbox.moe/pkzqp0vax1dovpmw.png` (1 h) |
| pomf.lain.la | `POST /upload.php`, field `files[]` | `https://pomf2.lain.la/f/esiony5l.png` (identical files dedupe to the same URL) |
| filebin.net | Rejected: file URL returns an HTML interstitial, not the file bytes | not shipped |

### Probed and not shipped (blocked / down / disabled from this network)

telegra.ph (`400 Unknown error` from this VM), uguu.se (500), 0x0.st (uploads disabled site-wide), transfer.sh (dead), envs.sh (odd 302 to a mirror, empty reply), bashupload.com (unreachable), siasky.net (redirects to home), cubeupload.com (403), buzzheavier.com (403), fileditch.com (dead page), vgy.me (403 bot block). None of these were faked in — they are listed here so they can be re-probed from Render.

## What changed in v2.0.0

- **16 hosts, all `auth: 'none'`, `keys: []`.** 18 keyed hosts removed (see table above). New: freeimage, imgbb (web flows), uploadcare (demo key), litterbox, pomf, tempsh, tmpfiles.
- **Multi-host upload.** `host` now accepts one id, a comma list (`host=catbox,beeimg`), or `all` (all 16). Response gains a `hosts` array; each file × host is one task (cap 50 tasks/request). `GET /api/hosts` now also reports `retention` where known (tmpfiles 1 h, litterbox 1 h, temp.sh 3 days, uploadcare 24 h).
- **Bug fixed (real one): Uploadcare.** v1 read `out.file`, but Uploadcare's response key matches the field the file was sent under — the code sends field `filename`, so the key is `filename`. Live upload returned an empty URL until this was fixed (`out?.filename`). Caught by the live server test, not by mocks.
- **UI unchanged** except one string: About page "List the 30 upload targets" → "List all upload targets" (rebuilt with `npm run build`, new asset hash `app.8c6ad8c0e0.js`). Host list, counts and the "works without any credentials" notice all come from `/api/hosts`, so they update automatically.
- **Docs/config:** README rewritten for 16 hosts (new host table with retention, "how the keyless hosts work", removed-hosts table with reasons, multi-host API docs); `.env.example` has no host keys left; `NOTICE.md` "thirty" → "sixteen"; version bumped to 2.0.0 (`package.json`, `src/core/config.js`); 415 message no longer names Pixeldrain.
- **Tests:** 65/65 pass (`npm test`). Providers tests rewritten for the 16 hosts incl. the 2-step Chevereto flow (home token + cookie → `/json`); api tests cover the imgbb web flow, comma-list mirroring, and dropped hosts returning `400 unknown host`; media tests updated for the new `any`-file hosts.

## Verification (live server, 2026-11-30)

Started the real server (`node server.js`, port 3123) and uploaded a real 200×200 PNG to every host through `/api/upload`:

| Host | Result |
|---|---|
| beeimg | OK — `https://beeimg.com/images/e75410824721.png` |
| fastpic | OK — `https://i129.fastpic.org/big/2026/1130/ee/b74639bf6fa4ad1bc425b7e3148706ee.png` (URL itself GET 200) |
| gofile | OK — `https://gofile.io/d/PCXmBIcw` |
| imgbox | OK — `https://images4.imgbox.com/7a/15/nKVu5aI6_o.png` |
| pixhost | OK — `https://img3.pixhost.to/images/7574/818101182_image.png` |
| sxcu | OK — `https://sxcu.net/7X0LmggW7.png` |
| imgur | OK — `https://i.imgur.com/TKo3BuQ.png` (GET 200, 591 B — Imgur re-encodes) |
| freeimage | OK — `https://iili.io/oCnriSj.png` (GET 200, 683 B byte-identical) |
| imgbb | OK — `https://i.ibb.co/JwnkLTh7/img.png` (GET 200, 683 B byte-identical) |
| uploadcare | OK — `https://ucarecdn.com/84a80b86-3d27-4155-9966-d919936cf5f9/img.png` (GET 200, 683 B byte-identical) |
| pomf | OK — `https://pomf2.lain.la/f/esiony5l.png` |
| tempsh | OK — `https://temp.sh/kPRWj/img.png` |
| tmpfiles | OK — `https://tmpfiles.org/wqATYVBYYDju/img.png` |
| catbox | FAIL from this VM — `ECONNRESET` / `UND_ERR_SOCKET` (curl via proxy: `200`; works on Render) |
| litterbox | FAIL from this VM — same catbox infra, `UND_ERR_SOCKET` (curl via proxy verified the flow + URL) |
| kappa | FAIL from this VM — `kappa.lol timed out`; curl also gets `000` (site down or blocking this VM) |

`host=all`: 13/16 OK, same 3 VM-blocked failures, each reported honestly as a per-host `502` while the rest succeed. `host=catbox,beeimg` returns both results with `hosts: ["catbox","beeimg"]`. `host=gyazo` → `400 unknown host "gyazo"`.

## Known limits

- The 3 VM-blocked hosts above are network limits of this VM (Node's fetch goes direct; the VM egress proxy blocks direct connections to some hosts). They are not code bugs — retry on Render.
- Uploadcare demo files are unstored and kept ~24 h; tmpfiles/litterbox links expire after 1 h, temp.sh after 3 days. Mirror important files with `host=all`.
- Chevereto guest tokens are per-session; if freeimage/imgbb ever rotate their web flow, the upload fails with a clear `502` (`auth token not found` / upstream message), never a fake link.
- Docker build unverified.

## Deploy

```bash
npm install
npm start   # http://localhost:3000, start command: node server.js
```

Render: Blueprint via `render.yaml` (generated `ACCESS_TOKEN`, `DEFAULT_HOST=catbox`). No host keys to configure. Vercel/Railway/Docker as in the README.
