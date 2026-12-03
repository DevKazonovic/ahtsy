# Chrome Web Store submission

Everything below is copy-paste ready for the developer dashboard. Assets are in `assets/`, the
upload package is built by `npm run ext:build` into `../dist/`.

## Store listing

### Name

```text
Ahtsy
```

### Short description (132 character limit, currently 115)

```text
Tools for Etsy sellers: keep your filters on every search, hide promoted listings and export your listings as JSON.
```

**Category:** Shopping
**Language:** English

### Detailed description

```text
Ahtsy adds three tools to Etsy: your search filters on every new search, a switch that hides promoted listings, and an Export button for your own listings.

KEEP YOUR SEARCH FILTERS
Every time you start a new Etsy search, Ahtsy adds the filters you chose:
- Bestseller (is_best_seller=true)
- Instant download (instant_download=true)
- Explicit results (explicit=1)
- Newest first (order=date_desc)

Etsy loads the results with its own filter chips already ticked and sorted, exactly as if you had clicked them yourself. Filters are added when a new search term appears, not on every click. Untick one on the results page and it stays unticked until your next search. Anything you put in the URL yourself is never overwritten.

HIDE PROMOTED LISTINGS
Turn on "Hide promoted listings" and the result cards Etsy labels as ads disappear from the search page. A counter on the page says how many were hidden, and one click shows them again. It stays off until you turn it on.

EXPORT YOUR LISTINGS
On your own listing in Etsy's listing editor, an Export button sits next to "View on Etsy". One click saves the listing's link, title, description and tags as a JSON file on your computer.

CONTROL
- A master switch in the toolbar popup turns everything off in one click.
- Each filter, the promoted listings switch and the Export button have their own switch.
- A keyboard shortcut (Alt+Shift+F by default) toggles Ahtsy without opening the popup.
- The popup tells you whether the search you are looking at has your filters applied, and can apply them to the current page with one click.

SCOPE
Ahtsy runs on two kinds of Etsy page only: search results, including localised paths such as /de-en/search and category-scoped searches, and your own shop's listing editor. Every other Etsy page and every other website is untouched.

PRIVACY
No account, no tracking, no analytics, no remote code and no network requests of its own. Ahtsy reads search results only to find promoted cards, and reads your listing only when you click Export, to write the file on your computer. Nothing it reads is kept or sent anywhere. It stores only your own switch settings, synced by Chrome across your devices.

Note: "Explicit results" is Etsy's own search filter. Ahtsy only sets it in the URL, it does not host or display any content itself.

Not affiliated with, endorsed by or sponsored by Etsy, Inc. Etsy is a trademark of Etsy, Inc.
```

## Graphic assets

Screenshots and promo tiles are 1280x800 or the stated canvas size, 24-bit PNG with **no alpha
channel**, which is what the dashboard requires. The store icon is the extension's 128x128 icon: 96x96
artwork with 16 pixels of transparent padding on each side, as Google's image guidelines ask. Promo
videos are optional: leave both YouTube fields empty.

The listing page splits these into **Global assets** and **Localized assets**. The item is English
only, so upload everything under **Global** and leave the localized fields empty. If the form insists
on a localized screenshot for English, upload the same files there.

| Field | File | Size |
| --- | --- | --- |
| Store icon | `assets/store-icon-128.png` | 128x128 |
| Screenshot 1 | `assets/screenshot-1-overview.png` | 1280x800 |
| Screenshot 2 | `assets/screenshot-2-filters.png` | 1280x800 |
| Screenshot 3 | `assets/screenshot-3-promoted.png` | 1280x800 |
| Screenshot 4 | `assets/screenshot-4-export.png` | 1280x800 |
| Screenshot 5 | `assets/screenshot-5-privacy.png` | 1280x800 |
| Small promo tile | `assets/promo-small-440x280.png` | 440x280 |
| Marquee promo tile | `assets/promo-marquee-1400x560.png` | 1400x560 |

`popup-light.png` is the raw popup capture the screenshots and the marquee tile are built from. It
is not uploaded anywhere.

## Privacy practices tab

### Single purpose description

```text
Ahtsy is a set of tools for working on Etsy, and Etsy is its only focus area. It applies the user's chosen Etsy search filters to new searches, hides the search result cards Etsy itself labels as promoted, and adds an Export button to the seller's own listing editor that saves that listing's text as a JSON file. Every feature acts only on etsy.com pages, and only when the user has it switched on.
```

### Permission justifications

| Permission | Justification |
| --- | --- |
| `storage` | Stores the user's own switch settings (master on/off, one flag per filter, whether promoted listings are hidden, and whether the Export button is shown) and a per-tab note of the current search term so the extension does not re-apply filters the user has just removed. No browsing data and nothing read from a page is stored. |
| `webNavigation` | The extension needs to know when a navigation to an Etsy search URL starts so it can add the missing filter parameters before the page loads. Events are restricted to the etsy.com host permission. No other navigation is observed. |
| `*://*.etsy.com/*` (host access) | The extension only acts on Etsy search result pages and on the seller's own listing editor under etsy.com/your/shops/. This is the narrowest host pattern that covers etsy.com and its localised subdomains. No other site is accessed. |
| Content scripts | Two scripts, each limited by path, never site-wide. The first runs only on Etsy search result paths: it reads the rendered result cards to find the ones Etsy labels as promoted and hides them when the user has switched that on. The second runs only on the seller's own shop pages under etsy.com/your/shops/: it adds an Export button to Etsy's listing editor and, only when the user clicks it, reads that listing's link, title, description and tags from the editor and saves them as a JSON file through a normal browser download. Neither script makes network requests, stores what it reads, or interacts with Etsy on the user's behalf. |

**Remote code:** select "No, I am not using remote code". If a justification box appears, use:

```text
All logic ships inside the package. The extension loads no external scripts, uses no eval or new Function, embeds no remote modules, and makes no network requests of any kind.
```

**Data usage:** Tick **Website content** only, then tick the three certification boxes. Google's user
data FAQ counts reading data off a page as handling it, even when it never leaves the device, and Ahtsy
reads Etsy pages twice: the result cards, to find promoted ones, and the user's own listing, when they
click Export. Nothing read is retained past the page or transmitted, and no other category applies: no
personally identifiable information, health, financial, authentication, personal communication,
location, web history or user activity. Settings never leave the user's own Chrome sync storage.

**Privacy policy URL:**

```text
https://github.com/DevKazonovic/ahtsy/blob/main/store/PRIVACY.md
```

## Reviewer notes

```text
The extension does three things, all on etsy.com only.

1. It listens to webNavigation events limited to etsy.com, and when a navigation to an Etsy search URL starts with a new search term it redirects the tab to the same URL plus the user's chosen filter parameters (explicit, is_best_seller, instant_download, order). These are Etsy's own public search filter parameters.

2. A content script, injected only on Etsy search result paths and not site-wide, reads the rendered listing cards and hides the ones Etsy has marked as promoted. It identifies them from Etsy's own markers, including the advertising disclosure Etsy itself renders on the card. Hidden cards stay in the page and are only visually hidden, a counter on the page always states how many were hidden, and one click restores them. The feature ships switched off. The script makes no network requests, stores nothing it reads, and never clicks, favourites, carts or otherwise interacts with Etsy on the user's behalf. A card hidden before it enters the viewport may not register an advertising impression, as with any content blocker.

3. A second content script, injected only on the seller's own shop pages under etsy.com/your/shops/, adds an Export button next to "View on Etsy" in Etsy's listing editor. Only when the user clicks it, it reads that listing's link, title, description and tags from the editor form and saves them as a JSON file through a normal browser download. It makes no network requests, stores nothing it reads, and changes nothing in the listing.

To test 1 and 2: install, open https://www.etsy.com/search?q=stickers, and the address bar will show the four parameters appended. Click the toolbar icon, turn on "Hide promoted listings" under "On the results page", and the promoted cards disappear with a counter at the bottom left of the page offering to show them again. Turn the master switch off and everything reverts with no page reload.

To test 3: this needs an Etsy seller account with at least one listing. Open Shop Manager, then Listings, and open a listing to edit it. An Export button appears next to "View on Etsy", and clicking it downloads etsy-listing-<id>-<date>.json. Screenshot 4 shows the button.
```

## Before you submit

1. Register the developer account and pay the one-time fee if you have not already.
2. Put the privacy policy URL above into the privacy policy field.
3. Set a support email or support URL on the listing.
4. Upload the zip from `../dist/`.
5. Choose Public or Unlisted, and the regions you want.
