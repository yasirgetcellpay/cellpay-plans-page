// EMERG-PAUSE-TMO-BOOST-ATT-1213: payments paused for these carriers. To undo: make both lists empty ([]).
export const PAUSED_CARRIERS: string[] = ["tmobile", "tmobile-flexi", "t-mobile", "boost", "bmobile", "topup-at", "att", "at-t"];
export const PAUSED_CARRIER_IDS: number[] = [43, 36, 3];
export function isCarrierPaused(slug?: string | null, carrierId?: number | string | null): boolean { const s = String(slug ?? "").trim().toLowerCase(); const id = Number(carrierId); return (s !== "" && PAUSED_CARRIERS.includes(s)) || (Number.isFinite(id) && PAUSED_CARRIER_IDS.includes(id)); }
export function pausedCarrierText(lang?: string | null): string { return lang === "es" ? "Los pagos para esta compañía no están disponibles temporalmente. Por favor, inténtelo más tarde." : "Payments for this carrier are temporarily unavailable. Please try again later."; }
