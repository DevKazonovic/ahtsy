'use strict';

globalThis.FilterBoostListing = (() => {
  const TITLE = '#listing-title-input, textarea[name="title"]';
  const DESCRIPTION = '#listing-description-textarea, textarea[name="description"]';
  const VIEW_LINK = 'a[data-view-on-etsy-button]';
  const TAG_REMOVE = 'button[aria-label]';
  const PILL = '.le-pill';
  const TAG_LABEL = /^delete tag\s+/i;

  const clean = (value) => (typeof value === 'string' ? value.trim() : '');

  function fieldValue(doc, selector) {
    const node = doc.querySelector(selector);
    if (!node) return '';
    const raw = typeof node.value === 'string' ? node.value : node.textContent;
    return typeof raw === 'string' ? raw.replace(/\s+$/, '').replace(/^\s+/, '') : '';
  }

  function directText(node) {
    let text = '';
    for (const child of node.childNodes) {
      if (child.nodeType === 3) text += child.nodeValue;
    }
    return clean(text);
  }

  function tagsOf(doc) {
    const labelled = [];
    for (const button of doc.querySelectorAll(TAG_REMOVE)) {
      const label = button.getAttribute('aria-label') || '';
      if (!TAG_LABEL.test(label)) continue;
      const tag = clean(label.replace(TAG_LABEL, ''));
      if (tag) labelled.push(tag);
    }
    if (labelled.length) return labelled;

    const pills = doc.querySelectorAll(PILL);
    const fallback = [];
    for (const pill of pills) {
      const tag = directText(pill);
      if (tag) fallback.push(tag);
    }
    return fallback;
  }

  function linkOf(doc) {
    const anchor = doc.querySelector(VIEW_LINK);
    const href = anchor ? anchor.getAttribute('href') || '' : '';
    return href ? href.split('?')[0] : '';
  }

  function listingIdOf(link) {
    const match = /\/listing\/(\d+)/.exec(link || '');
    return match ? match[1] : '';
  }

  function isListingEditor(doc) {
    return Boolean(doc.querySelector(TITLE) && doc.querySelector(DESCRIPTION));
  }

  function collect(doc, now) {
    const link = linkOf(doc);
    return {
      listingId: listingIdOf(link),
      title: fieldValue(doc, TITLE),
      description: fieldValue(doc, DESCRIPTION),
      tags: tagsOf(doc),
      link,
      exportedAt: new Date(now || Date.now()).toISOString(),
    };
  }

  function isEmpty(payload) {
    return !payload.title && !payload.description && !payload.tags.length;
  }

  function toJson(payload) {
    return JSON.stringify(
      {
        link: payload.link,
        title: payload.title,
        description: payload.description,
        tags: payload.tags,
      },
      null,
      2
    );
  }

  function filenameFor(payload) {
    const stamp = payload.exportedAt.slice(0, 10);
    return payload.listingId ? `etsy-listing-${payload.listingId}-${stamp}.json` : `etsy-listing-${stamp}.json`;
  }

  return {
    TITLE,
    DESCRIPTION,
    VIEW_LINK,
    collect,
    tagsOf,
    linkOf,
    listingIdOf,
    isListingEditor,
    isEmpty,
    toJson,
    filenameFor,
  };
})();
