(function () {
    var ACCOUNT = 'teaco.admin', SESSION = 'teaco.session', CONTENT = 'teaco.content', REQUESTS = 'teaco.requests';
    var MAX_IMAGE = 1024 * 1024;
    var $ = function (id) { return document.getElementById(id); };
    var enc = new TextEncoder();

    function read(key, fallback) {
        try { return JSON.parse(localStorage.getItem(key)) || fallback; } catch (e) { return fallback; }
    }
    function hex(buf) { return Array.prototype.map.call(new Uint8Array(buf), function (b) { return ('0' + b.toString(16)).slice(-2); }).join(''); }
    function hash(password, saltHex) {
        var salt = new Uint8Array(saltHex.match(/../g).map(function (h) { return parseInt(h, 16); }));
        return crypto.subtle.importKey('raw', enc.encode(password), 'PBKDF2', false, ['deriveBits'])
            .then(function (k) { return crypto.subtle.deriveBits({ name: 'PBKDF2', salt: salt, iterations: 150000, hash: 'SHA-256' }, k, 256); })
            .then(hex);
    }
    function msg(el, text, ok) { el.textContent = text; el.hidden = !text; el.classList.toggle('ok', !!ok); }

    function show() {
        var account = read(ACCOUNT, null);
        var loggedIn = sessionStorage.getItem(SESSION) === '1' && account;
        $('auth-panel').hidden = !!loggedIn;
        $('editor-shell').hidden = !loggedIn;
        $('setup-form').hidden = !!account;
        $('login-form').hidden = !account;
        if (loggedIn) { loadPreview(); renderRequests(); }
    }

    if (!window.crypto || !crypto.subtle) {
        document.body.insertAdjacentHTML('afterbegin', '<p class="form-message">Serve this folder over http://localhost to use the admin portal.</p>');
    }

    $('setup-form').addEventListener('submit', function (e) {
        e.preventDefault();
        var f = e.target, m = $('setup-message');
        if (f.password.value !== f.confirm.value) return msg(m, 'Passwords do not match.');
        if (f.password.value.length < 12) return msg(m, 'Password must be at least 12 characters.');
        var salt = hex(crypto.getRandomValues(new Uint8Array(16)));
        hash(f.password.value, salt).then(function (h) {
            localStorage.setItem(ACCOUNT, JSON.stringify({ email: f.email.value.trim().toLowerCase(), salt: salt, hash: h }));
            sessionStorage.setItem(SESSION, '1');
            f.reset();
            show();
        });
    });

    $('login-form').addEventListener('submit', function (e) {
        e.preventDefault();
        var f = e.target, a = read(ACCOUNT, null);
        hash(f.password.value, a.salt).then(function (h) {
            if (h === a.hash && f.email.value.trim().toLowerCase() === a.email) {
                sessionStorage.setItem(SESSION, '1');
                f.reset();
                msg($('login-message'), '');
                show();
            } else {
                msg($('login-message'), 'Incorrect email or password.');
            }
        });
    });

    $('logout-button').addEventListener('click', function () { sessionStorage.removeItem(SESSION); show(); });

    $('recreate-button').addEventListener('click', function () {
        if (!confirm('Delete the current admin login and create a new one? Page content is kept.')) return;
        var a = read(ACCOUNT, null);
        var pw = prompt('Enter the current admin password to continue:');
        if (!pw) return;
        hash(pw, a.salt).then(function (h) {
            if (h !== a.hash) return alert('Incorrect password.');
            localStorage.removeItem(ACCOUNT);
            sessionStorage.removeItem(SESSION);
            show();
        });
    });

    $('reset-content').addEventListener('click', function () {
        if (!confirm('Discard all saved edits?')) return;
        localStorage.removeItem(CONTENT);
        loadPreview();
    });

    // Editing
    var preview = $('preview');
    var selectedImg = null;

    function scopeOf(el, page) { return el.closest('[data-shared]') ? 'shared' : page; }
    function save(scope, key, value) {
        var all = read(CONTENT, {});
        (all[scope] = all[scope] || {})[key] = value;
        try { localStorage.setItem(CONTENT, JSON.stringify(all)); }
        catch (err) { msg($('image-message'), 'Storage is full; use a smaller image.'); }
    }
    function unsave(scope, key) {
        var all = read(CONTENT, {});
        if (all[scope]) delete all[scope][key];
        localStorage.setItem(CONTENT, JSON.stringify(all));
    }

    function loadPreview() {
        var page = $('page-select').value;
        $('open-page-link').href = page;
        selectedImg = null;
        $('image-tools').hidden = true;
        preview.src = page;
    }
    $('page-select').addEventListener('change', loadPreview);

    preview.addEventListener('load', function () {
        var doc = preview.contentDocument, page = $('page-select').value;
        var style = doc.createElement('style');
        style.textContent = '[data-edit]{outline:1px dashed rgba(45,106,93,.6);cursor:text}[data-edit]:focus{outline:2px solid #2d6a5d;background:rgba(255,255,200,.6)}[data-img]{outline:2px dashed rgba(184,111,120,.7);cursor:pointer}[data-img].selected{outline:3px solid #b86f78}';
        doc.head.appendChild(style);
        doc.querySelectorAll('[data-edit]').forEach(function (el) {
            el.contentEditable = 'true';
            el.addEventListener('input', function () { save(scopeOf(el, page), el.dataset.edit, el.textContent); });
        });
        doc.addEventListener('click', function (e) {
            var img = e.target.closest('[data-img]');
            if (e.target.closest('a,button')) e.preventDefault();
            if (!img) return;
            if (selectedImg) selectedImg.classList.remove('selected');
            selectedImg = img;
            img.classList.add('selected');
            $('image-tools').hidden = false;
            $('selection-title').textContent = 'Image selected';
            msg($('image-message'), '');
        });
        doc.addEventListener('submit', function (e) { e.preventDefault(); });
    });

    function setImage(src) {
        if (!selectedImg) return;
        selectedImg.src = src;
        save(scopeOf(selectedImg, $('page-select').value), selectedImg.dataset.img, src);
    }
    function fromFile(file) {
        if (!file) return;
        if (!/^image\/(png|jpeg|webp|gif)$/.test(file.type)) return msg($('image-message'), 'Use a PNG, JPEG, WebP or GIF image.');
        if (file.size > MAX_IMAGE) return msg($('image-message'), 'Image must be under 1 MB.');
        var r = new FileReader();
        r.onload = function () { setImage(r.result); msg($('image-message'), 'Image saved.', true); };
        r.readAsDataURL(file);
    }
    $('image-file').addEventListener('change', function (e) { fromFile(e.target.files[0]); e.target.value = ''; });
    var zone = $('drop-zone');
    ['dragenter', 'dragover'].forEach(function (n) { zone.addEventListener(n, function (e) { e.preventDefault(); zone.classList.add('over'); }); });
    ['dragleave', 'drop'].forEach(function (n) { zone.addEventListener(n, function (e) { e.preventDefault(); zone.classList.remove('over'); }); });
    zone.addEventListener('drop', function (e) { fromFile(e.dataTransfer.files[0]); });
    $('image-apply').addEventListener('click', function () {
        var v = $('image-url').value.trim();
        if (!/^(https?:\/\/|assets\/|\.\/)[^\s"'<>]+$/i.test(v)) return msg($('image-message'), 'Enter an http(s) URL or a relative assets/ path.');
        setImage(v);
        msg($('image-message'), 'Image saved.', true);
    });
    $('image-reset').addEventListener('click', function () {
        if (!selectedImg) return;
        unsave(scopeOf(selectedImg, $('page-select').value), selectedImg.dataset.img);
        loadPreview();
    });

    // Booking requests
    function renderQueries() {
        var ul = $('query-list'), list = TeacoStore.queries();
        ul.textContent = '';
        if (!list.length) { var e = document.createElement('li'); e.textContent = 'No client queries.'; ul.appendChild(e); return; }
        list.slice().reverse().forEach(function (q) {
            var li = document.createElement('li'), head = document.createElement('div');
            head.textContent = q.name + ' <' + q.email + '> \u2014 ' + q.subject + ': ' + q.message;
            var box = document.createElement('textarea');
            box.rows = 2; box.style.width = '100%'; box.value = q.reply || ''; box.placeholder = 'Reply to client';
            var btn = document.createElement('button');
            btn.type = 'button'; btn.className = 'secondary-button'; btn.textContent = q.reply ? 'Update reply' : 'Send reply';
            btn.addEventListener('click', function () {
                var all = TeacoStore.queries();
                all.forEach(function (x) { if (x.id === q.id) { x.reply = box.value.trim(); x.repliedAt = Date.now(); } });
                TeacoStore.saveQueries(all);
                btn.textContent = 'Saved';
            });
            li.append(head, box, btn);
            ul.appendChild(li);
        });
    }

    function renderGlobal() {
        var ul = $('global-list');
        ul.textContent = '';
        TeacoStore.allMedia().then(function (all) {
            var g = all.filter(function (m) { return m.global; });
            if (!g.length) { var e = document.createElement('li'); e.textContent = 'No client submissions.'; ul.appendChild(e); return; }
            g.forEach(function (m) {
                var li = document.createElement('li');
                li.textContent = m.ownerName + ' (' + m.type + ') ' + (m.caption || '') + ' ' + (m.review ? '\u201c' + m.review + '\u201d ' : '');
                var btn = document.createElement('button');
                btn.type = 'button'; btn.className = 'secondary-button'; btn.textContent = 'Remove';
                btn.addEventListener('click', function () {
                    if (confirm('Remove this submission everywhere?')) TeacoStore.deleteMedia(m.id).then(renderGlobal);
                });
                li.appendChild(btn);
                ul.appendChild(li);
            });
        });
    }

    function renderRequests() {
        renderQueries();
        renderGlobal();
        var ul = $('request-list'), list = read(REQUESTS, []);
        ul.textContent = '';
        if (!list.length) { var li = document.createElement('li'); li.textContent = 'No requests yet.'; ul.appendChild(li); return; }
        list.slice().reverse().forEach(function (r) {
            var li = document.createElement('li');
            li.textContent = [r.name, r.email, r.phone, r.budget, r.location, 'Notes: ' + (r.notes || '-'), 'Allergies: ' + (r.allergies || '-'), new Date(r.submitted).toLocaleString()].filter(Boolean).join(' | ');
            ul.appendChild(li);
        });
    }
    $('clear-requests').addEventListener('click', function () {
        if (confirm('Delete all booking requests?')) { localStorage.removeItem(REQUESTS); renderRequests(); }
    });

    show();
})();
