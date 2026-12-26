# Astra-Uni 0.8 · Desktop preview

[简体中文](README.zh-CN.md) · [Roadmap](ROADMAP.md) · [Changes](CHANGELOG.md) · [Contributing](CONTRIBUTING.md)

One person can connect several accounts, create multiple agents per account and choose a different team for every project. Agents keep separate sessions. Agents using the same connection share its quota.

## Try it

1. Check [Releases](https://github.com/niuchataoboqiyan-dotcom/Astra-Uni/releases) for the version and platform you want. Extract the complete archive. On Windows x64 open Astra-Uni.exe. Packages are unsigned. macOS packages are experimental and not notarized. Keep system protections enabled.
2. Create a local profile or open the Windows workspace. Use the language switch for Simplified Chinese. There is no password reset or cloud sync.
3. Connect ChatGPT through the bundled Codex CLI or enter a trusted HTTPS Chat Completions endpoint, model ID and key. Connecting an API sends a test request that may cost money. Use the account menu to create another agent on the same account.
4. Open **Agents & rules** in a project. Choose participants, check the preset and save. Start with Ask first. The first selected agent in roster order answers unaddressed messages.

| Preset | Directory | Agent contact & delegation | Share recent text |
| --- | --- | --- | --- |
| Independent | Hidden | Blocked | Off |
| Ask first | Names | Approve each | Off |
| Autonomous | Names, bios, status | Allowed | Off |

### Example

Create two agents named Writer and Reviewer. Ask Writer to propose one headline and contact Reviewer by writing @Reviewer. When the request appears, check the recipient and approve once or reject it. A plain name does not trigger contact. The model decides what to write.

- Chat supports owner mentions, @everyone and automatic handoffs. A reply containing /assign @Name requests task delegation. Ordinary mentions use contact permission. This is a routing convention, not a semantic classifier.
- Group invites every selected member once. Contact permissions govern additional calls, not members already invited. Group follow-ups can run while the app is open. Stop cancels pending follow-ups for the project.
- Team needs three agents. The first proposes a plan and summarizes replies. Review shares the previous round’s replies with participating reviewers. Hidden directory disables these modes.
- Pause holds future calls. Stop requests cancellation, but cannot retract a sent request or guarantee billing stops. Extra handoffs can be capped from 1 to 20, with at most two additional turns per participant.
- Attach up to five files, 10 MiB each, 20 MiB total. PNG, JPEG, WebP, text, PDF and modern Office files are supported. Documents use local text extraction without OCR. Image support depends on the model.

### Data and upgrades

The local vault stores chats, profiles and API credentials. Codex manages separate login files and may retain session logs. Your provider receives prompts, shared decisions and applicable files. Recipients of a handoff see current-round context and attachments. When enabled, history sharing includes up to eight recent messages, including targeted text. Prior provider sessions may retain previously sent material. See [Security](SECURITY.md).

Back up the entire user-data directory with the app closed. Opening an older vault creates space.dat.pre08 next to it before migration. Keep your original Windows identity and device key. Old projects without a fixed roster use all connected agents until you save a selection. Saving project rules starts fresh model sessions and cancels scheduled follow-ups. Editing one agent resets its sessions across projects. Chat logs remain. Removing an agent keeps the account available until separately disconnected.

### Build

Use Node.js 24 and Python 3.12 from the repository root.

```sh
npm ci --prefix app --omit=dev --ignore-scripts
npm ci --prefix tests --ignore-scripts
node test.cjs
node team.test.cjs
node tests/view.cjs
node tests/view.cjs en
python build.py win32-x64
```

The builder downloads pinned Electron and Codex archives and checks hashes.json. Other targets are darwin-arm64 and darwin-x64. Extract the generated archive in dist. See [example settings](examples/team.json). This example is a reference for manual setup.

Apache-2.0 for project code. See [LICENSE](LICENSE) and [third-party notices](THIRD_PARTY.md).
