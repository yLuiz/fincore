// Keep the decimal separator while editing; never silently truncate cents.
export function maskMoney(text: string, signed = false, complete = false, previous = '') {
  const raw = text.trim().replace(/^R\$\s*/, '').replace(/^−/, '-');
  const sign = signed && raw.startsWith('-') ? '-' : '';
  let value = raw.slice(sign.length);
  // Some decimal keyboards send a period even in Portuguese.
  const deletingGroup = previous.includes('.') && previous.length === text.length + 1;
  if (!deletingGroup && /^\d*\.\d{0,2}$/.test(value)) value = value.replace('.', ',');
  else if (/^\d{1,3}(?:\.\d{3})+\.$/.test(value)) value = value.slice(0, -1) + ',';
  if (!value) return sign;
  const parts = /^([\d.]*)(?:,(\d{0,2}))?$/.exec(value);
  if (!parts) return null;
  const whole = parts[1].replace(/\./g, '').replace(/^0+(?=\d)/, '');
  if (!whole && parts[2] === undefined) return sign;
  const grouped = (whole || '0').replace(/\B(?=(\d{3})+(?!\d))/g, '.');
  const fraction = complete ? (parts[2] ?? '').padEnd(2, '0') : parts[2];
  return sign + grouped + (fraction === undefined ? '' : ',' + fraction);
}
