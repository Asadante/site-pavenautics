# Pavenautics website

The company site for pavenautics.com: plain HTML, CSS and JavaScript with no build step, so GitHub Pages serves it as it is.

## Pages

| Address | File | What it is |
|---|---|---|
| `/` | `index.html` | Home: the headline beside a wing seen from above, with air flowing over it, and the aviation standards Pavenautics complies with |
| `/careers/` | `careers/index.html` | The "We're hiring" page (it keeps its own styles and scripts inside the file) |
| `/contact/` | `contact/index.html` | Email addresses (general and jobs) |
| any missing address | `404.html` | "We can't find that page" |

`assets/site.css` and `assets/site.js` are shared by Home, Contact and the 404 page. `assets/flow.js` draws the home page's moving air. Careers keeps its own styles and scripts inside its file. `assets/` also holds the logo (colour and white), the favicon, the home-screen icon and the mouse pointer images (`cursor*.png`). `share-home.png` and `share.png` are the pictures shown when a link is shared (site and careers page).

### Link previews (WhatsApp, LinkedIn, Slack and the like)

Each page's `<head>` has Open Graph and Twitter tags: title, description, address and a 1200x630 picture. Chat apps read these without running any script, so every address in them has to be absolute and has to serve the site. They use `https://pavenautics.com/`, where the site is hosted (Nayatel cPanel). If the site ever moves to another address, change it in all four pages (`index.html`, `careers/index.html`, `contact/index.html`, `404.html`). Keep each picture under about 300 KB, as WhatsApp skips larger ones.

Chat apps keep a preview for a while after the first time a link is shared. To see a change straight away, share the link with something new on the end, such as `?v=2`.

The home page hero is drawn live in code (`assets/flow.js`): one wing seen from above, coming in from the right edge, with the air coming down over it. Green time lines move with the air and run ahead over the top of the wing, and a vortex trails from the tip. The flap runs out and back and the aileron works up and down, and the air answers them: the time lines run further ahead behind a surface that is down, the extended flap sheds a vortex from its outer end, and the tip vortex grows and shrinks with the aileron. A mouse moving over the hero pushes the air aside, as on the careers page. The drawing clears softly round the text. The careers page shows air flowing round a wing section, seen side on. Both animations stay still for anyone whose device asks for reduced motion, and stop while off screen.

On Home the logo starts 20% larger and lower, half way between the top of the page and the headline, and eases up into the bar at its usual size as the page scrolls (`.home` in `site.css`; `--shrink` and `--logo-drop` set by `site.js`).

On screens with a mouse, every page uses a paper-plane pointer drawn after the arrowhead in the logo, green and navy, which turns all green over links and buttons. Phones and tablets keep their usual touch behaviour.

The pages link `site.css`, `site.js` and `flow.js` with a `?v=` fingerprint of the file's contents. When any of them changes, update its fingerprint in every page that links it (any new value works, such as the date), so browsers fetch the new file instead of reusing an old copy with the new page.

## Changing the words or the contact details

Open the page's `index.html` and edit the text between the tags. The things most likely to change:

- **Email address**: `contact/index.html`, the `info@pavenautics.com` lines.
- **Standards on the home page**: `index.html`, the list under "Compliant with international aviation standards". List only standards Pavenautics actually meets.
- **Address and phone**: `contact/index.html` has a commented-out block, ready to fill in, just under the email lines.
- **Careers portal**: "See open roles" on the "We're hiring" page goes to https://careers.pavenautics.com/, a separate app on the same hosting. If its address changes, set `PORTAL_URL` near the bottom of `careers/index.html` and the links marked `data-portal` in the same file.

## Hosting

GitHub Pages serves this repository (`Asadante/site-pavenautics`) from the `main` branch: Settings, then Pages, then "Deploy from a branch", branch `main`, folder `/ (root)`. Until the custom domain is set up, the site is at https://asadante.github.io/site-pavenautics/.

### Publishing on Nayatel (cPanel)

pavenautics.com is hosted on Nayatel's cPanel shared hosting. To publish, upload every file except `README.md`, `.gitignore` and `.nojekyll` into `public_html`, keeping the folders. The simplest way is to zip them with the files at the top of the zip (not inside a folder), then in cPanel open File Manager, go into `public_html`, Upload the zip, select it and choose Extract. `.htaccess` comes with them: it sends `http://` and `www.` to `https://pavenautics.com`, shows `404.html` for missing addresses, and sets compression and browser caching. File Manager hides it unless Settings, then "Show Hidden Files (dotfiles)", is ticked.

### Custom domain on GitHub Pages (pavenautics.com)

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
4. The link-preview addresses already use pavenautics.com (see "Link previews" above).

The 404 page links to `/assets/...` from the site root, so it shows correctly once the site is on pavenautics.com.
