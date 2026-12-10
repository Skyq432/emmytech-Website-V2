/**
 * The same check the database runs in quiz_phone_is_real (Emmytech OS migration
 * 20261210090000): a Nigerian mobile (070/071/080/081/090/091 + 8 digits, or +234 form)
 * that is not an obvious made-up number. Checking here too gives the player the message
 * at once; the database still has the final word.
 */
export function normalizeNgPhone(phone: string): string | null {
  const d = phone.replace(/\D/g, '');
  if (d.length === 13 && d.startsWith('234')) return d;
  if (d.length === 11 && d.startsWith('0')) return '234' + d.slice(1);
  if (d.length === 10 && /^[789]/.test(d)) return '234' + d;
  return null;
}

const PLACEHOLDERS = new Set(['8012345678', '8123456789', '9012345678', '7012345678', '8031234567', '8098765432']);

export function isRealNgPhone(phone: string): boolean {
  const norm = normalizeNgPhone(phone);
  if (!norm || !/^234[789][01]\d{8}$/.test(norm)) return false;
  const local = norm.slice(3);
  const sub = local.slice(-7);
  if (/^(.)\1{6}$/.test(sub)) return false; // 0803 000 0000
  if ('01234567890123456789'.includes(sub) || '98765432109876543210'.includes(sub)) return false; // 1234567
  if (new Set(local.slice(-8)).size <= 2) return false; // 0803 000 0001
  if (PLACEHOLDERS.has(local)) return false;
  return true;
}

export function isEmail(email: string): boolean {
  const e = email.trim().toLowerCase();
  return e.length <= 120 && /^[^@\s]+@[^@\s]+\.[a-z]{2,}$/.test(e);
}
