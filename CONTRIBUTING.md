# Contributing to CampusNet

CampusNet is an educational frontend project. Contributions should keep the local-only and simulated nature of the application clear to users.

## Development setup

Requirements: Node.js 20.19+ or 22.12+ and npm.

```bash
npm install
npm run dev
```

## Before submitting a change

```bash
npm test
npm run build
```

Add tests for network calculations, validation rules and state helpers when practical. Keep calculations in `src/network.ts` when they can be expressed as pure functions. Update `README.md` or the relevant guide when user-facing behavior changes.

## Contribution expectations

- Preserve the light enterprise visual system unless a design change is specifically in scope.
- Do not describe a simulated result as real network traffic or telemetry.
- Keep demo state and reports derived from the shared application model.
- Do not commit secrets, local environment files, build output, dependencies or personal data.
- Keep pull requests focused and include a short description of behavior and verification.
