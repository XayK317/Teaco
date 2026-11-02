(function () {
    var S = TeacoStore;
    var $ = function (id) { return document.getElementById(id); };
    var MAX_IMAGE = 15 * 1024 * 1024, MAX_VIDEO = 60 * 1024 * 1024;
    var urls = [];

    function say(el, text, ok) { el.textContent = text; el.classList.toggle('ok', !!ok); el.classList.toggle('err', !ok); }
    function localInput(ms) {
        var d = new Date(ms - new Date(ms).getTimezoneOffset() * 60000);
        return d.toISOString().slice(0, 16);
    }
    function fmt(ms) { return new Date(ms).toLocaleString([], { dateStyle: 'medium', timeStyle: 'short' }); }
    function li(parent) { var e = document.createElement('li'); parent.appendChild(e); return e; }

    // Auth
    document.querySelectorAll('#auth-panel .tab').forEach(function (t) {
        t.addEventListener('click', function () {
            document.querySelectorAll('#auth-panel .tab').forEach(function (x) { x.classList.toggle('active', x === t); });
            $('login-form').hidden = t.dataset.form !== 'login-form';
            $('register-form').hidden = t.dataset.form !== 'register-form';
        });
    });
    $('login-form').addEventListener('submit', function (e) {
        e.preventDefault();
        var f = e.target;
        S.login(f.email.value, f.password.value).then(function () { f.reset(); enter(); })
            .catch(function (err) { say($('login-msg'), err.message); });
    });
    $('register-form').addEventListener('submit', function (e) {
        e.preventDefault();
        var f = e.target;
        if (f.password.value !== f.confirm.value) return say($('register-msg'), 'Passwords do not match.');
        S.register(f.name.value, f.email.value, f.password.value).then(function () { f.reset(); enter(); })
            .catch(function (err) { say($('register-msg'), err.message); });
    });
    $('logout').addEventListener('click', function () { S.logout(); render(); });

    document.querySelectorAll('#dash .tab').forEach(function (t) {
        t.addEventListener('click', function () {
            document.querySelectorAll('#dash .tab').forEach(function (x) { x.classList.toggle('active', x === t); });
            document.querySelectorAll('#dash .pane').forEach(function (p) { p.hidden = p.id !== t.dataset.pane; });
            if (t.dataset.pane === 'pane-mine') renderMine();
        });
    });

    // Signing in plays the willow-tree reveal on the home page.
    function enter() {
        sessionStorage.setItem('teaco.intro', '1');
        location.href = 'index.html';
    }

    function render() {
        var user = S.currentClient();
        $('auth-panel').hidden = !!user;
        $('dash').hidden = !user;
        if (user) {
            $('welcome').textContent = 'Welcome, ' + user.name;
            if (!$('taken').value) $('taken').value = localInput(Date.now());
            renderQueries();
        }
    }

    // Queries
    $('query-form').addEventListener('submit', function (e) {
        e.preventDefault();
        var f = e.target, user = S.currentClient(), list = S.queries();
        list.push({ id: S.uid(), email: user.email, name: user.name, subject: f.subject.value.trim(), message: f.message.value.trim(), created: Date.now(), reply: '', repliedAt: 0 });
        S.saveQueries(list);
        f.reset();
        say($('query-msg'), 'Query sent. We will reply here.', true);
        renderQueries();
    });
    function renderQueries() {
        var ul = $('query-list'), user = S.currentClient();
        ul.textContent = '';
        var mine = S.queries().filter(function (q) { return q.email === user.email; }).reverse();
        if (!mine.length) { li(ul).textContent = 'No queries yet.'; return; }
        mine.forEach(function (q) {
            var item = li(ul), b = document.createElement('strong');
            b.textContent = q.subject;
            var p = document.createElement('p'); p.textContent = q.message;
            var d = document.createElement('small'); d.textContent = fmt(q.created);
            item.append(b, ' ', d, p);
            var r = document.createElement('p');
            r.className = 'reply';
            r.textContent = q.reply ? 'Reply: ' + q.reply : 'Awaiting reply';
            item.appendChild(r);
        });
    }

    // Upload with crop
    var img = null, file = null, outBlob = null;
    var canvas = $('crop-canvas'), ctx = canvas.getContext('2d');

    function drawCrop() {
        if (!img) return;
        var aspect = parseFloat($('crop-aspect').value) || img.naturalWidth / img.naturalHeight;
        var zoom = parseFloat($('crop-zoom').value);
        var bw = img.naturalWidth, bh = bw / aspect;
        if (bh > img.naturalHeight) { bh = img.naturalHeight; bw = bh * aspect; }
        var sw = bw / zoom, sh = bh / zoom;
        var sx = (img.naturalWidth - sw) * $('crop-x').value / 100;
        var sy = (img.naturalHeight - sh) * $('crop-y').value / 100;
        var scale = Math.min(1, 1200 / sw);
        canvas.width = Math.round(sw * scale);
        canvas.height = Math.round(sh * scale);
        ctx.drawImage(img, sx, sy, sw, sh, 0, 0, canvas.width, canvas.height);
    }
    ['crop-aspect', 'crop-zoom', 'crop-x', 'crop-y'].forEach(function (id) { $(id).addEventListener('input', drawCrop); });

    $('file').addEventListener('change', function (e) {
        file = e.target.files[0];
        img = null;
        $('crop-box').hidden = true;
        $('video-preview').hidden = true;
        say($('upload-msg'), '');
        if (!file) return;
        var isVideo = /^video\/(mp4|webm)$/.test(file.type), isImage = /^image\/(png|jpeg|webp|gif)$/.test(file.type);
        if (!isVideo && !isImage) { file = null; e.target.value = ''; return say($('upload-msg'), 'Use a PNG, JPEG, WebP, GIF, MP4 or WebM file.'); }
        if (file.size > (isVideo ? MAX_VIDEO : MAX_IMAGE)) { file = null; e.target.value = ''; return say($('upload-msg'), isVideo ? 'Videos must be under 60 MB.' : 'Photos must be under 15 MB.'); }
        var url = URL.createObjectURL(file);
        if (isVideo) {
            $('video-preview').src = url;
            $('video-preview').hidden = false;
        } else {
            img = new Image();
            img.onload = function () {
                $('crop-aspect').value = '0'; $('crop-zoom').value = 1; $('crop-x').value = 50; $('crop-y').value = 50;
                $('crop-box').hidden = false;
                drawCrop();
            };
            img.src = url;
        }
        // Default the timestamp to the file's modified time.
        if (file.lastModified) $('taken').value = localInput(file.lastModified);
    });

    $('to-global').addEventListener('change', function () { $('review-fields').hidden = !$('to-global').checked; });

    function canvasBlob() {
        return new Promise(function (res) {
            var gif = file.type === 'image/gif' && $('crop-aspect').value === '0' && $('crop-zoom').value === '1';
            if (gif) return res(file);
            canvas.toBlob(function (b) { res(b); }, file.type === 'image/png' ? 'image/png' : 'image/jpeg', 0.9);
        });
    }

    $('upload-form').addEventListener('submit', function (e) {
        e.preventDefault();
        var msg = $('upload-msg'), user = S.currentClient();
        if (!file) return say(msg, 'Choose a file first.');
        var personal = $('to-personal').checked, global = $('to-global').checked;
        if (!personal && !global) return say(msg, 'Choose at least one gallery.');
        var taken = new Date($('taken').value).getTime();
        if (isNaN(taken)) return say(msg, 'Enter a valid date and time.');
        var isImage = !!img;
        (isImage ? canvasBlob() : Promise.resolve(file)).then(function (blob) {
            return S.addMedia({
                id: S.uid(), owner: user.email, ownerName: user.name,
                type: isImage ? 'image' : 'video', blob: blob,
                caption: $('caption').value.trim(), taken: taken, created: Date.now(),
                personal: personal, global: global,
                rating: global ? parseInt($('rating').value, 10) : 0,
                review: global ? $('review').value.trim() : ''
            });
        }).then(function () {
            e.target.reset();
            file = null; img = null;
            $('crop-box').hidden = true; $('video-preview').hidden = true; $('review-fields').hidden = true;
            $('taken').value = localInput(Date.now());
            say(msg, 'Uploaded. View it on the Gallery page.', true);
        }).catch(function () { say(msg, 'Could not save the upload; browser storage may be full.'); });
    });

    // My uploads
    function renderMine() {
        var ul = $('mine-list'), user = S.currentClient();
        urls.forEach(URL.revokeObjectURL); urls = [];
        ul.textContent = '';
        S.allMedia().then(function (all) {
            var mine = all.filter(function (m) { return m.owner === user.email; }).sort(function (a, b) { return b.taken - a.taken; });
            if (!mine.length) { li(ul).textContent = 'No uploads yet.'; return; }
            mine.forEach(function (m) {
                var item = li(ul), url = URL.createObjectURL(m.blob);
                urls.push(url);
                var el = document.createElement(m.type === 'video' ? 'video' : 'img');
                el.src = url; el.className = 'thumb';
                if (m.type === 'video') el.muted = true;
                var info = document.createElement('div');
                info.textContent = (m.caption || 'Untitled') + ' \u2014 ' + [m.personal ? 'personal' : '', m.global ? 'global' : ''].filter(Boolean).join(' + ');
                var dt = document.createElement('input'); dt.type = 'datetime-local'; dt.value = localInput(m.taken);
                var save = document.createElement('button'); save.type = 'button'; save.className = 'mini'; save.textContent = 'Save date';
                var del = document.createElement('button'); del.type = 'button'; del.className = 'mini'; del.textContent = 'Delete';
                save.addEventListener('click', function () {
                    var t = new Date(dt.value).getTime();
                    if (isNaN(t)) return;
                    m.taken = t;
                    S.addMedia(m).then(function () { save.textContent = 'Saved'; });
                });
                del.addEventListener('click', function () {
                    if (confirm('Delete this upload?')) S.deleteMedia(m.id).then(renderMine);
                });
                var box = document.createElement('div');
                box.append(info, dt, save, del);
                item.append(el, box);
            });
        });
    }

    if (!window.crypto || !crypto.subtle) $('login-msg').textContent = 'Open this site over http://localhost to log in.';
    render();
})();
