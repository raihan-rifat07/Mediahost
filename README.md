<!-- ==================== HEADER ==================== -->

<p align="center">
  <img src="public/favicon.png" alt="MediaHost Logo" width="110">
</p>

<h1 align="center">MediaHost</h1>

<p align="center">
  <strong>Your own upload gateway for images, GIFs, videos and files</strong>
</p>

<p align="center">
  37 hosts — 19 with zero API keys, 18 more with your own key — one fast interface, one simple API.
  <br>
  Built with Node.js, vanilla JavaScript, and Tailwind CSS. No database, no runtime dependencies.
</p>

<p align="center">
  <a href="https://github.com/raihan-rifat07/Mediahost">
    <img src="https://img.shields.io/badge/GitHub-Repository-181717?style=for-the-badge&logo=github" alt="GitHub">
  </a>
</p>

<p align="center">
  <img src="https://img.shields.io/github/stars/raihan-rifat07/Mediahost?style=for-the-badge&logo=github&label=Stars" alt="Stars">
  <img src="https://img.shields.io/github/forks/raihan-rifat07/Mediahost?style=for-the-badge&logo=github&label=Forks" alt="Forks">
  <img src="https://img.shields.io/github/issues/raihan-rifat07/Mediahost?style=for-the-badge&label=Issues" alt="Issues">
  <img src="https://img.shields.io/github/last-commit/raihan-rifat07/Mediahost?style=for-the-badge&label=Last Commit" alt="Last Commit">
</p>

<p align="center">
  <img src="https://img.shields.io/badge/node-%E2%89%A5%2020-3c873a?style=flat-square&logo=node.js&logoColor=white" alt="Node">
  <img src="https://img.shields.io/badge/runtime%20dependencies-0-007aff?style=flat-square" alt="Runtime dependencies">
  <img src="https://img.shields.io/badge/upload%20targets-37-6366f1?style=flat-square" alt="Hosts">
  <img src="https://img.shields.io/badge/file%20types-images%20%C2%B7%20GIF%20%C2%B7%20video%20%C2%B7%20audio%20%C2%B7%20any-f97316?style=flat-square" alt="File types">
  <img src="https://img.shields.io/badge/tests-77%20passing-22c55e?style=flat-square" alt="Tests">
  <img src="https://img.shields.io/badge/deploy-Render%20%7C%20Vercel%20%7C%20Railway%20%7C%20Docker-0ea5e9?style=flat-square" alt="Deploy">
  <img src="https://img.shields.io/badge/license-AGPL--3.0-lightgrey?style=flat-square" alt="License">
</p>

<p align="center">
  <a href="#overview">Overview</a> ·
  <a href="#screenshots">Screenshots</a> ·
  <a href="#features">Features</a> ·
  <a href="#architecture">Architecture</a> ·
  <a href="#api-reference">API Reference</a> ·
  <a href="#quick-start">Quick Start</a> ·
  <a href="#deployment">Deployment</a>
</p>

> **Live demo:** none linked — the Render service (`pichost.onrender.com`) returns 404 as of 2026-12-05, so no Live Demo button is included rather than linking a dead URL. Deploy it yourself with the [Render blueprint](#deployment) and the health check will tell you it is up.

---

## Screenshots

<p align="center"><img src="docs/screenshots/upload-results.png" alt="MediaHost on desktop" width="100%" /></p>

### Desktop

<table>
  <tr>
    <td width="50%"><img src="docs/screenshots/gallery-grid.png" alt="Gallery grid with video, GIF and file tiles" /><br /><sub><b>Gallery</b> – images, GIFs, video and file tiles</sub></td>
    <td width="50%"><img src="docs/screenshots/gallery-preview.png" alt="Preview" /><br /><sub><b>Preview</b> – full-size preview with Markdown, HTML, URL and UBB links ready to copy</sub></td>
  </tr>
  <tr>
    <td width="50%"><img src="docs/screenshots/gallery-filters.png" alt="File type filters" /><br /><sub><b>Filters</b> – by host, file type and date</sub></td>
    <td width="50%"><img src="docs/screenshots/gallery-table.png" alt="Gallery table" /><br /><sub><b>Table view</b> with compact and comfortable density</sub></td>
  </tr>
  <tr>
    <td width="50%"><img src="docs/screenshots/picbed-switcher.png" alt="PicBed switcher" /><br /><sub><b>PicBed switcher</b> with capability badges</sub></td>
    <td width="50%"><img src="docs/screenshots/picbeds.png" alt="PicBed list" /><br /><sub><b>PicBed</b> – what each host accepts</sub></td>
  </tr>
  <tr>
    <td width="50%"><img src="docs/screenshots/picbed-config.png" alt="Host configuration" /><br /><sub><b>Host configuration</b> with test upload</sub></td>
    <td width="50%"><img src="docs/screenshots/settings.png" alt="Settings" /><br /><sub><b>Settings</b> – formats, concurrency, thumbnails</sub></td>
  </tr>
  <tr>
    <td width="50%"><img src="docs/screenshots/upload-dark.png" alt="Dark upload page" /><br /><sub><b>Dark theme</b></sub></td>
    <td width="50%"><img src="docs/screenshots/gallery-dark.png" alt="Dark gallery" /><br /><sub><b>Dark gallery</b></sub></td>
  </tr>
</table>

### Mobile – floating action bar

<p align="center"><img src="docs/screenshots/mobile-light.png" alt="Mobile layout with floating navigation bar" width="100%" /></p>
<p align="center"><img src="docs/screenshots/mobile-more.png" alt="Mobile gallery in dark mode" width="100%" /></p>

### Upload UI & background effects

<table>
  <tr>
    <td width="50%"><img src="docs/screenshots/upload-1440.png" alt="Upload page with cloud dropzone" /><br /><sub><b>Upload</b> – cloud dropzone with drag &amp; drop, live per-file progress and a results list</sub></td>
    <td width="50%"><img src="docs/screenshots/effects-sakura-1440.png" alt="Sakura petals falling over the upload page" /><br /><sub><b>Background effects</b> – falling sakura petals over the whole app (Settings → Background effects)</sub></td>
  </tr>
</table>

<p align="center"><img src="docs/screenshots/effects-1440.png" alt="Background effects settings" width="100%" /><br /><sub><b>Effects settings</b> – Off, sakura petals or snowfall, with a density slider (20–100)</sub></p>

> Host logos are fetched from each site at runtime, so they appear as soon as the page can reach the internet. The screenshots above were captured offline and therefore show the lettered fallbacks. Remote thumbnails and previews need the browser to reach the host: in this capture environment the image bytes could not load, so gallery tiles show their placeholder icon and the preview shows its link fields instead of the image.

## Overview

MediaHost merges two excellent open source projects into a deployable web service:

- the **upload engine of [imgup](https://github.com/DeadNews/imgup)** (16 hosts, link formats, captioned thumbnails, parallel uploads), rewritten in dependency-free Node.js and extended to every file type, and
- the **interface of [PicList](https://github.com/Kuingsmile/PicList)** (sidebar layout, upload card, gallery, PicBed switcher, themes), rebuilt as a fast English-only web app with a dedicated mobile layout.

The Electron desktop shell and the Rust command line of the originals are intentionally gone. What remains is a lean server and a precompiled web interface that you can host anywhere in minutes.

### Project Highlights

| Component | Technology |
|---|---|
| Backend | Node.js 20+ (no runtime dependencies) |
| Frontend | Vanilla JavaScript, Tailwind CSS 4 |
| Upload targets | 37 hosts (19 keyless, 18 keyed) |
| File types | Images, GIFs, video, audio, documents, archives |
| Gallery | Browser-local (localStorage / IndexedDB) |
| Access control | Optional `ACCESS_TOKEN`, per-IP rate limiting |
| Tests | 77 automated tests (`node --test`) |
| Deployment | Render, Vercel, Railway, Docker, any VPS |

## Features

| | |
|---|---|
| **Every file type** | Images (PNG, JPEG, GIF, WebP, AVIF, HEIC, SVG…), video (MP4, WebM, MOV, MKV…), audio, documents and archives. Types are detected from the file bytes, not only the extension. |
| **37 upload targets** | Catbox, Imgur, ImgBB, Gofile, Tmpfiles, temp.sh, Litterbox, Pomf, FastPic, x0.at, Uguu and 26 more. 19 work with no key at all; 18 more work with your own API key. Each host declares what it accepts and MediaHost blocks mismatches with a clear message. |
| **Mirror to every host** | `host=all` uploads one file to all 37 hosts at once, or pass a comma list (`host=catbox,beeimg`) for a few. Every result comes back with its own link. |
| **Real host logos** | Every host shows its own logo, loaded from a bundled copy, then from the site's favicon, then from a lettered fallback. |
| **Two layouts, one design** | A collapsible **side menu** on desktop and a **floating action bar** on phones with a centre Upload button, a compact top bar, bottom-sheet pickers and hide-on-scroll behaviour. |
| **Gallery** | Grid or table, video and audio previews, file tiles, search by name or URL, filters for host, file type and date, multi-select, batch copy, batch URL rewrite, lightbox with a real video player. |
| **Smart link formats** | URL, Markdown, HTML, UBB and custom templates. Videos become `<video>` tags, audio becomes `<audio>`, files become links. |
| **Captioned thumbnails** | 300 px JPEG with a `WxH (FORMAT) [size]` caption for images, uploaded next to the original. |
| **Modern upload UI** | Cloud dropzone with drag & drop, file picker, paste from clipboard and remote URLs; a live file queue with real per-file progress, retry for failed files, and a results list with copyable links in URL, Markdown, HTML, UBB or custom format. |
| **Background effects** | Optional falling sakura petals or snowfall over the whole app, set in **Settings → Background effects**: Off, petals or snow, plus a density slider (20–100). One effect at a time, off by default, saved on this device, and skipped when the system asks for reduced motion. |
| **Every way to upload** | Drag and drop, file picker, paste from clipboard, clipboard button, remote URLs. |
| **Parallel queue** | Configurable concurrency, live progress, retry for failed files, automatic browser-side compression for oversized images. |
| **Social preview** | Open Graph and Twitter card tags with a generated 1200×630 image, so shared links look great. Installable as a PWA. |
| **Lightning fast** | 225.6 KiB of JavaScript and 91.3 KiB of CSS minified (62.4 KiB / 13.8 KiB over the wire with Brotli), ETags, immutable caching, one request per page load. |
| **No keys for 19 hosts** | BeeImg, Catbox, FastPic, Gofile, Imgbox, Kappa, Pixhost, SXCU, Imgur, Freeimage, ImgBB, Uploadcare, Litterbox, Pomf, Pomf2, temp.sh, Tmpfiles, Uguu and x0.at work without an API key, account or login. Freeimage and ImgBB replay their website's guest upload flow (home page token + session cookie); Imgur uses its public web client id; Uploadcare uses its official public demo key. |
| **18 keyed hosts** | Cloudinary, Pixeldrain, Gyazo, ImageKit, Tixte, FilePost, Imghippo, Imgchest, Lensdump, Postimages, ThumbSnap, ImageBan, ImgLink, Pixvid, Redacted, Upl.io, vgy.me and ZPic work with your own API key — set it as an env var on the server or save it in the browser on the Picbeds page. A host stays dormant until its key is set. |
| **Access control** | Optional `ACCESS_TOKEN`, per-IP rate limiting, SSRF-protected URL uploads. |
| **HTTP API** | Multipart, raw body and JSON uploads. Ready to script with `curl`. |
| **Zero runtime dependencies** | Plain Node.js. `sharp` is optional and only used for thumbnails. |

## Architecture

```mermaid
flowchart LR
  subgraph Clients
    B[Browser UI<br/>upload · gallery · picbeds · settings<br/>desktop sidebar · mobile floating bar]
    G[Browser-local gallery<br/>IndexedDB + localStorage]
    C[curl / scripts / bots]
  end
  B --- G
  B -->|multipart + X-Host-Keys| API
  C -->|multipart · raw · JSON| API
  subgraph MediaHost
    API[HTTP handler<br/>auth · rate limit · parsing] --> U[Upload service<br/>type detection · host rules]
    U --> T[Thumbnail maker]
    U --> P[37 provider adapters]
  end
  P --> H1[(Catbox)]
  P --> H2[(Imgur)]
  P --> H3[(ImgBB)]
  P --> H4[(… 34 more)]
```

The same handler runs under `server.js` (Render, Railway, Docker, VPS) and under `api/*.js` (Vercel functions).

## Technology Stack

| Technology | Purpose |
|---|---|
| Node.js 20+ | Backend runtime (built-ins only, no runtime dependencies) |
| Vanilla JavaScript | Frontend logic (ES modules, no framework) |
| Tailwind CSS 4 | Interface styling, compiled at build time |
| esbuild | Frontend bundling and minification |
| sharp (optional) | Captioned thumbnails |
| node:test | Automated tests (77 tests) |

## API reference

All endpoints live under `/api`. When `ACCESS_TOKEN` is set, send `Authorization: Bearer <token>` or `X-Access-Token: <token>`.

| Method | Path | Purpose |
|---|---|---|
| `GET` | `/api/health` | Liveness probe. |
| `GET` | `/api/config` | Limits, version and capabilities. Always public. |
| `GET` | `/api/hosts` | The 37 hosts with the `accepts` level, retention, key requirements and FastPic options. |
| `POST` | `/api/upload` | Upload files or URLs. |
| `POST` | `/api/upload-url` | Alias that accepts remote URLs. |

### Upload parameters

| Name | Where | Description |
|---|---|---|
| `host` | query, form or JSON | Host id, default `DEFAULT_HOST`. A comma list (`catbox,beeimg`) mirrors to several hosts; `all` mirrors to all 37. |
| `options` | form or JSON | Per-host options as a JSON object. FastPic supports `thumb` (`size`/`text`/`filename`/`no`), `thumb_text`, `thumb_size` (50–400), `thumb_vertical`, `resize` (`150`/`320`/`500`/`640`/`800`), `rotate` (`0`/`90`/`180`/`270`), `jpeg_quality`, `optimization` and `poster`. Example: `{"host":"fastpic","options":{"resize":"500","rotate":"90"}}`. |
| `format` | query, form or JSON | `url`, `markdown`, `html`, `bbcode` (alias `ubb`) or `custom`. |
| `thumbnail` | query, form or JSON | `1` to upload a captioned thumbnail as well (images only). |
| `custom` | query, form or JSON | Template for `format=custom` (`$url`, `$fileName`, `$thumb`). |
| `name` | query | File name for raw body uploads. |

### Examples

```bash
curl -X POST "https://your.app/api/upload?host=catbox&format=markdown" \
  -H "Authorization: Bearer $TOKEN" \
  -F "file=@clip.mp4"
```

```bash
curl -X POST "https://your.app/api/upload?host=catbox&format=url&name=photo.gif" \
  -H "Content-Type: image/gif" \
  --data-binary @photo.gif
```

```bash
curl -X POST https://your.app/api/upload \
  -H "Content-Type: application/json" \
  -d '{"host":"imgbb","format":"html","urls":["https://example.com/a.jpg"]}'
```

Mirror one file to every host:

```bash
curl -X POST "https://your.app/api/upload?host=all&format=url" \
  -F "file=@photo.png"
```

### Response

```json
{
  "ok": true,
  "host": "catbox",
  "hosts": ["catbox"],
  "results": [
    {
      "ok": true,
      "host": "catbox",
      "name": "clip.mp4",
      "size": 1048576,
      "type": "video/mp4",
      "kind": "video",
      "ext": "mp4",
      "url": "https://files.catbox.moe/abc123.mp4",
      "thumb": null,
      "links": null,
      "warning": null,
      "text": "[clip](https://files.catbox.moe/abc123.mp4)",
      "formats": {
        "url": "https://files.catbox.moe/abc123.mp4",
        "markdown": "[clip](https://files.catbox.moe/abc123.mp4)",
        "html": "<video src=\"https://files.catbox.moe/abc123.mp4\" controls playsinline></video>",
        "ubb": "[video]https://files.catbox.moe/abc123.mp4[/video]",
        "custom": "![clip](https://files.catbox.moe/abc123.mp4)"
      }
    }
  ]
}
```

Failed files appear as `{ "ok": false, "name": "...", "status": 415, "error": "ImgBB only accepts images…" }`. The HTTP status is `200` when at least one file succeeded, otherwise the status of the first failure.

### Status codes

| Code | Meaning |
|---|---|
| `400` | Missing file, unknown host or invalid input. |
| `401` | Missing or wrong access token. |
| `413` | File or request is larger than `MAX_UPLOAD_MB`. |
| `415` | The chosen host does not accept this kind of file. |
| `429` | Rate limit exceeded. |
| `502` / `504` | The upstream host failed, was unreachable or timed out. |

## Quick start

Requirements: **Node.js 20 or newer**.

```bash
git clone https://github.com/raihan-rifat07/Mediahost.git
cd Mediahost
npm install
cp .env.example .env
npm start
```

Open **http://localhost:3000**. Every host works immediately — no API keys to paste anywhere.

> `npm install` fetches `sharp` (optional, thumbnails only). If it cannot be installed MediaHost still runs and simply disables the thumbnail option.

### Bundle the real host logos (optional, recommended)

```bash
npm run logos
```

Downloads every host's favicon into `public/assets/hosts/` so logos are served from your own domain and cached for a week. Run it once before you deploy. Without it the interface still shows logos, fetched from the favicon services at runtime.

## Configuration

Everything is configured through environment variables. A `.env` file in the project root is loaded automatically.

| Variable | Default | Description |
|---|---|---|
| `PORT` | `3000` | HTTP port for `server.js`. |
| `ACCESS_TOKEN` | empty | One or more comma separated tokens. When set, the API and interface require it. |
| `DEFAULT_HOST` | `catbox` | Host preselected for new visitors and used when an API call omits `host`. |
| `MAX_UPLOAD_MB` | `50` (`4` on Vercel) | Largest accepted file. |
| `UPLOAD_JOBS` | `4` | Parallel uploads per API request (1 to 16). |
| `RATE_LIMIT_PER_MIN` | `120` | Requests per IP per minute. |
| `CORS_ORIGIN` | `*` | Value of `Access-Control-Allow-Origin`. |
| `HOST` | `0.0.0.0` | Bind address for `server.js`. |
| `TRUST_PROXY` | auto on Render/Vercel/Railway/Fly | Set to `1` behind your own reverse proxy so the rate limiter uses `X-Forwarded-For`; make the proxy overwrite that header (`proxy_set_header X-Forwarded-For $remote_addr;`), otherwise clients can spoof it. |
| `ALLOW_CLIENT_KEYS` | `true` | Set to `false` to ignore browser-supplied host keys (`X-Host-Keys`). |
| `ALLOW_SERVER_KEYS` | `true` | Set to `false` to ignore host keys from server env vars. |

The 19 keyless hosts need nothing. The 18 keyed hosts each need their key as an env var (see `.env.example` for the full list, e.g. `PIXELDRAIN_KEY`, `GYAZO_TOKEN`, `CLOUDINARY_API_KEY` + `CLOUDINARY_API_SECRET` + `CLOUDINARY_CLOUD_NAME`) or saved in the browser on the Picbeds page, which sends only that host's keys in the `X-Host-Keys` header. A keyed host without its key answers `please set <ENV>` on upload.

> **Security note.** Set `ACCESS_TOKEN` on public deployments so strangers cannot use your instance as a free upload proxy.

## Deployment

The repository is deploy ready. No build step is required because the interface ships precompiled in `public/`.

### Render

1. Push the project to GitHub.
2. In Render choose **New → Blueprint** and select the repository. `render.yaml` configures everything, including a generated `ACCESS_TOKEN`.
3. After the first deploy open the service **Environment** tab to read the token.

Free instances sleep when idle and wake on the next request. `MAX_UPLOAD_MB` defaults to 50; raise it for larger videos if your plan has the memory (uploads are buffered).

### Vercel

1. Import the repository. Framework preset: **Other**. Leave the build command empty.
2. Add environment variables (`ACCESS_TOKEN` is strongly recommended).
3. Deploy. `public/` is served statically, every file in `api/` becomes a serverless function, and `api/page.js` renders the home page so the social preview URLs match your domain.

```bash
npm i -g vercel
vercel --prod
```

Vercel caps request bodies at about 4.5 MB, so MediaHost lowers its limit to **4 MB** there and the interface compresses larger *images* in the browser automatically. **Videos and other large files need Render, Railway, Docker or a VPS.**

### Railway

Create a project from the repository. `railway.json` already holds the start command and health check. Add your variables in the **Variables** tab.

### Docker

```bash
docker build -t mediahost .
docker run -d --name mediahost -p 3000:3000 --env-file .env mediahost
```

### Any VPS

```bash
npm install --omit=dev
PORT=8080 node server.js
```

Put it behind Nginx, Caddy or Traefik for HTTPS. Set `client_max_body_size` (Nginx) to at least `MAX_UPLOAD_MB`.

## File type support

MediaHost detects the real type of every file from its first bytes and falls back to the file name and the browser's declared type.

| Kind | Examples | Link formats |
|---|---|---|
| **Image** | PNG, JPEG, GIF, WebP, AVIF, HEIC, BMP, TIFF, SVG, ICO | `![]()` · `<img>` · `[img]` |
| **Video** | MP4, WebM, MOV, MKV, AVI, FLV, 3GP, OGV | `[name](url)` · `<video controls>` · `[video]` |
| **Audio** | MP3, WAV, OGG, M4A, FLAC, AAC, Opus | `[name](url)` · `<audio controls>` · `[url]` |
| **File** | PDF, ZIP, RAR, 7Z, DOCX, XLSX, TXT… | `[name](url)` · `<a href>` · `[url]` |

Hosts differ in what they allow, so every host has an **accepts** level shown as a badge in the interface:

| Level | Meaning | Hosts |
|---|---|---|
| **Any file** | Images, video, audio, documents, archives | Catbox, Gofile, Kappa, SXCU, Uploadcare, Litterbox, Pomf, temp.sh, Tmpfiles |
| **Images + video** | Pictures, GIFs and video clips | Imgur |
| **Images** | Pictures and GIFs only | BeeImg, FastPic, Imgbox, Pixhost, Freeimage, ImgBB |

If you pick a host that cannot take a file, MediaHost refuses it up front (`415`) and suggests hosts that can. The levels follow each service's published behaviour and can change on their side; use **PicBed → host → Save & test upload** to confirm a host.

Thumbnails apply to images only. For videos and files the thumbnail option is skipped without failing the upload.

## Supported hosts

19 hosts work with **no API key, no account and no login**; 18 more work with **your own API key** (env var or browser key).

| # | Host | ID | Accepts | Retention | Key |
|---|------|----|---------|-----------|-----|
| 1 | [BeeImg](https://beeimg.com/) | `beeimg` | Images | — | — |
| 2 | [Catbox](https://catbox.moe/) | `catbox` | Any file | — | — |
| 3 | [FastPic](https://fastpic.org/) | `fastpic` | Images | — | — |
| 4 | [Gofile](https://gofile.io/) | `gofile` | Any file | — | — |
| 5 | [Imgbox](https://imgbox.com/) | `imgbox` | Images | — | — |
| 6 | [Kappa](https://kappa.lol/) | `kappa` | Any file | — | — |
| 7 | [Pixhost](https://pixhost.to/) | `pixhost` | Images | — | — |
| 8 | [SXCU](https://sxcu.net/) | `sxcu` | Any file | — | — |
| 9 | [Imgur](https://imgur.com/) | `imgur` | Images + video | — | — |
| 10 | [Freeimage.host](https://freeimage.host/) | `freeimage` | Images | — | — |
| 11 | [ImgBB](https://imgbb.com/) | `imgbb` | Images | — | — |
| 12 | [Uploadcare](https://uploadcare.com/) | `uploadcare` | Any file | 24 hours | — |
| 13 | [Litterbox](https://litterbox.catbox.moe/) | `litterbox` | Any file | 1 hour | — |
| 14 | [Pomf (lain.la)](https://pomf.lain.la/) | `pomf` | Any file | — | — |
| 15 | [temp.sh](https://temp.sh/) | `tempsh` | Any file | 3 days | — |
| 16 | [Tmpfiles](https://tmpfiles.org/) | `tmpfiles` | Any file | 1 hour | — |
| 17 | [x0.at](https://x0.at/) | `x0at` | Any file | — | — |
| 18 | [Uguu](https://uguu.se/) | `uguu` | Any file | 3 hours | — |
| 19 | [Pomf2 (lain.la)](https://pomf2.lain.la/) | `pomf2` | Any file | — | — |
| 20 | [Cloudinary](https://cloudinary.com/) | `cloudinary` | Any file | — | `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, `CLOUDINARY_API_SECRET` |
| 21 | [FilePost](https://filepost.dev/) | `filepost` | Any file | — | `FILEPOST_KEY` |
| 22 | [Gyazo](https://gyazo.com/) | `gyazo` | Images | — | `GYAZO_TOKEN` |
| 23 | [ImageBan](https://imageban.ru/) | `imageban` | Images | — | `IMAGEBAN_TOKEN` |
| 24 | [ImageKit](https://imagekit.io/) | `imagekit` | Any file | — | `IMAGEKIT_PRIVATE_KEY` |
| 25 | [Imgchest](https://imgchest.com/) | `imgchest` | Images + video | — | `IMGCHEST_KEY` |
| 26 | [Imghippo](https://imghippo.com/) | `imghippo` | Images | — | `IMGHIPPO_KEY` |
| 27 | [ImgLink](https://imglink.cc/) | `imglink` | Images | — | `IMGLINK_KEY` |
| 28 | [Lensdump](https://lensdump.com/) | `lensdump` | Images | — | `LENSDUMP_KEY` |
| 29 | [Pixeldrain](https://pixeldrain.com/) | `pixeldrain` | Any file | — | `PIXELDRAIN_KEY` |
| 30 | [Pixvid](https://pixvid.org/) | `pixvid` | Images | — | `PIXVID_KEY` |
| 31 | [Postimages](https://postimages.org/) | `postimages` | Images | — | `POSTIMAGES_KEY` |
| 32 | [Redacted](https://redacted.sh/) | `redacted` | Images | — | `REDACTED_API_KEY` |
| 33 | [ThumbSnap](https://thumbsnap.com/) | `thumbsnap` | Images + video | — | `THUMBSNAP_KEY` |
| 34 | [Tixte](https://tixte.com/) | `tixte` | Any file | — | `TIXTE_KEY` |
| 35 | [Upl.io](https://upl.io/) | `uplio` | Images | — | `UPLIO_KEY` |
| 36 | [vgy.me](https://vgy.me/) | `vgy` | Images | — | `VGY_KEY` |
| 37 | [ZPic](https://zpic.org/) | `zpic` | Images | — | `ZPIC_KEY` |

Retention "—" means the host publishes no expiry for guest uploads. Short-lived hosts (Litterbox, Tmpfiles, Uguu, temp.sh, Uploadcare demo) are for sharing, not storage — mirror important files to a permanent host too (`host=all` does that in one call).

### FastPic options

FastPic uploads accept an `options` object (see [Upload parameters](#api-reference)): thumbnail caption mode and text/size, resize of the original (150–800 px), rotation (0/90/180/270°), JPEG quality + optimization, and Poster (lifts the site's hotlink limit of 512 KB / 1.164 MP by scaling the image down). The response also carries the site's own links — `links.thumb` (the real FastPic thumbnail), `links.view` (view page) and `links.session` (session page) — and the Markdown/HTML/UBB formats use the real thumbnail when it exists. Resize and rotate were verified live (1000×800 → 500×400 resized, → 800×1000 rotated).

### How the keyless hosts work

- **Freeimage.host / ImgBB** — Chevereto sites. The server loads the home page, takes the guest `auth_token` and session cookie, and posts the file to the site's own `/json` upload endpoint, exactly like the website does.
- **Imgur** — uses Imgur's public web client id (the same one the Imgur website uses). No personal key.
- **Uploadcare** — uses Uploadcare's official public demo key with `STORE=0`, so files are kept about 24 hours. No personal key.
- **x0.at / Uguu / Pomf2** — plain anonymous upload APIs, verified live 2026-11-30 (Uguu and Pomf2 are pomf-style: `files[]` → JSON with the direct URL; x0.at returns the URL as plain text).
- **Catbox / Litterbox / Gofile / Pomf / temp.sh / Tmpfiles / BeeImg / FastPic / Imgbox / Kappa / Pixhost / SXCU** — plain anonymous upload APIs, no token at all.

### Keyed hosts (restored in v3.0.0)

v1.1.0 had these 18 hosts with keys; v2.0.0 dropped them because no keyless path exists, and v3.0.0 adds them back as optional keyed hosts using the v1 protocols. **They could not be live-verified here — every one needs a real key to upload** — so they ship per the v1 protocol and each host's documented API, and a missing key fails with a clear `please set <ENV>` message instead of a confusing upstream 401. If you set a key and one of them fails, the error from the host is passed through in the response.

| Host | Key flow |
|---|---|
| Pixeldrain | `POST /api/file`, Basic auth with the API key |
| Gyazo, ImageKit, Tixte, FilePost, Imghippo, ImgLink | Documented API key / token upload endpoints |
| Cloudinary | Signed upload (`api.cloudinary.com/v1_1/<cloud>/<image\|auto>/upload`, Basic auth key:secret) |
| Imgchest, Lensdump, Pixvid, Postimages, ThumbSnap, ImageBan, Upl.io, vgy.me, ZPic | Documented key upload endpoints (Lensdump/Pixvid/ZPic are Chevereto `api/1/upload` with a key) |
| Redacted | Invite-only tracker image host, key-only by design |

ZPic's endpoint moved from `zpic.biz` to `zpic.org` with the site — that new endpoint is untested even in principle, since it needs a key.

### Not shipped

These were probed live on 2026-11-30 and are still not in the registry:

| Host | Why |
|---|---|
| Telegraph (`telegra.ph`) | Upload returns `400 "Unknown error"` from this network |
| 0x0.st | Uploads disabled site-wide |
| transfer.sh, file.io | Dead / API retired 2025 |
| envs.sh, bashupload, Siasky, Cubeupload, Buzzheavier | Down or 403 from this network |
| oshi.at, comfy.moe, doko.moe, mixtape.moe, kek.gg | Unreachable (connection timeout) from this network |
| nya.is | Moved to blarapril.is (301); not probed under the new name |
| imgpile.com | Next.js app; no mappable upload API from the home page |
| send.vis.ee | Send-protocol upload answers `400 Bad Request` without a session flow |
| filebin.net | Upload works (bin + file, 201) but downloads 302 to an interstitial page instead of serving bytes — no direct link |

If any of these gains a public guest flow later, it can be added back the same way Freeimage and ImgBB were.

## Performance

| | |
|---|---|
| JavaScript | 225.6 KiB minified, **62.4 KiB** Brotli, one bundled file |
| CSS | 91.3 KiB minified, **13.8 KiB** Brotli |
| Requests for a cold load | HTML, one CSS, one JS, icons |
| Caching | Content-hashed assets are `immutable` for a year, HTML is `no-cache` with ETags, logos are cached a week |
| Compression | Brotli and gzip variants are created once and served from memory |
| Runtime dependencies | none |
| Rendering | Page chunks are lazy, gallery images use `loading="lazy"` and `decoding="async"`, video tiles load metadata only |

## Social preview and icons

`public/og.png` (1200×630) is referenced by Open Graph and Twitter card tags. The server writes the correct absolute URLs into the page for whatever domain you deploy on (on Vercel through `api/page.js`). Favicons, Apple touch icon and a web manifest are included, so the app can also be installed to a phone home screen.

Regenerate the images from the current screenshots with:

```bash
npm run images
```

## Project structure

```text
mediahost/
├── server.js                 Node server: static files + API
├── api/                      Vercel serverless entry points
├── src/
│   ├── core/
│   │   ├── providers.js      37 provider adapters and accepts levels
│   │   ├── upload.js         upload pipeline and worker pool
│   │   ├── image.js          file type detection (images, video, audio, files)
│   │   ├── formats.js        URL / Markdown / HTML / UBB / custom per file kind
│   │   ├── thumbnail.js      captioned thumbnails (sharp)
│   │   ├── http.js           helpers, SSRF-guarded downloader
│   │   └── config.js         environment configuration
│   ├── server/               request handler, static server, page renderer, .env loader
│   └── web/                  interface sources
│       ├── js/               ES modules (pages, UI kit, API client, background effects)
│       ├── layout.css        desktop sidebar and mobile floating bar styles
│       ├── theme.css         PicList design tokens
│       └── index.template.html
├── public/                   precompiled interface, icons, OG image, host logos
├── scripts/
│   ├── build.mjs             Tailwind + esbuild, hashed and minified
│   ├── fetch-logos.mjs       downloads host logos
│   └── make-images.mjs       favicons, manifest, OG image
├── test/                     77 automated tests
├── render.yaml  vercel.json  railway.json  Dockerfile  Procfile
└── docs/screenshots/
```

## Development

```bash
npm run dev          # restart the server on change
npm test             # run the test suite
npm install          # also installs tailwindcss and esbuild for rebuilding
npm run build        # rebuild public/assets and public/index.html
```

`npm run build` compiles Tailwind 4 with the exact design tokens from PicList, bundles and minifies the JavaScript with esbuild, content-hashes both files and rewrites `public/index.html`. It is only needed after you change files in `src/web/`.

## Testing

```bash
npm test
```

77 tests cover the HTTP layer (multipart, raw and JSON bodies, auth, limits, SSRF guard, thumbnails), file type detection, per-kind link formats, the static server (Open Graph injection, Brotli, ETags, 404 handling, path traversal), the capability rules and the request shape of every one of the keyless providers plus the keyed-host key checks.

Provider tests run against a recorded mock of each service and check URLs, headers, form fields and response parsing against the imgup reference implementation. They do not contact the real services, so a live upload still needs network access and, for keyed hosts, a valid key. Use **PicBed → host → Save & test upload** to verify a real account in one click.

## Security

- Remote URL uploads resolve DNS through a guard that rejects loopback, private, link-local and reserved addresses, including after redirects.
- Access tokens are compared in constant time.
- Browsers send only the credentials of the host in use, and the server forgets them after the request.
- Request bodies are size limited while streaming, not after.
- Static files are confined to `public/`, with `X-Content-Type-Options: nosniff` on every response.

Third-party hosts have their own terms of service and retention policies. You are responsible for the content uploaded through your instance.

## Troubleshooting

| Symptom | Fix |
|---|---|
| `please set <VARIABLE>` | The chosen host needs a key. Add it in **PicBed** or as a server variable. |
| `<Host> only accepts images` | Pick a host with the *Any file* or *Images + video* badge for videos and documents. |
| `File is too large for this server` | Raise `MAX_UPLOAD_MB`, or on Vercel switch to Render, Railway or Docker. |
| Thumbnails are disabled | Install the optional package with `npm install sharp`. |
| Host logos show a letter | The browser could not reach the favicon services. Run `npm run logos` and redeploy. |
| Imgur returns 429 or 403 | Imgur often blocks cloud IP ranges. Use your own client id or another host. |
| `401 invalid or missing access token` | Enter the token on the unlock screen or send the `Authorization` header. |
| Gallery is empty on another device | The gallery lives in the browser. Use **Settings → Data** to export and import. |

## Limitations

- **Keyed hosts are unverified live.** The 18 keyed hosts ship per their documented APIs and the v1 protocols, but every one needs a real key to upload, so none has been live-verified here. A missing key fails with a clear `please set <ENV>` message.
- **Provider behaviour drifts.** Hosts change limits, endpoints, and retention without notice (ZPic already moved from `zpic.biz` to `zpic.org`). Use **PicBed → host → Save & test upload** to confirm a host before relying on it.
- **Gallery is local.** The gallery lives in the browser (localStorage/IndexedDB) — it is empty on another device unless you export and import via **Settings → Data**.
- **Vercel body cap.** Vercel caps request bodies at about 4.5 MB, so MediaHost lowers its limit to 4 MB there; videos and large files need Render, Railway, Docker, or a VPS.
- **Short-lived hosts are for sharing, not storage.** Litterbox, Tmpfiles, Uguu, temp.sh, and the Uploadcare demo key delete files after hours — mirror important files to a permanent host too (`host=all` does that in one call).

### Responsible use

Third-party hosts have their own terms of service and retention policies. You are responsible for the content uploaded through your instance — do not use it to host illegal, abusive, or infringing material. On a public deployment, set `ACCESS_TOKEN` so strangers cannot use your instance as a free upload proxy.

## Changelog

| Version | Date | Notes |
|---|---|---|
| v2.0.0 | 2026-11-30 | 16 hosts, zero API keys; multi-host upload; Chevereto web flows for Freeimage/ImgBB; Litterbox, Pomf, temp.sh, Tmpfiles hosts; Uploadcare demo key fix |
| v3.0.0 | 2026-11-30 | 37 hosts (19 keyless + 18 keyed), FastPic options + links, x0.at / Uguu / Pomf2 |
| v3.0.1 | 2026-11-30 | Use the user's favicon.png logo everywhere (header, favicon, PWA icons, OG) |
| v3.0.2 | 2026-11-30 | Logo bigger everywhere, white background removed, heights fixed |
| _unreleased_ | 2026-12-01 | Sileo toasts and gooey search tabs; reverse-engineering doc removed; README links fixed (`fa59893`, on `main`, no tag yet) |
| _unreleased_ | 2026-12-05 | README restyled (Beeg-style header, Screenshots first, API reference up front); test count corrected to 77 (verified `npm test` 77/77); live demo note updated (pichost.onrender.com returns 404) |
| _unreleased_ | 2026-12-13 | New upload UI (cloud dropzone, real per-file progress, results list) and background effects (Settings → Background effects: Off / petals / snow + density 20–100); all screenshots retaken from the current build 2026-12-13; bundle sizes corrected (JS 225.6 KiB min / 62.4 KiB Brotli, CSS 91.3 KiB min / 13.8 KiB Brotli) |

## Roadmap

- Live-verify the 18 keyed hosts once real keys are available, and record the results per host
- Re-probe the hosts in [Not shipped](#not-shipped) — several were down or blocked from the build network only
- Optional server-side gallery so uploads are visible across devices

## Contributing

Small, focused pull requests are welcome. Keep the runtime dependency-free (only `sharp` is optional, for thumbnails), keep the precompiled `public/` assets in sync when you change `src/web/` (`npm run build`), and run `npm test` before opening a PR. Do not add a database — the gallery stays in the browser by design.

## License
Copyright (C) 2026 Raihan A. (raihan-rifat07).
Licensed under the GNU Affero General Public License v3.0 (AGPL-3.0). See LICENSE for the full text.

---

<p align="center">
  <strong>MediaHost</strong>
  <br>
  A self-hosted multi-provider image and file hosting gateway.
  <br><br>
  <a href="https://github.com/raihan-rifat07/Mediahost">GitHub Repository</a>
  <br>
  <sub>Built with Node.js · Vanilla JavaScript · Tailwind CSS</sub>
</p>
