# ChatWave

Real-time messaging app — **Next.js App Router + TypeScript** web client, **pnpm + Turborepo** monorepo, and **Firebase** backend (Auth, Firestore, Realtime Database for presence/typing, Storage).

> **Honest v1 scope:** v1 uses TLS + strict Firestore security rules (**no end-to-end encryption yet**). All Firebase SDK access is isolated inside `packages/firebase` so an audited E2EE layer (Signal Protocol / MLS) and optional EU DMA Article 7 interoperability bridge can be added later without rewriting the UI.

## What's Implemented

- **Phase 0 · Foundation:** `pnpm` + Turborepo monorepo, strict TypeScript, shared `@chatwave/shared` Zod schemas & tests, isolated `@chatwave/firebase` SSR-safe client + emulator hooks, hardened `firestore.rules`, and GitHub Actions CI.
- **M1 · Auth & Profiles:** Email/password & Google sign-in, atomic transaction-based unique `@username` claim, profile editing, avatar upload to Storage, and exact `@username` lookup.
- **M2 · 1:1 Chat Core:** Live `onSnapshot` chat list & message threads, DM creation by `@username`, message sending with error recovery, and `lastReadAt` tracking.
- **M3 · Media & Read Receipts:** Image/video/file uploads to Storage (20 MB cap), single/double read receipt checkmarks guarded by `firestore.rules` (own-UID only).
- **M4 · Groups, Presence & Typing:** Group chat creation by `@username` list, RTDB online/offline presence with `onDisconnect`, and real-time typing indicators.
- **M5 · Message Actions & Search:** Quoted reply-to, sender-only delete-for-everyone tombstones, and client-side in-chat search.
- **M6/M8 Groundwork:** Call record creation (`calls/{callId}`), 24h text stories with view tracking (`stories/{storyId}`), and dark mode toggle.

## External Infra Needed for Full Production

- **Firebase Project / Blaze Plan:** Required for deployed Cloud Functions (FCM background push notifications & scheduled 24h story cleanup). Local development runs on `pnpm emulators`.
- **WebRTC TURN / LiveKit SFU:** Needed for peer-to-peer NAT traversal (1:1 calls) and multi-party group calls (`>2` participants).
- **Mobile (`apps/mobile`):** Expo React Native app sharing `@chatwave/shared` and `@chatwave/firebase` is queued for the mobile phase.

## Workspace Layout

- `apps/web` — Next.js 15 App Router + Tailwind CSS 4
- `packages/shared` — Zod schemas, shared types, pure utilities
- `packages/firebase` — **Only** package allowed to import Firebase SDKs
- `packages/config` — Shared strict TypeScript config

## Quick Start

```bash
pnpm install
cp .env.example apps/web/.env.local
pnpm emulators   # optional: local offline Auth/Firestore/RTDB/Storage
pnpm dev         # http://localhost:3001
```

## Verification

```bash
pnpm build
pnpm typecheck
pnpm lint
pnpm test
```
