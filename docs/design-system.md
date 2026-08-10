# Nexgen Design System Foundation

Release: R0.8 — Design System

## Purpose

R0.8 establishes one shared visual and interaction layer for all future Nexgen modules. Feature releases must consume these primitives rather than creating module-specific button, form, navigation, dialog, table, or state patterns.

## Tokens

Global design tokens live in `src/app/globals.css` and are the source of truth for:

- background and surface hierarchy
- text hierarchy
- accent, success, warning, danger, and information states
- border and focus states
- radius scale
- card and overlay elevation
- app-shell layout dimensions

Feature code should prefer tokens over literal color values.

## Shared primitives

The supported shared API is exported from `src/core/ui/index.ts`.

| Area | Primitive |
|---|---|
| Shell | `AppShell` |
| Actions | `Button`, `ButtonLink`, `IconButton` |
| Forms | `Input`, `Textarea`, `FormField` |
| Surfaces | `Card` |
| Status | `Badge` |
| Overlay | `Modal`, `Drawer` |
| Data | `Table`, `TableHead`, `TableBody`, `TableHeaderCell`, `TableCell` |
| Navigation | `Tabs` |
| Loading | `Skeleton` |
| No-data | `EmptyState` |
| Failure | `ErrorState` |
| Feedback | `ToastProvider`, `useToast` |
| Utility | `Icon`, `cx` |

## Interaction contract

- Focusable shared controls expose a visible keyboard focus ring.
- Buttons and inputs provide disabled states.
- Inputs expose `aria-invalid` support for validation.
- Modal uses native dialog semantics and Escape/cancel handling.
- Drawer exposes dialog semantics and Escape dismissal.
- Tabs expose `tablist`, `tab`, and `tabpanel` roles.
- Toasts announce feedback through `aria-live="polite"`.
- Reduced-motion user preference is respected globally.
- Mobile and desktop navigation remain part of the shared `AppShell`.

## Styling ownership

Feature modules may compose primitives and use layout utilities, but must not introduce a second visual system. Raw app-route `<button>`, `<input>`, `<textarea>`, `<dialog>`, or `<table>` elements are blocked by `npm run check:design`; such controls belong inside `src/core/ui`.

A feature that needs a genuinely new reusable interaction should extend the shared design system first, then consume it from the feature module.

## R0 scope

R0.8 does not implement Knowledge, Community, Trader OS, Prop, Broker, or AI feature flows. Quick actions for later releases remain disabled. The purpose of this release part is reusable UI infrastructure only.
