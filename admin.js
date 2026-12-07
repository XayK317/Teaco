(function () {
    var CONTENT = 'teaco.content', REQUESTS = 'teaco.requests';
    var MAX_IMAGE = 680 * 1024;
    var $ = function (id) { return document.getElementById(id); };

    function read(key, fallback) {
        try { return JSON.parse(localStorage.getItem(key)) || fallback; } catch (e) { return fallback; }
    }
    function msg(el, text, ok) { el.textContent = text; el.hidden = !text; el.classList.toggle('ok', !!ok); }

    function show(loggedIn) {
        $('auth-panel').hidden = !!loggedIn;
        $('editor-shell').hidden = !loggedIn;
        $('publish-button').disabled = true;
        if (loggedIn) {
            renderRequests();
            prepareDraft().then(function () {
                if (!auth.currentUser || auth.currentUser.uid !== settings.adminUid) return;
                $('publish-button').disabled = false;
                loadPreview();
            }).catch(function () {
                msg($('publish-message'), 'Could not load published content. Check your connection and reload before editing.');
            });
        }
    }

    var settings = window.TEACO_FIREBASE, auth = null;
    if (settings && settings.config.apiKey && settings.config.appId && settings.adminUid && window.firebase) {
        try {
            firebase.initializeApp(settings.config);
            auth = firebase.auth();
            auth.onAuthStateChanged(function (user) {
                if (user && user.uid !== settings.adminUid) {
                    show(false);
                    auth.signOut();
                    msg($('login-message'), 'This account is not authorized as an admin.');
                    return;
                }
                show(!!user);
            });
        } catch (error) {
            msg($('login-message'), 'Firebase could not be initialized. Check the project configuration.');
        }
    } else {
        if (settings && settings.config.apiKey && settings.config.appId && !settings.adminUid) {
            $('admin-setup').hidden = false;
            msg($('login-message'), 'Create an admin account and configure its User UID before signing in.');
        } else {
            msg($('login-message'), 'Firebase is not configured or could not load. Check firebase-config.js and your connection.');
        }
    }

    $('login-form').addEventListener('submit', function (e) {
        e.preventDefault();
        if (!auth) return;
        var f = e.target;
        msg($('login-message'), '');
        auth.signInWithEmailAndPassword(f.email.value.trim(), f.password.value)
            .then(function () { f.reset(); })
            .catch(function (error) {
                var messages = {
                    'auth/invalid-credential': 'Incorrect email or password. Try again or select Reset password.',
                    'auth/wrong-password': 'Incorrect email or password. Try again or select Reset password.',
                    'auth/user-not-found': 'Incorrect email or password. Try again or select Reset password.',
                    'auth/user-disabled': 'This Firebase account is disabled. Check Firebase Authentication.',
                    'auth/too-many-requests': 'Too many attempts. Wait and try again or reset your password.',
                    'auth/network-request-failed': 'Unable to connect to Firebase. Check your internet connection.'
                };
                msg($('login-message'), messages[error.code] || 'Unable to sign in (' + (error.code || 'unknown error') + ').');
            });
    });

    $('logout-button').addEventListener('click', function () { if (auth) auth.signOut(); });

    $('reset-password').addEventListener('click', function () {
        if (!auth) return;
        var email = $('login-form').email.value.trim();
        if (!email) return msg($('login-message'), 'Enter your email address first.');
        auth.sendPasswordResetEmail(email).then(function () {
            msg($('login-message'), 'If the account exists, a password reset email has been sent.', true);
        }).catch(function () { msg($('login-message'), 'Unable to send a password reset email. Check your Firebase settings.'); });
    });

    $('reset-content').addEventListener('click', function () {
        if (!confirm('Restore the original content in your draft? Publish to apply this to the website.')) return;
        localStorage.setItem(CONTENT, JSON.stringify({}));
        msg($('publish-message'), 'Original content restored in draft. Publish to apply it.', true);
        loadPreview();
    });

    // Editing
    var preview = $('preview');
    var selectedImg = null;

    function prepareDraft() {
        if (localStorage.getItem(CONTENT) !== null) return Promise.resolve();
        return firebase.firestore().collection('siteContent').get({ source: 'server' }).then(function (snapshot) {
            var draft = {};
            snapshot.forEach(function (doc) {
                var item = doc.data();
                if (typeof item.scope !== 'string' || typeof item.key !== 'string' || typeof item.value !== 'string') return;
                (draft[item.scope] = draft[item.scope] || {})[item.key] = item.value;
            });
            localStorage.setItem(CONTENT, JSON.stringify(draft));
        });
    }

    $('publish-button').addEventListener('click', function () {
        if (!auth || !auth.currentUser || auth.currentUser.uid !== settings.adminUid) return;
        if (!confirm('Are you sure you want to publish your saved edits across the website?')) return;
        var button = $('publish-button'), draft = read(CONTENT, {}), entries = {};
        try {
            Object.keys(draft).forEach(function (scope) {
                Object.keys(draft[scope]).forEach(function (key) {
                    var value = draft[scope][key];
                    if (typeof value !== 'string') throw new Error('Invalid draft content.');
                    if (new TextEncoder().encode(value).length > 950000) throw new Error('An edited item is too large to publish. Use a smaller image.');
                    entries[encodeURIComponent(scope) + '|' + encodeURIComponent(key)] = { scope: scope, key: key, value: value };
                });
            });
        } catch (error) { return msg($('publish-message'), error.message); }
        button.disabled = true;
        msg($('publish-message'), 'Publishing...');
        var collection = firebase.firestore().collection('siteContent');
        collection.get({ source: 'server' }).then(function (snapshot) {
            var batch = firebase.firestore().batch(), operations = 0;
            snapshot.forEach(function (doc) {
                if (!Object.prototype.hasOwnProperty.call(entries, doc.id)) { batch.delete(doc.ref); operations++; }
            });
            Object.keys(entries).forEach(function (id) { batch.set(collection.doc(id), entries[id]); operations++; });
            if (operations > 500) throw new Error('Too many edits to publish at once.');
            return operations ? batch.commit() : Promise.resolve();
        }).then(function () {
            msg($('publish-message'), 'Changes published to the website.', true);
        }).catch(function (error) {
            msg($('publish-message'), error.message || 'Publishing failed. Check your connection and try again.');
        }).finally(function () { button.disabled = !auth.currentUser || auth.currentUser.uid !== settings.adminUid; });
    });

    function scopeOf(el, page) { return el.closest('[data-shared]') ? 'shared' : page; }
    function save(scope, key, value) {
        var all = read(CONTENT, {});
        (all[scope] = all[scope] || {})[key] = value;
        try { localStorage.setItem(CONTENT, JSON.stringify(all)); msg($('publish-message'), 'Draft saved in this browser. Publish to share your changes.', true); return true; }
        catch (err) { msg($('publish-message'), 'Draft storage is full; use a smaller image.'); return false; }
    }
    function unsave(scope, key) {
        var all = read(CONTENT, {});
        if (all[scope]) delete all[scope][key];
        localStorage.setItem(CONTENT, JSON.stringify(all));
        msg($('publish-message'), 'Draft saved in this browser. Publish to share your changes.', true);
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
        return save(scopeOf(selectedImg, $('page-select').value), selectedImg.dataset.img, src);
    }
    function fromFile(file) {
        if (!file) return;
        if (!/^image\/(png|jpeg|webp|gif)$/.test(file.type)) return msg($('image-message'), 'Use a PNG, JPEG, WebP or GIF image.');
        if (file.size > MAX_IMAGE) return msg($('image-message'), 'Image must be at most 680 KB.');
        var r = new FileReader();
        r.onload = function () { if (setImage(r.result)) msg($('image-message'), 'Image saved to draft.', true); };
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
        if (setImage(v)) msg($('image-message'), 'Image saved to draft.', true);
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

    show(false);
})();
