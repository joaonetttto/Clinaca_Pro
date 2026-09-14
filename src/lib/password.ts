export const PASSWORD_RULE_TEXT =
  "Mínimo de 8 caracteres, com pelo menos uma letra e um número.";

export interface PasswordCheck {
  minLength: boolean;
  hasLetter: boolean;
  hasNumber: boolean;
  valid: boolean;
  error: string | null;
}

export function checkPassword(pwd: string): PasswordCheck {
  const minLength = pwd.length >= 8;
  const hasLetter = /[A-Za-zÀ-ÿ]/.test(pwd);
  const hasNumber = /[0-9]/.test(pwd);
  const valid = minLength && hasLetter && hasNumber;

  let error: string | null = null;
  if (!valid) {
    if (!minLength) error = "A senha deve ter no mínimo 8 caracteres.";
    else if (!hasLetter) error = "A senha deve conter pelo menos uma letra.";
    else error = "A senha deve conter pelo menos um número.";
  }

  return { minLength, hasLetter, hasNumber, valid, error };
}

export function isValidPassword(pwd: string) {
  return checkPassword(pwd).valid;
}

/** 0 = fraca, 1 = média, 2 = boa, 3 = forte */
export function passwordStrength(pwd: string): { score: number; label: string } {
  const c = checkPassword(pwd);
  if (!c.valid) return { score: 0, label: "Fraca" };
  let score = 1;
  if (pwd.length >= 12) score++;
  if (/[^A-Za-z0-9]/.test(pwd) || (/[a-z]/.test(pwd) && /[A-Z]/.test(pwd))) score++;
  const labels = ["Fraca", "Média", "Boa", "Forte"];
  return { score, label: labels[score] };
}

const WORDS = [
  "Clinica", "Saude", "Cuidar", "Agenda", "Bemestar",
  "Consulta", "Equipe", "Acolher", "Vitalis", "Recepcao",
];

/**
 * Gera uma senha provisória fácil de comunicar (Palavra + 4 dígitos + símbolo),
 * sempre com 8+ caracteres, letras e números, e diferente a cada chamada.
 */
export function generateTempPassword(): string {
  const rnd = (max: number) => {
    const a = new Uint32Array(1);
    crypto.getRandomValues(a);
    return a[0] % max;
  };
  const word = WORDS[rnd(WORDS.length)];
  const digits = String(1000 + rnd(9000));
  return `${word}@${digits}`;
}
