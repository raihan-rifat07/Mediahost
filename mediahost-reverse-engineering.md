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

---

# v3.0.0 — keyed hosts back, FastPic full features, 3 more keyless hosts (2026-11-30)

User asked: add the remaining key-based sites too, add all fastpic.org features, and add more sites of this type. Fast.

## What changed

- **Hosts 16 → 37: 19 keyless + 18 keyed.** The 18 keyed hosts from v1.1.0 are back, using the v1 protocols verbatim (env var or browser key; a host stays dormant until its key is set, and an upload without one fails with a clear `400 please set <ENV>` instead of a confusing upstream 401). The UI already had per-host key fields + `X-Host-Keys`, so no UI change was needed.
- **FastPic full features.** The site's own form fields are now replayed through `?api=1` and exposed as an `options` object on `/api/upload` (form field or JSON): thumbnail caption (`thumb`: size/text/filename/no), `thumb_text`, `thumb_size` (50–400), `thumb_vertical`, `resize` (150/320/500/640/800), `rotate` (0/90/180/270), `jpeg_quality`, `optimization`, `poster` (lifts the 512 KB / 1.164 MP hotlink limit). The response now carries the site's own links — `links.thumb` (real FastPic thumbnail), `links.view`, `links.session` — and Markdown/HTML/UBB formats use the real thumbnail. A browser UA is sent (the site answers bare/default UAs with "uploading are not allowed"). Full fastpic.org protocol (uploadmulti session flow, from-URL, my.php, delete) is documented in the sibling project FastPicAPI (`FastPicAPI-1.0.0.zip` / `fastpic-reverse-engineering.md`); MediaHost uses the lighter `api=1` flow because it returns all links in one XML response. No account/album features — the v2 UI (`/ui/new`) 302s guests.
- **3 new keyless hosts, all live-verified:** x0.at (`POST /`, field `file` → plain-text URL), Uguu (`POST /upload.php`, `files[]` → JSON, 128 MiB max, files expire after 3 hours), Pomf2 (`POST /upload.php`, `files[]` → JSON, same pomf family as pomf.lain.la).
- **Task cap 50 → 100** (file × host tasks), so `host=all` still works with 37 hosts.

## Live probe 2026-11-30 (v3)

| Host | Result |
|---|---|
| x0.at | OK — `https://x0.at/WfCS.png` (GET 200). Third upload from this VM then got `403 "Your IP is banned from uploading"` — aggressive abuse protection on the shared VM egress IP; works, but rate-sensitive. Expect it fine on Render. |
| uguu | OK — `https://d.uguu.se/swfQuAYhoHUm.png` (GET 200; API returns `d.` or `n.` subdomains) |
| pomf2 | OK — `https://pomf2.lain.la/f/904vhqgl.png` (GET 200) |
| fastpic + options | OK — 1000×800 PNG via the API with `{"resize":"500","rotate":"90"}` → downloaded image is **400×500** (resize then rotate, exactly as the site does). Direct curl check: resize alone 1000×800 → 500×400; rotate alone → 800×1000 |
| fastpic plain | OK — direct + `links.thumb/view/session`, all GET 200 |
| pixeldrain (no key) | `400 please set PIXELDRAIN_KEY`, no network call made |
| `host=all` (1 file) | **16/19 keyless OK**; fails: kappa 504 timeout, litterbox 502 `UND_ERR_SOCKET` (both VM-blocked, as in v2), x0.at 403 IP-ban (see above); all 18 keyed fail honestly as per-host `400 please set …` |

Keyed hosts could **not** be live-verified — every one needs a real key. They ship per the v1 protocol + each host's documented API. ZPic's endpoint moved from `zpic.biz` to `zpic.org` with the site; that new endpoint is untested even in principle.

Not added (probed, rejected): telegra.ph (`400 "Unknown error"`), filebin.net (upload works, 201, but downloads 302 to an interstitial page — no direct bytes), oshi.at / comfy.moe / doko.moe / mixtape.moe / kek.gg (connection timeout from this VM), nya.is (301 → blarapril.is, not probed under the new name), imgpile.com (Next.js, no mappable upload API), send.vis.ee (`400` without a session flow), 0x0.st (uploads disabled), transfer.sh (dead), file.io (API retired).

## Verification

- `npm test` **77/77 pass** (was 65/65): new registry test (37 hosts), fastpic links + options + sanitization + error text, keyed-host fail-fast (no network call) + credential shapes (pixeldrain/gyazo/cloudinary/tixte/imghippo/imagekit), new-host request shapes, API tests for `/api/hosts` (37), keyed 400, fastpic options through the handler, bad-options 400.
- Live server (port 3123): `/api/hosts` 37 hosts (19 keyless / 18 keyed), fastpic options 9; all URLs above GET 200.
- UI unchanged (same built assets `app.8c6ad8c0e0.js` / `app.3fb059500e.css`); README + `.env.example` rewritten for v3; Docker build unverified.

## Known limits (v3)

- Keyed hosts are unverified without keys — set a key and use PicBed → Save & test upload to verify a real account.
- x0.at may rate-limit/ban a shared egress IP after repeated uploads; Render's IP should be fine.
- Short-lived hosts expire (uguu 3h, tmpfiles/litterbox 1h, temp.sh 3d, uploadcare demo 24h) — mirror with `host=all`.

---

# v3.0.1 — logo fix (2026-11-30)

User: the site still showed the old blue "P" logo even though he had put his own logo in `favicon.png`.

Root cause: the header/PWA/OG logo never came from `favicon.png`. It came from `src/web/logo-source.png` (the old blue "P"), which `npm run images` turns into `public/assets/logo.png` (header, About page), the `public/icons/*` favicons + PWA icons, and `public/og.png`. `public/favicon.png` itself was never referenced by any page — the template links only `/icons/favicon-16.png` and `/icons/favicon-32.png`.

Fix: copied the user's `favicon.png` (48×48, black hexagon "m") over `src/web/logo-source.png` and re-ran `npm run images`, so the same logo is now the header logo, the browser favicon, the PWA icons and the OG image. Also fixed the image script while at it: it hardcoded "PicHost" / "30 hosts" in the manifest and OG image — now "MediaHost" / "37 hosts".

Verified: live server serves the new `assets/logo.png` (byte-identical to the generated file), Playwright desktop screenshot shows the black hexagon logo in the header, 0 page errors. One caveat: the user's favicon is only 48×48, so the 160×160 header logo and 512×512 PWA icon are upscaled and a bit soft. A bigger version of the same logo (e.g. 512×512 transparent PNG) would make them sharp — just replace `src/web/logo-source.png` and run `npm run images`.

---

# v3.0.2 — logo bigger, background removed (2026-11-30)

User: the logo was still too small, remove the background, fix heights everywhere.

Root cause of "too small": the user's favicon is 48×48, but the actual logo inside it is only **21×22 px** — 20% of the canvas, the rest white margin. So even at 160 px the hexagon rendered at ~70 px.

Fix:
- Rebuilt `src/web/logo-source.png` from `favicon.png`: soft white→transparent alpha (opaque ≤200, transparent ≥250, smooth ramp), trimmed to the content bbox, upscaled to 512×512 with LANCZOS. Corners are now alpha 0 — no white square anywhere.
- Display sizes raised everywhere: desktop title bar 18→24 px, mobile top bar 30→36 px, access-token gate 48→64 px, About page 72→96 px (mobile 56→72 px), OG image logo 92→110 px. Re-ran `npm run images` (favicons, PWA icons, OG) + `npm run build`.
- Removed `rounded-full` from the gate + About logos — the hexagon is not round, the circle crop was cutting its corners.

Verified: `npm test` 77/77, live server + Playwright desktop (title bar + About 96 px) and mobile (36 px top bar), 0 page errors. The logo is still soft at large sizes because the source content is only 21×22 px — a bigger original (512×512 transparent PNG) is the only way to make it truly sharp.
