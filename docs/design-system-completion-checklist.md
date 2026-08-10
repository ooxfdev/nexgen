# R0.8 Design System Completion Checklist

## Roadmap primitives

- [x] App shell
- [x] Mobile navigation
- [x] Desktop navigation
- [x] Button primitive
- [x] Input / textarea primitives
- [x] Form validation UI
- [x] Modal
- [x] Drawer
- [x] Cards
- [x] Table
- [x] Badge
- [x] Tabs
- [x] Skeleton
- [x] Empty state
- [x] Error state
- [x] Toast

## Foundation rules

- [x] Shared barrel export at `src/core/ui/index.ts`
- [x] Global design tokens for palette, surfaces, borders, focus, radius, elevation, and shell dimensions
- [x] Existing dashboard/auth/access surfaces refactored to shared controls where applicable
- [x] App-route raw-control guard added (`npm run check:design`)
- [x] Visible keyboard focus treatment on shared interactive controls
- [x] Reduced-motion preference respected
- [x] Toast provider installed once at root layout
- [x] No Release 1+ product features implemented

## Local validation

- [x] Foundation structural verification
- [x] Module boundary / cycle check
- [x] i18n public-string scan
- [x] Design-system raw-control/token check
- [x] Dependency-free tests
- [x] TypeScript/TSX syntax transpilation

## Hosted validation

- [ ] Vercel production compile
- [ ] Vercel framework TypeScript check
- [ ] Vercel route/static generation
- [ ] Preview health/runtime smoke

R0.8 is only marked COMPLETE after the hosted checks above pass.
