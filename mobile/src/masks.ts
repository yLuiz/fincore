// Digits represent cents; keep strings throughout to avoid rounding.
export function maskMoney(text: string, signed = false, previous = '') {
  const raw = text
    .trim()
    .replace(/^R\$\s*/, '')
    .replace(/^−/, '-');
  const sign = signed && raw.startsWith('-') ? '-' : '';
  const value = raw.slice(sign.length);
  if (!value) return sign;
  if (!/^[\d.,]+$/.test(value)) return null;
  const deleting = previous.startsWith(text) && previous.length > text.length;
  // Preserve decimal amounts pasted from a receipt, but never re-pad backspace.
  const decimal =
    !deleting &&
    /^(\d{1,3}(?:\.\d{3})*|\d+),(\d{1,2})$|^(\d+)\.(\d{1,2})$/.exec(value);
  const digits = (
    decimal
      ? (decimal[1] ?? decimal[3]).replace(/\./g, '') +
        (decimal[2] ?? decimal[4]).padEnd(2, '0')
      : value.replace(/\D/g, '')
  ).replace(/^0+/, '');
  if (!digits) return deleting ? '' : sign + '00,00';
  const padded = digits.padStart(4, '0');
  const whole = padded.slice(0, -2).replace(/\B(?=(\d{3})+(?!\d))/g, '.');
  return sign + whole + ',' + padded.slice(-2);
}
