# Contributing

Thanks for helping improve VibeStudio. Small, focused fixes and improvements to the website-to-agent feedback workflow are especially welcome.

## Set up the project

1. Install Node.js 18 or later and Git.
2. Fork and clone the repository.
3. Install dependencies with `npm ci`.
4. Start from the commands in the [Development section of the README](README.md#development).

Before opening a pull request, run:

```sh
npm run typecheck
npm test
npm run secrets:check
```

`npm test` builds the project and runs its end-to-end and store checks (`tests/e2e.mjs` and `tests/store-secrets.mjs`). `npm run secrets:check` runs `scripts/check-secrets.mjs`, which scans tracked files for keys and tokens. `npm install` points Git at the hooks in `.githooks/`, so the secret check also runs before each commit and push. Set `VIBESTUDIO_HOME` to a scratch directory when you need an isolated data folder.

To try your copy against a real agent, run `npm run build`, then `npm link`, then `vibestudio setup --all-detected`.

## Releases

Maintainers release by bumping the version and publishing a GitHub release tagged `v<version>`. Before that:

- Set the same version in `package.json`, `package-lock.json` and both `version` fields in `server.json`. The release workflow stops if they differ.
- Add an entry to [CHANGELOG.md](CHANGELOG.md).

The workflow then publishes to npm, GitHub Packages and the Official MCP Registry.

## Issues and pull requests

- Search existing issues first. For a substantial change, open an issue to discuss the approach before investing in implementation.
- Keep each pull request focused. Describe the user problem, the change, and how you tested it.
- Include screenshots or a short recording for visible UI changes, and list the agent and operating system when reporting an integration issue.
- Do not include API keys, private project files, or sensitive screenshots in issues, logs, or pull requests.

## Adding catalog resources

Resources listed in the Store retain their own licenses. When proposing one, include its original source and license information, and do not copy material unless its license permits it.
