# Medic Vault design DNA

Status: direction extracted from the three user-supplied Figma exports. This governs subsequent UI work; this document does not change the application.

## Reference evidence

- `Dashboard.png`: overview with four metrics, department folder cards, patient toolbar and table.
- `Dashboard-1.png`: public folders with four metrics, filter/view toolbar and a four-column folder grid.
- `Dashboard-2.png`: activity page with filter/view toolbar and stacked event summaries, one expanded.

These are raster references, not editable Figma specifications. Font identity, original CSS values, responsive layouts, hover states and animation cannot be established from these images. Numeric implementation values below are proposed tokens that reproduce the relationships, not claimed source measurements. Britti Sans Trial and Phosphor remain the user's explicit choices.

## Character

A clear, practical medical workspace. Neutral, spacious and organized around records, folders and actions. Strong black typography supplies hierarchy; fine gray boundaries supply structure. Color communicates exceptions and status. Decoration stays subordinate to information.

The defining combination is a lightly framed sidebar, broad content area, outlined surfaces, compact controls and folder-shaped collection cards. Preserve that combination across pages.

## Shell and composition

Observed:

- An inset white sidebar with a fine outline and rounded outer corners. The sidebar reads as its own full-height panel.
- Brand at the top, a prominent charcoal upload action, grouped navigation, and an account block pinned to the bottom behind a divider.
- Selected navigation uses a white outlined rectangle and a slight lower shadow. Unselected navigation stays unboxed. Nested activity links use indentation and a vertical guide.
- Content starts beside the sidebar. A broad search field, separate notification button and pale orange emergency action share the top row.
- The page title sits below that row. Supporting text is immediately below the title; page-specific actions align to the right.
- Full-width operational content rather than a narrow centered marketing column.

Implementation direction:

- Desktop outer inset: 16px; sidebar: approximately 256px at ordinary desktop sizes; shell gap: 16px. Use the screenshot proportions as a relationship, not a fixed sidebar percentage.
- Shared left and right content edges for page heading, metrics, toolbar and data surface.
- Keep global search separate from collection filtering. Only expose searchable domains that actually exist.
- Show upload, notification and emergency controls only when functional and authorized. Do not recreate unavailable capabilities as decorative buttons.
- Give organization and personal workspaces the same visual shell, with appropriate navigation and data for each.

## Page structures

| Page purpose | Structure |
| --- | --- |
| Overview | Page heading → supported summary metrics → collection shortcuts → record toolbar and records |
| Collection browser | Heading and create action → relevant metrics when useful → filter/view toolbar → folder grid or list |
| Registry | Heading and add action → search/filter/sort toolbar → table → selection/pagination footer |
| Activity | Heading and optional supported export → filter toolbar → stacked event summaries → expandable detail |
| Record detail | Breadcrumb → identity and status → labeled information groups → edit/archive actions |
| Profile/settings | Heading and explanation → grouped form sections → save/cancel footer; use a readable form width |
| Organization review | Heading and review status → submission/history → role-appropriate administration sections |
| Setup/invitation | Focused heading → short context → bounded form/review panel → clear next action and exit |

The last four structures are adaptations for pages not shown in the exports. Retain the same borders, text hierarchy and controls without forcing dashboard metrics onto them.

## Surface and color system

Observed palette: almost-white canvas, white cards, pale cool-gray borders, near-black primary text, muted gray labels. Very little elevation. The logo carries a warm gradient; ordinary containers do not.

Proposed starting tokens:

| Role | Value | Application |
| --- | --- | --- |
| Canvas | `#FCFCFD` | Main page background |
| Surface | `#FFFFFF` | Sidebar, cards and controls |
| Subtle surface | `#F5F5F6` | Folder back layers and expanded details |
| Border | `#E2E2E7` | Panels, inputs and separators |
| Primary text | `#111113` | Titles, data and navigation |
| Secondary text | `#757580` | Labels, descriptions and timestamps |
| Muted text | `#A1A1AA` | Placeholders; verify contrast for essential content |
| Primary action | `#292929` | Main task action, with white text |
| Accent | `#FF8000` | Restricted brand/attention emphasis |
| Accent surface | `#FFF0E0` | Emergency/access attention treatment |

Semantic badges use pale backgrounds, thin colored borders and readable text: green for allowed/success, red for denied/critical, amber for attention, purple/blue for categorical states. Keep the label visible; color alone never carries meaning. Validate final contrast rather than copying bright screenshot colors blindly.

## Typography

Observed: bold page headings and metric values, medium section/card titles, regular navigation and table text, smaller gray metadata. Sentence case dominates. The interface does not rely on uppercase eyebrow labels or tiny captions.

Use Britti Sans Trial:

| Role | Proposed size / line height | Weight |
| --- | --- | --- |
| Page title | 28–32 / 36–40px | 700 |
| Section heading | 18–20 / 26–28px | 600 |
| Card title | 16–18 / 24–26px | 600 |
| Metric value | 28–32 / 36–40px | 700 |
| Body, navigation, table | 14 / 20px | 400 |
| Control label | 13–14 / 20px | 400–600 |
| Secondary metadata | 12–13 / 18px | 400 |

Use modest heading tracking around -0.02em. Keep body tracking normal. Right-align comparable numeric values and use tabular numerals where supported. Avoid the current proliferation of 9–11px UI labels.

## Spacing and geometry

Observed: generous gaps between major sections, tighter toolbar grouping, consistent card edges. Metric cards are compact; folder cards intentionally reserve open space between title and metadata. Table rows have room to scan without individual card outlines.

Proposed scale: 4, 8, 12, 16, 24, 32, 40, 48px.

- Desktop shell inset/gap: 16px.
- Page section gaps: 32px; title-to-supporting-copy: 4–8px; heading-to-content: 16px.
- Grid gaps: 16px; regular card padding: 16–20px; form/expanded-detail padding: 24px.
- Toolbar gaps: 8px within a control group; 16px between groups.
- Control height: 40px desktop, at least 44px for touch targets; horizontal padding: 12–16px.
- Table cell inset: 16px; row height: approximately 52–56px; header/footer: 48–56px minimum, growing when wrapped.
- Card corners: 12px; controls: 6–8px; badges: 5–6px.
- Borders: 1px. Restrained shadow only where the export suggests physical control depth.

Do not apply one padding value to all surfaces: table cells, toolbar controls, folder cards and forms have different purposes. Cohesion comes from repeating the scale and alignment rules.

## Signature components

### Folder card

A neutral folder-tab silhouette with a second pale layer behind the white front panel. Title and optional overflow action sit at the top. Metadata sits at the bottom as aligned label/value rows with a fine leader line between them. Preserve consistent title space across a grid, allow long titles to wrap, and prevent metadata overlap. This is the strongest distinctive motif in the exports.

### Metric card

Muted label at top left, small relevant icon at top right, bold numeric value below, optional muted factual supporting line. Do not substitute navigation cards for metrics or invent counts, trends or compliance claims.

### Toolbar

Search/filter field to the left, compact filter chips beside it, view toggle aligned right. Filter chips may use dashed outlines; ordinary buttons use solid outlines. Selected view has a visible outlined surface. Controls wrap in coherent groups at smaller widths.

### Table

One rounded outer boundary, muted column labels, quiet rows, meaningful status badges and a far-right actions menu. Footer separates selection summary from pagination. Preserve semantic table markup, sorting labels and keyboard access.

### Activity summary

Full-width outlined card. Actor and badges on the left; object and timestamp on the right. Expanded content reveals a subtle, aligned metadata grid. Expansion must be a real accessible control. The screenshot includes a mismatched detail label; use correct field names rather than reproducing that error.

### Actions and navigation

Charcoal fill for the principal task action. White outlined treatment for secondary page actions. Pale orange attention treatment for exceptional access actions. White outlined selected navigation, not a saturated orange tab. Icons accompany text rather than replacing clear labels.

## Icons and interaction

Use Phosphor regular icons at 18–20px in controls/navigation and 20–24px for larger contexts. Use filled folder icons where the reference establishes that visual metaphor. Avoid an automatic filled treatment on every selected navigation item: the outlined row establishes selection already.

The static exports do not specify motion. Proposed behavior follows Emil's interaction guidance: instant frequent navigation/filter feedback, subtle press response, short interruptible transitions for disclosure/dialog state, visible focus rings, reduced-motion support. No decorative dashboard entrance sequence.

## Responsive adaptation

Not shown in the source images; these are proposed rules:

- Four collection columns only while cards remain readable; step down to two and then one.
- Replace the full sidebar with an accessible mobile navigation control. Keep account, organization and sign-out actions reachable.
- Stack header actions beneath titles when needed; let toolbars wrap without squeezed fields.
- Reduce page/card insets to 16px on phones, maintaining at least 44px touch targets.
- Keep tables horizontally scrollable within their own region, or offer a deliberately designed list alternative. Do not hide critical status/actions.
- Fold expanded activity metadata into one column on narrow screens.

## What changes from the current implementation

| Current tendency | Governing direction |
| --- | --- |
| Warm beige decorative details and micro eyebrow labels | Neutral operational surfaces and readable sentence-case hierarchy |
| Orange-filled navigation and filled active icons | Outlined selected navigation with regular icons |
| Breadcrumb-only workspace header | Functional global utility row where capabilities support it |
| Generic cards used for most content | Metric cards, folder cards, tables and activity summaries chosen by task |
| Centered limited-width dashboard | Broad aligned dashboard canvas; bounded width only for forms/detail reading |
| Activity timeline | Stacked summaries with accessible expandable detail where available |
| Ad hoc overrides of padding | Shared spacing tokens with component-specific insets |

## Review bar

Every page must pass these checks:

1. Purpose determines the page structure; supported tasks determine its actions.
2. Heading, toolbar and content align to the same gutters.
3. Color communicates status or an intentional action hierarchy.
4. Typography stays readable; secondary information is quieter, not excessively small.
5. Collections use the appropriate folder/list/table pattern.
6. Empty, loading, error and permission states use the same visual system and honest wording.
7. Responsive behavior preserves tasks, labels and accessible controls.
8. Data and capabilities remain real; reference content is never copied as live metrics.

This direction takes precedence over earlier ad hoc visual choices. Emil's skills govern interaction quality and implementation details underneath it.
