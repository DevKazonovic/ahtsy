# Chrome Web Store submission

Everything the developer dashboard needs is in this folder, and `npm run cws-listing` puts it there.

| What | Where |
| --- | --- |
| Name and summary | the package: `extName` and `extDescription` in `src/_locales/en/messages.json` |
| Description, category and images | `listing` in `listing.json`, images in `assets/` |
| Privacy tab answers | `privacy` in `listing.json` |
| Test instructions for reviewers | `testInstructions` in `listing.json`, 500 characters at most |
| Privacy policy | `PRIVACY.md`, linked from the privacy tab |

## Filling the dashboard

`npm run cws-listing` fills the Store listing, Privacy and Test instructions tabs in your own Chrome,
then reloads each tab and checks every value. It saves a draft and never submits.

1. Put `CWS_PUBLISHER_ID` and `CWS_EXTENSION_ID` in `.env`, as `.env.example` shows.
2. In Chrome, signed in to the account that owns the item, open `chrome://inspect/#remote-debugging`
   and turn remote debugging on.
3. Run `npm run cws-listing` and click **Allow** when Chrome asks.

Chrome lets no extension run on the dashboard, so the script drives Chrome through its remote
debugging port instead. Turn remote debugging off on the same page when it is done.

## Releasing

Bump `version` in `src/manifest.json` and push to `main`. The deploy workflow uploads the package and
submits the item for review, and the saved draft goes with it. The README's Automation section has
the details.

## Images

- Screenshots are 1280x800 and the promo tiles 440x280 and 1400x560, all 24-bit PNG with no alpha
  channel, which the dashboard requires. `npm run assets` regenerates them.
- The store icon is the extension's 128x128 icon: 96x96 artwork with 16 pixels of transparent padding
  on each side, as Google's image guidelines ask.
- Everything goes under **Global assets**. The item is English only, so the localized fields and both
  promo video fields stay empty.
- `popup-light.png` is the raw popup capture the screenshots and the marquee tile are built from. It
  is not uploaded.

## Data usage

Only **Website content** is ticked. Google's user data FAQ counts reading data off a page as handling
it, even when it never leaves the device, and Ahtsy reads Etsy pages twice: the result cards, to find
promoted ones, and your own listing, when you click Export. Nothing it reads is kept or sent anywhere,
so no other category applies.
