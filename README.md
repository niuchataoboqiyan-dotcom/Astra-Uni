# Astra-Uni

A local desktop workspace for conversations with a flexible team of AI members. English by default, with Simplified Chinese available on the sign-in screen and sidebar.

## Get started

Extract the full archive and open Astra-Uni. The preview targets Windows x64 and macOS 13+ (Apple silicon and Intel). The builds are unsigned. Mac builds have not been tested on a physical Mac or notarized. Do not disable system protections.

Create a local profile and connect ChatGPT via the bundled Codex CLI or a trusted OpenAI Chat Completions compatible API. Connection tests may incur charges. The first member receives ordinary messages. Use @ to direct a task or @everyone for separate answers. Each project has its own chat and editable decisions. Team mode shares assignments and replies for a summary. Review mode compares recent answers in a ring among members other than the lead.

## Privacy and limits

There is no hosted account, email recovery or cloud sync. AI requests send relevant messages, project decisions, and attachments to your chosen provider. PDF and Office text is extracted on-device before being sent; images are sent as image inputs. Images for Codex are briefly staged in the OS temp directory and cleaned up after each request. Team and review modes also share relevant content across providers. API keys and app data are encrypted locally. Codex stores sign-in and session files separately. Use separate OS accounts on shared machines. Deleting an app project does not delete Codex files or provider records. See [the bilingual guide](Guide.txt).

## Build and test

Use Node 24 to install the pinned document parser and run the offline smoke test. No credentials are required:

    npm ci --prefix app --omit=dev
    node test.cjs

From the repository root, build with Python 3.11+ after installing the app dependencies:

    python build.py win32-x64
    python build.py darwin-arm64
    python build.py darwin-x64

Builds download pinned Electron and Codex distributions, check hashes, and write ZIPs under `dist`. Windows uses the stock Electron icon. macOS packages are unsigned and not notarized. Never include user data or keys in a release.

To publish a version, push a `vX.Y.Z` tag matching `app/package.json`. GitHub Actions runs the smoke tests, builds Windows x64 and macOS arm64/x64 ZIPs, then publishes them as a prerelease. macOS packages remain unsigned and not notarized.
