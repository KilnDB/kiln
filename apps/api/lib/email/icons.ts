import { Resvg } from "@resvg/resvg-js";
import { C } from "./theme";

const ICONS = {
    "arrow-right": `<path d="M5 12h14"/><path d="m12 5 7 7-7 7"/>`,
} as const;

export type IconId = keyof typeof ICONS;

export const isIconId = (v: string): v is IconId => Object.hasOwn(ICONS, v);

const ICON_REV = 1;

export const iconVersion = (id: IconId) => Bun.hash(`${id}|${ICONS[id]}|${C.accentText}|${ICON_REV}`).toString(36);

const cache = new Map<IconId, Buffer>();

export function renderIcon(id: IconId): Buffer | null {
    const hit = cache.get(id);
    if (hit) return hit;

    try {
        const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="${C.accentText}" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round">${ICONS[id]}</svg>`;
        const png = Buffer.from(new Resvg(svg, { fitTo: { mode: "width", value: 72 } }).render().asPng());
        cache.set(id, png);
        return png;
    } catch (e) {
        console.error("[email] couldn't draw an icon:", e instanceof Error ? e.message : e);
        return null;
    }
}
