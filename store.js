var TeacoStore = (function () {
    var CLIENTS = 'teaco.clients', SESSION = 'teaco.client', QUERIES = 'teaco.queries', REVIEWS = 'teaco.reviews';
    var enc = new TextEncoder();

    function read(key, fallback) {
        try { return JSON.parse(localStorage.getItem(key)) || fallback; } catch (e) { return fallback; }
    }
    function write(key, value) { localStorage.setItem(key, JSON.stringify(value)); }
    function uid() { return Date.now().toString(36) + Math.random().toString(36).slice(2, 8); }
    function hex(buf) { return Array.prototype.map.call(new Uint8Array(buf), function (b) { return ('0' + b.toString(16)).slice(-2); }).join(''); }
    function hash(password, saltHex) {
        var salt = new Uint8Array(saltHex.match(/../g).map(function (h) { return parseInt(h, 16); }));
        return crypto.subtle.importKey('raw', enc.encode(password), 'PBKDF2', false, ['deriveBits'])
            .then(function (k) { return crypto.subtle.deriveBits({ name: 'PBKDF2', salt: salt, iterations: 150000, hash: 'SHA-256' }, k, 256); })
            .then(hex);
    }

    // Media lives in IndexedDB so large photos and videos fit.
    function db() {
        return new Promise(function (res, rej) {
            var r = indexedDB.open('teaco-media', 1);
            r.onupgradeneeded = function () { r.result.createObjectStore('media', { keyPath: 'id' }); };
            r.onsuccess = function () { res(r.result); };
            r.onerror = function () { rej(r.error); };
        });
    }
    function run(mode, fn) {
        return db().then(function (d) {
            return new Promise(function (res, rej) {
                var t = d.transaction('media', mode), rq = fn(t.objectStore('media'));
                t.oncomplete = function () { res(rq && rq.result); };
                t.onerror = function () { rej(t.error); };
            });
        });
    }

    return {
        uid: uid,
        clients: function () { return read(CLIENTS, {}); },
        currentClient: function () {
            var email = sessionStorage.getItem(SESSION), c = read(CLIENTS, {})[email];
            return c ? { email: email, name: c.name } : null;
        },
        register: function (name, email, password) {
            var all = read(CLIENTS, {});
            email = email.trim().toLowerCase();
            if (all[email]) return Promise.reject(new Error('An account with that email already exists.'));
            var salt = hex(crypto.getRandomValues(new Uint8Array(16)));
            return hash(password, salt).then(function (h) {
                all[email] = { name: name.trim(), salt: salt, hash: h };
                write(CLIENTS, all);
                sessionStorage.setItem(SESSION, email);
            });
        },
        login: function (email, password) {
            email = email.trim().toLowerCase();
            var c = read(CLIENTS, {})[email];
            if (!c) return Promise.reject(new Error('Incorrect email or password.'));
            return hash(password, c.salt).then(function (h) {
                if (h !== c.hash) throw new Error('Incorrect email or password.');
                sessionStorage.setItem(SESSION, email);
            });
        },
        logout: function () { sessionStorage.removeItem(SESSION); },

        queries: function () { return read(QUERIES, []); },
        saveQueries: function (list) { write(QUERIES, list); },
        reviews: function () { return read(REVIEWS, []); },
        saveReviews: function (list) { write(REVIEWS, list); },

        addMedia: function (item) { return run('readwrite', function (s) { return s.put(item); }); },
        allMedia: function () { return run('readonly', function (s) { return s.getAll(); }).then(function (r) { return r || []; }); },
        deleteMedia: function (id) { return run('readwrite', function (s) { return s.delete(id); }); }
    };
})();
