import {
  codebergAuthorizeUrl,
  codebergEnabled,
  exchangeCodebergCode,
  fetchCodebergUser,
  fetchCodebergVerifiedEmails,
} from "./codeberg";
import {
  exchangeCodeForToken,
  fetchGithubUser,
  fetchVerifiedEmails,
  getAuthorizeUrl,
} from "./github";

export type Provider = "github" | "codeberg";

export const PROVIDER_IDS: Provider[] = ["github", "codeberg"];

export const isProvider = (v: unknown): v is Provider =>
  v === "github" || v === "codeberg";

export type Profile = {
  provider: Provider;
  id: string;
  login: string;
  name: string | null;
  email: string | null;
  avatar_url: string | null;
};

export const enabled = (p: Provider) =>
  p === "codeberg" ? codebergEnabled() : true;

export const enabledProviders = () => PROVIDER_IDS.filter(enabled);

export const authorizeUrl = (p: Provider, state: string, scope?: string) =>
  p === "codeberg"
    ? codebergAuthorizeUrl(state, scope)
    : getAuthorizeUrl(state);

export const exchange = (p: Provider, code: string) =>
  p === "codeberg" ? exchangeCodebergCode(code) : exchangeCodeForToken(code);

export async function fetchProfile(
  p: Provider,
  token: string,
): Promise<Profile> {
  if (p === "codeberg")
    return { provider: p, ...(await fetchCodebergUser(token)) };

  const u = await fetchGithubUser(token);
  return {
    provider: p,
    id: String(u.id),
    login: u.login,
    name: u.name,
    email: u.email,
    avatar_url: u.avatar_url,
  };
}

export const verifiedEmails = (p: Provider, token: string) =>
  p === "codeberg"
    ? fetchCodebergVerifiedEmails(token)
    : fetchVerifiedEmails(token);
