// Enhancements only. Every page reads and navigates the same without this file.
(() => {
  // The appearance button stays hidden unless the kit's script can fill its popover.
  const pop = document.getElementById('appearance-pop');
  if (pop && window.Xxd && window.Xxd.mountAppearance) {
    window.Xxd.mountAppearance(pop);
    delete document.querySelector('.xxd-appearance-btn').dataset.pending;
  }

  const { langKey: LANG_KEY, guessKey: GUESS_KEY, seenKey: SEEN_KEY } = document.body.dataset;
  // The reader's own records, kept in this browser only. Without storage they read empty and writes are dropped.
  const readStore = (key, empty) => {
    try {
      return JSON.parse(localStorage.getItem(key)) ?? empty;
    } catch {
      return empty;
    }
  };
  const writeStore = (key, value) => {
    try {
      localStorage.setItem(key, JSON.stringify(value));
    } catch {}
  };
  const guessed = (id, choice) => writeStore(GUESS_KEY, { ...readStore(GUESS_KEY, {}), [id]: choice });
  // Studies the reader opened, newest first. A study page counts as soon as it opens; the quick look when it shows one.
  const markSeen = (id) => id && writeStore(SEEN_KEY, [id, ...readStore(SEEN_KEY, []).filter((x) => x !== id)].slice(0, 500));
  markSeen(document.querySelector('.story')?.dataset.id);
  // The head script marked every wall before the first paint. A page brought back by Back from the page cache, or a
  // record changed in another tab, marks them again.
  const walls = () => document.querySelectorAll('[data-wall]');
  const remark = () => {
    for (const w of walls()) window.restoreMine?.(w);
    document.dispatchEvent(new Event('mine'));
  };
  addEventListener('pageshow', (e) => e.persisted && remark());
  addEventListener('storage', (e) => (e.key === GUESS_KEY || e.key === SEEN_KEY) && remark());

  // The language menu works on <details> without JS; enhance it with Escape, outside click and arrow keys.
  const lang = document.querySelector('.site-lang__details');
  if (lang) {
    const summary = lang.querySelector('summary');
    const menu = lang.querySelector('.xxd-menu');
    if (summary && menu) {
      const items = () => [...menu.querySelectorAll('[role="menuitem"]')];
      let openFromKey = false;

      summary.addEventListener('click', (e) => {
        openFromKey = e.detail === 0;
      });

      summary.addEventListener('keydown', (e) => {
        if (e.key !== 'ArrowDown' && e.key !== 'ArrowUp') return;
        e.preventDefault();
        openFromKey = false;
        lang.open = true;
        const list = items();
        (e.key === 'ArrowDown' ? list[0] : list[list.length - 1])?.focus();
      });

      // Another language keeps the reader where they are: the same page, or the study open in the quick look, with the
      // same topic, direction, strength and shared list. The search words are in this language, so they stay behind.
      // The choice is remembered for the root address, which otherwise follows the browser's language.
      const here = menu.querySelector('[aria-current="true"]');
      const code = (a) => new URL(a.href).pathname.split('/')[1];
      const retarget = () => {
        if (!here || document.body.dataset.page === 'notfound') return;
        const rest = location.pathname.slice(code(here).length + 1);
        const params = new URLSearchParams(location.search);
        for (const key of [...params.keys()]) if (!['topic', 'direction', 'grade', 'ids'].includes(key)) params.delete(key);
        const query = params.toString();
        for (const a of items()) a.href = `/${code(a)}${rest}${query ? `?${query}` : ''}`;
      };
      menu.addEventListener('click', (e) => {
        const a = e.target.closest?.('[role="menuitem"]');
        if (!a) return;
        retarget();
        try {
          localStorage.setItem(LANG_KEY, code(a));
        } catch {}
      });
      menu.addEventListener('pointerdown', retarget);
      menu.addEventListener('focusin', retarget);

      lang.addEventListener('toggle', () => {
        if (lang.open) retarget();
        const fromKey = openFromKey;
        openFromKey = false;
        if (lang.open && fromKey) (menu.querySelector('[aria-current="true"]') || items()[0])?.focus();
      });

      document.addEventListener('keydown', (e) => {
        if (lang.open && e.key === 'Escape') {
          e.preventDefault();
          lang.open = false;
          summary.focus();
        }
      });

      menu.addEventListener('keydown', (e) => {
        if (e.key !== ' ') return;
        const item = e.target.closest?.('[role="menuitem"]');
        if (item) {
          e.preventDefault();
          item.click();
        }
      });

      document.addEventListener('pointerdown', (e) => {
        if (lang.open && !lang.contains(e.target)) lang.open = false;
      });

      lang.addEventListener('focusout', (e) => {
        if (lang.open && e.relatedTarget && !lang.contains(e.relatedTarget)) lang.open = false;
      });
    }
  }

  // Guess the study: one question at a time in random order. Without this, every answer sits in a <details>.
  const fill = (text, vars) => text.replace(/\{(\w+)\}/g, (m, k) => (k in vars ? String(vars[k]) : m));
  const shuffle = (list) => {
    for (let i = list.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [list[i], list[j]] = [list[j], list[i]];
    }
    return list;
  };
  for (const box of document.querySelectorAll('[data-quiz]')) {
    const d = box.dataset;
    const items = [...box.querySelectorAll('.quiz-item')];
    const round = Math.min(Number(d.round), items.length);
    const list = box.querySelector('[data-quiz-list]');
    const progress = box.querySelector('[data-quiz-progress]');
    const nextWrap = box.querySelector('[data-quiz-next-wrap]');
    const next = box.querySelector('[data-quiz-next]');
    const end = box.querySelector('[data-quiz-end]');
    const pastLine = box.querySelector('[data-quiz-history]');
    // Questions the reader has not guessed yet, here or on a wall, come first; each in random order.
    const fresh = () => {
      const past = readStore(GUESS_KEY, {});
      return [...shuffle(items.filter((x) => !past[x.dataset.id])), ...shuffle(items.filter((x) => past[x.dataset.id]))];
    };
    const tally = () => {
      const past = readStore(GUESS_KEY, {});
      const mine = items.filter((x) => past[x.dataset.id]);
      pastLine.textContent = fill(pastLine.dataset.text, { n: mine.length, right: mine.filter((x) => past[x.dataset.id] === x.dataset.answer).length });
      pastLine.hidden = mine.length === 0;
    };
    let deck = fresh();
    let pos = 0;
    let n = 0;
    let right = 0;
    let results = [];

    const ask = () => {
      if (pos >= deck.length) {
        deck = fresh();
        pos = 0;
      }
      const item = deck[pos++];
      n++;
      for (const x of items) x.hidden = x !== item;
      delete item.dataset.result;
      item.querySelector('.quiz-reveal').open = false;
      for (const b of item.querySelectorAll('[data-choice]')) {
        b.removeAttribute('aria-pressed');
        b.dataset.variant = 'outline';
      }
      progress.textContent = fill(d.progress, { n, total: round });
      progress.hidden = round < 2;
      nextWrap.hidden = true;
    };

    const begin = () => {
      deck = fresh();
      pos = 0;
      tally();
      n = 0;
      right = 0;
      results = [];
      list.hidden = false;
      end.hidden = true;
      ask();
    };

    const finish = () => {
      list.hidden = true;
      progress.hidden = true;
      nextWrap.hidden = true;
      end.querySelector('[data-quiz-score]').textContent = fill(d.score, { right, total: round });
      end.querySelector('[data-quiz-dots]').replaceChildren(
        ...results.map((ok) => Object.assign(document.createElement('span'), { className: ok ? 'quiz-dot quiz-dot--right' : 'quiz-dot' })),
      );
      end.querySelector('[data-quiz-tier]').textContent = right >= round * 0.8 ? d.tierHigh : right >= round * 0.5 ? d.tierMid : d.tierLow;
      end.hidden = false;
      end.focus();
    };

    for (const item of items) {
      item.querySelector('.quiz-choices').hidden = false;
      item.addEventListener('click', (e) => {
        const chosen = e.target.closest('[data-choice]');
        if (!chosen || item.dataset.result) return;
        const ok = chosen.dataset.choice === item.dataset.answer;
        if (ok) right++;
        item.dataset.result = ok ? 'right' : 'wrong';
        chosen.setAttribute('aria-pressed', 'true');
        for (const b of item.querySelectorAll('[data-choice]')) if (b.dataset.choice === item.dataset.answer) b.dataset.variant = 'primary';
        results.push(ok);
        guessed(item.dataset.id, chosen.dataset.choice);
        tally();
        item.querySelector('[data-quiz-result]').textContent = ok ? d.right : d.wrong;
        item.querySelector('.quiz-reveal').open = true;
        next.textContent = n >= round ? d.finish : d.next;
        nextWrap.hidden = false;
      });
    }

    next.addEventListener('click', () => {
      if (n < round) {
        ask();
        deck[pos - 1].querySelector('[data-choice]').focus();
      } else finish();
    });

    const share = end.querySelector('[data-quiz-share]');
    const shareLabel = share.querySelector('span');
    const shareText = shareLabel.textContent;
    end.querySelector('[data-quiz-again]').addEventListener('click', () => {
      shareLabel.textContent = shareText;
      begin();
      deck[pos - 1].querySelector('[data-choice]').focus();
    });
    share.addEventListener('click', async () => {
      try {
        await navigator.clipboard.writeText(fill(d.share, { right, total: round, url: location.origin + location.pathname }));
        shareLabel.textContent = d.copied;
      } catch {
        // The clipboard can be blocked; the score stays on screen either way.
      }
    });

    box.dataset.quizJs = '';
    begin();
  }

  // My list: study ids saved in this browser, newest first. The pages carry every label; only the ids are stored.
  // Without storage (blocked, or private mode in some browsers) every part of the list stays hidden.
  // Set once storage works; the quick look calls it after it points its button at another study.
  let savedSync = () => {};
  const savedKey = document.body.dataset.savedKey;
  const store = (() => {
    try {
      localStorage.setItem(`${savedKey}-probe`, '1');
      localStorage.removeItem(`${savedKey}-probe`);
      return localStorage;
    } catch {
      return null;
    }
  })();
  if (store) {
    const read = () => {
      try {
        const v = JSON.parse(store.getItem(savedKey) || '[]');
        return Array.isArray(v) ? v.filter((id) => typeof id === 'string') : [];
      } catch {
        return [];
      }
    };
    const views = [];
    const write = (ids) => {
      try {
        store.setItem(savedKey, JSON.stringify(ids));
      } catch {
        // A full store keeps the old list; the views below still show what was asked for.
      }
      for (const view of views) view(ids);
    };
    const toast = (message, action) => window.Xxd?.toast?.(message, action ? { action } : {});
    // Puts an id back where it was, so undo restores the order too.
    const putBack = (id, at) => {
      const ids = read().filter((x) => x !== id);
      ids.splice(Math.min(at, ids.length), 0, id);
      write(ids);
    };
    const remove = (id, d) => {
      const ids = read();
      const at = ids.indexOf(id);
      write(ids.filter((x) => x !== id));
      toast(d.removed, { label: d.undo, onClick: () => putBack(id, at) });
    };
    addEventListener('storage', (e) => {
      if (e.key === savedKey) for (const view of views) view(read());
    });

    const headerLink = document.querySelector('[data-saved-link]');
    if (headerLink) {
      const badge = headerLink.querySelector('[data-saved-badge]');
      views.push((ids) => {
        badge.textContent = String(ids.length);
        badge.hidden = !ids.length;
        headerLink.setAttribute('aria-label', fill(headerLink.dataset.label, { count: ids.length }));
      });
    }

    // Every add-to-list button, including the quick look's, whose study changes each time it opens.
    const saveButtons = () => document.querySelectorAll('[data-save]');
    views.push((ids) => {
      for (const button of saveButtons()) {
        const d = button.dataset;
        const on = ids.includes(d.save);
        button.setAttribute('aria-pressed', String(on));
        button.dataset.variant = on ? 'primary' : 'outline';
        button.querySelector('[data-save-label]').textContent = on ? d.on : d.off;
      }
    });
    document.addEventListener('click', (e) => {
      const button = e.target.closest('[data-save]');
      if (!button || !button.dataset.save) return;
      const d = button.dataset;
      const ids = read();
      if (ids.includes(d.save)) remove(d.save, d);
      else {
        write([d.save, ...ids]);
        toast(d.added, { label: d.open, onClick: () => location.assign(d.href) });
      }
    });
    for (const button of saveButtons()) button.closest('[data-save-wrap]').hidden = false;
    savedSync = () => {
      const ids = read();
      for (const view of views) view(ids);
    };

    const box = document.querySelector('[data-saved]');
    if (box) {
      const d = box.dataset;
      const list = box.querySelector('[data-saved-list]');
      const cards = new Map([...list.children].map((li) => [li.dataset.id, li]));
      const known = (ids) => [...new Set(ids)].filter((id) => cards.has(id));
      const plural = new Intl.PluralRules(document.documentElement.lang);
      const counted = (n) => fill(plural.select(n) === 'one' ? d.one : d.other, { count: n });
      const from = box.querySelector('[data-saved-from]');
      const count = box.querySelector('[data-saved-count]');
      const empty = box.querySelector('[data-saved-empty]');
      const shareWrap = box.querySelector('[data-saved-share-wrap]');
      const summary = box.querySelector('[data-saved-summary]');
      const summaryItems = [...summary.querySelectorAll('[data-summary]')];
      // A shared link (?ids=a,b) shows its own studies until the reader keeps them.
      const param = new URLSearchParams(location.search).get('ids');
      let shared = param ? known(param.split(',')) : [];
      if (!shared.length) shared = null;

      const show = () => {
        const ids = shared ?? known(read());
        for (const li of cards.values()) li.hidden = true;
        for (const id of ids) {
          const li = cards.get(id);
          li.hidden = false;
          list.append(li);
        }
        count.textContent = counted(ids.length);
        count.hidden = !ids.length;
        // How many of the shown studies helped, harmed, showed no effect or were mixed.
        for (const item of summaryItems) {
          const n = ids.filter((id) => cards.get(id).dataset.direction === item.dataset.summary).length;
          item.querySelector('[data-n]').textContent = String(n);
          item.hidden = !n;
        }
        summary.hidden = !ids.length;
        empty.hidden = ids.length > 0;
        shareWrap.hidden = !ids.length || shared !== null;
        list.toggleAttribute('data-shared', shared !== null);
        from.hidden = shared === null;
        if (shared) box.querySelector('[data-saved-from-text]').textContent = fill(d.shared, { count: counted(shared.length) });
      };
      views.push(show);

      list.addEventListener('click', (e) => {
        const button = e.target.closest('[data-unsave]');
        if (!button) return;
        const li = button.closest('li');
        // Keep focus in the list: the next card's button, else the previous one, else the empty state.
        const visible = [...cards.values()].filter((x) => !x.hidden);
        const i = visible.indexOf(li);
        const nextLi = visible[i + 1] ?? visible[i - 1];
        remove(li.dataset.id, d);
        (nextLi?.querySelector('[data-unsave]') ?? empty).focus();
      });

      box.querySelector('[data-saved-keep]').addEventListener('click', () => {
        const mine = read();
        write([...shared.filter((id) => !mine.includes(id)), ...mine]);
        shared = null;
        history.replaceState(null, '', location.pathname);
        show();
        toast(d.kept);
      });

      box.querySelector('[data-saved-share]').addEventListener('click', async () => {
        try {
          await navigator.clipboard.writeText(`${location.origin}${location.pathname}?ids=${known(read()).join(',')}`);
          toast(d.copied);
        } catch {
          // The clipboard can be blocked; the list stays as it was.
        }
      });

      document.querySelector('[data-saved-nojs]').hidden = true;
      box.hidden = false;
    }

    const ids = read();
    for (const view of views) view(ids);
  }


  // The saved page says what else this browser remembers about the reader, and clears it in one go.
  const historyBox = document.querySelector('[data-history]');
  if (historyBox && (Object.keys(readStore(GUESS_KEY, {})).length || readStore(SEEN_KEY, []).length)) {
    historyBox.hidden = false;
    historyBox.querySelector('[data-history-clear]').addEventListener('click', (e) => {
      try {
        localStorage.removeItem(GUESS_KEY);
        localStorage.removeItem(SEEN_KEY);
      } catch {}
      window.Xxd?.toast?.(e.currentTarget.dataset.cleared);
      historyBox.hidden = true;
    });
  }

  // A missing address that is close to a study's or a topic's (a typo, a letter dropped) gets "were you looking for".
  const guessBox = document.querySelector('[data-notfound-guess]');
  if (guessBox) {
    const known = JSON.parse(document.querySelector('[data-notfound-known]').textContent);
    const slug = decodeURIComponent(location.pathname).toLowerCase().split('/').filter(Boolean).pop() ?? '';
    // Edit distance between two short strings, one row at a time.
    const distance = (a, b) => {
      let row = [...Array(b.length + 1).keys()];
      for (let i = 1; i <= a.length; i++) {
        const next = [i];
        for (let j = 1; j <= b.length; j++) next[j] = Math.min(row[j] + 1, next[j - 1] + 1, row[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
        row = next;
      }
      return row[b.length];
    };
    const best = known.map(([id, href, label]) => ({ href, label, d: distance(slug, id) })).sort((a, b) => a.d - b.d)[0];
    if (slug.length > 2 && best && best.d <= Math.max(2, Math.floor(slug.length / 4))) {
      const a = guessBox.querySelector('a');
      a.href = best.href;
      a.textContent = best.label;
      guessBox.hidden = false;
    }
  }

  // Share: the system share sheet on touch devices that have one, else copy the address. Inside the quick look the
  // address is the study's own, so the same code shares whichever study is showing.
  const canShare = typeof navigator.share === 'function' && matchMedia('(pointer: coarse)').matches;
  if (canShare || navigator.clipboard) {
    for (const wrap of document.querySelectorAll('[data-share-wrap]')) wrap.hidden = false;
    document.addEventListener('click', async (e) => {
      const button = e.target.closest?.('[data-share]');
      if (!button) return;
      const url = location.origin + location.pathname;
      if (canShare) return navigator.share({ title: document.title, url }).catch(() => {});
      try {
        await navigator.clipboard.writeText(url);
        window.Xxd?.toast?.(button.dataset.copied, { within: button.closest('dialog') ?? undefined });
      } catch {
        // The clipboard can be blocked; the address bar still has the link.
      }
    });
  }

  // Guess cards on a wall: pick a direction and the answer opens in place. Without this, it sits in a <details>.
  // The guess is remembered, so the card shows its result on any later visit (the head script restores it).
  for (const card of document.querySelectorAll('.tile--guess')) {
    card.addEventListener('click', (e) => {
      const chosen = e.target.closest('[data-choice]');
      if (!chosen || card.dataset.result) return;
      const li = card.closest('li');
      window.answerGuess(li, chosen.dataset.choice);
      guessed(li.dataset.id, chosen.dataset.choice);
    });
  }

  // Masonry: each card spans as many 4px grid rows as its height needs, so the columns fill from the shortest while
  // every card keeps its place in the DOM, and with it the reading and Tab order. The packing function is inline in the
  // page head so the wall can pack before the first paint; a card that changes size (a filter, an opened answer, a new
  // column width) packs its wall again here.
  const pack = window.packWall;
  for (const host of document.querySelectorAll('[data-wall]')) {
    let queued = false;
    const again = () => {
      if (queued) return;
      queued = true;
      requestAnimationFrame(() => {
        queued = false;
        pack(host);
      });
    };
    const watch = new ResizeObserver(again);
    for (const li of host.children) watch.observe(li);
    pack(host);
  }

  const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)');

  // The side rail on wide screens. The reader's choice, expanded (the default) or collapsed, is kept per device; the head
  // script already applied it before the first paint. Collapsed, the rail opens over the page while a mouse or pen rests
  // on it for 150 ms or the keyboard is in it, and closes when they leave or on Esc. A menu open inside it keeps it open.
  const side = document.querySelector('.site-side');
  const railToggle = document.querySelector('[data-rail-toggle]');
  if (side && railToggle) {
    const RAIL = 'healthy-rail';
    const root = document.documentElement;
    const wide = matchMedia('(min-width: 1024px)');
    const label = railToggle.querySelector('[data-rail-label]');
    let peek = 'none';
    let timer = 0;
    const collapsed = () => root.classList.contains('rail-collapsed');
    const setPeek = (next) => {
      clearTimeout(timer);
      peek = wide.matches && collapsed() ? next : 'none';
      side.toggleAttribute('data-peek', peek !== 'none');
    };
    const render = () => {
      label.textContent = collapsed() ? railToggle.dataset.expand : railToggle.dataset.collapse;
      setPeek('none');
    };
    const choose = (shut) => {
      root.classList.toggle('rail-collapsed', shut);
      try {
        if (shut) localStorage.setItem(RAIL, 'collapsed');
        else localStorage.removeItem(RAIL);
      } catch {}
      render();
    };
    const holding = () => side.matches(':hover') || side.querySelector('details[open]') || side.contains(document.activeElement && document.querySelector(':focus-visible'));
    railToggle.addEventListener('click', () => choose(!collapsed()));
    // [ toggles it, as in many apps; not while typing or with a dialog open.
    document.addEventListener('keydown', (e) => {
      if (e.key !== '[' || e.metaKey || e.ctrlKey || e.altKey || !wide.matches || document.querySelector('dialog[open]')) return;
      if (e.target.closest?.('input, textarea, select, [contenteditable]')) return;
      e.preventDefault();
      choose(!collapsed());
    });
    side.addEventListener('pointerenter', (e) => {
      if (e.pointerType === 'touch' || !collapsed() || peek !== 'none') return;
      clearTimeout(timer);
      timer = setTimeout(() => setPeek('hover'), 150);
    });
    side.addEventListener('pointerleave', () => {
      clearTimeout(timer);
      if (peek === 'hover' && !side.querySelector('details[open]') && !side.contains(document.querySelector(':focus-visible'))) setPeek('none');
    });
    side.addEventListener('focusin', () => {
      if (collapsed() && side.contains(document.querySelector(':focus-visible'))) setPeek('focus');
    });
    side.addEventListener('focusout', () =>
      setTimeout(() => {
        if (!side.contains(document.activeElement) && !side.matches(':hover') && !side.querySelector('details[open]')) setPeek('none');
      }),
    );
    side.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && peek !== 'none' && !side.querySelector('details[open]')) setPeek('none');
    });
    side.addEventListener('toggle', (e) => {
      if (!e.target.open && !holding()) setPeek('none');
    }, true);
    addEventListener('storage', (e) => {
      if (e.key === RAIL) {
        root.classList.toggle('rail-collapsed', e.newValue === 'collapsed');
        render();
      }
    });
    wide.addEventListener('change', render);
    render();
  }

  // Wall filters: topic and direction chips, a strength menu and a search box, all in the URL so a filtered wall can be
  // shared and survives a reload. Each chip counts what it would show with the other filters as they are.
  const form = document.querySelector('[data-filter]');
  const list = document.querySelector('[data-filter-list]');
  if (form && list) {
    const count = document.querySelector('[data-filter-count]');
    const empty = document.querySelector('[data-filter-empty]');
    const reset = document.querySelector('[data-filter-reset]');
    const chips = [...document.querySelectorAll('[data-set]')];
    const search = form.elements.q;
    const normalize = (s) => s.normalize('NFKC').toLowerCase();
    const items = [...list.children].map((el) => ({ el, text: normalize(`${el.textContent} ${el.dataset.search ?? ''}`) }));
    const fields = ['q', 'topic', 'grade', 'direction'];
    const value = (name) => form.elements[name].value.trim();
    const loosen = empty.querySelector('[data-filter-loosen]');
    const plural = new Intl.PluralRules(document.documentElement.lang);
    // "Only unread" hides the studies already opened. It is the reader's own view, so it stays out of the URL.
    const unseen = document.querySelector('[data-unseen]');
    let unread = false;
    const counted = (n) => fill(plural.select(n) === 'one' ? empty.dataset.one : empty.dataset.other, { count: n });
    // Whether a card passes every filter except `skip`, with `over` standing in for the current values.
    const matches = ({ el, text }, skip, over = {}) => {
      const v = (name) => (name in over ? over[name] : value(name));
      const words = skip === 'q' ? [] : normalize(v('q')).split(/\s+/).filter(Boolean);
      return (
        !(unread && el.hasAttribute('data-seen')) &&
        ['topic', 'grade', 'direction'].every((name) => name === skip || !v(name) || el.dataset[name] === v(name)) &&
        words.every((w) => text.includes(w))
      );
    };
    const label = (name) =>
      name === 'q'
        ? value('q')
        : name === 'grade'
          ? form.elements.grade.selectedOptions[0].textContent
          : (chips.find((c) => c.dataset.set === name && c.dataset.value === value(name))?.dataset.label ?? value(name));

    const apply = () => {
      let shown = 0;
      for (const item of items) {
        const match = matches(item);
        item.el.hidden = !match;
        if (match) shown++;
      }
      for (const chip of chips) {
        const { set, value: v } = chip.dataset;
        const n = items.filter((item) => matches(item, undefined, { [set]: v })).length;
        chip.setAttribute('aria-pressed', String(value(set) === v));
        chip.querySelector('[data-n]').textContent = String(n);
        chip.toggleAttribute('data-empty', n === 0);
      }
      count.textContent = fill(count.dataset.filterCount, { shown, total: items.length });
      empty.hidden = shown > 0;
      reset.hidden = !fields.some((name) => value(name));
      // With nothing shown, offer to drop each filter that would bring studies back, saying how many.
      loosen.replaceChildren(
        ...(shown
          ? []
          : fields
              .filter((name) => value(name))
              .map((name) => [name, items.filter((item) => matches(item, name)).length])
              .filter(([, n]) => n)
              .map(([name, n]) => {
                const button = Object.assign(document.createElement('button'), {
                  type: 'button',
                  className: 'xxd-btn',
                  textContent: fill(empty.dataset.loosen, { value: label(name), count: counted(n) }),
                });
                button.dataset.variant = 'outline';
                button.dataset.size = 'sm';
                button.addEventListener('click', () => {
                  form.elements[name].value = '';
                  apply();
                  list.querySelector('li:not([hidden]) a')?.focus();
                });
                return button;
              })),
      );
      const params = new URLSearchParams();
      for (const name of fields) if (value(name)) params.set(name, value(name));
      const query = params.toString();
      history.replaceState(history.state, '', query ? `?${query}` : location.pathname);
    };

    // After a chip changes the wall, a reader scrolled deep into it lands back on its first card.
    const toTop = () => {
      const sticky = document.querySelector('.dock-topics');
      const top = list.getBoundingClientRect().top - (sticky ? sticky.offsetHeight : 0) - 12;
      if (top < 0) scrollBy({ top, behavior: reduceMotion.matches ? 'auto' : 'smooth' });
    };

    for (const chip of chips) {
      chip.addEventListener('click', () => {
        const field = form.elements[chip.dataset.set];
        // Pressing the chosen chip again goes back to all.
        field.value = field.value === chip.dataset.value ? '' : chip.dataset.value;
        apply();
        toTop();
      });
    }

    const initial = new URLSearchParams(location.search);
    for (const name of fields) {
      const v = initial.get(name);
      if (v === null) continue;
      const known =
        name === 'q' ||
        (name === 'grade' ? [...form.elements.grade.options].some((o) => o.value === v) : chips.some((c) => c.dataset.set === name && c.dataset.value === v));
      if (known) form.elements[name].value = v;
    }
    unseen?.addEventListener('click', () => {
      unread = !unread;
      unseen.setAttribute('aria-pressed', String(unread));
      apply();
      toTop();
    });
    document.addEventListener('mine', () => unread && apply());
    form.addEventListener('input', apply);
    form.addEventListener('submit', (e) => e.preventDefault());
    // A hidden input's value is its default, so the form's reset leaves the chips' choices in place: clear them here.
    form.addEventListener('reset', () =>
      setTimeout(() => {
        for (const name of ['topic', 'direction']) form.elements[name].value = '';
        apply();
      }),
    );
    // "/" jumps to the search box from anywhere on the page, as on most sites with search.
    document.addEventListener('keydown', (e) => {
      if (e.key !== '/' || e.metaKey || e.ctrlKey || e.altKey || document.querySelector('dialog[open]')) return;
      if (e.target.closest?.('input, textarea, select, [contenteditable]')) return;
      e.preventDefault();
      search.focus();
    });
    apply();
  }

  // The quick look. A card's study opens over the wall from the study page's own [data-peek] part. Its URL becomes the
  // study's, so Back closes it, a reload lands on the full page, and a copied link works. Previous and next walk the
  // cards as the wall shows them now. A modifier click, or a page without the dialog, opens the study page as usual.
  const dialog = document.querySelector('[data-peek-dialog]');
  if (dialog && typeof dialog.showModal === 'function') {
    const body = dialog.querySelector('[data-peek-body]');
    const pos = dialog.querySelector('[data-peek-pos]');
    const full = dialog.querySelector('[data-peek-full]');
    const save = dialog.querySelector('[data-save]');
    const walls = [...document.querySelectorAll('[data-wall]')];
    const pageTitle = document.title;
    const rtl = document.documentElement.dir === 'rtl';
    const cache = new Map();
    let current = null;
    body.tabIndex = -1;

    // Cards link relative to the wall page. While the quick look is open the address bar holds a study's URL, so resolve
    // against the wall's own address, taken before anything changed it.
    const home = new URL(location.href);
    const urlOf = (li) => new URL(li.dataset.href, home);
    const cardOf = (id) => walls.map((w) => w.querySelector(`:scope > li[data-id="${CSS.escape(id)}"]`)).find(Boolean);
    // An unanswered guess is skipped, so stepping never gives its answer away.
    const order = () => walls.flatMap((w) => [...w.children]).filter((li) => !li.hidden && li.dataset.href && !(li.dataset.kind === 'guess' && !li.dataset.result));

    const load = (url) => {
      const key = url.pathname;
      if (!cache.has(key)) {
        const job = fetch(key)
          .then((r) => {
            if (!r.ok) throw new Error(String(r.status));
            return r.text();
          })
          .then((text) => {
            const doc = new DOMParser().parseFromString(text, 'text/html');
            const part = doc.querySelector('[data-peek]');
            if (!part) throw new Error('no [data-peek] part');
            for (const a of part.querySelectorAll('[href]')) a.setAttribute('href', new URL(a.getAttribute('href'), url).href);
            const h1 = part.querySelector('h1');
            const h2 = doc.createElement('h2');
            h2.className = h1.className;
            h2.id = 'peek-title';
            h2.innerHTML = h1.innerHTML;
            h1.replaceWith(h2);
            return { html: part.innerHTML, title: doc.title };
          });
        job.catch(() => cache.delete(key));
        cache.set(key, job);
      }
      return cache.get(key);
    };
    const prefetch = (li) => li?.dataset.href && load(urlOf(li)).catch(() => {});

    const show = async (li, how) => {
      performance.mark('peek-start');
      const url = urlOf(li);
      current = { li };
      if (how === 'push') history.pushState({ peek: li.dataset.id }, '', url.pathname);
      else if (how === 'replace') history.replaceState({ peek: li.dataset.id }, '', url.pathname);
      full.href = url.pathname;
      save.dataset.save = li.dataset.id;
      markSeen(li.dataset.id);
      window.restoreMine?.(li.parentNode);
      savedSync();
      const cards = order();
      const at = cards.indexOf(li);
      pos.textContent = fill(dialog.dataset.pos, { n: at + 1, total: cards.length });
      if (!dialog.open) {
        delete dialog.dataset.closing;
        dialog.showModal();
      }
      body.setAttribute('aria-busy', 'true');
      try {
        const { html, title } = await load(url);
        if (current?.li !== li) return;
        body.innerHTML = html;
        window.XxdIcons?.hydrateIcons?.(body);
        body.scrollTop = 0;
        body.removeAttribute('aria-busy');
        document.title = title;
        body.focus({ preventScroll: true });
        performance.measure('peek', 'peek-start');
        prefetch(cards[at + 1]);
        prefetch(cards[at - 1]);
      } catch {
        location.assign(url.pathname);
      }
    };

    // Closing hands focus back to the card last shown, scrolled into view if stepping moved past the first one.
    const finish = () => {
      if (!dialog.open) return;
      const li = current?.li;
      current = null;
      const done = () => {
        delete dialog.dataset.closing;
        dialog.close();
        body.replaceChildren();
        document.title = pageTitle;
        const link = li?.querySelector('[data-peek-link]');
        if (link) {
          link.focus({ preventScroll: true });
          li.scrollIntoView({ block: 'nearest', behavior: 'instant' });
        }
      };
      if (reduceMotion.matches) done();
      else {
        dialog.dataset.closing = '';
        setTimeout(done, 120);
      }
    };
    const close = () => (history.state?.peek ? history.back() : finish());
    const step = (by) => {
      if (!current) return;
      const cards = order();
      if (cards.length < 2) return;
      const next = cards[(cards.indexOf(current.li) + by + cards.length) % cards.length];
      show(next, 'replace');
    };

    document.addEventListener('click', (e) => {
      const a = e.target.closest('a[data-peek-link]');
      if (!a || e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      const li = a.closest('li[data-href]');
      if (!li || !walls.some((w) => w.contains(li))) return;
      e.preventDefault();
      show(li, 'push');
    });
    // Fetch a study the moment a reader points at or touches its card, so the quick look opens with it in hand.
    let intent = 0;
    const lean = (e) => {
      const li = e.target.closest?.('a[data-peek-link]')?.closest('li[data-href]');
      if (!li) return;
      clearTimeout(intent);
      intent = setTimeout(() => prefetch(li), e.type === 'pointerover' ? 80 : 0);
    };
    for (const type of ['pointerover', 'focusin', 'touchstart']) document.addEventListener(type, lean, { passive: true });

    dialog.addEventListener('cancel', (e) => {
      e.preventDefault();
      close();
    });
    dialog.addEventListener('click', (e) => {
      if (e.target === dialog) close();
      else if (e.target.closest('[data-peek-close]')) close();
      else if (e.target.closest('[data-peek-step]')) step(Number(e.target.closest('[data-peek-step]').dataset.peekStep));
    });
    dialog.addEventListener('keydown', (e) => {
      if ((e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') || e.target.closest('input, textarea, select')) return;
      e.preventDefault();
      step((e.key === 'ArrowRight') !== rtl ? 1 : -1);
    });
    addEventListener('popstate', (e) => {
      const li = e.state?.peek && cardOf(e.state.peek);
      if (li) show(li, 'stay');
      else finish();
    });
    // Coming back from the full page restores this one from the back-forward cache, dialog and all.
    addEventListener('pageshow', (e) => {
      if (e.persisted && dialog.open && !history.state?.peek) {
        current = null;
        dialog.close();
        body.replaceChildren();
        document.title = pageTitle;
      }
    });
  }
})();
