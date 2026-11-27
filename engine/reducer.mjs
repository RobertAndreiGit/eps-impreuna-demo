// This module has no clock, random source or storage. The adapter supplies time.
const DAY = 86_400_000;
const TTL = 120_000;
const day = ms => new Date(ms).toISOString().slice(0, 10);
const active = member => member.status === 'held' || member.status === 'failed';
const takeId = (db, prefix) => `${prefix}-${(++db.serial).toString(36)}`;
const log = (db, at, eventId, text) =>
  db.log.unshift({ id: takeId(db, 'j'), at, eventId, text });

function seed(now, serial = 0) {
  return { serial, groups: [], log: [], events: [
    { id: 'ecou', title: 'Ecou pe Ponton', organizer: 'Atelierul de Sunet', city: 'Mangalia',
      date: day(now + 35 * DAY), price: 90, capacity: 8 },
    { id: 'orbita', title: 'Noapte pe Orbită', organizer: 'Colectivul Orbită', city: 'Cluj-Napoca',
      date: day(now + 49 * DAY), price: 65, capacity: 16 }
  ] };
}

function inventory(db, event) {
  let held = 0, issued = 0;
  for (const group of db.groups) {
    if (group.eventId !== event.id) continue;
    for (const member of group.members) {
      if (active(member)) held++;
      if (member.status === 'paid') issued++;
    }
  }
  return { held, issued, available: event.capacity - held - issued };
}

function expire(db, group, now) {
  let count = 0;
  for (const member of group.members) {
    if (!active(member)) continue;
    member.status = 'expired';
    count++;
  }
  if (count) log(db, now, group.eventId, `Rezervare expirată. Locuri eliberate: ${count}.`);
}

class Invalid extends Error {}
function need(condition, message) { if (!condition) throw new Invalid(message); }
function text(value, limit, label) {
  need(typeof value === 'string' && !/[\u0000-\u001f\u007f]/u.test(value),
    `Verifică câmpul „${label}”.`);
  const cleaned = value.trim().normalize('NFC');
  need(cleaned.length > 0 && [...cleaned].length <= limit,
    `Completează „${label}” cu cel mult ${limit} de caractere.`);
  return cleaned;
}

function apply(db, now, type, p) {
  need(p !== null && typeof p === 'object' && !Array.isArray(p), 'Datele trimise nu sunt valide.');
  if (type === 'reserve') {
    const event = db.events.find(e => e.id === p.eventId);
    need(event, 'Evenimentul nu a fost găsit.');
    need(Array.isArray(p.names) && p.names.length >= 1 && p.names.length <= 4,
      'Alege între 1 și 4 participanți.');
    const names = Array.from(p.names, name => text(name, 60, 'Nume'));
    need(inventory(db, event).available >= names.length, 'Nu sunt suficiente locuri pentru întregul grup.');
    const group = { id: takeId(db, 'g'), eventId: event.id, deadline: now + TTL,
      members: names.map(name => ({ id: takeId(db, 'm'), name, status: 'held', ticketId: null })) };
    db.groups.unshift(group);
    log(db, now, event.id, `Locuri rezervate: ${names.length}. Ai 2 minute pentru plată.`);
  } else if (type === 'pay' || type === 'expire') {
    const group = db.groups.find(g => g.id === p.groupId);
    need(group, 'Rezervarea nu a fost găsită.');
    if (type === 'expire') {
      group.deadline = Math.min(group.deadline, now);
      expire(db, group, now);
      return;
    }
    const member = group.members.find(m => m.id === p.memberId);
    need(member, 'Participantul nu a fost găsit.');
    need(p.outcome === 'ok' || p.outcome === 'declined', 'Rezultatul plății simulate nu este valid.');
    if (member.status === 'paid') return;
    need(active(member), 'Rezervarea a expirat. Alege din nou locurile.');
    if (p.outcome === 'declined') {
      if (member.status === 'failed') return;
      member.status = 'failed';
      log(db, now, group.eventId, `${member.name}: plată refuzată. Poți reîncerca înainte de expirare.`);
    } else {
      member.status = 'paid';
      member.ticketId = takeId(db, 'EPS').toUpperCase();
      log(db, now, group.eventId, `${member.name}: bilet emis (${member.ticketId}).`);
    }
  } else if (type === 'createEvent') {
    const title = text(p.title, 100, 'Titlu'), organizer = text(p.organizer, 80, 'Organizator');
    const city = text(p.city, 80, 'Oraș');
    const date = p.date, price = p.price, capacity = p.capacity;
    need(typeof date === 'string' && /^\d{4}-\d{2}-\d{2}$/u.test(date)
      && Number.isFinite(Date.parse(date)) && day(Date.parse(date)) === date && date >= day(now),
      'Alege o dată validă, începând de astăzi.');
    need(Number.isSafeInteger(price) && price >= 0, 'Prețul trebuie să fie un număr întreg de lei, cel puțin zero.');
    need(Number.isSafeInteger(capacity) && capacity > 0, 'Capacitatea trebuie să fie un număr întreg pozitiv.');
    const id = takeId(db, 'ev');
    db.events.push({ id, title, organizer, city, date, price, capacity });
    log(db, now, id, `Eveniment publicat: ${title}.`);
  } else throw new Invalid('Acțiune necunoscută.');
}

// Expected command errors retain lazy expirations, never a partially applied command.
export function step(previous, now, type, payload = {}) {
  const db = !previous || type === 'reset' ? seed(now, previous?.serial) : structuredClone(previous);
  for (const group of db.groups) if (now >= group.deadline) expire(db, group, now);
  let error = null;
  if (type !== undefined && type !== 'reset') {
    try { apply(db, now, type, payload); }
    catch (e) { if (!(e instanceof Invalid)) throw e; error = e.message; }
  }
  return { db, error, state: { now, events: db.events.map(e => ({ ...e, ...inventory(db, e) })),
    groups: db.groups, log: db.log } };
}
