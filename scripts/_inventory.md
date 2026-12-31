Local scripts

- android-emulator.ps1 and android-cold-start.cjs: isolated Windows test device and guest/member launch checks. See README for setup.

- serve-preview.cjs: serve an existing web export for local Playwright preview, including nested dynamic route templates; optional PREVIEW_DIR is relative to scripts/ and defaults to ../dist.

Keep ephemeral test/refactor helpers out of this folder; only checked-in reusable tooling belongs here.
