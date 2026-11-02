(function () {
    var S = TeacoStore;
    var $ = function (id) { return document.getElementById(id); };
    var grid = $('gallery-grid');
    var scope = 'global', items = [], urls = [];
    var MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

    function user() { return S.currentClient(); }
    function staticDate(fig) {
        var p = fig.dataset.date.split('-');
        return new Date(+p[0], +p[1] - 1, +p[2]).getTime();
    }
    function stars(n) { return '\u2605'.repeat(n) + '\u2606'.repeat(5 - n); }

    function visibleItems() {
        var u = user();
        return items.filter(function (m) {
            return scope === 'global' ? m.global : (u && m.owner === u.email && m.personal);
        });
    }

    function rebuildYears() {
        var years = {};
        if (scope === 'global') Array.prototype.forEach.call(grid.querySelectorAll('figure[data-scope="global"]'), function (f) { years[new Date(staticDate(f)).getFullYear()] = 1; });
        visibleItems().forEach(function (m) { years[new Date(m.taken).getFullYear()] = 1; });
        var sel = $('filter-year'), keep = sel.value;
        sel.length = 1;
        Object.keys(years).sort(function (a, b) { return b - a; }).forEach(function (y) { sel.add(new Option(y, y)); });
        sel.value = keep && years[keep] ? keep : '';
    }

    function matches(ms) {
        var y = $('filter-year').value, m = $('filter-month').value, d = new Date(ms);
        return (!y || d.getFullYear() === +y) && (m === '' || d.getMonth() === +m);
    }

    function buildDynamic() {
        urls.forEach(URL.revokeObjectURL); urls = [];
        grid.querySelectorAll('figure.dyn').forEach(function (f) { f.remove(); });
        var u = user();
        visibleItems().sort(function (a, b) { return b.taken - a.taken; }).forEach(function (m) {
            var fig = document.createElement('figure'), url = URL.createObjectURL(m.blob), el;
            urls.push(url);
            fig.className = 'dyn';
            fig.dataset.ms = m.taken;
            if (m.type === 'video') { el = document.createElement('video'); el.controls = true; el.preload = 'metadata'; }
            else { el = document.createElement('img'); el.alt = m.caption || 'Uploaded photo'; }
            el.src = url;
            fig.appendChild(el);
            var cap = document.createElement('figcaption');
            var meta = document.createElement('div');
            meta.className = 'meta';
            var parts = [];
            if (m.caption) parts.push(m.caption);
            parts.push(new Date(m.taken).toLocaleDateString([], { dateStyle: 'medium' }));
            if (scope === 'global') parts.push('by ' + m.ownerName);
            meta.textContent = parts.join(' \u00b7 ');
            cap.appendChild(meta);
            if (scope === 'global' && m.rating) {
                var st = document.createElement('div');
                st.className = 'stars';
                st.textContent = stars(m.rating);
                st.setAttribute('aria-label', m.rating + ' out of 5 stars');
                cap.appendChild(st);
            }
            if (scope === 'global' && m.review) {
                var rv = document.createElement('p');
                rv.className = 'review-text';
                rv.textContent = '\u201c' + m.review + '\u201d';
                cap.appendChild(rv);
                if (m.review.length > 70) {
                    var more = document.createElement('button');
                    more.type = 'button';
                    more.className = 'more';
                    more.textContent = 'Show full review';
                    more.addEventListener('click', function () {
                        var open = fig.classList.toggle('expanded');
                        more.textContent = open ? 'Show less' : 'Show full review';
                    });
                    cap.appendChild(more);
                }
            }
            fig.appendChild(cap);
            if (u && m.owner === u.email) {
                var del = document.createElement('button');
                del.type = 'button'; del.className = 'del'; del.textContent = '\u00d7'; del.title = 'Delete';
                del.addEventListener('click', function () {
                    if (confirm('Delete this upload?')) S.deleteMedia(m.id).then(load);
                });
                fig.appendChild(del);
            }
            grid.appendChild(fig);
        });
    }

    function applyFilters() {
        var shown = 0;
        grid.querySelectorAll('figure').forEach(function (f) {
            var ok;
            if (f.classList.contains('dyn')) ok = matches(+f.dataset.ms);
            else ok = scope === 'global' && matches(staticDate(f));
            f.hidden = !ok;
            if (ok) shown++;
        });
        $('empty-msg').hidden = shown > 0;
        $('empty-msg').textContent = scope === 'personal' && !items.some(function (m) { return user() && m.owner === user().email && m.personal; })
            ? 'Your personal gallery is empty. Upload photos or videos from the portal.' : 'Nothing matches these filters.';
    }

    function refresh() { buildDynamic(); rebuildYears(); applyFilters(); }

    function setScope(next) {
        $('gallery-msg').textContent = '';
        if (next === 'personal' && !user()) {
            $('gallery-msg').innerHTML = '';
            var a = document.createElement('a');
            a.href = 'portal.html'; a.textContent = 'Log in';
            $('gallery-msg').append('\uD83D\uDD12 Your personal gallery is locked. ', a, ' to view it.');
            return;
        }
        scope = next;
        document.querySelectorAll('.scope').forEach(function (b) { b.classList.toggle('active', b.dataset.scope === scope); });
        refresh();
    }

    document.querySelectorAll('.scope').forEach(function (b) { b.addEventListener('click', function () { setScope(b.dataset.scope); }); });
    $('filter-year').addEventListener('change', applyFilters);
    $('filter-month').addEventListener('change', applyFilters);
    $('filter-clear').addEventListener('click', function () { $('filter-year').value = ''; $('filter-month').value = ''; applyFilters(); });

    function load() {
        return S.allMedia().then(function (all) { items = all; refresh(); }).catch(function () { items = []; refresh(); });
    }

    // Reviews
    function renderReviews() {
        var u = user(), ul = $('review-list');
        $('review-form').hidden = !u;
        $('review-login').hidden = !!u;
        ul.textContent = '';
        var list = S.reviews().slice().reverse();
        var attached = items.filter(function (m) { return m.global && m.review; });
        if (!list.length && !attached.length) { var e = document.createElement('li'); e.textContent = 'No reviews yet.'; ul.appendChild(e); }
        list.forEach(function (r) {
            var li = document.createElement('li'), b = document.createElement('strong'), p = document.createElement('p');
            b.textContent = r.name + ' ' + stars(r.rating);
            p.textContent = r.text;
            li.append(b, p);
            ul.appendChild(li);
        });
        // Reviews attached to global uploads appear here too.
        attached.forEach(function (m) {
            var li = document.createElement('li'), b = document.createElement('strong'), p = document.createElement('p');
            b.textContent = m.ownerName + ' ' + stars(m.rating || 5);
            p.textContent = m.review;
            li.append(b, p);
            ul.appendChild(li);
        });
    }
    $('review-form').addEventListener('submit', function (e) {
        e.preventDefault();
        var f = e.target, u = user(), list = S.reviews();
        list.push({ id: S.uid(), email: u.email, name: u.name, rating: parseInt(f.rating.value, 10), text: f.text.value.trim(), created: Date.now() });
        S.saveReviews(list);
        f.reset();
        renderReviews();
    });

    $('upload-link').hidden = false;
    load().then(renderReviews);
})();
