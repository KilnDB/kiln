import { env } from "../env";
import { heroReady, heroVersion } from "./hero";
import { HEROES, type HeroId } from "./heroes";
import { C, esc } from "./theme";
import { iconVersion } from "./icons";

export type Built = {
    subject: string;
    html: string;
    text: string;
    hero: { id: HeroId; url: string } | null;
};

const FONT = "-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif";

export const assetBase = () => (env.EMAIL_ASSET_URL || new URL(env.GITHUB_REDIRECT_URI).origin).replace(/\/$/, "");

export const para = (html: string, top = 20) => `
          <tr>
            <td style="padding:${top}px 32px 8px;text-align:center;color:${C.muted};font-size:16px;line-height:1.6;">${html}</td>
          </tr>`;

export const strong = (text: string) => `<strong style="color:${C.fg};">${esc(text)}</strong>`;

export const link = (href: string, label: string) =>
    `<a href="${esc(href)}" style="color:${C.accent};">${esc(label)}</a>`;

export const perks = (rows: { value: string; label: string }[]) => `
          <tr>
            <td style="padding:12px 32px;">
              <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="border:2px solid ${C.line};border-radius:14px;">
                <tr><td style="padding:10px 18px;">
                  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0">${rows
                      .map(
                          (p) => `
                    <tr><td style="padding:6px 0;color:${C.muted};font-size:16px;line-height:1.4;">${strong(p.value)} ${esc(p.label)}</td></tr>`,
                      )
                      .join("")}
                  </table>
                </td></tr>
              </table>
            </td>
          </tr>`;

export const button = (url: string, label: string) => `
          <tr>
            <td align="center" style="padding:20px 32px 8px;">
              <table role="presentation" cellpadding="0" cellspacing="0" border="0">
                <tr>
                  <td align="center" bgcolor="${C.accent}" style="border-radius:999px;">
                    <a href="${esc(url)}" target="_blank" style="display:inline-block;padding:14px 36px;font-size:17px;font-weight:700;color:${C.accentText};text-decoration:none;border-radius:999px;">
                      ${esc(label)}&nbsp;<img src="${esc(`${assetBase()}/email/icon/arrow-right.png?v=${iconVersion("arrow-right")}`)}" width="18" height="18" alt="&rarr;" style="display:inline-block;vertical-align:middle;border:0;margin-top:-2px;">
                    </a>
                  </td>
                </tr>
              </table>
            </td>
          </tr>`;

export const small = (html: string) => `
          <tr>
            <td style="padding:20px 32px 32px;text-align:center;color:${C.muted};font-size:14px;line-height:1.6;">${html}</td>
          </tr>`;

export type ComposeOptions = {
    subject: string;
    preheader: string;
    hero: HeroId;
    blocks: string[];
    text: string;
    below?: string;
};

export function compose(o: ComposeOptions): Built {
    const { headline, subline } = HEROES[o.hero];
    const url = heroReady() ? `${assetBase()}/email/hero/${o.hero}.png?v=${heroVersion(o.hero)}` : null;

    const header = url
        ? `<img src="${esc(url)}" width="600" alt="${esc(headline)}. ${esc(subline)}" style="display:block;width:100%;max-width:600px;height:auto;border:0;">`
        : `<div style="padding:44px 32px 8px;text-align:center;">
             <div style="color:${C.fg};font-size:40px;font-weight:700;line-height:1.1;">${esc(headline)}</div>
             <div style="margin-top:10px;color:${C.accent};font-size:18px;">${esc(subline)}</div>
           </div>`;

    const html = `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <meta name="color-scheme" content="dark">
  <meta name="supported-color-schemes" content="dark">
  <title>${esc(o.subject)}</title>
</head>
<body style="margin:0;padding:0;background:${C.bg};">
  <div style="display:none;max-height:0;overflow:hidden;opacity:0;">${esc(o.preheader)}</div>
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" bgcolor="${C.bg}" style="background:${C.bg};">
    <tr>
      <td align="center" style="padding:32px 12px;">
        <table role="presentation" width="600" cellpadding="0" cellspacing="0" border="0"
               style="width:100%;max-width:600px;background:${C.card};border:2px solid ${C.accent2};border-radius:24px;overflow:hidden;font-family:${FONT};">
          <tr><td style="padding:0;">${header}</td></tr>${o.blocks.join("")}
        </table>${
            o.below
                ? `
        <p style="margin:16px 0 0;color:#71717a;font-size:12px;line-height:1.5;font-family:Helvetica,Arial,sans-serif;">${o.below}</p>`
                : ""
        }
      </td>
    </tr>
  </table>
</body>
</html>`;

    return { subject: o.subject, html, text: o.text, hero: url ? { id: o.hero, url } : null };
}
