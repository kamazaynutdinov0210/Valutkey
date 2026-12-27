# Launch kit

Everything here is for the owner to publish. Nothing in it is posted, uploaded or scheduled by the project.

| What | Where | Made by |
|---|---|---|
| Logo: green, black and white shield | `logo/` | `node scripts/render-banners.mjs` |
| App icons and link preview | `../public/` | `node scripts/render-brand-images.mjs` |
| Screenshots | `screenshots/` | `node scripts/render-screenshots.mjs` |
| Banners: wide post 1600×900, header 1500×500, three square features | `banners/` | `node scripts/render-banners.mjs` |
| Announcement texts | [launch-announcement.md](launch-announcement.md) | written by hand |
| Demo video plan | [demo-storyboard.md](demo-storyboard.md) | written by hand |
| Installation guide | [../docs/USER_GUIDE.md](../docs/USER_GUIDE.md#install-vaultkey) | written by hand |

The screenshots are the real app with a made-up vault. Take them again after a visible change: build, `npm run preview`, then run the two scripts.

## Rules for anything you add

- Use real screenshots with made-up data. Never show a feature that is not there.
- Always say that it is a beta and has not been independently audited.
- Do not write “unhackable”, “military-grade”, “zero-knowledge”, “100% secure”, “audited” or “the safest”.
- Do not invent user numbers, reviews, awards or press quotes.
- Name what it can’t do yet: no autofill, no QR scanning, no leak check, no version for phones, no signature.

## Before you publish

- [ ] The checks in [docs/RELEASE.md](../docs/RELEASE.md) pass on the exact commit.
- [ ] Someone tried both `.exe` files on a real Windows computer.
- [ ] A person who knows the law where you live has read the terms and the privacy notice (`src/legal.ts`). They are plain-language drafts, not legal advice.
- [ ] GitHub private vulnerability reporting is switched on, because SECURITY.md send people there.
- [ ] You replaced `<address>` in the texts.
