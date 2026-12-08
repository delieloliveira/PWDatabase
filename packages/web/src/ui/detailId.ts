/** Id de registro vindo da URL: só dígitos valem; o resto ("abc", "-1", "1.5") é "não encontrado" sem chamar a API. */
export function parseDetailId(raw: string): number | null {
  return /^\d{1,10}$/.test(raw) ? Number(raw) : null;
}
