# Contributing to Kiln

First off, thank you for considering contributing to Kiln! We appreciate everyone who takes the time to improve the project.

Whether you're fixing a bug, improving documentation, proposing a feature, or making a larger architectural improvement, all contributions are welcome.

This document outlines how to contribute to Kiln and what to expect during the process.

## Getting Started

Before making changes, please take some time to familiarize yourself with the project and its architecture.

Kiln is a multi-service platform, and changes to one service may affect other parts of the system. Understanding how the different components interact will help prevent unintended issues.

If you're unsure where to start, feel free to open an issue and ask questions.

### Prerequisites

Kiln uses the following technologies for development:

- [Bun](https://bun.sh/) - JavaScript runtime and package manager.
- TypeScript - Primary development language.
- Git - Version control.

Additional dependencies may be required depending on which application or service you're working on.

### Setting Up the Development Environment

1. Fork the repository.
2. Clone your fork locally.
3. Install dependencies.
4. Create a branch for your changes.
5. Start the development environment.

```bash
git clone https://github.com/kilndb/kiln.git
cd kiln

cd apps/{component} // do the same for all components
bun install
```

Use the available workspace scripts to work on the project:

```bash
bun run dev
```

You can also use the following scripts when appropriate:

```bash
bun run all
bun run format
```

Check the root `package.json` and individual workspace configurations for additional scripts.

## Making Changes

### Issues and Feature Requests

For significant changes, please open an issue before starting implementation.

This helps avoid duplicated work and gives maintainers an opportunity to discuss the proposed approach.

Bug fixes, documentation improvements, and small corrections generally do not require prior approval.

When opening an issue, please provide:

- A clear description of the problem or proposed change.
- Steps to reproduce the issue, when applicable.
- Expected behavior.
- Relevant logs, screenshots, or examples.

### Branching

Please create a separate branch for each contribution.

We recommend descriptive branch names:

- `feat/add-database-backups`
- `fix/authentication-error`
- `docs/update-api-reference`
- `refactor/cdn-storage`

Avoid committing directly to the main branch.

### Code Standards

When contributing code, please follow these guidelines:

- Keep code readable and maintainable.
- Follow existing project conventions.
- Avoid unnecessary dependencies.
- Keep changes focused on the issue or feature being addressed.
- Avoid introducing unrelated changes.
- Handle errors appropriately.
- Do not commit secrets, credentials, API keys, or environment files.
- Update documentation when introducing or changing functionality.

Use the project's existing formatting configuration rather than introducing a separate formatting standard.

## Testing

Before submitting a pull request, make sure your changes work as expected.

At minimum:

- Run the relevant application or service.
- Verify that your changes do not introduce obvious regressions.
- Run available checks and tests.
- Ensure the project builds successfully where applicable.

If a test cannot be performed, please mention that in your pull request.

## Pull Requests

When your changes are ready, submit a pull request against the main branch.

Please make sure your pull request includes:

- A descriptive title.
- An explanation of what changed.
- Why the change was necessary.
- Any relevant issue references.
- Testing performed.
- Screenshots or examples when they help explain the changes.

### Pull Request Guidelines

- Keep pull requests focused and reasonably sized.
- Avoid combining unrelated features or fixes.
- Be open to feedback and requested changes.
- Keep discussions constructive.
- Do not merge your own pull request unless explicitly authorized by the maintainers.

Pull requests may require review and approval before being merged.

Maintainers reserve the right to request changes, decline contributions, or close pull requests that do not align with the project's direction.

## Commit Messages

Please use clear and descriptive commit messages.

We recommend the following prefixes:

- `feat:` — New functionality.
- `fix:` — Bug fixes.
- `docs:` — Documentation changes.
- `refactor:` — Code restructuring.
- `perf:` — Performance improvements.
- `test:` — Test-related changes.
- `chore:` — Maintenance and tooling.

Examples:

```text
feat: add MariaDB database support
fix: resolve database connection timeout
docs: update deployment instructions
refactor: simplify authentication middleware
```

## Security

Please do not publicly disclose security vulnerabilities.

If you discover a security issue, follow the instructions in [SECURITY.md](SECURITY.md) if available.

Do not include credentials, private keys, tokens, or other sensitive information in issues or pull requests.

## Licensing

By submitting a contribution, you agree that your contribution will be distributed under the license applicable to the repository.

You must have the legal right to submit the code or content you contribute.

Do not submit code copied from other projects unless its license permits its inclusion in Kiln.

## Community

We want Kiln to be a welcoming and collaborative project.

Please be respectful toward other contributors and maintainers. Constructive criticism, technical disagreements, and alternative approaches are encouraged, provided discussions remain professional.

## Questions?

If you have questions about contributing, architecture, or development, feel free to open a GitHub issue or start a discussion.

Thank you for helping make Kiln better!

- The Kiln Team
