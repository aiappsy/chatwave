# AGENTS.md — ChatWave Repository Constitution

Project: **ChatWave**, a real-time messenger app (web first, mobile later, Firebase backend). This file is the single source of truth for any AI agent working in this repository. Read it fully before your first task, and re-read section 8 before every commit.

1. **Stack.** TypeScript everywhere (`strict: true`). `pnpm` + Turborepo monorepo.
   - `apps/web`: Next.js App Router, Tailwind CSS, Zustand, TanStack Query.
   - `apps/mobile` (Phase 2): Expo (React Native).
   - `packages/shared`: Zod schemas, shared types, pure logic.
   - `packages/firebase`: the **ONLY** code allowed to import Firebase SDKs (Auth, Firestore, Storage, FCM, RTDB).
   - `packages/config`: shared ESLint and TypeScript configuration.
2. **Architecture.** Components never import `firebase` or `react-native-firebase` directly; they consume hooks and functions from `@chatwave/firebase`. All cross-package types live in `@chatwave/shared`. No duplicated types. Feature folders: `src/features/<name>/{components,hooks,api}`.
3. **Data access.** All Firestore reads go through live queries (`onSnapshot`) or explicit helpers in `packages/firebase`. Writes use `serverTimestamp()` for time. Keep message transport behind clean abstractions so an optional audited E2EE layer (Signal Protocol / MLS) + EU DMA Article 7 interop bridge can be added later without rewriting the UI.
4. **Security first.** Every change that touches data ships updated `firestore.rules` in the same PR, plus at least one test in rules-tests using `@firebase/rules-unit-testing` against the emulator.
   - Regular chat members may only update `lastMessagePreview` and `lastMessageAt` on `chats/{chatId}` (never `memberIds` or group `title` unless admin).
   - Receipt updates (`deliveredTo`, `readBy`) must ensure the caller only adds their own `uid`.
   - Note: v1 uses TLS + Firestore security rules (no E2EE yet — document plainly in `README.md`).
5. **Testing.** Vitest for packages and apps. Playwright for web E2E (sign up, open chat, send text, send photo). Unit tests live next to the code they test. Never lower coverage or disable checks to make CI pass.
6. **Definition of done.** All of: `pnpm typecheck`, `pnpm lint`, `pnpm test`, and `pnpm build` pass cleanly (plus rules tests and relevant Playwright specs once added).
7. **Git.** Conventional commits (`feat:`, `fix:`, `chore:`, `test:`). Small commits. Never commit secrets or `.env`. Never push broken code to `main`.
8. **AI conduct.** If you are not sure an API exists, say so and check the official docs; never invent flags, options, or package names. State your assumptions at the end of each task. Ask before: new dependencies, data model changes, deleting code you did not write in this task, or anything security-related.
