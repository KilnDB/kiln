<link rel="preconnect" href="https://fonts.googleapis.com" />
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin="anonymous" />
<link href="https://fonts.googleapis.com/css2?family=Caveat:wght@500&display=swap" rel="stylesheet" />

<svg class="art" viewBox="0 0 520 450" role="img" aria-label="A cat waving and saying you should contribute">
    <defs>
        <filter id="rough-a" x="-10%" y="-10%" width="120%" height="120%">
            <feTurbulence type="fractalNoise" baseFrequency="0.03" numOctaves="2" seed="3" result="n" />
            <feDisplacementMap in="SourceGraphic" in2="n" scale="5" xChannelSelector="R" yChannelSelector="G" />
        </filter>
        <filter id="rough-b" x="-10%" y="-10%" width="120%" height="120%">
            <feTurbulence type="fractalNoise" baseFrequency="0.045" numOctaves="2" seed="11" result="n" />
            <feDisplacementMap in="SourceGraphic" in2="n" scale="4" xChannelSelector="R" yChannelSelector="G" />
        </filter>
        <filter id="sticker" x="-10%" y="-10%" width="120%" height="120%">
            <feTurbulence type="fractalNoise" baseFrequency="0.03" numOctaves="2" seed="7" result="n" />
            <feDisplacementMap in="SourceGraphic" in2="n" scale="3" xChannelSelector="R" yChannelSelector="G" result="d" />
            <feMorphology in="d" operator="dilate" radius="5" result="fat" />
            <feFlood style="flood-color: var(--card)" result="w" />
            <feComposite in="w" in2="fat" operator="in" result="halo" />
            <feMerge>
                <feMergeNode in="halo" />
                <feMergeNode in="d" />
            </feMerge>
        </filter>
    </defs>

    <path
        class="line gold"
        d="M80 180 L85.3 192.7 L99 193.8 L88.6 202.8 L91.8 216.2 L80 209 L68.2 216.2 L71.4 202.8 L61 193.8 L74.7 192.7 Z"
    />
    <path class="line tan" d="M400 412 l18 -18 l18 18 l18 -18" />
    <circle class="ring gold" cx="70" cy="110" r="7" />
    <circle class="ring tan" cx="470" cy="250" r="9" />
    <circle class="ring gold" cx="430" cy="60" r="6" />
    <circle class="dot gold" cx="450" cy="150" r="5" />
    <circle class="dot tan" cx="95" cy="330" r="4" />
    <circle class="dot gold" cx="440" cy="372" r="5" />
    <circle class="dot tan" cx="120" cy="62" r="3" />
    <circle class="dot gold" cx="492" cy="330" r="3" />

    <g class="cat" filter="url(#sticker)">
        <path class="o" stroke-width="26" d="M198 392 C136 392 114 338 142 300" />
        <path class="w" stroke-width="22" d="M198 392 C136 392 114 338 142 300" />
        <path class="g" stroke-width="4" d="M137 340 l-15 -6 M134 320 l-15 -2" />

        <ellipse class="shape" cx="260" cy="362" rx="72" ry="62" />
        <path class="g" stroke-width="5" d="M248 332 v14 M260 330 v16 M272 332 v14" />
        <ellipse class="shape" cx="225" cy="418" rx="28" ry="14" />
        <ellipse class="shape" cx="295" cy="418" rx="28" ry="14" />
        <ellipse class="shape" cx="214" cy="378" rx="16" ry="26" transform="rotate(10 214 378)" />

        <polygon class="shape" points="186,212 194,138 248,186" />
        <polygon class="ear" points="198,192 202,158 228,184" />
        <polygon class="shape" points="334,212 326,138 272,186" />
        <polygon class="ear" points="322,192 318,158 292,184" />
        <ellipse class="shape" cx="260" cy="252" rx="90" ry="72" />
        <path class="g" stroke-width="5" d="M248 196 v18 M260 194 v20 M272 196 v18" />

        <ellipse class="eye" cx="228" cy="252" rx="11" ry="13" />
        <ellipse class="eye" cx="292" cy="252" rx="11" ry="13" />
        <circle class="shine" cx="231.5" cy="246.5" r="4" />
        <circle class="shine" cx="295.5" cy="246.5" r="4" />
        <circle class="shine" cx="224" cy="257" r="2" />
        <circle class="shine" cx="288" cy="257" r="2" />
        <path class="eye" d="M253 267 L267 267 L260 275 Z" />
        <path class="mouth" d="M260 275 Q252 287 242 281 M260 275 Q268 287 278 281" />
        <path class="g" stroke-width="3" d="M198 270 L150 264 M198 279 L152 285 M322 270 L370 264 M322 279 L368 285" />
        <path class="g" stroke-width="4" d="M212 314 Q260 336 308 314" />

        <g class="wave">
            <path class="o" stroke-width="30" d="M312 338 C340 338 360 318 372 288" />
            <path class="w" stroke-width="26" d="M312 338 C340 338 360 318 372 288" />
            <ellipse class="shape" cx="374" cy="272" rx="17" ry="21" />
            <path class="w" stroke-width="26" d="M369 296 L372 286" />
            <path class="g" stroke-width="3" d="M367 255 v9 M374 253 v11 M381 255 v9" />
        </g>
    </g>

    <g class="bubble">
        <g filter="url(#rough-a)">
            <path
                class="halo-line"
                stroke-width="14"
                d="M260 28 C340 26 380 50 378 78 C376 104 330 122 290 122 L266 124 L248 152 L242 120 C180 120 140 100 142 74 C144 46 190 30 260 28 Z"
            />
            <path
                class="bub"
                d="M260 28 C340 26 380 50 378 78 C376 104 330 122 290 122 L266 124 L248 152 L242 120 C180 120 140 100 142 74 C144 46 190 30 260 28 Z"
            />
        </g>
        <g filter="url(#rough-b)">
            <path
                class="bub-sketch"
                d="M264 32 C336 31 373 52 372 78 C370 101 328 117 290 117 L268 119 L249 144 L245 116 C186 116 148 98 148 75 C150 50 194 35 264 32 Z"
            />
        </g>
        <g transform="rotate(-6 260 78)">
            <text class="say" x="260" y="70" text-anchor="middle">you should</text>
            <text class="say" x="260" y="106" text-anchor="middle">contribute!</text>
        </g>
    </g>
</svg>

<style>
    .art {
        width: 100%;
        height: auto;
        overflow: visible;
    }

    .line,
    .ring {
        fill: none;
        stroke-width: 3;
        stroke-linecap: round;
        stroke-linejoin: round;
    }

    .gold {
        stroke: var(--accent);
    }

    .tan {
        stroke: var(--accent-2);
    }

    .dot.gold {
        fill: var(--accent);
        stroke: none;
    }

    .dot.tan {
        fill: var(--accent-2);
        stroke: none;
    }

    .shape {
        fill: #fff;
        stroke: var(--line);
        stroke-width: 2;
    }

    .ear {
        fill: #c9c9c9;
    }

    .o,
    .w,
    .g,
    .mouth {
        fill: none;
        stroke-linecap: round;
        stroke-linejoin: round;
    }

    .o {
        stroke: var(--line);
    }

    .w {
        stroke: #fff;
    }

    .g {
        stroke: #cfcfcf;
    }

    .eye {
        fill: #1a1a1a;
    }

    .shine {
        fill: #fff;
    }

    .mouth {
        stroke: #1a1a1a;
        stroke-width: 3;
    }

    .halo-line {
        fill: var(--card);
        stroke: var(--card);
    }

    .bub {
        fill: var(--card);
        stroke: var(--fg);
        stroke-width: 3;
    }

    .bub-sketch {
        fill: none;
        stroke: var(--fg);
        stroke-opacity: 0.35;
        stroke-width: 1.5;
    }

    .say {
        fill: var(--fg);
        font-family: "Caveat", "Segoe Print", "Bradley Hand", "Comic Sans MS", cursive;
        font-size: 36px;
        font-weight: 500;
    }
</style>
