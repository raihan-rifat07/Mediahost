 <div align="center">

<img src="public/assets/logo.png" width="104" alt="MediaHost logo" />

# MediaHost

**Your own upload gateway for images, GIFs, videos and files. 30 hosts, one fast interface, one simple API.**

[![Node](https://img.shields.io/badge/node-%E2%89%A5%2020-3c873a?style=flat-square&logo=node.js&logoColor=white)](https://nodejs.org)
[![Runtime deps](https://img.shields.io/badge/runtime%20dependencies-0-007aff?style=flat-square)](package.json)
[![Hosts](https://img.shields.io/badge/upload%20targets-30-6366f1?style=flat-square)](#supported-hosts)
[![File types](https://img.shields.io/badge/file%20types-images%20%C2%B7%20GIF%20%C2%B7%20video%20%C2%B7%20audio%20%C2%B7%20any-f97316?style=flat-square)](#file-type-support)
[![Tests](https://img.shields.io/badge/tests-79%20passing-22c55e?style=flat-square)](#testing)
[![Deploy](https://img.shields.io/badge/deploy-Render%20%7C%20Vercel%20%7C%20Railway%20%7C%20Docker-0ea5e9?style=flat-square)](#deployment)
[![License](https://img.shields.io/badge/license-MIT-lightgrey?style=flat-square)](LICENSE)

[Features](#features) · [Screenshots](#screenshots) · [Quick start](#quick-start) · [File types](#file-type-support) · [Deployment](#deployment) · [Configuration](#configuration) · [API](#api-reference) · [Hosts](#supported-hosts)

<br />

<img src="docs/screenshots/upload-results.png" alt="MediaHost on desktop" width="100%" />

</div>

<br />

## Overview

MediaHost merges two excellent open source projects into a deployable web service:

- the **upload engine of [imgup](https://github.com/DeadNews/imgup)** (30 hosts, link formats, captioned thumbnails, parallel uploads), rewritten in dependency-free Node.js and extended to every file type, and
- the **interface of [PicList](https://github.com/Kuingsmile/PicList)** (sidebar layout, upload card, gallery, PicBed switcher, themes), rebuilt as a fast English-only web app with a dedicated mobile layout.

The Electron desktop shell and the Rust command line of the originals are intentionally gone. What remains is a lean server and a precompiled web interface that you can host anywhere in minutes.

## Features

| | |
|---|---|
| **Every file type** | Images (PNG, JPEG, GIF, WebP, AVIF, HEIC, SVG…), video (MP4, WebM, MOV, MKV…), audio, documents and archives. Types are detected from the file bytes, not only the extension. |
| **30 upload targets** | Catbox, Imgur, ImgBB, Cloudinary, Gofile, Pixeldrain, Uploadcare and 23 more. Each host declares what it accepts and MediaHost blocks mismatches with a clear message. |
| **Real host logos** | Every host shows its own logo, loaded from a bundled copy, then from the site's favicon, then from a lettered fallback. |
| **Two layouts, one design** | A collapsible **side menu** on desktop and a **floating action bar** on phones with a centre Upload button, a compact top bar, bottom-sheet pickers and hide-on-scroll behaviour. |
| **Gallery** | Grid or table, video and audio previews, file tiles, search by name or URL, filters for host, file type and date, multi-select, batch copy, batch URL rewrite, lightbox with a real video player. |
| **Smart link formats** | URL, Markdown, HTML, UBB and custom templates. Videos become `<video>` tags, audio becomes `<audio>`, files become links. |
| **Captioned thumbnails** | 300 px JPEG with a `WxH (FORMAT) [size]` caption for images, uploaded next to the original. |
| **Every way to upload** | Drag and drop, file picker, paste from clipboard, clipboard button, remote URLs. |
| **Parallel queue** | Configurable concurrency, live progress, retry for failed files, automatic browser-side compression for oversized images. |
| **Social preview** | Open Graph and Twitter card tags with a generated 1200×630 image, so shared links look great. Installable as a PWA. |
| **Lightning fast** | 32 KiB of JavaScript and 10 KiB of CSS over the wire, Brotli, ETags, immutable caching, one request per page load. |
| **Bring your own keys** | Credentials can live in server variables, in each visitor's browser, or both. |
| **Access control** | Optional `ACCESS_TOKEN`, per-IP rate limiting, SSRF-protected URL uploads. |
| **HTTP API** | Multipart, raw body and JSON uploads. Ready to script with `curl`. |
| **Zero runtime dependencies** | Plain Node.js. `sharp` is optional and only used for thumbnails. |

## Screenshots

### Desktop

<table>
  <tr>
    <td width="50%"><img src="docs/screenshots/gallery-grid.png" alt="Gallery grid with video, GIF and file tiles" /><br /><sub><b>Gallery</b> – images, GIFs, video and file tiles</sub></td>
    <td width="50%"><img src="docs/screenshots/gallery-preview.png" alt="Video preview" /><br /><sub><b>Preview</b> – built-in video player and ready-to-copy links</sub></td>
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
<p align="center"><img src="docs/screenshots/mobile-more.png" alt="More mobile screens including dark mode" width="100%" /></p>

> Host logos are fetched from each site at runtime, so they appear as soon as the page can reach the internet. The screenshots above were captured offline and therefore show the lettered fallbacks.

## Quick start

Requirements: **Node.js 20 or newer**.

```bash
git clone https://github.com/raihan-rifat07/Mediahost.git
cd Mediahost
npm install
cp .env.example .env
npm start
```

Open **http://localhost:3000**. Catbox, Gofile and the other anonymous hosts work immediately. For keyed hosts open **PicBed**, choose the host and paste its API key, or put it in `.env`.

> `npm install` fetches `sharp` (optional, thumbnails only). If it cannot be installed MediaHost still runs and simply disables the thumbnail option.

### Bundle the real host logos (optional, recommended)

```bash
npm run logos
```

Downloads every host's favicon into `public/assets/hosts/` so logos are served from your own domain and cached for a week. Run it once before you deploy. Without it the interface still shows logos, fetched from the favicon services at runtime.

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
| **Any file** | Images, video, audio, documents, archives | Catbox, Gofile, Pixeldrain, Cloudinary, ImageKit, FilePost, Uploadcare, Tixte, Kappa, SXCU |
| **Images + video** | Pictures, GIFs and video clips | Imgur, Imgchest, ThumbSnap |
| **Images** | Pictures and GIFs only | the remaining 17 hosts |

If you pick a host that cannot take a file, MediaHost refuses it up front (`415`) and suggests hosts that can. The levels follow each service's published behaviour and can change on their side; use **PicBed → host → Save & test upload** to confirm a host with your own account.

Thumbnails apply to images only. For videos and files the thumbnail option is skipped without failing the upload.

## Deployment

The repository is deploy ready. No build step is required because the interface ships precompiled in `public/`.

### Render

1. Push the project to GitHub.
2. In Render choose **New → Blueprint** and select the repository. `render.yaml` configures everything, including a generated `ACCESS_TOKEN`.
3. After the first deploy open the service **Environment** tab to read the token, then add any host keys you want the server to hold.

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
| `ALLOW_CLIENT_KEYS` | `true` | Let browsers send their own host credentials. |
| `ALLOW_SERVER_KEYS` | `true` | Let uploads use credentials stored in server variables. |
| `CORS_ORIGIN` | `*` | Value of `Access-Control-Allow-Origin`. |
| *host variables* | empty | Credentials per host, listed in [Supported hosts](#supported-hosts). |

### How credentials are resolved

1. If the browser supplied a key for the chosen host it is used.
2. Otherwise the server environment variable is used.
3. If neither exists the upload fails with a clear `please set <VARIABLE>` message.

Browsers only ever send the keys of the host being used, in an `X-Host-Keys` header.

> **Security note.** Server-side keys can be used by anyone who can reach your instance. Set `ACCESS_TOKEN` on public deployments, or set `ALLOW_SERVER_KEYS=false` to force visitors to bring their own credentials.

## API reference

All endpoints live under `/api`. When `ACCESS_TOKEN` is set, send `Authorization: Bearer <token>` or `X-Access-Token: <token>`.

| Method | Path | Purpose |
|---|---|---|
| `GET` | `/api/health` | Liveness probe. |
| `GET` | `/api/config` | Limits, version and capabilities. Always public. |
| `GET` | `/api/hosts` | The 30 hosts with credential requirements and the `accepts` level. |
| `POST` | `/api/upload` | Upload files or URLs. |
| `POST` | `/api/upload-url` | Alias that accepts remote URLs. |

### Upload parameters

| Name | Where | Description |
|---|---|---|
| `host` | query, form or JSON | Host id, default `DEFAULT_HOST`. |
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
  -d '{"host":"imgbb","format":"html","urls":["https://example.com/a.jpg"]}' \
  -H "X-Host-Keys: $(node -p "encodeURIComponent(JSON.stringify({IMGBB_KEY:'your-key'}))")"
```

### Response

```json
{
  "ok": true,
  "host": "catbox",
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
| `400` | Missing file, unknown host, missing credential or invalid input. |
| `401` | Missing or wrong access token. |
| `413` | File or request is larger than `MAX_UPLOAD_MB`. |
| `415` | The chosen host does not accept this kind of file. |
| `429` | Rate limit exceeded. |
| `502` / `504` | The upstream host failed, was unreachable or timed out. |

## Supported hosts

| # | Host | ID | Accepts | Credentials | Environment variables |
|---|------|----|---------|-------------|-----------------------|
| 1 | [BeeImg](https://beeimg.com/) | `beeimg` | Images | None | — |
| 2 | [Catbox](https://catbox.moe/) | `catbox` | Any file | None | — |
| 3 | [FastPic](https://fastpic.org/) | `fastpic` | Images | None | — |
| 4 | [Gofile](https://gofile.io/) | `gofile` | Any file | None | — |
| 5 | [Imgbox](https://imgbox.com/) | `imgbox` | Images | None | — |
| 6 | [Kappa](https://kappa.lol/) | `kappa` | Any file | None | — |
| 7 | [Pixhost](https://pixhost.to/) | `pixhost` | Images | None | — |
| 8 | [SXCU](https://sxcu.net/) | `sxcu` | Any file | None | — |
| 9 | [Imgur](https://imgur.com/) | `imgur` | Images + video | Optional | `IMGUR_CLIENT_ID` |
| 10 | [Cloudinary](https://cloudinary.com/) | `cloudinary` | Any file | Required | `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, `CLOUDINARY_API_SECRET` |
| 11 | [FilePost](https://filepost.dev/) | `filepost` | Any file | Required | `FILEPOST_KEY` |
| 12 | [Freeimage.host](https://freeimage.host/) | `freeimage` | Images | Required | `FREEIMAGE_KEY` |
| 13 | [Gyazo](https://gyazo.com/) | `gyazo` | Images | Required | `GYAZO_TOKEN` |
| 14 | [ImageBan](https://imageban.ru/) | `imageban` | Images | Required | `IMAGEBAN_TOKEN` |
| 15 | [ImageKit](https://imagekit.io/) | `imagekit` | Any file | Required | `IMAGEKIT_PRIVATE_KEY` |
| 16 | [ImgBB](https://imgbb.com/) | `imgbb` | Images | Required | `IMGBB_KEY` |
| 17 | [Imgchest](https://imgchest.com/) | `imgchest` | Images + video | Required | `IMGCHEST_KEY` |
| 18 | [Imghippo](https://imghippo.com/) | `imghippo` | Images | Required | `IMGHIPPO_KEY` |
| 19 | [ImgLink](https://imglink.cc/) | `imglink` | Images | Required | `IMGLINK_KEY` |
| 20 | [Lensdump](https://lensdump.com/) | `lensdump` | Images | Required | `LENSDUMP_KEY` |
| 21 | [Pixeldrain](https://pixeldrain.com/) | `pixeldrain` | Any file | Required | `PIXELDRAIN_KEY` |
| 22 | [Pixvid](https://pixvid.org/) | `pixvid` | Images | Required | `PIXVID_KEY` |
| 23 | [Postimages](https://postimages.org/) | `postimages` | Images | Required | `POSTIMAGES_KEY` |
| 24 | [Redacted](https://redacted.sh/) | `redacted` | Images | Required | `REDACTED_API_KEY` |
| 25 | [ThumbSnap](https://thumbsnap.com/) | `thumbsnap` | Images + video | Required | `THUMBSNAP_KEY` |
| 26 | [Tixte](https://tixte.com/) | `tixte` | Any file | Required | `TIXTE_KEY` |
| 27 | [Upl.io](https://upl.io/) | `uplio` | Images | Required | `UPLIO_KEY` |
| 28 | [Uploadcare](https://uploadcare.com/) | `uploadcare` | Any file | Required | `UPLOADCARE_KEY` |
| 29 | [vgy.me](https://vgy.me/) | `vgy` | Images | Required | `VGY_KEY` |
| 30 | [ZPic](https://zpic.biz/) | `zpic` | Images | Required | `ZPIC_KEY` |

Credentials marked *Optional* have a built-in fallback (Imgur ships a public client id). Hosts without credentials are anonymous and follow their own retention rules.

## Performance

| | |
|---|---|
| JavaScript | 130.8 KiB minified, **31.7 KiB** Brotli, one bundled file |
| CSS | 63.2 KiB minified, **9.8 KiB** Brotli |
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

## Architecture

```mermaid
flowchart LR
  subgraph Clients
    B[Browser UI<br/>desktop sidebar · mobile floating bar]
    C[curl / scripts / bots]
  end
  B -->|multipart + X-Host-Keys| API
  C -->|multipart · raw · JSON| API
  subgraph MediaHost
    API[HTTP handler<br/>auth · rate limit · parsing] --> U[Upload service<br/>type detection · host rules]
    U --> T[Thumbnail maker]
    U --> P[30 provider adapters]
  end
  P --> H1[(Catbox)]
  P --> H2[(Imgur)]
  P --> H3[(ImgBB)]
  P --> H4[(… 27 more)]
```

The same handler runs under `server.js` (Render, Railway, Docker, VPS) and under `api/*.js` (Vercel functions).

## Project structure

```text
mediahost/
├── server.js                 Node server: static files + API
├── api/                      Vercel serverless entry points
├── src/
│   ├── core/
│   │   ├── providers.js      30 provider adapters and accepts levels
│   │   ├── upload.js         upload pipeline and worker pool
│   │   ├── image.js          file type detection (images, video, audio, files)
│   │   ├── formats.js        URL / Markdown / HTML / UBB / custom per file kind
│   │   ├── thumbnail.js      captioned thumbnails (sharp)
│   │   ├── http.js           helpers, SSRF-guarded downloader
│   │   └── config.js         environment configuration
│   ├── server/               request handler, static server, page renderer, .env loader
│   └── web/                  interface sources
│       ├── js/               ES modules (pages, UI kit, API client)
│       ├── layout.css        desktop sidebar and mobile floating bar styles
│       ├── theme.css         PicList design tokens
│       └── index.template.html
├── public/                   precompiled interface, icons, OG image, host logos
├── scripts/
│   ├── build.mjs             Tailwind + esbuild, hashed and minified
│   ├── fetch-logos.mjs       downloads host logos
│   └── make-images.mjs       favicons, manifest, OG image
├── test/                     79 automated tests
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

79 tests cover the HTTP layer (multipart, raw and JSON bodies, auth, limits, SSRF guard, thumbnails), file type detection, per-kind link formats, the static server (Open Graph injection, Brotli, ETags, 404 handling, path traversal), the capability rules and the request shape of every one of the 30 providers.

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

## Credits

MediaHost stands on the shoulders of [PicList](https://github.com/Kuingsmile/PicList) by Kuingsmile and [imgup](https://github.com/DeadNews/imgup) by DeadNews, both MIT licensed. Icons by [Lucide](https://lucide.dev). Host names and logos belong to their respective owners. See [NOTICE.md](NOTICE.md).

## License

[MIT](LICENSE)
