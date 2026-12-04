<script lang="ts">
    import { ArrowRight } from "lucide-svelte";

    let {
        title = "We're open source.",
        body = [
            "Kiln is officially open source ",
        ],
        link = { label: "Contribute", href: "https://github.com/kilndb/kiln" },
    }: {
        title?: string;
        body?: readonly string[];
        link?: { readonly label: string; readonly href: string };
    } = $props();
</script>

<svelte:head>
    <link rel="preconnect" href="https://fonts.googleapis.com" />
    <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin="anonymous" />
    <link href="https://fonts.googleapis.com/css2?family=Caveat:wght@500&display=swap" rel="stylesheet" />
</svelte:head>

<aside class="oss" aria-labelledby="oss-title">
    <svg
        class="art"
        viewBox="0 0 560 450"
        role="img"
        aria-label="A cat pointing at a balloon with the GitHub logo and saying you should contribute"
    >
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
            class="doodle gold"
            d="M262 70 L269 88.3 L288.6 89.4 L273.4 101.7 L278.5 120.7 L262 110 L245.5 120.7 L250.6 101.7 L235.4 89.4 L255 88.3 Z"
        />

        <g filter="url(#rough-b)">
            <path class="halo-line" stroke-width="9" d="M150 288 C138 320 164 342 150 372 C138 398 160 418 150 442" />
            <path class="halo-line" stroke-width="12" d="M150 276 L141 292 L160 292 Z" />
            <path class="ink" stroke-width="3" d="M150 288 C138 320 164 342 150 372 C138 398 160 418 150 442" />
            <path class="ink knot" stroke-width="3" d="M150 277 L142 291 L158 291 Z M150 277 C144 270 139 273 143 279 M150 277 C156 270 161 273 157 279" />
        </g>

        <g filter="url(#rough-a)">
            <ellipse class="halo-line" stroke-width="14" cx="150" cy="185" rx="86" ry="92" />
            <ellipse class="balloon" cx="150" cy="185" rx="86" ry="92" />
            <ellipse class="ink" stroke-width="3.5" cx="150" cy="185" rx="86" ry="92" />
        </g>
        <g filter="url(#rough-b)">
            <ellipse class="ink thin" cx="152" cy="183" rx="84" ry="91" />
        </g>

        <g filter="url(#rough-b)">
            <g transform="translate(100 135) scale(4.2)">
                <path
                    class="logo"
                    d="M12 .297c-6.63 0-12 5.373-12 12 0 5.303 3.438 9.8 8.205 11.385.6.113.82-.258.82-.577 0-.285-.01-1.04-.015-2.04-3.338.724-4.042-1.61-4.042-1.61C4.422 18.07 3.633 17.7 3.633 17.7c-1.087-.744.084-.729.084-.729 1.205.084 1.838 1.236 1.838 1.236 1.07 1.835 2.809 1.305 3.495.998.108-.776.417-1.305.76-1.605-2.665-.3-5.466-1.332-5.466-5.93 0-1.31.465-2.38 1.235-3.22-.135-.303-.54-1.523.105-3.176 0 0 1.005-.322 3.3 1.23.96-.267 1.98-.399 3-.405 1.02.006 2.04.138 3 .405 2.28-1.552 3.285-1.23 3.285-1.23.645 1.653.24 2.873.12 3.176.765.84 1.23 1.91 1.23 3.22 0 4.61-2.805 5.625-5.475 5.92.42.36.81 1.096.81 2.22 0 1.606-.015 2.896-.015 3.286 0 .315.21.69.825.57C20.565 22.092 24 17.592 24 12.297c0-6.627-5.373-12-12-12"
                />
            </g>
        </g>

        <g class="cat" filter="url(#sticker)">
            <path class="o" stroke-width="26" d="M462 392 C524 392 546 338 518 300" />
            <path class="w" stroke-width="22" d="M462 392 C524 392 546 338 518 300" />
            <path class="g" stroke-width="4" d="M523 340 l15 -6 M526 320 l15 -2" />

            <ellipse class="shape" cx="400" cy="362" rx="72" ry="62" />
            <path class="g" stroke-width="5" d="M388 332 v14 M400 330 v16 M412 332 v14" />
            <ellipse class="shape" cx="365" cy="418" rx="28" ry="14" />
            <ellipse class="shape" cx="435" cy="418" rx="28" ry="14" />
            <ellipse class="shape" cx="452" cy="376" rx="16" ry="26" transform="rotate(-10 452 376)" />

            <polygon class="shape" points="326,212 334,138 388,186" />
            <polygon class="ear" points="338,192 342,158 368,184" />
            <polygon class="shape" points="474,212 466,138 412,186" />
            <polygon class="ear" points="462,192 458,158 432,184" />
            <ellipse class="shape" cx="400" cy="252" rx="90" ry="72" />
            <path class="g" stroke-width="5" d="M388 196 v18 M400 194 v20 M412 196 v18" />

            <ellipse class="eye" cx="368" cy="252" rx="11" ry="13" />
            <ellipse class="eye" cx="432" cy="252" rx="11" ry="13" />
            <circle class="shine" cx="371.5" cy="246.5" r="4" />
            <circle class="shine" cx="435.5" cy="246.5" r="4" />
            <circle class="shine" cx="364" cy="257" r="2" />
            <circle class="shine" cx="428" cy="257" r="2" />
            <path class="eye" d="M393 267 L407 267 L400 275 Z" />
            <path class="mouth" d="M400 275 Q392 287 382 281 M400 275 Q408 287 418 281" />
            <path class="g" stroke-width="3" d="M338 270 L290 264 M338 279 L292 285 M462 270 L510 264 M462 279 L508 285" />
            <path class="g" stroke-width="4" d="M352 314 Q400 336 448 314" />

            <g class="arm">
                <path class="o" stroke-width="30" d="M352 338 C320 338 300 318 282 292" />
                <path class="w" stroke-width="26" d="M352 338 C320 338 300 318 282 292" />
                <path class="o" stroke-width="18" d="M282 292 L260 272" />
                <path class="w" stroke-width="14" d="M282 292 L260 272" />
            </g>
        </g>

        <g>
            <g filter="url(#rough-a)">
                <path
                    class="halo-line"
                    stroke-width="14"
                    d="M420 28 C500 26 540 50 538 78 C536 104 490 122 450 122 L426 124 L408 152 L402 120 C340 120 300 100 302 74 C304 46 350 30 420 28 Z"
                />
                <path
                    class="bub"
                    d="M420 28 C500 26 540 50 538 78 C536 104 490 122 450 122 L426 124 L408 152 L402 120 C340 120 300 100 302 74 C304 46 350 30 420 28 Z"
                />
            </g>
            <g filter="url(#rough-b)">
                <path
                    class="bub-sketch"
                    d="M424 32 C496 31 533 52 532 78 C530 101 488 117 450 117 L428 119 L409 144 L405 116 C346 116 308 98 308 75 C310 50 354 35 424 32 Z"
                />
            </g>
            <g transform="rotate(-6 420 78)">
                <text class="say" x="420" y="70" text-anchor="middle">you should</text>
                <text class="say" x="420" y="106" text-anchor="middle">contribute!</text>
            </g>
        </g>
    </svg>

    <div class="text">
        <h3 id="oss-title">{title}</h3>
        {#each body as p}<p>{p}</p>{/each}
        <a class="go" href={link.href} target="_blank" rel="noopener">
            {link.label} <ArrowRight size={16} />
        </a>
    </div>
</aside>

<style>
    .oss {
        display: grid;
        gap: 1rem;
        padding: clamp(1rem, 2.2vw, 1.75rem);
        border: 2px solid var(--line);
        border-radius: 28px;
        background: var(--card);
    }

    .art {
        width: 100%;
        height: auto;
        overflow: visible;
    }

    .ink,
    .halo-line,
    .balloon,
    .bub,
    .bub-sketch,

    .ink {
        fill: none;
        stroke: var(--fg);
    }

    .ink.knot {
        fill: var(--fg);
    }

    .ink.thin {
        stroke-opacity: 0.4;
        stroke-width: 1.5;
    }

    .halo-line {
        fill: var(--card);
        stroke: var(--card);
    }

    .balloon {
        fill: var(--card);
        stroke: none;
    }


    .logo {
        fill: var(--fg);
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

    .doodle {
        fill: none;
        stroke-width: 3;
        stroke-linecap: round;
        stroke-linejoin: round;
    }

    .doodle.gold {
        stroke: var(--accent);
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

    .text {
        display: grid;
        gap: 0.6rem;
        justify-items: start;
    }

    h3 {
        margin: 0;
        font-family: var(--font-display);
        font-size: clamp(1.8rem, 3vw, 2.4rem);
        font-weight: 400;
        line-height: 1;
    }

    p {
        margin: 0;
        max-width: 46ch;
        color: var(--muted);
        font-size: 0.95rem;
    }

    .go {
        display: inline-flex;
        align-items: center;
        gap: 0.4rem;
        margin-top: 0.3rem;
        color: var(--accent);
        font-weight: 700;
        text-decoration: none;
    }

    .go:hover {
        text-decoration: underline;
    }
</style>
