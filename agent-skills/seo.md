# Per-page SEO (Home and custom pages)

Manage optional search title, meta description, and social share image (`og:image`) overrides for the Home page and any custom page. Unset fields fall back to the store defaults. Router: `{{BASE}}/skill/index`.

## Endpoints

| Method and path | Body | Returns |
| --- | --- | --- |
| `GET {{BASE}}/seo` | None | `{ seo: { home?: { title?, description?, ogImage? }, pages?: { "<route>": { title?, description?, ogImage? } } } }`. |
| `PATCH {{BASE}}/seo` | `{ home?, pages? }` (at least one required) | `{ seo }` (normalized saved settings). Revalidates storefront cache. |

## Fields (`PATCH {{BASE}}/seo`)

- `home`: object `{ title?, description?, ogImage? }` or `null` (clears all home overrides). Omitting `home` leaves it unchanged.
- `pages`: map of `{ "<route>": { title?, description?, ogImage? } | null }`. Merges per route: omitted routes stay unchanged; setting a route to `null` (or all empty strings) clears that route's overrides. Up to 30 routes per request.

| Field | Type | Rules and limits |
| --- | --- | --- |
| `title` | string | Trimmed, max 120 chars. Empty string `""` clears it (falls back to store/page name). |
| `description` | string | Trimmed, max 300 chars. Empty string `""` clears it (falls back to default description). |
| `ogImage` | string | Valid `http://` or `https://` URL (no spaces, max 2000 chars). Empty string `""` clears it (falls back to store logo). |

## Example

```json
{
	"home": {
		"title": "PCORP Capacitors — Industrial Power Factor Solutions",
		"description": "ISI-certified MPP, APP, and APFC capacitors manufactured in India.",
		"ogImage": "https://res.cloudinary.com/.../og-home.jpg"
	},
	"pages": {
		"power-factor": {
			"title": "Power Factor Correction Guide",
			"description": "How industrial capacitor banks cut kVAh penalties and improve efficiency."
		}
	}
}
```

## Related skills

| When you need to | Read |
| --- | --- |
| List or create custom page routes | `{{BASE}}/skill/pages` |
| Upload a social share image (`ogImage`) or set image `alt` text | `{{BASE}}/skill/media` |
