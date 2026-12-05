// Enhancements only. Every page reads and navigates the same without this file.
(() => {
  // The appearance button stays hidden unless the kit's script can fill its popover.
  const pop = document.getElementById('appearance-pop');
  if (pop && window.Xxd && window.Xxd.mountAppearance) {
    window.Xxd.mountAppearance(pop);
    document.querySelector('.xxd-appearance-btn').hidden = false;
  }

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

      lang.addEventListener('toggle', () => {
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

  // Home lists: show a few cards, and a button that brings the next few, wrapping round at the end.
  for (const pager of document.querySelectorAll('[data-pager]')) {
    const cards = [...pager.querySelector('.card-grid').children];
    const size = Number(pager.dataset.size);
    let start = 0;
    const show = () => cards.forEach((li, i) => (li.hidden = (i - start + cards.length) % cards.length >= size));
    pager.querySelector('[data-pager-next]').addEventListener('click', () => {
      start = (start + size) % cards.length;
      show();
    });
    pager.querySelector('[data-pager-more]').hidden = false;
    show();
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
    let deck = shuffle([...items]);
    let pos = 0;
    let n = 0;
    let right = 0;
    let results = [];

    const ask = () => {
      if (pos >= deck.length) {
        deck = shuffle([...items]);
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
      headerLink.hidden = false;
    }

    for (const button of document.querySelectorAll('[data-save]')) {
      const d = button.dataset;
      const label = button.querySelector('[data-save-label]');
      views.push((ids) => {
        const on = ids.includes(d.save);
        button.setAttribute('aria-pressed', String(on));
        button.dataset.variant = on ? 'primary' : 'outline';
        label.textContent = on ? d.on : d.off;
      });
      button.addEventListener('click', () => {
        const ids = read();
        if (ids.includes(d.save)) remove(d.save, d);
        else {
          write([d.save, ...ids]);
          toast(d.added, { label: d.open, onClick: () => location.assign(d.href) });
        }
      });
      button.closest('[data-save-wrap]').hidden = false;
    }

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

  const form = document.querySelector('[data-filter]');
  const list = document.querySelector('[data-filter-list]');
  if (!form || !list) return;
  const count = document.querySelector('[data-filter-count]');
  const empty = document.querySelector('[data-filter-empty]');
  const reset = document.querySelector('[data-filter-reset]');
  const normalize = (s) => s.normalize('NFKC').toLowerCase();
  const items = [...list.children].map((el) => ({ el, text: normalize(el.dataset.search || el.textContent) }));
  const fields = ['q', 'topic', 'grade', 'direction'];
  const selects = fields.filter((name) => form.elements[name].tagName === 'SELECT');

  const loosen = empty.querySelector('[data-filter-loosen]');
  const plural = new Intl.PluralRules(document.documentElement.lang);
  const counted = (n) => fill(plural.select(n) === 'one' ? empty.dataset.one : empty.dataset.other, { count: n });
  // Whether a card passes every filter except `skip`.
  const matches = ({ el, text }, skip) => {
    const words = skip === 'q' ? [] : normalize(form.elements.q.value).split(/\s+/).filter(Boolean);
    return (
      selects.every((name) => name === skip || !form.elements[name].value || el.dataset[name] === form.elements[name].value) &&
      words.every((w) => text.includes(w))
    );
  };

  const apply = () => {
    let shown = 0;
    for (const item of items) {
      const match = matches(item);
      item.el.hidden = !match;
      if (match) shown++;
    }
    count.textContent = count.dataset.filterCount.replace('{shown}', shown).replace('{total}', items.length);
    empty.hidden = shown > 0;
    reset.hidden = !fields.some((name) => form.elements[name].value);
    // With nothing shown, offer to drop each filter that would bring studies back, saying how many.
    loosen.replaceChildren(
      ...(shown
        ? []
        : fields
            .filter((name) => form.elements[name].value)
            .map((name) => [name, items.filter((item) => matches(item, name)).length])
            .filter(([, n]) => n)
            .map(([name, n]) => {
              const field = form.elements[name];
              const value = field.tagName === 'SELECT' ? field.selectedOptions[0].textContent : field.value.trim();
              const button = Object.assign(document.createElement('button'), {
                type: 'button',
                className: 'xxd-btn',
                textContent: fill(empty.dataset.loosen, { value, count: counted(n) }),
              });
              button.dataset.variant = 'outline';
              button.dataset.size = 'sm';
              button.addEventListener('click', () => {
                field.value = '';
                apply();
                list.querySelector('li:not([hidden]) a')?.focus();
              });
              return button;
            })),
    );

    const params = new URLSearchParams();
    for (const name of fields) if (form.elements[name].value) params.set(name, form.elements[name].value.trim());
    const query = params.toString();
    history.replaceState(null, '', query ? `?${query}` : location.pathname);
  };

  const initial = new URLSearchParams(location.search);
  for (const name of fields) {
    const value = initial.get(name);
    const field = form.elements[name];
    if (value === null) continue;
    if (field.tagName === 'SELECT' && ![...field.options].some((o) => o.value === value)) continue;
    field.value = value;
  }
  form.addEventListener('input', apply);
  form.addEventListener('submit', (e) => e.preventDefault());
  form.addEventListener('reset', () => setTimeout(apply));
  form.hidden = false;
  apply();
})();
