// Portable event cards. The link intentionally contains public event fields
// only. An invitation can recreate a demo event, never a ticket or its stock.
const fields = ['title', 'organizer', 'city', 'date', 'price', 'capacity'];
const limits = { title: 100, organizer: 80, city: 80 };
const maxTokenLength = 2600;

function publicFields(candidate) {
  if (!candidate || typeof candidate !== 'object') return null;
  const spec = {};
  for (const [field, limit] of Object.entries(limits)) {
    if (typeof candidate[field] !== 'string') return null;
    const value = candidate[field].trim().normalize('NFC');
    if (!value || [...value].length > limit || /[\u0000-\u001f\u007f]/u.test(value)) return null;
    spec[field] = value;
  }
  const { date, price, capacity } = candidate;
  if (typeof date !== 'string' || !/^\d{4}-\d{2}-\d{2}$/u.test(date)) return null;
  const timestamp = Date.parse(date);
  if (!Number.isFinite(timestamp) || new Date(timestamp).toISOString().slice(0, 10) !== date) return null;
  if (!Number.isSafeInteger(price) || price < 0 || !Number.isSafeInteger(capacity) || capacity < 1) return null;
  return { ...spec, date, price, capacity };
}

/** Construct a link on the deployed project subpath, discarding unrelated parameters. */
export function invitationURL(event, baseHref = location.href) {
  const spec = publicFields(event);
  if (!spec) throw new Error('Acest eveniment nu poate fi distribuit.');
  const bytes = new TextEncoder().encode(JSON.stringify(fields.map(k => spec[k])));
  const encoded = btoa(String.fromCharCode(...bytes)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  const url = new URL(baseHref);
  url.hash = '';
  url.search = '';
  url.searchParams.set('inv', `1.${encoded}`);
  return url.href;
}

/** Decode a card or return null on an absent, malformed, or expired invitation. */
export function readInvitation(href = location.href) {
  try {
    const token = new URL(href).searchParams.get('inv');
    if (!token || token.length > maxTokenLength || !/^1\.[\w-]+$/u.test(token)) return null;
    const binary = atob(token.slice(2).replace(/-/g, '+').replace(/_/g, '/'));
    const values = JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(
      Uint8Array.from(binary, char => char.charCodeAt(0))));
    if (!Array.isArray(values) || values.length !== fields.length) return null;
    const spec = publicFields(Object.fromEntries(fields.map((k, i) => [k, values[i]])));
    return spec && spec.date >= new Date().toISOString().slice(0, 10) ? spec : null;
  } catch {
    return null;
  }
}

/** Deduplicate on public event contents; a participant browser assigns its own IDs. */
export function matchingEvent(events, spec) {
  if (!spec) return undefined;
  return events.find(e => fields.every(k => e[k] === spec[k]));
}
