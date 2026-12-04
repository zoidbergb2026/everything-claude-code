'use strict';
const assert = require('assert');
const L = require('../www/js/logic.js');
let n = 0;
const t = (name, fn) => { fn(); n++; console.log('ok -', name); };

t('dates', () => {
  assert.strictEqual(L.addDays('2026-12-31', 1), '2027-01-01');
  assert.strictEqual(L.dow('2026-12-06'), 0); // dimanche
});
t('ICS hebdomadaire + journée entière + KMF', () => {
  const ics = [
    'BEGIN:VCALENDAR',
    'BEGIN:VEVENT', 'UID:a1', 'DTSTART;TZID=Africa/Algiers:20261121T100000', 'DTEND;TZID=Africa/Algiers:20261121T110000',
    'RRULE:FREQ=WEEKLY;BYDAY=SA', "SUMMARY:📖 عربية | Cours d'arabe – Yessine", 'END:VEVENT',
    'BEGIN:VEVENT', 'UID:v1', 'DTSTART;VALUE=DATE:20261217', 'DTEND;VALUE=DATE:20270104', "SUMMARY:❄️ Vacances d'hiver", 'END:VEVENT',
    'BEGIN:VEVENT', 'UID:k1', 'DTSTART;VALUE=DATE:20261207', 'DTEND;VALUE=DATE:20261208', 'SUMMARY:[KMF] note Yacine',
    'DESCRIPTION:KMF:{"rubrique":"note"\\,"enfant":"yacine"\\,"matiere":"Mathématiques"\\,"note":"16"\\,"sur":"20"}', 'END:VEVENT',
    'END:VCALENDAR'].join('\r\n');
  const ev = L.expandIcs(L.parseIcs(ics), '2026-12-01', '2026-12-31');
  const arabe = ev.filter((e) => e.uid === 'a1');
  assert.deepStrictEqual(arabe.map((e) => e.date), ['2026-12-05', '2026-12-12', '2026-12-19', '2026-12-26']);
  assert.strictEqual(arabe[0].heure, '10:00');
  assert.deepStrictEqual(L.classifyEvent(arabe[0]), { rubrique: 'cours', enfant: 'yacine', matiere: 'Arabe' });
  const vac = ev.find((e) => e.uid === 'v1');
  assert.strictEqual(vac.dateFin, '2027-01-03');
  assert.strictEqual(L.classifyEvent(vac).rubrique, 'vacances');
  const k = L.classifyEvent(ev.find((e) => e.uid === 'k1'));
  assert.strictEqual(k.rubrique, 'kmf');
  assert.strictEqual(k.items[0].note, '16');
});
t('ICS UTC', () => {
  const e = L.parseIcs('BEGIN:VEVENT\nUID:x\nDTSTART:20261201T143000Z\nSUMMARY:x\nEND:VEVENT');
  assert.ok(e[0].start.time);
});
t('analyse locale', () => {
  const items = L.localAnalyse('Composition de maths le 12/01\nYacine 15/20 en physique\nExercice 3 page 45 de français pour le 08/12', { enfant: 'yacine', today: '2026-12-04' });
  const rubs = items.map((i) => i.rubrique);
  assert.deepStrictEqual(rubs, ['evaluation', 'note', 'devoir_maison']);
  assert.strictEqual(items[0].date, '2027-01-12');
  assert.strictEqual(items[1].matiere, 'Physique');
  assert.strictEqual(items[2].date, '2026-12-08');
  const edt = L.localAnalyse('Dimanche 8h00 - 12h00 13h00 16h00\nLundi 08:00 11:00\nالثلاثاء 8:00 12:00', { enfant: 'kawther', rubrique: 'emploi_du_temps', today: '2026-12-04' });
  assert.strictEqual(edt.length, 3);
  assert.strictEqual(edt[0].heure, '08:00');
  assert.strictEqual(edt[0].heure_fin, '16:00');
  assert.strictEqual(edt[2].jour, 'Mardi');
  assert.strictEqual(edt[0].pause, '12:00');
  assert.strictEqual(edt[0].reprise, '13:00');
  assert.strictEqual(edt[1].pause, '');
});
function state() {
  global.window = {};
  delete require.cache[require.resolve('../www/js/data.js')];
  require('../www/js/data.js');
  return global.window.KMFData.defaults();
}
t('intégration + rappels veille après-midi', () => {
  const s = state();
  assert.strictEqual(L.applyItem(s, { rubrique: 'emploi_du_temps', enfant: 'kawther', jour: 'Dimanche', heure: '08:00', heure_fin: '11:30' }), 1);
  assert.strictEqual(s.timetable.kawther[0].aConfirmer, false);
  L.applyItem(s, { rubrique: 'devoir_maison', enfant: 'yacine', matiere: 'Arabe', date: '2026-12-08', texte: 'Lire p. 12' });
  const now = new Date(2026, 11, 4, 12, 0);
  const r = L.buildReminders(s, now, 21);
  const veille = r.find((x) => /Demain : Composition/.test(x.title) && x.child === 'yacine');
  assert.ok(/Arabe/.test(veille.title), veille.title);
  assert.ok(r.some((x) => /Demain : Composition de Éducation islamique/.test(x.title) && x.child === 'kawther'));
  assert.ok(!r.some((x) => /Toutes matières/.test(x.title) && x.at.getDate() >= 5 && x.at.getDate() <= 9), 'pas de doublon générique');
  assert.ok(!r.some((x) => /Toutes matières/.test(x.title) && x.at.getDay() === 5), 'pas de rappel vendredi pour un jour non scolaire');
  assert.ok(veille, 'rappel veille composition');
  assert.strictEqual(veille.at.getDate(), 5);
  assert.strictEqual(veille.at.getHours(), 16);
  const depot = r.find((x) => /Déposer Kawther/.test(x.title));
  assert.strictEqual(L.dow(L.ymd(depot.at)), 0);
  assert.strictEqual(depot.at.getHours() * 60 + depot.at.getMinutes(), 7 * 60 + 40);
  assert.ok(r.some((x) => /Devoirs Arabe/.test(x.title) && x.at.getDate() === 7 && x.at.getHours() === 18));
  // aucun dépôt pendant les vacances d'hiver
  assert.ok(!r.some((x) => /Déposer/.test(x.title) && L.ymd(x.at) >= '2026-12-18' && L.ymd(x.at) <= '2027-01-02'));
  assert.ok(r.some((x) => /Vacances demain/.test(x.title)));
  assert.ok(r.some((x) => /Cours de Arabe — Yacine/.test(x.title)));
  assert.ok(r.some((x) => /Paiement Mathématiques \+ Physique/.test(x.title) && x.at.getDate() === 15));
  assert.ok(r.every((x, i) => x.id === i + 1));
});
t('pas de doublon d\'évaluation', () => {
  const s = state();
  const n = s.evaluations.length;
  L.applyItem(s, { rubrique: 'evaluation', enfant: 'yacine', type: 'composition', matiere: 'Mathématiques', date: '2026-12-08' });
  assert.strictEqual(s.evaluations.length, n);
});
t('KMF collé', () => {
  const items = L.extractKmf('Voici :\nKMF:[{"rubrique":"vacances","date":"2027-03-19","date_fin":"2027-04-03","texte":"Printemps"}]');
  assert.strictEqual(items.length, 1);
});
t('compositions T1 + migration des données enregistrées', () => {
  const s = state();
  const y = s.evaluations.filter((e) => e.child === 'yacine' && e.id.startsWith('cy1-'));
  assert.strictEqual(y.length, 9);
  assert.ok(y.some((e) => e.matiere === 'Physique' && e.date === '2026-12-09' && e.heure === '08:00' && e.heureFin === '09:30'));
  assert.strictEqual(s.evaluations.filter((e) => e.id.startsWith('ck1-')).length, 7);
  // ancienne version 2.3 : compositions détaillées attribuées à Yacine, sans dataRev
  const old = state();
  delete old.dataRev;
  old.evaluations = old.evaluations.filter((e) => !/^c[yk]1-/.test(e.id)).concat([
    { id: 'cy1-0', child: 'yacine', type: 'composition', matiere: 'Éducation islamique', date: '2026-12-06', dateFin: '', source: 'Photo' },
    { id: 'x', child: 'yacine', type: 'composition', matiere: 'Arabe', date: '2026-12-07', dateFin: '', source: 'Claude via Google Agenda' },
  ]);
  global.window.KMFData.migrate(old);
  assert.strictEqual(old.dataRev, 1);
  assert.ok(!old.evaluations.some((e) => e.child === 'yacine' && e.matiere === 'Éducation islamique' && e.date === '2026-12-06'));
  assert.strictEqual(old.evaluations.filter((e) => /^c[yk]1-/.test(e.id)).length, 16);
  assert.ok(old.evaluations.some((e) => /^Toutes mati/.test(e.matiere)));
  const before = old.evaluations.length;
  global.window.KMFData.migrate(old);
  assert.strictEqual(old.evaluations.length, before);
});
console.log(`${n} tests OK`);
