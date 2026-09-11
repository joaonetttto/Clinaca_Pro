// Brazilian input masks for CPF and phone

export const onlyDigits = (v: string) => (v || "").replace(/\D/g, "");

export function maskCPF(v: string): string {
  const d = onlyDigits(v).slice(0, 11);
  let out = d;
  if (d.length > 9) out = `${d.slice(0, 3)}.${d.slice(3, 6)}.${d.slice(6, 9)}-${d.slice(9)}`;
  else if (d.length > 6) out = `${d.slice(0, 3)}.${d.slice(3, 6)}.${d.slice(6)}`;
  else if (d.length > 3) out = `${d.slice(0, 3)}.${d.slice(3)}`;
  return out;
}

/**
 * CPF parcialmente oculto para listagens e buscas: •••.456.789-••
 * O valor completo só deve aparecer na ficha detalhada do paciente.
 */
export function redactCPF(v?: string | null): string {
  const d = onlyDigits(v || "");
  if (d.length !== 11) return d ? "•••.•••.•••-••" : "";
  return `•••.${d.slice(3, 6)}.${d.slice(6, 9)}-••`;
}

export function isValidCPF(v: string): boolean {
  return onlyDigits(v).length === 11;
}

// Phone: supports landline (10) and mobile (11). Auto formats.
export function maskPhone(v: string): string {
  const d = onlyDigits(v).slice(0, 11);
  if (d.length === 0) return "";
  if (d.length <= 2) return `(${d}`;
  if (d.length <= 6) return `(${d.slice(0, 2)}) ${d.slice(2)}`;
  if (d.length <= 10) return `(${d.slice(0, 2)}) ${d.slice(2, 6)}-${d.slice(6)}`;
  return `(${d.slice(0, 2)}) ${d.slice(2, 7)}-${d.slice(7)}`;
}

export function isValidPhone(v: string): boolean {
  const len = onlyDigits(v).length;
  return len === 10 || len === 11;
}
