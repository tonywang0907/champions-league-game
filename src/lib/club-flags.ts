import { CLUB_COUNTRY } from "./club-countries";

export type FlagSize = "sm" | "md" | "lg";

export function clubCountry(club: string): string {
  if (!club) return "XX";
  return CLUB_COUNTRY[club] ?? "XX";
}

export function countryFlagUrl(iso: string): string {
  const code = iso.toUpperCase();
  if (!/^[A-Z]{2}$/.test(code)) return "";
  return `/flags/${code.toLowerCase()}.webp`;
}

export function clubFlagUrl(club: string): string {
  const country = clubCountry(club);
  if (country === "XX") return "";
  return countryFlagUrl(country);
}
