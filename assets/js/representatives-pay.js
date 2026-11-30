// MPs' pay and business costs (IPSA) and councillors' allowances (council statements), from data/representatives/.
(function () {
  'use strict';
  const box = document.getElementById('representatives-pay-body'); if (!box) return;
  const el = (tag, props, ...kids) => {
    const e = document.createElement(tag);
    if (props) for (const [k, v] of Object.entries(props)) { if (v == null) continue; if (k === 'class') e.className = v; else if (k === 'text') e.textContent = v; else e.setAttribute(k, v); }
    for (const k of kids) if (k != null) e.append(k);
    return e;
  };
  const pounds = v => v == null ? 'Not published' : (v < 0 ? '−£' : '£') + Math.abs(Math.round(v)).toLocaleString('en-GB');
  const pence = v => v == null ? 'Not published' : (v < 0 ? '−£' : '£') + Math.abs(v).toLocaleString('en-GB', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  const ext = (href, text) => el('a', { href, target: '_blank', rel: 'noopener noreferrer', text });
  const table = (caption, head, rows, cls) => {
    const t = el('table', { class: 'proc-table' + (cls ? ' ' + cls : '') }, caption ? el('caption', { text: caption }) : null, el('tr', null, ...head.map(h => el('th', { text: h }))));
    for (const r of rows) t.append(r instanceof Node ? r : el('tr', null, ...r.map(c => el('td', null, c instanceof Node ? c : document.createTextNode(c == null ? '' : String(c))))));
    return el('div', { class: 'table-wrap' }, t);
  };
  const BUDGETS = [['staffing', 'Staffing (paying the MP’s staff)'], ['office', 'Office costs (constituency office, rent, equipment)'], ['accommodation', 'Accommodation (London or constituency home)'], ['travel', 'Travel and subsistence'], ['winding_up', 'Winding-up (closing the office after leaving)'], ['other', 'Other costs (security, disability support, contingency)']];
  const spend = (m, k) => (m.budgets[k] || {}).spend || 0;
  const businessTotal = m => BUDGETS.reduce((s, [k]) => s + spend(m, k), 0);
  const personal = m => (m.pay.basic_salary || 0) + (m.pay.additional_salary || 0) + (m.pay.lalp || 0) + (m.pay.resettlement || 0);

  const tabs = el('div', { class: 'filters', role: 'tablist' });
  const panes = {};
  function addTab(id, label, render) {
    const b = el('button', { type: 'button', role: 'tab', 'aria-selected': 'false', text: label });
    const pane = el('div', { role: 'tabpanel', hidden: '' });
    let done = false;
    b.onclick = (ev) => {
      for (const [k, p] of Object.entries(panes)) { p.pane.hidden = k !== id; p.btn.setAttribute('aria-selected', String(k === id)); p.btn.style.opacity = k === id ? '1' : '.65'; }
      if (!done) { done = true; render(pane); }
      if (ev && ev.isTrusted) try { history.replaceState(null, '', '#representatives-pay/' + id); } catch (e) { /* ignore */ }
    };
    panes[id] = { btn: b, pane };
    tabs.append(b);
    return pane;
  }
  box.replaceChildren(tabs);

  const load = f => fetch('./data/representatives/' + f, { cache: 'no-store' }).then(r => { if (!r.ok) throw new Error(f); return r.json(); });

  // ---------------------------------------------------------------- MPs
  box.append(addTab('mps', 'MPs', pane => {
    pane.append(el('p', { text: 'Loading MPs’ pay…' }));
    load('mps-index.json').then(idx => {
      const rates = idx.rates || {}, mp = rates.mp_salary || [], ch = rates.committee_chair_salary || [];
      const yearSel = el('select', { id: 'rp-mp-year' }, ...idx.years.map(y => el('option', { value: y.file, text: y.year })));
      const q = el('input', { id: 'rp-mp-query', type: 'search', placeholder: 'Start typing an MP or constituency', autocomplete: 'off', role: 'combobox', 'aria-autocomplete': 'list', 'aria-expanded': 'false', 'aria-controls': 'rp-mp-suggestions' });
      const sugg = el('div', { id: 'rp-mp-suggestions', class: 'suggestions', role: 'listbox', 'aria-label': 'Matching MPs' });
      const SORTS = { name: ['Name', null], personal: ['Personal pay (salary and payments)', personal], business: ['Business costs (total)', businessTotal], staffing: ['Staffing costs', m => spend(m, 'staffing')], office: ['Office costs', m => spend(m, 'office')], accommodation: ['Accommodation costs', m => spend(m, 'accommodation')], travel: ['Travel costs', m => spend(m, 'travel')] };
      const sortSel = el('select', { id: 'rp-mp-sort' }, ...Object.entries(SORTS).map(([v, [t]]) => el('option', { value: v, text: t })));
      const orderSel = el('select', { id: 'rp-mp-order' }, el('option', { value: 'desc' }), el('option', { value: 'asc' }));
      const regionSel = el('select', { id: 'rp-mp-region' }), areaSel = el('select', { id: 'rp-mp-area' });
      const geoBox = [el('div', null, el('label', { for: 'rp-mp-region', text: 'Region or nation' }), regionSel), el('div', null, el('label', { for: 'rp-mp-area', text: 'County or unitary authority' }), areaSel)];
      geoBox.forEach(b => { b.hidden = true; });
      function orderLabels() {
        const named = sortSel.value === 'name', o = orderSel.options;
        o[0].text = named ? 'A to Z' : 'Highest first'; o[1].text = named ? 'Z to A' : 'Lowest first';
      }
      sortSel.value = 'name'; orderSel.value = 'desc'; orderLabels();
      const head = el('div'), out = el('div'), detail = el('div', { class: 'card', hidden: '' }), geoNote = el('p', { class: 'small', hidden: '' });
      const ratesBox = el('div', { class: 'grid' },
        el('div', null, el('h4', { text: 'MP salary, from ' + (mp[0] || [''])[0] }), el('p', { class: 'result', text: pounds((mp[0] || [])[1]) }),
          el('p', { class: 'small', text: 'Set by IPSA, the same for every MP. ' + (mp[1] ? 'From ' + mp[1][0] + ': ' + pounds(mp[1][1]) + '.' : '') })),
        el('div', null, el('h4', { text: 'Extra for select committee chairs' }), el('p', { class: 'result', text: pounds((ch[0] || [])[1]) }),
          el('p', { class: 'small', text: 'An additional salary on top of the MP salary, also set by IPSA (members of the Panel of Chairs get one too).' })));
      const ms = idx.ministerial_salaries;
      let ministers = null;
      if (ms) {
        const rows = [];
        for (const s of ms.sections) for (const r of s.rows) rows.push([r.posts.join('; '), s.title.replace(/^Ministers who are members of the /, ''), pounds(r.entitled), pounds(r.claimed)]);
        ministers = el('details', null, el('summary', { text: 'Ministers: salary paid on top of the MP salary (' + ms.title.replace(/^Salaries of members of His Majesty's Government:\s*/, '') + ')' }),
          el('p', { class: 'small', text: 'Ministers in the Commons get their MP salary plus a ministerial salary. “Claimed” is what ministers actually take; it is lower because ministers have not taken the increases since 2010. Ministers in the Lords receive only the ministerial salary.' }),
          table(null, ['Post', 'House', 'Entitled', 'Claimed'], rows), ext(ms.page, 'Cabinet Office: salaries of members of His Majesty’s Government'));
      }
      pane.replaceChildren(ratesBox, ministers || '', el('div', { class: 'filters' }, el('div', null, el('label', { for: 'rp-mp-year', text: 'Financial year' }), yearSel), el('div', null, el('label', { for: 'rp-mp-query', text: 'Search' }), el('div', { class: 'search-wrap' }, q, sugg)), ...geoBox, el('div', null, el('label', { for: 'rp-mp-sort', text: 'Sort by' }), sortSel), el('div', null, el('label', { for: 'rp-mp-order', text: 'Order' }), orderSel)), head, detail, out,
        el('p', { class: 'small' }, 'Source: ', ext(idx.page, 'IPSA annual publication of MPs’ budgets, costs and claims'), ' and ', ext(rates.page || idx.page, 'IPSA: MPs’ pay and pensions'), '. Business costs pay for running an MP’s office and staff; they are not income to the MP. Accommodation and travel are paid to let MPs work in two places.'), geoNote);
      let data = null, geo = null;
      function showDetail(m) {
        const b = BUDGETS.map(([k, label]) => { const x = m.budgets[k] || {}; return [label, x.budget == null ? (x.spend == null ? '—' : 'No cap') : pounds(x.budget), x.spend == null ? '—' : pounds(x.spend), x.reason || '']; });
        const parts = [
          table('Pay received by ' + m.name + ' · ' + data.year, ['Heading', 'Amount'], [
            ['MP salary (basic salary actually paid in the year)', pence(m.pay.basic_salary)],
            ['Additional salary' + (m.pay.additional_salary_reason ? ' (' + m.pay.additional_salary_reason + ')' : ''), pence(m.pay.additional_salary)],
            ['London Area Living Payment' + (m.pay.lalp_period ? ' (' + m.pay.lalp_period + ')' : ''), pence(m.pay.lalp)],
            ['Resettlement / loss-of-office payment', pence(m.pay.resettlement)]]),
          table('Business costs paid by IPSA, by budget', ['Budget', 'Budget available', 'Spent', 'Why this budget'], b)];
        const c = m.claims;
        if (c) {
          const rows = [];
          for (const [cat, types] of Object.entries(c.by_category).sort()) for (const [t, v] of Object.entries(types).sort((a, b) => b[1] - a[1])) rows.push([cat, t, pence(v)]);
          parts.push(el('details', null, el('summary', { text: 'All ' + c.claims.toLocaleString('en-GB') + ' claims, grouped by category and cost type' }),
            el('p', { class: 'small', text: 'Net of amounts repaid. Staffing payroll is the salaries of the MP’s staff. Claims are grouped as IPSA records them, which can differ slightly from the budget a cost was charged to.' + (c.not_paid ? ' Claims not paid: ' + pence(c.not_paid) + '.' : '') }),
            table(null, ['Category', 'Cost type', 'Paid'], rows)));
        }
        const o = m.other || {};
        const extra = [];
        if (o.connected_party && o.connected_party.length) extra.push(['Employs a connected party (relative or partner)', o.connected_party.join(' · ')]);
        if (o.contingency_granted) extra.push(['Contingency funding granted', pence(o.contingency_granted)]);
        if (o.staff_reward_payments) extra.push(['Reward and recognition payments to staff', pence(o.staff_reward_payments)]);
        if (o.debts_written_off) extra.push(['Debts written off by IPSA', pence(o.debts_written_off)]);
        if (extra.length) parts.push(table('Other published details', ['Item', 'Value'], extra));
        const close = el('button', { type: 'button', text: 'Close' }); close.onclick = () => { detail.hidden = true; };
        detail.replaceChildren(el('h3', { text: m.name + (m.constituency ? ' · ' + m.constituency : '') }), ...parts, close);
        detail.hidden = false; detail.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
      }
      // accent- and punctuation-insensitive text, so 'ynys mon' finds 'Ynys Môn' and 'queens park' finds 'Queen's Park'
      const fold = t => (t || '').normalize('NFKD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[’']/g, '').replace(/[^a-z0-9]+/g, ' ').trim();
      const place = m => { const g = geo && geo.years[data.year] && geo.years[data.year][m.constituency]; return g ? { region: geo.regions[g[0]], areas: g[1].map(i => geo.areas[i]) } : null; };
      const seat = m => (m.constituency || '').replace(/\s+(BC|CC)$/, '');
      const geoMatch = m => {
        const p = place(m);
        if (regionSel.value && (!p || p.region !== regionSel.value)) return false;
        if (areaSel.value && (!p || !p.areas.includes(areaSel.value))) return false;
        return true;
      };
      const listed = () => data.mps.filter(m => personal(m) || businessTotal(m));
      function fillSelect(sel, all, counts, keep) {
        const names = Object.keys(counts).sort((a, b) => all ? 0 : a.localeCompare(b));
        sel.replaceChildren(el('option', { value: '', text: all }), ...names.map(n => el('option', { value: n, text: n + ' (' + counts[n] + ')' })));
        sel.value = names.includes(keep) ? keep : '';
      }
      function buildGeo() {
        const ok = !!(geo && geo.years[data.year]);
        geoBox.forEach(b => { b.hidden = !ok; });
        geoNote.hidden = !ok;
        if (!ok) { regionSel.value = areaSel.value = ''; return; }
        const rc = {}, ac = {};
        for (const r of geo.regions) rc[r] = 0;
        for (const m of listed()) {
          const p = place(m); if (!p) continue;
          rc[p.region]++;
          if (!regionSel.value || p.region === regionSel.value) for (const a of p.areas) ac[a] = (ac[a] || 0) + 1;
        }
        for (const r of Object.keys(rc)) if (!rc[r]) delete rc[r];
        const keepR = regionSel.value, keepA = areaSel.value;
        regionSel.replaceChildren(el('option', { value: '', text: 'All regions and nations' }), ...Object.keys(rc).map(n => el('option', { value: n, text: n + ' (' + rc[n] + ')' })));
        regionSel.value = rc[keepR] ? keepR : '';
        fillSelect(areaSel, 'All counties and unitary authorities', ac, keepA);
        const src = geo.sources.find(x => x.boundaries === (+data.year.slice(0, 4) >= 2024 ? '2024' : '2010')) || geo.sources[0];
        geoNote.replaceChildren('Regions, counties and unitary authorities: ', ext(src.url, 'ONS ' + src.title), ', with English regions from the ONS local authority to region lookup. A constituency that crosses a boundary is listed under every county or unitary authority it covers.' + (+data.year.slice(0, 4) === 2024 ? ' 2024-25 spans the July 2024 election; constituencies are placed using the new boundaries where the name exists in both.' : ''));
        geoNote.hidden = false;
      }
      function render() {
        const f = fold(q.value), key = SORTS[sortSel.value][1], dir = orderSel.value === 'asc' ? 1 : -1;
        const all = listed();
        let rows = all.filter(m => geoMatch(m) && (!f || fold(m.name + ' ' + (m.constituency || '')).includes(f)));
        rows = rows.sort(key ? (a, b) => (key(a) - key(b)) * dir || a.name.localeCompare(b.name) : (a, b) => a.name.localeCompare(b.name) * -dir);
        const t = data.totals;
        head.replaceChildren(el('p', { class: 'small', role: 'status', text: (rows.length === all.length ? '' : 'Showing ' + rows.length + ' of ' + all.length + ' MPs. ') + data.mps.length + ' MPs in ' + data.year + ' (including those who left or arrived during the year). Salaries paid: ' + pounds(t.basic_salary) + '; additional salaries: ' + pounds(t.additional_salary) + '; business costs: ' + pounds(BUDGETS.reduce((s, [k]) => s + (t['spend_' + k] || 0), 0)) + ', of which staffing ' + pounds(t.spend_staffing) + '.' }));
        const trs = rows.slice(0, 700).map(m => {
          const b = el('button', { type: 'button', class: 'linklike', text: m.name }); b.onclick = () => showDetail(m);
          const p = place(m);
          return el('tr', null, el('td', null, b), el('td', null, seat(m), p ? el('small', { class: 'muted', style: 'display:block', text: p.areas.join(', ') + ' · ' + p.region }) : null), el('td', { text: pounds(m.pay.basic_salary) }),
            el('td', { text: m.pay.additional_salary ? pounds(m.pay.additional_salary) + ' (' + (m.pay.additional_salary_reason || '') + ')' : '—' }),
            el('td', { text: m.pay.lalp ? pounds(m.pay.lalp) : '—' }), el('td', { text: pounds(spend(m, 'accommodation')) }), el('td', { text: pounds(spend(m, 'travel')) }),
            el('td', { text: pounds(spend(m, 'office')) }), el('td', { text: pounds(spend(m, 'staffing')) }));
        });
        out.replaceChildren(rows.length ? table('MPs · ' + data.year + ' · select a name for every heading and claim', ['MP', 'Constituency', 'Salary paid', 'Additional salary', 'London Area Living Payment', 'Accommodation', 'Travel', 'Office', 'Staffing'], trs) : el('p', { text: 'No MPs match this search and filter.' }));
      }
      // ---- name suggestions as you type
      let matches = [], active = -1;
      function closeSugg() { sugg.classList.remove('open'); q.setAttribute('aria-expanded', 'false'); q.removeAttribute('aria-activedescendant'); active = -1; }
      function setActive(i) {
        const opts = sugg.querySelectorAll('.suggestion');
        opts.forEach((o, j) => o.setAttribute('aria-selected', String(j === i)));
        active = i;
        if (opts[i]) { q.setAttribute('aria-activedescendant', opts[i].id); opts[i].scrollIntoView({ block: 'nearest' }); }
      }
      function pick(m) { q.value = m.name; closeSugg(); render(); showDetail(m); }
      function openSugg() {
        const f = fold(q.value);
        if (!data || !f) { closeSugg(); return; }
        const rank = m => { const n = fold(m.name), c = fold(seat(m)); return n.startsWith(f) ? 0 : (' ' + n).includes(' ' + f) ? 1 : c.startsWith(f) ? 2 : (' ' + c).includes(' ' + f) ? 3 : n.includes(f) || c.includes(f) ? 4 : 9; };
        matches = listed().filter(geoMatch).map(m => [rank(m), m]).filter(x => x[0] < 9).sort((a, b) => a[0] - b[0] || a[1].name.localeCompare(b[1].name)).slice(0, 8).map(x => x[1]);
        sugg.replaceChildren(...(matches.length ? matches.map((m, i) => {
          const p = place(m);
          const o = el('button', { type: 'button', class: 'suggestion', role: 'option', id: 'rp-mp-opt-' + i, 'aria-selected': 'false', tabindex: '-1' }, el('strong', { text: m.name }), el('small', { text: seat(m) + (p ? ' · ' + p.areas[0] : '') }));
          o.addEventListener('mousedown', e => e.preventDefault()); o.onclick = () => pick(m);
          return o;
        }) : [el('div', { class: 'empty', text: 'No MP or constituency starts with that' + (regionSel.value || areaSel.value ? ' in the selected area' : '') })]));
        sugg.classList.add('open'); q.setAttribute('aria-expanded', 'true'); active = -1;
      }
      q.addEventListener('keydown', e => {
        if (e.key === 'Escape') { closeSugg(); return; }
        if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
          e.preventDefault();
          if (!sugg.classList.contains('open')) openSugg();
          if (matches.length) setActive((active + (e.key === 'ArrowDown' ? 1 : -1) + matches.length + (active < 0 && e.key === 'ArrowUp' ? 1 : 0)) % matches.length);
        } else if (e.key === 'Enter') {
          if (sugg.classList.contains('open') && matches[active]) { e.preventDefault(); pick(matches[active]); } else closeSugg();
        }
      });
      q.addEventListener('blur', closeSugg);
      q.addEventListener('focus', () => q.value && openSugg());
      function loadYear() {
        out.replaceChildren(el('p', { text: 'Loading…' })); detail.hidden = true;
        Promise.all([load(yearSel.value.replace(/^data\/representatives\//, '')), geoP]).then(([d, g]) => { data = d; geo = g; buildGeo(); render(); }).catch(() => out.replaceChildren(el('p', { text: 'MP data is not available right now.' })));
      }
      const geoP = load('constituency-areas.json').catch(() => null);
      q.addEventListener('input', () => { if (data) { render(); openSugg(); } });
      sortSel.onchange = () => { orderLabels(); data && render(); };
      orderSel.onchange = () => data && render();
      regionSel.onchange = () => { if (data) { buildGeo(); render(); } };
      areaSel.onchange = () => data && render();
      yearSel.onchange = loadYear;
      loadYear();
    }).catch(() => pane.replaceChildren(el('p', { text: 'MP pay data is not available right now.' })));
  }));

  // ---------------------------------------------------------------- councillors
  box.append(addTab('councillors', 'County and city councillors', pane => {
    pane.append(el('p', { text: 'Loading councillors’ allowances…' }));
    load('councillors.json').then(d => {
      const CAT = { basic: 'Basic allowance', special_responsibility: 'Special responsibility allowances', civic: 'Chair / civic allowances', travel: 'Travel', subsistence: 'Subsistence', carers: 'Carers’ and dependants’ allowances', ict: 'Phone, broadband and IT', co_opted: 'Co-opted members', employer_costs: 'Employer’s National Insurance or pension (a cost to the council, not paid to the councillor)', other: 'Other headings' };
      const typeSel = el('select', { id: 'rp-cl-type' }, el('option', { value: '', text: 'County and city councils' }), el('option', { value: 'county', text: 'County councils' }), el('option', { value: 'city', text: 'City councils' }));
      const out = el('div'), detail = el('div', { class: 'card', hidden: '' });
      function showCouncil(c) {
        const heads = c.headings.map(h => h.label);
        const rows = c.councillors.map(x => [x.name, ...heads.map(h => x.amounts[h] == null ? '' : pence(x.amounts[h]))]);
        const cats = Object.entries(c.totals_by_category).map(([k, v]) => [CAT[k] || k, pounds(v)]);
        const close = el('button', { type: 'button', text: 'Close' }); close.onclick = () => { detail.hidden = true; };
        detail.replaceChildren(el('h3', { text: c.name + ' · ' + (c.year || '') }),
          el('p', { class: 'small', text: c.councillors.length + ' councillors (including anyone who served part of the year). Total paid: ' + pounds(c.total) + (c.total_check && c.total_check.column ? '. Every row was checked against the council’s own total column.' : '.') }),
          table('Paid, by heading', ['Heading', 'Total'], cats),
          table('Each councillor, under the council’s own headings', ['Councillor', ...heads], rows),
          el('p', { class: 'small' }, 'Source: ', ext(c.source, c.name + ' statement of allowances paid ' + (c.year || '')), ' (', ext(c.landing, 'council page'), ')'), close);
        detail.hidden = false; detail.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
      }
      function render() {
        const list = d.councils.filter(c => !typeSel.value || c.type === typeSel.value);
        const trs = list.map(c => {
          const b = el('button', { type: 'button', class: 'linklike', text: c.name }); b.onclick = () => showCouncil(c);
          const basic = c.councillors.map(x => Object.entries(x.amounts).find(([h]) => (c.headings.find(y => y.label === h) || {}).category === 'basic')).filter(Boolean).map(([, v]) => v);
          const top = basic.length ? Math.max(...basic) : null;
          const sra = c.totals_by_category.special_responsibility || 0;
          return el('tr', null, el('td', null, b), el('td', { text: c.year || '', style: 'white-space:nowrap' }), el('td', { text: String(c.councillors.length) }), el('td', { text: top == null ? '—' : pounds(top) }),
            el('td', { text: pounds(sra) }), el('td', { text: pounds((c.totals_by_category.travel || 0) + (c.totals_by_category.subsistence || 0)) }), el('td', { text: pounds(c.total) }));
        });
        out.replaceChildren(table('Councils · select one to see every councillor', ['Council', 'Year', 'Councillors', 'Basic allowance for a full year', 'Special responsibility allowances', 'Travel and subsistence', 'Total paid'], trs));
      }
      typeSel.onchange = render;
      const fw = (d.frameworks || []).map(f => el('div', null, el('h4', { text: f.title }), el('p', { class: 'result', text: pounds(f.basic) }), el('p', { class: 'small', text: f.note + ' ' }, ext(f.source, f.publisher))));
      const gaps = (d.not_covered || []).length ? el('details', null, el('summary', { text: 'Councils not covered yet, and why' }), el('ul', null, ...d.not_covered.map(g => el('li', null, g.name + ': ' + g.reason + ' ', g.source ? ext(g.source, 'council page') : '')))) : '';
      pane.replaceChildren(
        el('p', { text: 'Councillors are not salaried employees. They receive allowances under their council’s members’ allowances scheme: a basic allowance paid to every councillor, special responsibility allowances for roles such as leader, cabinet member or committee chair, and travel, subsistence and carers’ expenses. In England each council sets its own amounts after advice from an independent remuneration panel, and must publish what each councillor was paid under each heading.' }),
        fw.length ? el('div', { class: 'grid' }, ...fw) : '',
        el('div', { class: 'filters' }, el('div', null, el('label', { for: 'rp-cl-type', text: 'Show' }), typeSel)), detail, out, gaps,
        el('p', { class: 'small', text: d.legal_basis || '' }));
      render();
    }).catch(() => pane.replaceChildren(el('p', { text: 'Councillor data is not available right now.' })));
  }));

  const start = location.hash.startsWith('#representatives-pay/') ? location.hash.split('/')[1] : 'mps';
  (panes[start] || panes.mps).btn.click();
})();
