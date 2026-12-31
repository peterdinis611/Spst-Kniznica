---
name: spst-design
description: Applies the SPST Knižnica visual language for public pages, catalog, desk, admin, status pages, and email. Use when creating or restyling UI, Storybook stories, shadcn components, landing sections, forms, or email templates in this repo.
---

# SPST design

Read `docs/design.md` before changing UI. Tokens live in `web/app/globals.css`. Fonts are loaded in `web/app/layout.tsx`.

## Language

Editorial school library: warm paper, ink text, sage accent, sharp corners, Slovak copy. Public pages lead with the masthead **SPST Knižnica**. Admin stays a dense react-admin tool surface and does not copy the marketing hero.

Display face is Fraunces. Body is Sora. Mono is IBM Plex Mono. Prefer semantic classes already in the CSS: `bg-paper`, `text-ink`, `border-rule`, `bg-accent`.

shadcn and Base UI are the component toolkit. Keep the project tokens. New primitives go through the existing `web/components/ui` wrappers, including `@base-ui/react` where those wrappers already use it.

## Interaction

Controls use the ink-stamp states in `web/app/control-states.css`: sage focus rule, press, click rebound, disabled fade. Honor `prefers-reduced-motion`. Status pages use `HttpStatusPanel` and Slovak copy from `web/lib/routing/http-status.ts`.

## Stories and checks

Stories live in `web/components/**/*.stories.tsx` and `web/emails/**/*.stories.tsx`. Storybook is 10.6 with `@storybook/nextjs-vite`. Keep that version unless the user asks to upgrade.

After a visible UI change, open the affected route in the browser and exercise the control: focus, press, disabled, empty, and error where those states exist. Check the other pages that share the same component or state.

## Email

Source is `web/emails/`. After template edits run `cd web && npm run emails:build` so `src/EmailService/Templates/` stays in sync. User fields stay tokens and are HTML-encoded by EmailService.
