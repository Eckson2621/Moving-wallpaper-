# MAMU Cloudflare Workers Builds

Use the repository root as the Workers Builds root directory.

## Build configuration

| Cloudflare setting | Value |
| --- | --- |
| Root directory | `/` |
| Build command | `npm run build` |
| Production deploy command | `npm run deploy:worker` |
| Preview command | `npm run preview:worker` |

## Command sequence

Workers Builds must run the build command first. The build script generates the PWA icons, runs TypeScript validation, and runs Vite. Vite writes the static site to `dist/`, which is the directory configured in `wrangler.toml`.

After a successful build:
- Production branch: `npm run deploy:worker` runs `wrangler deploy`.
- Non-production branches: `npm run preview:worker` runs `wrangler preview`.

The Worker preview command intentionally does not rebuild the project. This avoids running the build twice and ensures the Preview command consumes the `dist/` created by the preceding Build command.

For local terminal use, the convenience scripts `npm run preview:worker:local` and `npm run deploy:worker:local` run the build before their respective Wrangler command.

## Wrangler assets

`wrangler.toml` must keep `assets.directory = "./dist"` and SPA fallback enabled with `not_found_handling = "single-page-application"`.

Preview builds must be enabled in Cloudflare under Settings → Build → Branch control. Existing Workers Builds projects may require the one-time switch to Worker Previews.
