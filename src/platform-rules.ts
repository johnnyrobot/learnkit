// Automatable platform rules with a check in the CLI.
export const IMPLEMENTED_PLATFORM_RULES = ["TEC-5"] as const;

// Partial CSS checks for rules that still require human review.
export const PLATFORM_CHECKS_BEYOND_FLAG = ["NEU-5", "NEU-9"] as const;

// Delivery checks outside the platform catalog, including reader controls.
export const PLATFORM_ADJACENT_IDS = ["NEU-2", "states", "css"] as const;

export const UNIMPLEMENTED_PLATFORM_RULES = ["NEU-1"] as const;
