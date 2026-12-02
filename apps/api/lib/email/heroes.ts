export const HEROES = {
    welcome: { headline: "Welcome!", subline: "your account is ready" },
} as const;

export type HeroId = keyof typeof HEROES;

export const isHeroId = (v: string): v is HeroId => Object.hasOwn(HEROES, v);
