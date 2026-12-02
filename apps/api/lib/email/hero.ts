import { Resvg } from "@resvg/resvg-js";
import { existsSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { HEROES, type HeroId } from "./heroes";
import { C, esc } from "./theme";

const DIR = join(import.meta.dir, "../../assets/email");
const FONT_PATH = join(DIR, "EstieBestie.ttf");
const ART_PATH = join(DIR, "kiln-design.png");
const FONT_FAMILY = "Estie Bestie";
const HERO_W = 1200;

const HERO_REV = 2;

export const heroReady = () => existsSync(FONT_PATH) && existsSync(ART_PATH);

export function heroVersion(id: HeroId): string {
    let art = 0;
    try {
        art = statSync(ART_PATH).mtimeMs;
    } catch {}
    const h = HEROES[id];
    return Bun.hash(`${h.headline}|${h.subline}|${HERO_REV}|${art}`).toString(36);
}

const cache = new Map<HeroId, Buffer>();

export function renderHero(id: HeroId): Buffer | null {
    const hit = cache.get(id);
    if (hit) return hit;
    if (!heroReady()) return null;

    try {
        const { headline, subline } = HEROES[id];
        const buf = readFileSync(ART_PATH);
        const href = `data:image/png;base64,${buf.toString("base64")}`;
        const w0 = buf.readUInt32BE(16);
        const h0 = buf.readUInt32BE(20);

        const artW = 1040;
        const artH = Math.round((h0 * artW) / w0);
        const artX = Math.round((HERO_W - artW) / 2);
        const artY = 40;
        const headlineY = artY + artH + 120;
        const sublineY = headlineY + 90;
        const heroH = sublineY + 50;

        const svg = `
<svg xmlns="http://www.w3.org/2000/svg" width="${HERO_W}" height="${heroH}" viewBox="0 0 ${HERO_W} ${heroH}">
  <rect width="100%" height="100%" fill="${C.card}"/>
  <image href="${href}" x="${artX}" y="${artY}" width="${artW}" height="${artH}"/>
  <text x="50%" y="${headlineY}" text-anchor="middle" font-family="${FONT_FAMILY}" font-size="110" fill="${C.fg}">${esc(headline)}</text>
  <text x="50%" y="${sublineY}" text-anchor="middle" font-family="${FONT_FAMILY}" font-size="48" fill="${C.accent}">${esc(subline)}</text>
</svg>`;

        const png = Buffer.from(
            new Resvg(svg, {
                font: { fontFiles: [FONT_PATH], loadSystemFonts: false, defaultFontFamily: FONT_FAMILY },
            })
                .render()
                .asPng(),
        );

        cache.set(id, png);
        return png;
    } catch (e) {
        console.error("[email] couldn't draw the hero image:", e instanceof Error ? e.message : e);
        return null;
    }
}
