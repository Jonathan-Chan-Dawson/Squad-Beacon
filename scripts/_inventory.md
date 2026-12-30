Local scripts

- android-cold-start.cjs: guest and member startup checks for standalone APKs and development clients on an emulator. See README for setup.

- serve-preview.cjs: serve an existing web export for local Playwright preview, including nested dynamic route templates; optional PREVIEW_DIR is relative to scripts/ and defaults to ../dist.

Keep ephemeral test/refactor helpers out of this folder; only checked-in reusable tooling belongs here.
