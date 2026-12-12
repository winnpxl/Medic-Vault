# Design refactor status

Direction: a calm clinical workspace with clear page introductions, stable data, visible filters, consistent surfaces, readable typography, and keyboard-accessible controls.

Selected Emil skills: emil-design-eng and mobile-native for implementation; review-animations, interrupt-ui, fix-layout-shift, and break-ui for follow-up validation. Keep existing Motion; avoid decorative motion on clinical data. Native dialog supplies focus containment and Escape behavior without a dependency.

Implemented: shared page container and table overflow; dashboard guidance and pagination; registry filters; department card keyboard access; scrolling department tabs; patient profile placeholder-file removal; folder action honesty; authentication wording and field names; mobile navigation sizing; native modal wrappers; settings switch semantics; audit view labels; landing section links; browser zoom restored.

Validation: TypeScript and production build pass. Existing 10 tests passed before the modal-wrapper update. Visual browser verification, physical mobile checks, and Figma sync remain pending. No claim of a completed visual redesign is made.

Remaining: connect real patient files; replace example department data; implement real share/download actions; review settings persistence and every modal's form labels; validate every route at desktop/mobile sizes; verify native dialog behavior in browser; confirm a destination Figma file before syncing.
