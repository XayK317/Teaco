(function () {
    var STORE = 'teaco.content';

    function load() {
        try { return JSON.parse(localStorage.getItem(STORE)) || {}; } catch (e) { return {}; }
    }

    function apply() {
        var saved = load();
        var page = (location.pathname.split('/').pop() || 'index.html');
        document.querySelectorAll('[data-edit]').forEach(function (el) {
            var scope = el.closest('[data-shared]') ? 'shared' : page;
            var v = saved[scope] && saved[scope][el.dataset.edit];
            if (typeof v === 'string') el.textContent = v;
        });
        document.querySelectorAll('[data-img]').forEach(function (el) {
            var scope = el.closest('[data-shared]') ? 'shared' : page;
            var v = saved[scope] && saved[scope][el.dataset.img];
            if (typeof v === 'string') el.src = v;
        });
    }
    apply();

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
            s.textContent = 'Thank you! Your request has been received.';
        });
    }
})();
