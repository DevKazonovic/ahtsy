'use strict';

(() => {
  const listing = globalThis.FilterBoostListing;
  if (!listing) return;

  const SETTINGS_KEY = 'settings';
  const BUTTON_ID = 'filter-boost-export';

  let enabled = false;
  let observer = null;
  let button = null;
  let resetTimer = 0;

  const alive = () => {
    try {
      return Boolean(chrome.runtime && chrome.runtime.id);
    } catch {
      return false;
    }
  };

  const message = (key, subs) => {
    try {
      return chrome.i18n.getMessage(key, subs) || '';
    } catch {
      return '';
    }
  };

  const wanted = (raw) => Boolean(raw) && raw.enabled !== false && raw.exportListing !== false;

  function setLabel(text) {
    if (button) button.textContent = text;
  }

  function flash(key, fallback) {
    setLabel(message(key) || fallback);
    clearTimeout(resetTimer);
    resetTimer = setTimeout(() => setLabel(message('exportLabel') || 'Export'), 2200);
  }

  function save(payload) {
    const blob = new Blob([listing.toJson(payload)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = listing.filenameFor(payload);
    anchor.style.display = 'none';
    document.body.appendChild(anchor);
    anchor.click();
    anchor.remove();
    setTimeout(() => URL.revokeObjectURL(url), 10000);
  }

  function onClick(event) {
    event.preventDefault();
    event.stopPropagation();
    if (!alive()) return;

    let payload = null;
    try {
      payload = listing.collect(document);
    } catch {
      flash('exportFailed', 'Could not read');
      return;
    }

    if (listing.isEmpty(payload)) {
      flash('exportEmpty', 'Nothing to export');
      return;
    }

    try {
      save(payload);
      flash('exportDone', 'Saved');
    } catch {
      flash('exportFailed', 'Could not read');
    }
  }

  function build() {
    const node = document.createElement('button');
    node.type = 'button';
    node.id = BUTTON_ID;
    node.className = 'filter-boost-export';
    node.textContent = message('exportLabel') || 'Export';
    node.title = message('exportTitle') || 'Download this listing as JSON';
    node.addEventListener('click', onClick);
    return node;
  }

  function place() {
    if (!enabled) return;
    const existing = document.getElementById(BUTTON_ID);
    if (existing && existing.isConnected) {
      button = existing;
      return;
    }
    if (!listing.isListingEditor(document)) return;

    const anchor = document.querySelector(listing.VIEW_LINK);
    const host = anchor ? anchor.parentNode : null;
    if (!host) return;

    button = build();
    anchor.insertAdjacentElement('afterend', button);
  }

  function remove() {
    const existing = document.getElementById(BUTTON_ID);
    if (existing) existing.remove();
    button = null;
  }

  function watch() {
    if (observer) return;
    observer = new MutationObserver(() => {
      if (!alive()) return stop();
      place();
    });
    const root = document.documentElement || document;
    observer.observe(root, { childList: true, subtree: true });
  }

  function stop() {
    if (observer) observer.disconnect();
    observer = null;
    clearTimeout(resetTimer);
    remove();
  }

  function apply(raw) {
    enabled = wanted(raw);
    if (!enabled) {
      stop();
      return;
    }
    place();
    watch();
  }

  function load() {
    if (!alive()) return;
    try {
      chrome.storage.sync.get(SETTINGS_KEY, (stored) => {
        if (chrome.runtime.lastError) return;
        apply(stored && stored[SETTINGS_KEY]);
      });
    } catch {
      // the extension was reloaded underneath us
    }
  }

  try {
    chrome.storage.onChanged.addListener((changes, area) => {
      if (area !== 'sync' || !changes[SETTINGS_KEY]) return;
      apply(changes[SETTINGS_KEY].newValue);
    });
  } catch {
    // no settings updates without a live extension context
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', load, { once: true });
  } else {
    load();
  }
})();
