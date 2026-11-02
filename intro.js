(function () {
    var KEY = 'teaco.intro', SEEN = 'teaco.introSeen';
    var params = new URLSearchParams(location.search);
    var page = location.pathname.split('/').pop() || 'index.html';
    if (window.top !== window.self || page !== 'index.html') return;
    // Plays on the first home-page visit of a browsing session, or right after logging in.
    var want = sessionStorage.getItem(KEY) === '1' || params.get('intro') === '1' || sessionStorage.getItem(SEEN) !== '1';
    if (!want) return;
    sessionStorage.removeItem(KEY);
    sessionStorage.setItem(SEEN, '1');
    if (window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches) return;

    var OPEN_AT = 2.4;   // seconds before the doors open
    var OPEN_FOR = 1.5;  // door travel time
    var root = document.documentElement;

    var css = [
        'html.intro-on{overflow:hidden}',
        '.intro-overlay{position:fixed;inset:0;z-index:99999;pointer-events:auto;cursor:pointer}',
        '.intro-door{position:absolute;top:0;bottom:0;width:50%;overflow:hidden;background-color:#fbf3dc;background-image:url(assets/bg.png);background-size:100vw 100vh;box-shadow:0 0 30px rgba(0,0,0,.25);animation-duration:' + OPEN_FOR + 's;animation-delay:' + OPEN_AT + 's;animation-timing-function:cubic-bezier(.7,0,.2,1);animation-fill-mode:forwards}',
        '.intro-door.left{left:0;background-position:left top;animation-name:intro-left}',
        '.intro-door.right{right:0;background-position:right top;animation-name:intro-right}',
        '@keyframes intro-left{to{transform:translateX(-100%)}}',
        '@keyframes intro-right{to{transform:translateX(100%)}}',
        '.intro-door .hill{position:absolute;bottom:0;left:-10%;right:-10%;height:16vh;background:linear-gradient(#8aa65a,#5d7a36 60%,#445c28);border-radius:50% 50% 0 0/100% 100% 0 0;box-shadow:inset 0 10px 24px rgba(30,45,15,.35)}',
        '.intro-door svg.tree{position:absolute;bottom:6vh;height:82vh;width:auto;overflow:visible}',
        '.intro-door.left svg.tree{right:-4vh}',
        '.intro-door.right svg.tree{left:-4vh;transform:scaleX(-1)}',
        '.intro-door svg.tree{animation:intro-grow 1s ease-out both}',
        '@keyframes intro-grow{from{opacity:0;clip-path:inset(100% 0 0 0)}to{opacity:1;clip-path:inset(0 0 0 0)}}',
        '.intro-door .strand{transform-box:fill-box;transform-origin:50% 0;animation:intro-sway 2.6s ease-in-out infinite alternate}',
        '@keyframes intro-sway{from{transform:rotate(-3deg)}to{transform:rotate(3deg)}}',
        '.intro-door .drag{transform-box:fill-box;transform-origin:50% 0;animation:intro-drag ' + OPEN_FOR + 's ' + OPEN_AT + 's cubic-bezier(.7,0,.2,1) forwards}',
        '@keyframes intro-drag{to{transform:rotate(-14deg)}}',
        '.intro-title{position:absolute;left:0;right:0;top:9vh;text-align:center;z-index:2;pointer-events:none;font-family:"Palatino Linotype",Palatino,Georgia,serif;font-size:clamp(1.3rem,3.4vw,2.4rem);color:#b9757d;animation:intro-title 1s .5s ease-out both,intro-fade .5s ' + (OPEN_AT - .2) + 's ease-in forwards}',
        '@keyframes intro-title{from{opacity:0;transform:translateY(14px);letter-spacing:.3em}to{opacity:1;transform:none;letter-spacing:.04em}}',
        '@keyframes intro-fade{to{opacity:0}}',
        '.intro-word{display:inline-block;animation:intro-word .7s cubic-bezier(.2,.8,.2,1) both}',
        '@keyframes intro-word{from{opacity:0;transform:translateY(.6em) scale(.9);filter:blur(5px)}to{opacity:1;transform:none;filter:blur(0)}}',
        '.intro-slide{animation:intro-slide 1s cubic-bezier(.2,.8,.2,1) backwards}',
        '@keyframes intro-slide{from{opacity:0;transform:translate(var(--dx,0),var(--dy,0))}to{opacity:1;transform:none}}'
    ].join('\n');

    var style = document.createElement('style');
    style.textContent = css;
    (document.head || root).appendChild(style);
    root.classList.add('intro-on');

    // Small deterministic generator so the trees look the same every time.
    var seed = 7;
    function rnd() { seed = (seed * 9301 + 49297) % 233280; return seed / 233280; }

    // Foliage shades: deep shade at the back, sunlit lime at the front.
    var PALETTES = [
        ['#26401a', '#2f4a1e', '#3b5724'],
        ['#4f7228', '#5f8030', '#728f33'],
        ['#7d9f38', '#93ae40', '#aabf52', '#bccb63', '#86a03a']
    ];

    function bez(p, t) {
        var u = 1 - t;
        return [
            u * u * u * p[0] + 3 * u * u * t * p[2] + 3 * u * t * t * p[4] + t * t * t * p[6],
            u * u * u * p[1] + 3 * u * u * t * p[3] + 3 * u * t * t * p[5] + t * t * t * p[7]
        ];
    }

    // Slim lanceolate leaf with a midrib; its base sits at (x, y) and it points along +y before rotation.
    function leaf(x, y, ang, len, col) {
        var w = len * .15, l = len.toFixed(1), m = (len * .4).toFixed(1), ws = w.toFixed(1);
        return '<path transform="translate(' + x.toFixed(1) + ' ' + y.toFixed(1) + ') rotate(' + ang.toFixed(0) + ')" d="M0 0Q' + ws + ' ' + m + ' 0 ' + l + 'Q-' + ws + ' ' + m + ' 0 0Z" fill="' + col + '"/>';
    }

    // A thin drooping willow whip carrying paired leaves along its length.
    function whip(x, y, len, dx, shade) {
        var p = [x, y, x + dx * .15, y + len * .35, x + dx * .7, y + len * .7, x + dx, y + len];
        var cols = PALETTES[shade];
        var s = '<g class="drag"><g class="strand" style="animation-delay:' + (-rnd() * 2.5).toFixed(2) + 's;animation-duration:' + (2.2 + rnd()).toFixed(2) + 's">';
        s += '<path d="M' + p[0].toFixed(1) + ' ' + p[1].toFixed(1) + 'C' + p[2].toFixed(1) + ' ' + p[3].toFixed(1) + ' ' + p[4].toFixed(1) + ' ' + p[5].toFixed(1) + ' ' + p[6].toFixed(1) + ' ' + p[7].toFixed(1) + '" fill="none" stroke="#5c5a26" stroke-width="1.1" opacity=".85"/>';
        var side = rnd() < .5 ? 1 : -1;
        for (var t = .06; t < 1; t += .036) {
            var a = bez(p, t), b = bez(p, Math.min(1, t + .02));
            var th = Math.atan2(-(b[0] - a[0]), b[1] - a[1]) * 180 / Math.PI;
            var l = (13 + rnd() * 9) * (1 - t * .25);
            side = -side;
            s += leaf(a[0], a[1], th + side * (26 + rnd() * 30), l, cols[Math.floor(rnd() * cols.length)]);
        }
        var e = bez(p, 1), te = Math.atan2(-(p[6] - p[4]), p[7] - p[5]) * 180 / Math.PI;
        return s + leaf(e[0], e[1], te, 20, cols[1]) + '</g></g>';
    }

    // Anchor whips along the canopy dome; outer whips hang longest.
    function whips(count, shade, topShift, lenMin, lenMax, edgeOnly) {
        var s = '';
        for (var i = 0; i < count; i++) {
            var phi = -1 + 2 * (i + rnd() * .8) / count;
            if (edgeOnly && Math.abs(phi) < .3) continue;
            var x = 240 + phi * 218;
            var y = 92 + 88 * phi * phi + topShift + rnd() * 14;
            var len = lenMin + (lenMax - lenMin) * (.35 + .65 * Math.abs(phi)) * (.8 + rnd() * .4);
            s += whip(x, y, len, phi * 26 + (rnd() - .5) * 18, shade);
        }
        return s;
    }

    // Static leaves that round off the crown of the canopy.
    function crown(count) {
        var s = '<g>';
        for (var i = 0; i < count; i++) {
            var phi = -1 + 2 * rnd();
            var x = 240 + phi * 215 + (rnd() - .5) * 14;
            var y = 92 + 88 * phi * phi + (rnd() - .2) * 26;
            var ang = phi * 55 + (rnd() - .5) * 110;
            s += leaf(x, y, ang, 16 + rnd() * 9, PALETTES[1 + Math.floor(rnd() * 2)][Math.floor(rnd() * 3)]);
        }
        return s + '</g>';
    }

    function bark(d, w, col, op) {
        return '<path d="' + d + '" fill="none" stroke="' + col + '" stroke-width="' + w + '" stroke-linecap="round" stroke-linejoin="round" opacity="' + op + '"/>';
    }

    function treeSvg() {
        var s = '<svg class="tree" viewBox="0 0 480 520" aria-hidden="true">';
        s += '<defs>' +
            '<linearGradient id="wTrunk" x1="0" x2="1">            <stop offset="0" stop-color="#241b12"/><stop offset=".3" stop-color="#54443a"/><stop offset=".62" stop-color="#7a6a58"/><stop offset=".85" stop-color="#4a3c2e"/><stop offset="1" stop-color="#1f1710"/></linearGradient>' +
                        '<radialGradient id="wGround" cx=".5" cy=".5" r=".5"><stop offset="0" stop-color="#2d3a17" stop-opacity=".75"/><stop offset=".6" stop-color="#4c5f26" stop-opacity=".45"/><stop offset="1" stop-color="#5f7a30" stop-opacity="0"/></radialGradient>' +
            '<radialGradient id="wShade" cx=".5" cy=".5" r=".5"><stop offset="0" stop-color="#1f3a15" stop-opacity=".85"/><stop offset="1" stop-color="#1f3a15" stop-opacity="0"/></radialGradient>' +
            '</defs>';
        s += '<ellipse cx="240" cy="510" rx="260" ry="26" fill="url(#wGround)"/>';
        s += '<ellipse cx="252" cy="508" rx="150" ry="9" fill="#1d2410" opacity=".5"/>';
        // dark hollow under the canopy gives depth behind the trunk
        s += '<ellipse cx="240" cy="250" rx="160" ry="100" fill="url(#wShade)" opacity=".7"/>';
        // back layer
        s += whips(50, 0, -6, 200, 340, false);
        // trunk with limbs
        s += '<g fill="none" stroke-linecap="round" stroke-linejoin="round">';
        s += '<path d="M236 280 C220 240 196 212 158 186 M260 276 C276 236 304 208 340 182" stroke="#2e2218" stroke-width="15"/>';
        s += '<path d="M236 280 C220 240 196 212 158 186 M260 276 C276 236 304 208 340 182" stroke="#6b5a49" stroke-width="7"/>';
        s += '<path d="M240 312 C198 296 150 296 106 268 M264 312 C308 296 352 294 398 262" stroke="#2e2218" stroke-width="12"/>';
        s += '<path d="M240 312 C198 296 150 296 106 268 M264 312 C308 296 352 294 398 262"         stroke="#6b5a49" stroke-width="5"/>';
                s += '<path d="M248 262 C244 224 252 188 246 150" stroke="#2e2218" stroke-width="11"/>';
        s += '<path d="M176 196 C164 178 150 170 138 150 M326 192 C340 174 354 168 366 148 M122 276 C104 270 90 276 76 262 M384 268 C402 262 414 268 428 254" stroke="#2e2218" stroke-width="5"/>';
        s += '</g>';
        s += '<path d="M188 514 C214 502 226 478 224 440 C222 400 204 368 212 330 C218 300 232 282 238 258 C246 252 262 252 270 258 C268 284 258 304 262 332 C268 366 284 400 288 438 C292 474 314 498 354 514 C330 520 300 516 282 508 C272 516 262 520 250 520 C230 520 206 520 188 514 Z" fill="url(#wTrunk)"/>';
        // bark fissures, knots and highlights
        s += bark('M228 282 C220 330 236 372 230 430 C226 462 214 486 204 506', 2.2, '#2c1a0c', .7);
        s += bark('M244 292 C240 340 252 380 248 436 C246 470 240 492 236 512', 2, '#2c1a0c', .65);
        s += bark('M258 290 C256 330 270 368 274 420 C276 458 290 486 312 506', 2.2, '#2c1a0c', .7);
        s += bark('M236 300 C230 340 244 376 238 420', 1.4, '#2c1a0c', .55);
        s += bark('M252 330 C250 364 262 392 266 430', 1.4, '#2c1a0c', .55);
        s += bark('M222 330 C216 372 230 408 226 452', 3, '#b78a55', .55);
        s += bark('M231 398 q5 -4 10 0 M247 360 q5 -4 9 0 M240 450 q5 -4 10 0 M262 412 q4 -4 9 0 M232 340 q4 -3 8 0', 1.6, '#24150a', .75);
        s += '<ellipse cx="236" cy="388" rx="5" ry="8" fill="#2c1a0c" opacity=".6"/>';
        s += '<g fill="none" stroke-linecap="round">';
        s += '<path d="M200 512 C176 510 156 514 124 518 M220 516 C206 518 190 520 168 520 M296 508 C322 512 350 514 388 518 M278 514 C298 518 322 520 350 520" stroke="#2e2218" stroke-width="8"/>';
        s += '<path d="M200 512 C176 510 156 514 124 518 M296 508 C322 512 350 514 388 518" stroke="#6b5a49" stroke-width="3"/>';
        s += '</g>';
        // grass tufts at the base
        for (var g = 0; g < 26; g++) {
            var gx = 30 + rnd() * 420, gy = 506 + rnd() * 10, gh = 10 + rnd() * 16, gl = (rnd() - .5) * 8;
            s += '<path d="M' + gx.toFixed(0) + ' ' + gy.toFixed(0) + ' q' + (gl).toFixed(0) + ' -' + (gh * .6).toFixed(0) + ' ' + (gl * 1.6).toFixed(0) + ' -' + gh.toFixed(0) + ' q-1 ' + (gh * .6).toFixed(0) + ' 3 ' + gh.toFixed(0) + 'Z" fill="' + PALETTES[1 + (g % 2)][g % 3] + '"/>';
        }
        // middle and front layers
        s += whips(64, 1, 0, 190, 350, false);
        s += whips(44, 2, 4, 170, 330, true);
        s += whips(24, 2, -2, 80, 150, false);
        s += crown(320);
        return s + '</svg>';
    }

    var overlay = document.createElement('div');
    overlay.className = 'intro-overlay';
    overlay.setAttribute('aria-hidden', 'true');
    overlay.innerHTML =
        '<div class="intro-door left"><div class="hill"></div>' + treeSvg() + '</div>' +
        '<div class="intro-door right"><div class="hill"></div>' + treeSvg() + '</div>' +
        '<div class="intro-title">Evelyn Pearl Tea Co.</div>';
    root.appendChild(overlay);

    var swaps = [];
    function splitWords() {
        var skip = { SCRIPT: 1, STYLE: 1, TEXTAREA: 1, SELECT: 1, OPTION: 1, NOSCRIPT: 1, SVG: 1 };
        var walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT, {
            acceptNode: function (n) {
                if (!n.nodeValue.trim()) return NodeFilter.FILTER_REJECT;
                for (var p = n.parentNode; p && p !== document.body; p = p.parentNode) {
                    if (skip[p.nodeName.toUpperCase()] || p.isContentEditable) return NodeFilter.FILTER_REJECT;
                }
                return NodeFilter.FILTER_ACCEPT;
            }
        });
        var nodes = [], n;
        while ((n = walker.nextNode())) nodes.push(n);
        nodes.forEach(function (node) {
            var frag = document.createDocumentFragment(), spans = [];
            node.nodeValue.split(/(\s+)/).forEach(function (part) {
                if (!part) return;
                if (/^\s+$/.test(part)) { frag.appendChild(document.createTextNode(' ')); return; }
                var w = document.createElement('span');
                w.className = 'intro-word';
                w.textContent = part;
                spans.push(w);
                frag.appendChild(w);
            });
            var marker = document.createComment('intro');
            node.parentNode.insertBefore(marker, node);
            node.parentNode.replaceChild(frag, node);
            swaps.push({ marker: marker, text: node, spans: spans });
        });
        var base = OPEN_AT + .25;
        swaps.forEach(function (sw) {
            sw.spans.forEach(function (w) {
                var r = w.getBoundingClientRect();
                var d = base + Math.min(1.8, (Math.max(0, r.top) * .0016 + r.left * .0007));
                w.style.animationDelay = d.toFixed(2) + 's';
            });
        });
    }

    function slideImages() {
        var targets = document.querySelectorAll('.art, .gallery figure, .service, .bubble, .panel > img');
        Array.prototype.forEach.call(targets, function (el) {
            var r = el.getBoundingClientRect(), cx = r.left + r.width / 2;
            var fromLeft = cx < window.innerWidth / 2;
            el.style.setProperty('--dx', (fromLeft ? '-' : '') + '140px');
            el.style.setProperty('--dy', '40px');
            el.style.animationDelay = (OPEN_AT + .5 + Math.min(1.2, r.top * .0008 + (fromLeft ? 0 : .15))).toFixed(2) + 's';
            el.classList.add('intro-slide');
        });
    }

    var finished = false;
    function finish() {
        if (finished) return;
        finished = true;
        overlay.remove();
        root.classList.remove('intro-on');
        swaps.forEach(function (sw) {
            if (!sw.marker.parentNode) return;
            var first = sw.spans[0];
            if (first && first.parentNode) sw.marker.parentNode.insertBefore(sw.text, sw.marker);
            sw.spans.forEach(function (w) {
                var prev = w.previousSibling, next = w.nextSibling;
                if (prev && prev.nodeType === 3 && prev.nodeValue === ' ') prev.remove();
                if (next && next.nodeType === 3 && next.nodeValue === ' ' && w === sw.spans[sw.spans.length - 1]) next.remove();
                w.remove();
            });
            sw.marker.remove();
        });
        document.querySelectorAll('.intro-slide').forEach(function (e) { e.classList.remove('intro-slide'); e.style.removeProperty('--dx'); e.style.removeProperty('--dy'); e.style.animationDelay = ''; });
    }

    function start() {
        splitWords();
        slideImages();
        setTimeout(function () { overlay.remove(); root.classList.remove('intro-on'); }, (OPEN_AT + OPEN_FOR) * 1000 + 100);
        setTimeout(finish, (OPEN_AT + OPEN_FOR + 3) * 1000);
    }
    overlay.addEventListener('click', function () { finish(); });

    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start);
    else start();
})();
