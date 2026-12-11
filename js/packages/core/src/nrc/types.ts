/** Output language of {@link formatNrc}. */
export type NrcLang = "en" | "mm";

/** Why an NRC was rejected (or, for `DISPUTED_TOWNSHIP`, flagged). */
export type NrcErrorCode =
  /** Not shaped like `state/township(type)number`. */
  | "INVALID_FORMAT"
  /** State is not 1–14. */
  | "UNKNOWN_STATE"
  /** The township code is not known for this state (dropped codes included). */
  | "UNKNOWN_TOWNSHIP"
  /** An English township code fits several Burmese codes; see `candidates`. */
  | "AMBIGUOUS_TOWNSHIP"
  /** The township code is disputed (only from validateNrc). */
  | "DISPUTED_TOWNSHIP"
  /** The citizenship type is not one of getNrcCitizenships(). */
  | "UNKNOWN_CITIZENSHIP"
  /** The number is not exactly 6 digits. */
  | "INVALID_NUMBER";

/** A parsed NRC. Codes are kept in Burmese, the form printed on the card. */
export interface Nrc {
  /** 1–14. */
  state: number;
  /** Burmese township code, e.g. "ဥကတ". */
  township: string;
  /** Burmese citizenship type, e.g. "နိုင်". */
  citizenship: string;
  /** Six ASCII digits, leading zeros kept, e.g. "012345". */
  number: string;
}

export interface NrcValidation {
  /** "valid_with_warning" means the township code is disputed. */
  status: "valid" | "valid_with_warning" | "invalid";
  /** null when valid; DISPUTED_TOWNSHIP for a warning; otherwise why it is invalid. */
  reason: NrcErrorCode | null;
  /** The parsed NRC, or null when invalid. */
  nrc: Nrc | null;
  /** Only for AMBIGUOUS_TOWNSHIP: the Burmese codes the English code fits. */
  candidates?: string[];
}

export interface NrcState {
  state: number;
  /** The state number in Arabic digits, e.g. "12". */
  en: string;
  /** The state number in Myanmar digits, e.g. "၁၂". */
  mm: string;
}

export interface NrcTownship {
  /** Burmese code, e.g. "ဥကတ". */
  mm: string;
  /** Canonical English code, e.g. "OuKaTa". */
  en: string;
  status: "confirmed" | "disputed";
}

export interface NrcCitizenship {
  /** Burmese form, e.g. "နိုင်". */
  mm: string;
  /** English letter, e.g. "N". */
  en: string;
}

const MESSAGES: Record<NrcErrorCode, string> = {
  INVALID_FORMAT: "not an NRC: expected state/township(type)number",
  UNKNOWN_STATE: "unknown NRC state: expected 1-14",
  UNKNOWN_TOWNSHIP: "unknown NRC township code for this state",
  AMBIGUOUS_TOWNSHIP: "English NRC township code fits several Burmese codes",
  DISPUTED_TOWNSHIP: "NRC township code is disputed",
  UNKNOWN_CITIZENSHIP: "unknown NRC citizenship type",
  INVALID_NUMBER: "NRC number must be 6 digits",
};

/** Thrown by parseNrc, formatNrc and getNrcTownships. */
export class NrcError extends Error {
  readonly code: NrcErrorCode;
  /** For AMBIGUOUS_TOWNSHIP: the Burmese codes the English code fits. Otherwise empty. */
  readonly candidates: readonly string[];

  constructor(code: NrcErrorCode, candidates: readonly string[] = []) {
    super(candidates.length ? `${MESSAGES[code]}: ${candidates.join(", ")}` : MESSAGES[code]);
    this.name = "NrcError";
    this.code = code;
    this.candidates = candidates;
  }
}
