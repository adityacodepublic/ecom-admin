# Custom component (`custom` block)

A `custom` block renders arbitrary HTML, Tailwind CSS, and JavaScript inside a sandboxed iframe on any store page (`home`, `category`, `product`, or custom pages). Use it when `carousel`, `productList`, and `markdown` blocks in `{{BASE}}/skill/pages` cannot build the layout you need. Router: `{{BASE}}/skill/index`.

Boundary: this skill is for page blocks, not the global navbar or footer (`{{BASE}}/skill/chrome`). Chrome restrictions do not apply here: `<script>`, `<style>`, and inline event handlers such as `onclick=` are allowed in a `custom` block.

## Before you write

1. Check whether `carousel`, `productList`, or `markdown` in `{{BASE}}/skill/pages` already solves the task.
2. Read the current page layout (`GET {{BASE}}/page-layouts/{page}`) and existing categories (`GET {{BASE}}/categories?page=1&pageSize=100`).
3. Test your `queries` first with `GET {{BASE}}/page-layouts/data?queries=...` (runs at once in both modes).
4. Place `html`, `queries`, `fields`, `props`, `height`, and `title` inside `settings`, never at the top level of the block.
5. When editing an existing custom block, preserve the owner's `settings.props` unless the user asked to change content values — and if the user asks to change a hardcoded value in `html` that they may want to edit again later, promote it into `settings.fields` + `settings.props`.

## Endpoints

Custom components are saved inside a page's block array via `PUT {{BASE}}/page-layouts/{page}` (`{{BASE}}/skill/pages`).

| Method and path | Query | Returns |
| --- | --- | --- |
| `GET {{BASE}}/page-layouts/data` | `?queries=<url-encoded JSON>&categoryId=<opt>&productId=<opt>` | Live `STORE_DATA` object (`{ store, queries, category?, product? }`) resolved by the storefront, or `400` / `413` / `502`. |

`queries` query parameter max length is 20,000 characters. Note: `/page-layouts/data` returns `[]` for a `categoryId` that does not belong to this store, whereas `PUT /page-layouts/{page}` rejects it with `400`.

## Fields

Required block shape:

```json
{
	"type": "custom",
	"settings": {
		"title": "Optional admin label",
		"height": 400,
		"queries": {},
		"fields": [],
		"props": {},
		"html": "<div>...</div>"
	}
}
```

| Field | Type | Required | Default | Rules and limits |
| --- | --- | --- | --- | --- |
| `settings.html` | string | Yes | None | Self-contained HTML fragment, 1 to 300,000 characters (whole `PUT` request body max 400,000 characters). Do not write `<html>`, `<head>`, or `<body>`. Inline `<script>`, `<style>`, and remote links work. |
| `settings.title` | string | No | None | Admin-only label. |
| `settings.height` | integer | No | `400` | Initial placeholder height in pixels (`80` to `2000`) while the iframe loads. Do not set this to a tall page's full height; the iframe auto-resizes to fit content up to 20,000 px. |
| `settings.queries` | object | No | `{}` | Map of up to 10 named server queries resolved into `STORE_DATA.queries.<name>`. |
| `settings.fields` | array | No | `[]` | Up to 30 editable field definitions that generate a non-technical form in the Admin UI. |
| `settings.props` | object | No | `{}` | Editable values for `settings.fields` (max 100,000 bytes), injected into `STORE_DATA.props.<key>`. |

## Runtime global (`window.STORE_DATA`)

The storefront injects one global object `window.STORE_DATA` (also `STORE_DATA`) before your `<script>` runs:

```text
STORE_DATA
├── store:    { name, home }              (always present)
├── category: { id, name, image, url }    (on category pages only)
├── product:  { id, name, price, ... }    (on product pages only)
├── queries:  { <name>: [...] }           (resolved from settings.queries)
└── props:    { <key>: <value> }          (from settings.props)
```

## Editable props (`settings.fields` and `settings.props`)

Always think ahead when creating a custom block: define `fields` + initial `props` for every piece of content the store owner might want to update in the future without touching HTML (headings, copy, hero/gallery images, buttons/links, colors, toggles, specs, FAQs, testimonials, repeating cards). Do not hardcode editable content in `html` when it belongs in a form field. When `fields` is non-empty, the Admin UI shows the generated form at the top and collapses `html` under **Advanced: Code & schema**.

When editing an existing block from the user's instructions, pay attention to any content they ask you to change (especially values they are likely to tweak again and again). If that value is currently hardcoded in `html` and can cleanly be represented as a form field, move it into `settings.fields` + `settings.props` and read it via `STORE_DATA.props` so the owner can edit it directly in the Admin UI next time without needing an agent.

- Every key in `fields`, `itemFields`, and `props` must match `^[A-Za-z_][A-Za-z0-9_]{0,31}$`. Keys must be unique within `fields` and within each `list`'s `itemFields`.
- Always guard prop reads in JS (`const p = STORE_DATA.props || {};`) in case a store owner clears a field, and HTML-escape owner-entered strings before inserting into `innerHTML` (or use `textContent`).
- Store **content** (text, URLs, hex colors, booleans, arrays) in `props` — not Tailwind class names (Tailwind classes are compiled from `html` only; apply `color` props via inline `style`).
- For `"image"` / `"images"` fields: `MediaPicker` allows images and video URLs, but YouTube/Vimeo iframes are blocked by the sandbox. Render direct `.mp4`/`.webm` URLs with `<video controls playsinline>` (or use a Billboard block for YouTube/Vimeo).

| `type` | Extra keys | Stored value in `STORE_DATA.props.<key>` | Admin UI control |
| --- | --- | --- | --- |
| `"text"` | — | `string` | Single-line input |
| `"textarea"` | — | `string` | Multi-line textarea |
| `"number"` | — | `number` | Number input |
| `"boolean"` | — | `boolean` | Checkbox |
| `"url"` | — | `string` | URL input |
| `"color"` | — | `string` (hex, e.g. `"#15803d"`) | Color picker + hex input |
| `"select"` | `options: string[]` (1 to 30 items) | `string` | Dropdown |
| `"image"` | — | `string` (image or video URL) | Single `MediaPicker` (images + YouTube/Vimeo/MP4) |
| `"images"` | — | `string[]` (ordered image/video URLs) | Multi `MediaPicker`, reorderable |
| `"list"` | `itemFields: LeafField[]` (1 to 12 leaf fields; no nested lists) | `Array<Record<string, unknown>>` (up to 50 items) | Repeatable cards (add, reorder, remove) |

Every field object has `{ key, label, type, description? }` (plus `options` for `"select"`, or `itemFields` for `"list"`).

## Live catalog queries (`settings.queries` and `STORE_DATA.queries`)

Each key in `settings.queries` becomes an array at `STORE_DATA.queries.<name>`.

- At most 10 queries per block.
- Query names must match `^[A-Za-z_][A-Za-z0-9_]{0,31}$` (start with a letter or `_`, max 32 chars). Because queries live under `STORE_DATA.queries`, any valid identifier is allowed.

| `source` | Query keys (default) | Returned item fields |
| --- | --- | --- |
| `"products"` | `categoryId` (id or `"current"`), `featuredOnly` (`false`), `search` (see Search syntax in `{{BASE}}/skill/pages`), `limit` `1` to `50` (`12`) | `{ id, name, price, priceText, image, images, url, category: { id, name }, featured, inStock, quantity, description }` |
| `"categories"` | None | `{ id, name, image, url }` |

### Query rules and limits

- **Query product items carry one image and `description: null`**: `products` queries read the list endpoint, so `images` contains only the first image (800 px Cloudinary URL) and `description` is always `null`. Only `STORE_DATA.product` on the `product` page includes all images and `description`.
- **Stock and archiving**: archived products are never returned. Out-of-stock products are included (`inStock: false`, `quantity: 0`). Result order is not guaranteed.
- **Prices**: `price` is a number in rupees or `null` for quote-only products. `priceText` is the formatted rupee string or the store's `quote.priceText` label.
- **Automatic context**: `STORE_DATA.store` is `{ name, home }` and has no phone, WhatsApp, email, or address. Read `GET {{BASE}}/contact` and put them in `props` or `html`.
- **200,000-byte cap**: if resolved data exceeds 200,000 bytes, `STORE_DATA.error` explains the overrun and `STORE_DATA.queries` is `{}`. Always guard arrays with `((STORE_DATA.queries && STORE_DATA.queries.deals) || [])`.
- On a `product` page, a `"products"` query with `"categoryId": "current"` includes the current product, so request `limit: N + 1` (at least) and filter out `STORE_DATA.product.id` in your script.

## Sandbox and runtime limits

- Sandbox attributes: `allow-scripts allow-forms allow-popups allow-popups-to-escape-sandbox`, with an opaque origin and `loading="lazy"`.
- Blocked by the browser sandbox: cookies, shopper auth, cart state, `localStorage`, store API fetches, YouTube iframes (use Billboard video slides instead), and modal dialogs (`alert()`, `confirm()`, `prompt()`).
- Links starting with `/` navigate inside the store. Links starting with `http://` or `https://` open in a new tab. From JavaScript, call `STORE.open(path)` to navigate inside the store.

## Styling, Tailwind CSS, and fonts

The store page behind the iframe is white. The frame applies these defaults before your styles:

| Property | Default |
| --- | --- |
| Font on `body` | `Inter` (`--font-store`) |
| Text color on `body` | `#111827` (`--foreground`) |
| Background | Transparent (`--background` is `#ffffff`) |
| Extra CSS variables | `--muted` (`#6b7280`), `--border` (`#e5e7eb`) |
| Layout defaults | `body { margin: 0 }`, `box-sizing: border-box` on all elements, `img { max-width: 100% }` |

- **No Tailwind preflight**: headings, paragraphs, and lists keep default browser margins and font sizes. Set margins and text sizes explicitly (such as `m-0` and `text-2xl`).
- **Tailwind CSS v4 compilation**: any Tailwind v4 class name written literally in `html` (including inside `<script>` template strings) is compiled automatically. Do not build class names at runtime (`"text-" + size` will not compile). Breakpoints (`sm`, `md`, `lg`, `xl`) follow the iframe width.
- **Forbidden height units (`400`)**: the server rejects `vh`, `dvh`, `svh`, and `lvh` units (such as `h-[50vh]`) and the classes `h-screen`, `h-dvh`, `h-svh`, and `h-lvh` (including `min-` and `max-` variants) anywhere in `html` (including prose and JS strings). Use `px`, `rem`, or `%`.
- **HTML entities in scripts**: `textContent` shows entities such as `&middot;` as literal text. In JavaScript strings, use escapes such as `'\u00B7'` and `'\u20B9'`, or set `innerHTML`.

## Preview before saving

1. **Test queries**: call `GET {{BASE}}/page-layouts/data?queries=<url-encoded JSON>`. Add `&categoryId=<id>` for `category` pages or `&productId=<id>` for `product` pages.
2. **Visual preview (with a browser)**: open `{{STORE_URL}}/preview/section?page=<home|category|product|custom>&section=<url-encoded block JSON>` (add `&categoryId=` or `&productId=` when needed). Placeholder `https://` image URLs (such as `https://placehold.co/800x600.png`) work during preview; replace them with real URLs before `PUT`.
3. **Without a browser**: verify the data from step 1, keep the HTML simple, tell the user you could not render a visual preview, and ask them to check the live page after saving.

## Example

Block object for `PUT {{BASE}}/page-layouts/summer-sale` combining editable `fields`/`props` (heading, banner photo, FAQs) with a live `queries.deals` product grid:

```json
{
	"type": "custom",
	"settings": {
		"title": "Summer deals",
		"height": 420,
		"queries": {
			"deals": {
				"source": "products",
				"search": "under 2000",
				"limit": 6
			}
		},
		"fields": [
			{ "key": "heading", "label": "Heading", "type": "text" },
			{ "key": "banner", "label": "Banner image", "type": "image" },
			{
				"key": "faqs",
				"label": "FAQs",
				"type": "list",
				"itemFields": [
					{ "key": "q", "label": "Question", "type": "text" },
					{ "key": "a", "label": "Answer", "type": "textarea" }
				]
			}
		],
		"props": {
			"heading": "Summer Sale",
			"banner": "https://res.cloudinary.com/.../summer.jpg",
			"faqs": [
				{ "q": "How fast is delivery?", "a": "Dispatched within 24 hours." }
			]
		},
		"html": "<section class=\"p-4 space-y-6\"><h2 id=\"h\" class=\"m-0 text-2xl font-bold\"></h2><img id=\"b\" class=\"w-full rounded-xl object-cover hidden\" /><div id=\"deals\" class=\"grid grid-cols-2 gap-4 md:grid-cols-3\"></div><div id=\"faqs\" class=\"space-y-2\"></div></section><script>function esc(s) { return String(s || '').replace(/[&<>\"']/g, function (c) { return ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '\"': '&quot;', \"'\": '&#39;' })[c]; }); } var p = STORE_DATA.props || {}; var q = STORE_DATA.queries || {}; document.getElementById('h').textContent = p.heading || ''; if (p.banner) { var img = document.getElementById('b'); img.src = p.banner; img.classList.remove('hidden'); } document.getElementById('deals').innerHTML = (q.deals || []).map(function (item) { return '<a class=\"block text-inherit no-underline\" href=\"' + esc(item.url) + '\"><img class=\"aspect-square w-full rounded-xl object-cover\" src=\"' + esc(item.image) + '\"><div class=\"mt-2 text-sm\">' + esc(item.name) + '</div><b class=\"text-base\">' + esc(item.priceText) + '</b></a>'; }).join(''); document.getElementById('faqs').innerHTML = (p.faqs || []).map(function (f) { return '<details class=\"rounded-lg border p-3\"><summary class=\"font-medium cursor-pointer\">' + esc(f.q) + '</summary><p class=\"mt-2 mb-0 text-sm text-gray-600\">' + esc(f.a) + '</p></details>'; }).join('');</script>"
	}
}
```

## Steps

1. Design `queries` and test them with `GET {{BASE}}/page-layouts/data?queries=...`.
2. Define `fields` and initial `props` for any text, images, links, colors, or repeating items the store owner should be able to edit.
3. Write `html` with literal Tailwind classes, safe `STORE_DATA.props` / `STORE_DATA.queries` guards, HTML escaping for `innerHTML`, and no `vh` or `h-screen` units.
4. Optional: inspect the rendered block with `/preview/section`.
5. Read `GET {{BASE}}/page-layouts/{page}` and send `PUT {{BASE}}/page-layouts/{page}` with the **full** array of blocks (keeping existing blocks intact, `{{BASE}}/skill/pages`).
6. Verify on the live storefront page.

## Errors

| Status | Message | Fix |
| --- | --- | --- |
| `400` | `HTML is required` / `HTML is too large (300,000 characters at most; an agent request is capped at 400 KB)` | Send non-empty `settings.html` within size limits. |
| `400` | `Do not use vh units (or the h-screen and dvh classes): the frame is sized to the content. Use px, rem or %.` | Remove every `vh`, `dvh`, `svh`, `lvh`, `h-screen`, `h-dvh`, `h-svh`, `h-lvh` string from `html`. |
| `400` | `Query names: letters, digits, _ (start with a letter, 32 at most)` / `Field keys: ...` / `Prop keys: ...` | Rename the key to match `[A-Za-z_][A-Za-z0-9_]{0,31}`. |
| `400` | `Field keys must be unique` / `Item field keys must be unique` | Remove duplicate keys in `fields` or a `list`'s `itemFields`. |
| `400` | `At most 10 queries` / `At most 30 fields` / `Props are too large (100000 bytes at most)` | Reduce the number of queries/fields or trim `props`. |
| `400` | `queries is too long` (on `/page-layouts/data`) | Keep the `queries` query parameter under 20,000 characters. |
| `413` | `The data is ... bytes, more than the 200000 allowed.` | Lower query `limit` values or remove queries. |
| `502` | `Could not reach the store. Try again.` (on `/page-layouts/data`) | Retry once; if it persists, tell the user the storefront preview endpoint is unreachable. |

## Related skills

| When you need to | Read |
| --- | --- |
| Save page layouts, create custom pages, or read Search syntax rules | `{{BASE}}/skill/pages` |
| Edit the global navbar and footer HTML (different rules) | `{{BASE}}/skill/chrome` |
| Upload images for use inside `props` or `html` | `{{BASE}}/skill/media` |
