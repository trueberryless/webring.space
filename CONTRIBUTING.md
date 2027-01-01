# Contributing

First off, thank you for considering contributing to `webring.space`. It's people like you that make the open source community such a great place to learn, inspire, and create.

## Development

Requires Node 24+ and pnpm.

```bash
pnpm install
pnpm dev
```

### Preview the production build locally

```bash
pnpm build && pnpm preview
```

### Checks and tests

```bash
pnpm check:all
pnpm test:e2e
```

`check:all` runs formatting, lint, typecheck, knip, `pnpm i18n:check`, `pnpm translations:check` and the unit and integration tests with coverage. `test:e2e` builds the app and runs the Playwright tests in Chromium; run `pnpm exec playwright install chromium` once first. CI runs the same checks on every pull request. See [tests/README.md](tests/README.md) for the layout, conventions and helpers.

## Translating the interface

UI strings live in [`i18n/en.json`](i18n/en.json) (the source) with one file per language beside it, such as [`i18n/de.json`](i18n/de.json). To add a language, copy `en.json`, translate the values, and register the locale in `LOCALES` in [`app/utils/i18n.ts`](app/utils/i18n.ts) with its text direction.

Messages with a count use the language's [CLDR plural categories](https://www.unicode.org/cldr/charts/latest/supplemental/language_plural_rules.html), separated by `|` in the order zero, one, two, few, many, other, keeping only the categories the language has. English has two forms (`{count} card | {count} cards`), Russian four, Arabic six and Japanese one. A message that reads the same for every count can have a single form. `pnpm i18n:check` verifies the number of forms and that every language has the same keys as `en.json`.

## Checking translations

Most translations were first drafted with AI. They are usually close, but only a native or fluent speaker can tell whether they sound natural. The app is honest about this: languages that nobody has checked yet show a small notice that links to [webring.space/translations](https://webring.space/translations).

### For translators

Open the [review page](https://webring.space/translations/review), pick your language and which part of the interface to review (such as Settings), and read it string by string next to English. Fix anything that sounds wrong right there. Each section has to stay on screen for a moment before you can confirm it, and once every section is confirmed you can approve the file. The Approve button opens a prefilled [🌐 Translation review](https://github.com/trueberryless/webring.space/issues/new?template=2_translation_check.yaml) issue, and Only send my changes opens a [✏️ Translation fix](https://github.com/trueberryless/webring.space/issues/new?template=3_translation_fix.yaml) issue that suggests your fixes without approving the file. Your progress is saved in the browser, so you can take breaks. If someone has checked the file before, the review page opens on only the strings that are new or changed since then, and you can still switch to the whole file.

[webring.space/translations](https://webring.space/translations) shows which languages have been checked and credits everyone who checked them. `pnpm i18n:check` already makes sure no language is missing a key, so a complete file can still be an unchecked AI draft.

### For maintainers

- The review page writes a JSON block into the issue with the language, the file, the commit it was reviewed at, the changed strings and, for an approval, the reviewer's fluency. GitHub issue forms can only prefill text fields, which is why this is a JSON text field and not dropdowns.
- To approve a review, add the `translation-approved` label to the issue. The [Translation review](.github/workflows/translation-review.yaml) workflow validates it (keys exist in English, placeholders and plural forms match, nothing changed on `main` since the review) and applies the changes in place, without reformatting the file. For an approval it also adds an entry (GitHub username, optional name, fluency, date, the reviewed commit, the issue number and a fingerprint for every approved string) to [`app/data/verifications`](app/data/verifications/README.md). If something is wrong, the workflow comments on the issue instead. Fix issues without a JSON block have to be applied by hand.
- All approved reviews of a language collect in the same `translations/<code>` pull request, which lists every check, credits each translator as co-author and closes all their issues. Each review gets a comment with a before/after table of its changes. Reviews of different languages never touch the same files, so these pull requests don't conflict.
- When a checked file changes later, only the strings whose English text or translation changed, and new strings, need another review. The app shows the file as "New or changed" instead of "Checked" until someone approves them, and earlier reviewers keep their credit. See [`app/data/verifications`](app/data/verifications/README.md) for how the fingerprints work.
- `pnpm translations:check` makes sure every file in `app/data/verifications` belongs to an existing translation and is well formed.

## How webring.space works

Everything lives in the accounts of the people who use it, as public records under `space.webring`, defined in [`shared/atproto/lexicons.ts`](shared/atproto/lexicons.ts):

- `space.webring.ring` is a ring, in the repo of the account that started it. Its `joinPolicy` is `open`, `approval` or `group`. A ring with `directory: "https://webring.space"` is listed on the explore page; without it the ring is unlisted, but anyone with the link can see it and join it the way its `joinPolicy` says.
- `space.webring.site` is a website in a ring, in the repo of the person who added it. It points at the ring with a strong reference. Sites are ordered by their `createdAt`, so the ring keeps its order when someone edits their site.
- `space.webring.accept` is the owner accepting a site into an `approval` ring. The owner's own sites are always listed.
- `space.webring.block` is the owner removing an account from a ring. Its sites are hidden in both kinds of rings until the block is deleted.

Private rings live in a `space.webring.private` space instead, with the ring's record key as the space key and a member list policy. The owner writes the ring record (`joinPolicy: "invite"`) into the space, invites people by adding them to the member list, and every member writes their `space.webring.site` records to their own repo in the space. Only members can see the ring. The browser talks to private rings with [`@atproto/lex-space`](https://npmx.dev/package/@atproto/lex-space) in [`app/utils/private-backend.ts`](app/utils/private-backend.ts), which needs the `space:space.webring.private` OAuth scopes. Accounts that signed in before see an "Allow private rings" button, and a PDS that refuses the scopes falls back to public rings only.

### Rings of an Atmosphere group

A ring can also belong to an [Atmosphere group](https://atmospheregroups.org/spec/), an account that several people run together. Its `space.webring.ring` record has `joinPolicy: "group"` and lives in the public repo of the group, so the explore page, ring links and icons work like for any other ring. The sites live in the `space.webring.group` space of the group, with the record key of the ring as the space key. The space is readable by anyone, but the group's host only lists sites of accounts with the `member` or `admin` role, so a site disappears when its owner leaves the group.

- To create or manage such a ring, an admin signs in as the group in a popup at the group's host ([`app/composables/useGroupRings.ts`](app/composables/useGroupRings.ts)). They stay signed in to webring.space with their own account. The app asks the group only for the `groupAccountScopes` in [`shared/atproto/collections.ts`](shared/atproto/collections.ts).
- To add a site, the browser calls `org.atgrp.requestJoin` as the visitor. Once the group has admitted them, the `space.webring.site` record goes into their own repo in the space. This needs the `groupScopes`, and accounts that signed in before see an "Allow group rings" button.
- Admins can remove a site with a `space.webring.block` record in the group's repo. This does not remove its owner from the group.
- The appview reads the space without an account in [`server/utils/group-space.ts`](server/utils/group-space.ts).

Only hosts that serve the `org.atgrp.*` lexicons work. The spec is still in beta, and a PDS only grants access to `space.webring.group` once its lexicon is published.

### The appview

The appview in [`server/utils`](server/utils) has no database. Everything public comes from [Constellation](https://constellation.microcosm.blue) and [Slingshot](https://slingshot.microcosm.blue): the explore page lists the newest backlinks to `https://webring.space` from `space.webring.ring:directory`, a ring's sites are the backlinks to the ring from `space.webring.site:ring.uri`, and records and handles are read through Slingshot. The owner's accepts and blocks come straight from their PDS. Constellation only indexes links, which is why a ring has to link the directory to be listed. The membership rules are plain functions in [`shared/webring/ring.ts`](shared/webring/ring.ts).

- `/api/rings`, `/api/rings/<actor>/<rkey>` and `/api/actors/<actor>` return JSON. Netlify's CDN caches them for a few minutes, and `?fresh` skips every cache. Each client can do that 30 times a minute, and further requests get cached data. The explore list is cached for 30 seconds and asks Constellation on every load which rings are listed, so a deleted ring leaves it within about two minutes. The person who deleted it stops seeing it right away, because [`app/utils/deleted-rings.ts`](app/utils/deleted-rings.ts) remembers it for the session.
- `/api/rings/<actor>/<rkey>/links?site=<at-uri>` opens the address of a site in the ring and answers `found`, `missing` or `unreachable`, depending on whether the HTML has one of the ring's links. It only takes the address of a site record, refuses private hosts and is cached for five minutes. The ring page shows the result to the owner of the site and to the owner of the ring. If the page has no ring links, up to three pages of the same site with "webring" in their path or link text are opened too. Links that a script adds are not found.
- `/go/<did>/<rkey>/next`, `/prev` and `/random` redirect to the nearest site that has the ring links, or to the ring page if there is none. `/go/private/<did>/<skey>/…` does the same for private rings, but without looking at the links. The `from` query, which the snippet on the ring page fills in, says which site the visitor is on. Without it the `Referer` header is used, and without either the ring starts at its first or last site.

Nobody waits for a site to be checked when they follow a ring link. [`server/utils/rotation.ts`](server/utils/rotation.ts) picks the next site from a saved copy of the ring and refreshes that copy after the response is sent. The rules are plain functions in [`shared/webring/rotation.ts`](shared/webring/rotation.ts):

- Each run reads the ring again and checks up to 12 sites, first the one the visitor came from, then the one they were sent to, then the ones checked longest ago. Opening a ring page starts the same run, and Check my site saves its result too.
- A site with the links is checked again after 12 hours, one without them after a day, or after five minutes when a visitor comes from it.
- A site that loses the links is skipped once a second check at least three hours later doesn't find them either. A site that can't be reached is skipped after three days.
- If the saved copy can't be read, the links lead to every site of the ring.

The copies are in [Netlify Blobs](https://docs.netlify.com/build/data-and-storage/netlify-blobs/) ([`server/utils/ring-store.ts`](server/utils/ring-store.ts)). Deploy previews have their own store, and outside of Netlify the copies only stay in memory. Private rings are never saved.

Writes go straight from the browser to the user's PDS through airspace. Constellation sees a new record a few seconds later, so the ring page shows joins, accepts and removals right away from a local overlay in [`app/utils/overlay.ts`](app/utils/overlay.ts).

### The appview account

To follow the links of a private ring, the server has to read its space. A space only hands out credentials to its members, so webring.space has an ATproto account of its own (the one `_lexicon.webring.space` points to works), and new private rings add it to their member list with read access only. Set these on Netlify:

- `NUXT_PUBLIC_APPVIEW_DID`: the DID of that account. The app adds it to every new private ring.
- `NUXT_APPVIEW_IDENTIFIER` and `NUXT_APPVIEW_PASSWORD`: its handle or DID and an app password, which the server uses to sign in and ask for space credentials.

Without them private rings still work in the app, but their ring links fall back to the members-only ring page, and the page says so.

### Hiding rings and accounts

Anyone can list a ring, so `NUXT_HIDDEN` on Netlify takes the ones that break the terms off webring.space. It is a list separated by commas or spaces, and a change needs a new deploy. Each entry is one of:

- a ring, as the link from a report (`https://webring.space/ring/<did>/<rkey>`) or its `at://` address. It disappears from the explore page and profiles, its page shows that it does not exist, and its ring links stop working.
- an account, as its DID. This hides all of its rings, its profile and its sites in the rings of others.

Handles don't work, because they can change. Nothing is deleted from anyone's account, and private rings are not affected. The Report this webring link on every ring page opens a prefilled [🚩 Report a webring](https://github.com/trueberryless/webring.space/issues/new?template=4_ring_report.yaml) issue.

## Settings

Accent color and language live in one `space.webring.preferences` record (record key `self`) in the private `space.webring.vault` space of the account. A change is saved on the device right away and written to the account a second later. On every sync the copy with the newer `updatedAt` wins. Accounts whose PDS has no spaces keep their settings on the device. The theme depends on the device, so it stays in `localStorage`.

## Updates

The service worker serves the app shell from its cache, so the installed app opens at once and works offline. A reload goes to the network first and shows the latest deploy, unless the network takes longer than four seconds to answer, in which case the cached shell loads instead. [`service-worker.client.ts`](app/plugins/service-worker.client.ts) checks for a new version when the app comes back to the foreground, goes online and every 30 minutes. A new version installs in the background and takes over at the next page change, or while the app is in the background and nobody is typing or has a dialog open. Mark a form, a session or anything else that only lives in memory with `data-draft` and the app won't reload under it. Mark work that must not be cut off, such as deleting all data, with `data-working`, which also postpones the switch at a page change. There is no update prompt.

## Publishing lexicons

The `space.webring.*` record schemas are defined in [`shared/atproto/lexicons.ts`](shared/atproto/lexicons.ts) and published to the account that `_lexicon.webring.space` points to. After changing them:

```bash
export AUTHORITY_IDENTITY=webring.space
export AIRSPACE_APP_PASSWORD=<app password of that account>
pnpm lexicons:plan
pnpm lexicons:publish
```

`lexicons:plan` builds the JSON into `lexicons/` and shows what would be created or updated without writing anything; it does not need the app password. `lexicons:publish` writes the changes.

Thank you for contributing! ❤️
