# GIWA WEARS Design System

**Milestone:** 02 — Futuristic luxury design system  
**Preview:** `/design-system`

## Direction

The system uses cinematic Obsidian and Charcoal surfaces, Warm Ivory content, Champagne Gold actions, and Muted Gold supporting accents. Instrument Serif supplies editorial display moments; Space Grotesk and Manrope carry navigation, controls, and utility copy.

## Preview coverage

The development-only preview in `src/routes/design-system.tsx` demonstrates:

- Global navigation and mobile menu.
- Primary, outline, quiet, icon, and text-link actions.
- Product cards and collection cards using supplied garment imagery.
- Search, select, range, and checkbox controls.
- Gold, soft, and limited badges.
- Modal and bag drawer surfaces.
- Live notifications.
- Loading and empty states.
- Responsive footer.

## Responsive validation

The preview was checked at 320px, 375px, 768px, 1024px, and 1440px. The layout remained within the viewport at each width; navigation collapses below 768px and the product grid changes from three columns to two and then one column.

## Accessibility checks

- Navigation landmarks and headings are present.
- Interactive controls have accessible names.
- Modal and drawer use `role="dialog"` and `aria-modal`.
- Escape closes open overlays and the mobile menu.
- Notifications use `role="status"` and `aria-live="polite"`.
- Form controls have visible labels.
- Focus styles are preserved for keyboard users.

The preview is intentionally development-only. It does not implement checkout or 3D customization.

