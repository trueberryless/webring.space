# webring.space

[![Nuxt UI](https://img.shields.io/badge/Made%20with-Nuxt%20UI-00DC82?logo=nuxt&labelColor=020420)](https://ui.nuxt.com)
[![Netlify Status](https://api.netlify.com/api/v1/badges/e64d7b56-ae82-44ad-9367-f4ac67c090f2/deploy-status)](https://app.netlify.com/projects/webring-space/deploys)

webring.space lets anyone with an atmosphere account start a webring or put their website into one. A webring is a circle of personal websites that link to each other, so visitors can hop from one site to the next. Every ring, every site in it and every decision of a ring's owner is a record in the account of the person who made it, built on [ATproto](https://atproto.com). Private rings live in [atproto spaces](https://atproto.com/guides/spaces) that only their members can read. webring.space reads those records from the network and turns them into ring pages and prev/next links. It has no database, only a saved copy of each ring's site list and whether those sites have the ring links. Try it at [webring.space](https://webring.space).

## Features

- Start a ring that everyone can find, one only people with the link see, or a private ring for the people you invite
- Decide whether new sites are listed right away or after you accept them
- Join a ring with your site, edit it or leave again at any time
- Remove sites from your ring, and unblock their owners later
- Copy a snippet of plain HTML links for your site, with no script and no tracking, and check that your site has them
- Prev, next and random links that only lead to sites with the ring links, even as people join and leave
- Sign in with any ATproto account, on Bluesky or your own PDS
- Dark and light mode, accent colors and full keyboard support
- Interface translations that native speakers can review

## Translations

The English text is written by hand. The other languages are drafted with AI and checked by native speakers one by one on the [review page](https://webring.space/translations/review). Until someone has checked a language, the app marks it as an AI draft. See [Checking translations](CONTRIBUTING.md#checking-translations) for how reviews work.

## AI disclosure

webring.space is built by one developer with a lot of help from AI:

- Much of the code was written with the help of AI. A person reviews, tests and ships every change, and is responsible for it.
- Interface translations are first drafted with AI. Until a native or fluent speaker has checked a language, the app marks it as an AI draft and asks speakers of that language for help. Checks are recorded in [`app/data/verifications`](app/data/verifications/README.md).

Contributions made with AI tools are welcome too, as long as they are disclosed in the pull request and reviewed by the person opening it.

## License

Licensed under the MIT license, Copyright © trueberryless.

See [LICENSE](https://github.com/trueberryless/webring.space/blob/main/LICENSE) for more information.

Made with ❤️
