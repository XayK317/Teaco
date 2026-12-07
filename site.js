(function () {
    var STORE = 'teaco.content';

    function loadDraft() {
        try { return JSON.parse(localStorage.getItem(STORE)) || {}; } catch (e) { return {}; }
    }

    var originals = new WeakMap();
    document.querySelectorAll('[data-edit], [data-img]').forEach(function (el) {
        originals.set(el, el.hasAttribute('data-img') ? el.getAttribute('src') : el.innerHTML);
    });

    function apply(saved) {
        var page = (location.pathname.split('/').pop() || 'index.html');
        document.querySelectorAll('[data-edit]').forEach(function (el) {
            var scope = el.closest('[data-shared]') ? 'shared' : page;
            var v = saved[scope] && saved[scope][el.dataset.edit];
            if (typeof v === 'string') el.textContent = v;
            else if (originals.has(el)) el.innerHTML = originals.get(el);
        });
        document.querySelectorAll('[data-img]').forEach(function (el) {
            var scope = el.closest('[data-shared]') ? 'shared' : page;
            var v = saved[scope] && saved[scope][el.dataset.img];
            if (typeof v === 'string') el.src = v;
            else if (originals.has(el)) el.setAttribute('src', originals.get(el));
        });
    }
    var preview = false;
    try { preview = window.parent !== window && /\/admin\.html$/.test(window.parent.location.pathname); } catch (e) { /* cross-origin frame */ }
    if (preview) {
        apply(loadDraft());
    } else if (window.firebase && window.TEACO_FIREBASE) {
        try {
            if (!firebase.apps.length) firebase.initializeApp(window.TEACO_FIREBASE.config);
            firebase.firestore().collection('siteContent').onSnapshot(function (snapshot) {
                var published = {};
                snapshot.forEach(function (doc) {
                    var item = doc.data();
                    if (typeof item.scope !== 'string' || typeof item.key !== 'string' || typeof item.value !== 'string') return;
                    (published[item.scope] = published[item.scope] || {})[item.key] = item.value;
                });
                apply(published);
            }, function (error) { console.error('Unable to load published content:', error); });
        } catch (error) { console.error('Unable to initialize published content:', error); }
    }

    try {
        var email = sessionStorage.getItem('teaco.client');
        var clients = JSON.parse(localStorage.getItem('teaco.clients')) || {};
        var login = document.querySelector('.site-nav a.login');
        if (login && email && clients[email]) login.textContent = 'My Account';
    } catch (e) { /* ignore */ }

    // Ctrl+A then D (holding Ctrl) opens the admin portal.
    var armed = 0;
    document.addEventListener('keydown', function (e) {
        if (!e.ctrlKey) return;
        var k = e.key.toLowerCase();
        if (k === 'a') armed = Date.now();
        else if (k === 'd' && Date.now() - armed < 3000) {
            e.preventDefault();
            location.href = 'admin.html';
        }
    });

    // Booking form: stored locally for the admin portal.
    var form = document.getElementById('booking-form');
    if (form) {
        form.addEventListener('submit', function (e) {
            e.preventDefault();
            var data = {};
            new FormData(form).forEach(function (v, k) { data[k] = v; });
            data.submitted = new Date().toISOString();
            var list;
            try { list = JSON.parse(localStorage.getItem('teaco.requests')) || []; } catch (x) { list = []; }
            list.push(data);
            localStorage.setItem('teaco.requests', JSON.stringify(list));
            form.reset();
            var s = document.getElementById('form-status');
            s.textContent = 'Demo only: your request was saved in this browser and was not sent.';
        });
    }
})();
