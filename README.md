# Wardmark Website

A plain HTML/CSS/JS website adapted from the generic SMB template for Wardmark.

## Wardmark content rollout

- The homepage uses the Midnight design, the glass castle hero, a services overview, three examples from Andreas Eriksson’s previous roles, five testimonials and the Identity Risk Review.
- The Active Directory & Entra ID Security page includes a fourth example after its hardening plan.
- The shared header and closing section open an intro-call popup. The footer shows Wardmark AB’s registration details and links to Andreas’s LinkedIn profile.

Mental model:

```text
Pages choose the pieces.
Headers, sections, footers, and widgets are the pieces.
site.config.js controls which pieces appear on each page.
site.settings.js holds business details, booking, tracking, and third-party integration placeholders.
_assets/js/app.js places those pieces and the shared closing section into the page shell.
```

Visual design:

- `_assets/css/wardmark.css` is the shared navy-and-gold visual layer, loaded after `base.css` by every page shell. It includes responsive layouts and reduced-motion support.
- `_assets/media/images/wardmark-hero.png` is the supplied hero image, unchanged. `site.settings.js` assigns it to the homepage with eager loading and high fetch priority. Desktop keeps the artwork on the right; mobile places it below the copy.
- `_assets/icons/wardmark-mark.svg` provides the W-and-castle brand treatment based on the visual reference.
- Homepage and About omit generic media, review, and location placeholders that have no corresponding supplied content.
- Local visual QA artifacts are stored in the ignored `.qa/` directory.

Structure:

```text
index.html
404.html
site.config.js
site.settings.js

functions/
  api/
    contact.js       # Contact request handler for Resend enquiries
worker.js            # Cloudflare Worker entry point
wrangler.toml        # Cloudflare Workers deployment configuration

about/
  index.html
contact/
  index.html
services/
  index.html        # Wardmark Services overview (repurposed service-one)
  active-directory-entra-id-security/
    index.html
  identity-architecture-migration/
    index.html
  access-governance/
    index.html
  ai-agent-identity-readiness/
    index.html
schedule/
  index.html

legal/
  terms-and-conditions/
    index.html
  privacy-policy/
    index.html

_assets/
  css/base.css
  css/wardmark.css
  js/app.js
  media/images/
  media/videos/

_components/
  headers/main.html
  headers/minimal.html
  footers/main.html
  footers/minimal.html
  sections/home/
  sections/services/
  sections/about/
  sections/contact/
  sections/schedule.html
  sections/schedule-booking.html
  sections/location-contact.html
  sections/faq.html
  sections/final-cta.html
```

Pages:

```text
/             Homepage
/services/    Wardmark Services overview
/services/active-directory-entra-id-security/    Active Directory & Entra ID Security
/services/identity-architecture-migration/      Identity Architecture & Migration
/services/access-governance/                   Access Governance
/services/ai-agent-identity-readiness/          AI Agent Identity Readiness
/about/       About page
/contact/     Intro-call requests and enquiries
/schedule/    Isolated booking/contact page for external redirects
/legal/...    Legal documents
/404.html     Missing page fallback
```

The `/services/` route and the homepage services section both link to all four implemented Wardmark service-detail pages.

The `/schedule/` page is intentionally isolated. It can be used as a redirect target from a scheduler or an integration, but the main navigation and footer do not link to it by default.

Images:

```text
The supplied homepage hero is stored at _assets/media/images/wardmark-hero.png.
Place any future client images in _assets/media/images/.
```

Widget display:

```text
Place the widget snippet in site.settings.js integrations.
Use components.widgets in site.config.js to choose which pages load it.
Example: integration: "chat", pages: ["home", "services"].
```

Map display:

```text
The contact section renders a Google Maps iframe from business.address by default.
Set integrations.map.autoFromAddress to false to disable that fallback.
Paste a custom Google Maps iframe into integrations.map.html when a client needs a specific embed.
Custom map HTML always overrides the address-generated iframe.
```

## Intro calls and enquiries

- The intro-call buttons open a popup in both languages. Set `booking.url` in `site.settings.js` to show the scheduling link as soon as the popup opens.
- While the booking URL is pending, the popup collects a name and work email so Andreas can arrange a time. The Contact page provides a separate form for general enquiries.
- Set `business.email` to the confirmed public Wardmark email to show a mail link in both footers.
- The Identity Risk Review currently uses the proposed one-environment scope. Confirm the final scope and price before publishing the price.

The enquiry form posts to `/api/contact`. It sends one email through Resend and uses the visitor’s work email as Reply-To. The browser displays “Thanks for getting in touch. Andreas will follow up by email.” after a successful response. Failed sends keep the visitor’s details in the form.

Configure these runtime variables and secrets under **Settings → Variables and Secrets** on the Cloudflare Worker.

```text
RESEND_API_KEY          Secret. Resend API key.
RESEND_FROM_EMAIL      Verified Resend sender.
CONTACT_TO_EMAIL       Andreas’s confirmed @wardmark.se inbox.
```

Send a clearly labelled test from the deployed Contact page and check receipt in Andreas’s inbox.

## English and Swedish pages

English uses the root paths. Swedish pages use `/sv/` and share the English page recipes, layout, styling, imagery, and form. The language switch takes readers to the equivalent page.

- Map Swedish routes to page keys in `site.config.js`. Each Swedish page has its own title and description in its HTML file.
- Swedish editorial sections are in `_components/sv/`. Shared labels and copy are in `site.sv.js`. The original testimonials are shared by both homepages.
- Set `business.websiteUrl` in `site.settings.js` to the public origin when it is confirmed. The app uses that origin for canonical and alternate language links, and uses the preview origin locally.

Tracking:

```text
Use site.settings.js tracking.googleAnalyticsId for GA4.
Use site.settings.js tracking.metaPixelId for Meta Pixel.
Leave either value blank to keep it disabled.
```

SEO:

```text
Configure page SEO in each site.config.js page recipe.
Use seo.metaTitle for the browser/search title.
Use seo.metaDescription for the page description.
Use seo.canonicalPath to match the public URL, such as /about/.
Use seo.focusKeyword as an internal planning note; it is not rendered into the page.
If you change a URL, rename the folder that contains that page's index.html and update links/canonicalPath.
The root _headers file adds X-Robots-Tag: noindex to Cloudflare Pages and Workers default and preview URLs.
Custom domains remain indexable unless a page recipe sets seo.robots to noindex.
```

Legal pages:

```text
Legal pages can keep their document content directly inside the page file.
Register them in site.config.js without a sections array to keep that inline content.
Use data-setting="business.name" style placeholders to load business and legal facts from site.settings.js.
```

Service template reuse:

```text
service-one   -> /services/
service-two   -> /services/active-directory-entra-id-security/
service-three -> /services/identity-architecture-migration/

Access Governance reuses a copy of the completed Identity Architecture &
Migration template structure, with its own copy and metadata.
AI Agent Identity Readiness reuses a copy of the completed Access Governance
template structure, with its own copy and metadata.

All original templates are assigned. Their page keys, section paths, metadata,
and incoming links have been updated. No unused service templates remain to
remove when the user moves on from service-page content.
```

Run locally:

```bash
python3 -m http.server 8000
```

Then open:

```text
http://localhost:8000
```

The plain Python server renders the static template. To run the contact endpoint locally, use `npx wrangler dev` and open `http://localhost:8787`. Put test delivery credentials in the ignored `.dev.vars` file if you need to test email delivery.

## Cloudflare Workers deployment

Connect the `main` branch to the Cloudflare Worker named `wardmark`. In Workers Builds, use the repository root, leave the build command empty, and set the deploy command to `npx wrangler deploy`. Wrangler serves the static files selected by `.assetsignore` and routes `/api/contact` to the contact handler. The Cloudflare Worker name must match `name` in `wrangler.toml`.

Contact form validation:

```bash
node --test
```

These tests mock email delivery; they do not send email or require production secrets.
