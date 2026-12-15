# Pavenautics website

The company site for pavenautics.com: plain HTML, CSS and JavaScript with no build step, so GitHub Pages serves it as it is.

## Pages

| Address | File | What it is |
|---|---|---|
| `/` | `index.html` | Home: the headline beside a wing seen from above, with air flowing over it, and the aviation standards Pavenautics complies with |
| `/careers/` | `careers/index.html` | The "We're hiring" page (it keeps its own styles and scripts inside the file) |
| `/contact/` | `contact/index.html` | Email addresses (general and jobs) |
| any missing address | `404.html` | "We can't find that page" |

`assets/site.css` and `assets/site.js` are shared by Home, Contact and the 404 page. `assets/flow.js` draws the home page's moving air. Careers keeps its own styles and scripts inside its file. `assets/` also holds the logo (colour and white), the favicon and the home-screen icon. `share-home.png` and `share.png` are the pictures shown when a link is shared (site and careers page).

The home page hero is drawn live in code (`assets/flow.js`): one wing seen from above, coming in from the right edge, with the air coming down over it. Green time lines move with the air and run ahead over the top of the wing, and a vortex trails from the tip. The drawing clears softly round the text. The careers page shows air flowing round a wing section, seen side on. Both animations stay still for anyone whose device asks for reduced motion, and stop while off screen.

On Home the logo starts larger and eases to its usual size as the page scrolls (`.home` in `site.css`, `--shrink` set by `site.js`).

The pages link `site.css`, `site.js` and `flow.js` with a `?v=` fingerprint of the file's contents. When any of them changes, update its fingerprint in every page that links it (any new value works, such as the date), so browsers fetch the new file instead of reusing an old copy with the new page.

## Changing the words or the contact details

Open the page's `index.html` and edit the text between the tags. The things most likely to change:

- **Email address**: `contact/index.html`, the `info@pavenautics.com` lines.
- **Standards on the home page**: `index.html`, the list under "Compliant with international aviation standards". List only standards Pavenautics actually meets.
- **Address and phone**: `contact/index.html` has a commented-out block, ready to fill in, just under the email lines.
- **Careers portal**: if you get one, set `PORTAL_URL` near the bottom of `careers/index.html`. Until then "See open roles" goes to the Contact page.

## Hosting

GitHub Pages serves this repository (`Asadante/site-pavenautics`) from the `main` branch: Settings, then Pages, then "Deploy from a branch", branch `main`, folder `/ (root)`. Until the custom domain is set up, the site is at https://asadante.github.io/site-pavenautics/.

### Custom domain (pavenautics.com)

0. Recommended first: verify the domain with GitHub so nobody else can ever point it at their own site. On GitHub, open your profile's Settings, then Pages, then "Add a domain", type `pavenautics.com`, and GitHub shows a TXT record. Send it to Nayatel along with the records below.
1. Ask the DNS provider (Nayatel) to add these records and change nothing else. The MX and other mail records for the Zimbra mailboxes must stay as they are.

   | Type | Name | Value |
   |---|---|---|
   | A | `@` | `185.199.108.153` |
   | A | `@` | `185.199.109.153` |
   | A | `@` | `185.199.110.153` |
   | A | `@` | `185.199.111.153` |
   | AAAA | `@` | `2606:50c0:8000::153` |
   | AAAA | `@` | `2606:50c0:8001::153` |
   | AAAA | `@` | `2606:50c0:8002::153` |
   | AAAA | `@` | `2606:50c0:8003::153` |
   | CNAME | `www` | `asadante.github.io` |

   Any existing A, AAAA or CNAME record for `@` or `www` that points somewhere else has to be removed, or visitors will be sent to two places.
2. In Settings, then Pages, type `pavenautics.com` under "Custom domain" and press Save. GitHub adds a `CNAME` file to the branch for you.
3. Once the DNS check turns green (from a few minutes up to a day), tick "Enforce HTTPS".

The 404 page links to `/assets/...` from the site root, so it shows correctly once the site is on pavenautics.com.
