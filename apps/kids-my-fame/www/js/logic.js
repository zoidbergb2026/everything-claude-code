/* Kids My Fame — logique pure (dates, agenda ICS, OCR -> rubriques, rappels).
 * Aucun accès au DOM ici : ce fichier est aussi testé sous Node (tests/logic.test.js). */
(function (root) {
  'use strict';

  const JOURS = ['Dimanche', 'Lundi', 'Mardi', 'Mercredi', 'Jeudi', 'Vendredi', 'Samedi'];
  const JOURS_AR = ['الأحد', 'الاثنين', 'الثلاثاء', 'الأربعاء', 'الخميس', 'الجمعة', 'السبت'];
  const JOURS_ECOLE = [0, 1, 2, 3, 4]; // Algérie : dimanche -> jeudi

  const MATIERES = [
    { nom: 'Mathématiques', mots: ['math', 'رياضيات', 'الرياضيات'] },
    { nom: 'Arabe', mots: ['arabe', 'عربية', 'العربية', 'اللغة العربية'] },
    { nom: 'Physique', mots: ['physique', 'فيزياء', 'الفيزياء', 'علوم فيزيائية'] },
    { nom: 'Français', mots: ['français', 'francais', 'فرنسية', 'الفرنسية'] },
    { nom: 'Anglais', mots: ['anglais', 'english', 'إنجليزية', 'الإنجليزية', 'انجليزية'] },
    { nom: 'Sciences naturelles', mots: ['sciences nat', 'svt', 'علوم طبيعية', 'العلوم الطبيعية'] },
    { nom: 'Éducation islamique', mots: ['islamique', 'إسلامية', 'التربية الإسلامية'] },
    { nom: 'Éducation civique', mots: ['civique', 'مدنية', 'التربية المدنية'] },
    { nom: 'Histoire-Géographie', mots: ['histoire', 'géographie', 'geographie', 'تاريخ', 'جغرافيا'] },
    { nom: 'Tamazight', mots: ['tamazight', 'أمازيغية'] },
    { nom: 'Informatique', mots: ['informatique', 'إعلام آلي'] },
    { nom: 'Éducation physique', mots: ['eps', 'sport', 'تربية بدنية'] },
    { nom: 'Dessin / Arts', mots: ['dessin', 'arts', 'تربية تشكيلية', 'رسم'] },
    { nom: 'Musique', mots: ['musique', 'موسيقى', 'تربية موسيقية'] },
    { nom: 'Technologie', mots: ['technologie', 'تكنولوجيا'] },
  ];

  const ENFANTS = {
    yacine: { id: 'yacine', nom: 'Yacine', mots: ['yacine', 'yessine', 'yassine', 'yasine', 'ياسين'] },
    kawther: { id: 'kawther', nom: 'Kawther', mots: ['kawther', 'kaouther', 'kawter', 'kaouthar', 'kawthar', 'كوثر'] },
  };

  // ---------- dates ----------
  const pad = (n) => String(n).padStart(2, '0');
  const ymd = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  const parseYmd = (s) => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d); };
  const addDays = (s, n) => { const d = parseYmd(s); d.setDate(d.getDate() + n); return ymd(d); };
  const dow = (s) => parseYmd(s).getDay();
  const hmToMin = (hm) => { const [h, m] = String(hm || '0:0').split(':').map(Number); return h * 60 + (m || 0); };
  const minToHm = (m) => `${pad(Math.floor(m / 60))}:${pad(m % 60)}`;
  const atTime = (dateStr, hm) => { const d = parseYmd(dateStr); const t = hmToMin(hm); d.setHours(Math.floor(t / 60), t % 60, 0, 0); return d; };
  const frDate = (s) => { const d = parseYmd(s); return `${JOURS[d.getDay()].slice(0, 3)}. ${pad(d.getDate())}/${pad(d.getMonth() + 1)}/${d.getFullYear()}`; };
  const uid = () => Math.random().toString(36).slice(2, 10) + Date.now().toString(36).slice(-4);

  const norm = (s) => String(s || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');

  function detectMatiere(text) {
    const t = norm(text);
    for (const m of MATIERES) if (m.mots.some((w) => t.includes(norm(w)))) return m.nom;
    return '';
  }
  function detectEnfant(text) {
    const t = norm(text);
    for (const e of Object.values(ENFANTS)) if (e.mots.some((w) => t.includes(norm(w)))) return e.id;
    return '';
  }
  function normEnfant(v) {
    return detectEnfant(v) || (['yacine', 'kawther'].includes(v) ? v : '');
  }

  // ---------- vacances / jours d'école ----------
  function enVacances(dateStr, holidays) {
    return (holidays || []).find((h) => dateStr >= h.debut && dateStr <= (h.fin || h.debut)) || null;
  }
  function estJourEcole(dateStr, holidays) {
    return JOURS_ECOLE.includes(dow(dateStr)) && !enVacances(dateStr, holidays);
  }

  // ---------- ICS (adresse secrète iCal Google Agenda) ----------
  function icsUnescape(v) {
    return v.replace(/\\n/gi, '\n').replace(/\\,/g, ',').replace(/\\;/g, ';').replace(/\\\\/g, '\\');
  }
  function icsDate(value, params) {
    // retourne { date:'YYYY-MM-DD', time:'HH:MM'|null }
    const m = value.match(/^(\d{4})(\d{2})(\d{2})(?:T(\d{2})(\d{2})(\d{2})(Z)?)?/);
    if (!m) return null;
    if (!m[4] || /VALUE=DATE(?!-)/.test(params || '')) return { date: `${m[1]}-${m[2]}-${m[3]}`, time: null };
    if (m[7]) {
      const d = new Date(Date.UTC(+m[1], +m[2] - 1, +m[3], +m[4], +m[5]));
      return { date: ymd(d), time: `${pad(d.getHours())}:${pad(d.getMinutes())}` };
    }
    return { date: `${m[1]}-${m[2]}-${m[3]}`, time: `${m[4]}:${m[5]}` }; // heure locale (TZID)
  }
  function parseIcs(text) {
    const lines = String(text).replace(/\r\n[ \t]/g, '').replace(/\n[ \t]/g, '').split(/\r?\n/);
    const events = [];
    let cur = null;
    for (const line of lines) {
      if (line === 'BEGIN:VEVENT') { cur = { exdates: [] }; continue; }
      if (line === 'END:VEVENT') { if (cur) events.push(cur); cur = null; continue; }
      if (!cur) continue;
      const idx = line.indexOf(':');
      if (idx < 0) continue;
      const left = line.slice(0, idx);
      const value = line.slice(idx + 1);
      const [name, ...p] = left.split(';');
      const params = p.join(';');
      switch (name) {
        case 'UID': cur.uid = value; break;
        case 'SUMMARY': cur.summary = icsUnescape(value); break;
        case 'DESCRIPTION': cur.description = icsUnescape(value); break;
        case 'LOCATION': cur.location = icsUnescape(value); break;
        case 'DTSTART': cur.start = icsDate(value, params); break;
        case 'DTEND': cur.end = icsDate(value, params); break;
        case 'RRULE': cur.rrule = value; break;
        case 'EXDATE': value.split(',').forEach((v) => { const d = icsDate(v, params); if (d) cur.exdates.push(d.date); }); break;
        case 'RECURRENCE-ID': cur.recurrenceId = icsDate(value, params); break;
        case 'STATUS': cur.status = value; break;
        default: break;
      }
    }
    return events.filter((e) => e.start && e.status !== 'CANCELLED');
  }
  const BYDAY = { SU: 0, MO: 1, TU: 2, WE: 3, TH: 4, FR: 5, SA: 6 };
  function expandIcs(events, fromStr, toStr) {
    const overrides = new Set(events.filter((e) => e.recurrenceId).map((e) => `${e.uid}|${e.recurrenceId.date}`));
    const out = [];
    const push = (e, date) => {
      if (date < fromStr || date > toStr) return;
      const spanDays = e.end ? Math.max(0, Math.round((parseYmd(e.end.date) - parseYmd(e.start.date)) / 864e5)) : 0;
      const allDay = !e.start.time;
      out.push({
        uid: e.uid, titre: e.summary || '', description: e.description || '', lieu: e.location || '',
        date, heure: e.start.time, heureFin: e.end ? e.end.time : null,
        dateFin: allDay ? addDays(date, Math.max(0, spanDays - 1)) : addDays(date, spanDays),
        allDay,
      });
    };
    for (const e of events) {
      if (!e.rrule) { push(e, e.start.date); continue; }
      const r = Object.fromEntries(e.rrule.split(';').map((kv) => kv.split('=')));
      const until = r.UNTIL ? icsDate(r.UNTIL, '').date : null;
      const count = r.COUNT ? +r.COUNT : Infinity;
      const interval = +(r.INTERVAL || 1);
      let n = 0;
      let d = e.start.date;
      const limit = until && until < toStr ? until : toStr;
      const days = r.BYDAY ? r.BYDAY.split(',').map((x) => BYDAY[x.slice(-2)]) : null;
      for (let i = 0; i < 4000 && d <= limit && n < count; i++) {
        let match = false;
        const start = parseYmd(e.start.date);
        const cur = parseYmd(d);
        if (r.FREQ === 'DAILY') match = Math.round((cur - start) / 864e5) % interval === 0;
        else if (r.FREQ === 'WEEKLY') {
          const weeks = Math.floor(Math.round((cur - start) / 864e5) / 7);
          match = (days ? days.includes(cur.getDay()) : cur.getDay() === start.getDay()) && weeks % interval === 0;
        } else if (r.FREQ === 'MONTHLY') {
          const months = (cur.getFullYear() - start.getFullYear()) * 12 + cur.getMonth() - start.getMonth();
          match = cur.getDate() === (r.BYMONTHDAY ? +r.BYMONTHDAY : start.getDate()) && months % interval === 0;
        } else if (r.FREQ === 'YEARLY') match = cur.getDate() === start.getDate() && cur.getMonth() === start.getMonth();
        if (match) {
          n++;
          if (!e.exdates.includes(d) && !overrides.has(`${e.uid}|${d}`)) push(e, d);
        }
        d = addDays(d, 1);
      }
    }
    return out.sort((a, b) => (a.date + (a.heure || '')).localeCompare(b.date + (b.heure || '')));
  }

  // Classe un événement Google Agenda dans une rubrique de l'application.
  function classifyEvent(ev) {
    const txt = `${ev.titre}\n${ev.description}`;
    const t = norm(txt);
    const kmf = extractKmf(ev.description) || extractKmf(ev.titre);
    if (kmf) return { rubrique: 'kmf', items: kmf };
    const enfant = detectEnfant(txt);
    const matiere = detectMatiere(txt);
    if (/vacances|conge|عطلة/.test(t)) return { rubrique: 'vacances' };
    if (/\b(examen|composition|اختبار|فرض)/.test(t) || t.includes('examens')) return { rubrique: 'evaluation', enfant, matiere };
    if (/paiement|payer|دفع/.test(t) && (enfant || matiere || /cours|enseignement/.test(t))) return { rubrique: 'paiement', enfant, matiere };
    if ((/cours|etude|درس|prendre/.test(t)) && (enfant || matiere)) return { rubrique: 'cours', enfant, matiere };
    if (enfant) return { rubrique: 'autre', enfant };
    return null;
  }

  // ---------- lien Claude : blocs KMF ----------
  // Format : une ligne "KMF:" suivie d'un objet ou d'un tableau JSON (dans un événement
  // Google Agenda, ou collé directement dans l'application).
  function extractKmf(text) {
    if (!text) return null;
    const s = String(text);
    const i = s.search(/KMF\s*:/);
    let raw = i >= 0 ? s.slice(s.indexOf(':', i) + 1) : s;
    raw = raw.replace(/<[^>]+>/g, ' ').replace(/&quot;/g, '"').replace(/&amp;/g, '&').trim();
    const start = raw.search(/[[{]/);
    if (start < 0) return null;
    const open = raw[start];
    const close = open === '[' ? ']' : '}';
    const end = raw.lastIndexOf(close);
    if (end <= start) return null;
    try {
      const v = JSON.parse(raw.slice(start, end + 1));
      const arr = Array.isArray(v) ? v : (Array.isArray(v.elements) ? v.elements : [v]);
      return arr.filter((x) => x && typeof x === 'object' && x.rubrique);
    } catch (_) { return null; }
  }

  // ---------- OCR -> propositions (IA locale, sans réseau) ----------
  const JOUR_MOTS = [
    ['dimanche', 'الأحد', 'الاحد'], ['lundi', 'الاثنين', 'الإثنين'], ['mardi', 'الثلاثاء'],
    ['mercredi', 'الأربعاء', 'الاربعاء'], ['jeudi', 'الخميس'], ['vendredi', 'الجمعة'], ['samedi', 'السبت'],
  ];
  function detectJour(line) {
    const t = norm(line);
    for (let i = 0; i < JOUR_MOTS.length; i++) if (JOUR_MOTS[i].some((w) => t.includes(norm(w)))) return i;
    return -1;
  }
  function findTimes(line) {
    const out = [];
    const re = /\b([01]?\d|2[0-3])\s*(?:[:hH.]\s*([0-5]\d)?)(?!\d)/g;
    let m;
    while ((m = re.exec(line))) {
      const h = +m[1];
      if (h < 7 || h > 19) continue;
      out.push(`${pad(h)}:${m[2] || '00'}`);
    }
    return out;
  }
  function findDates(line, refYear) {
    const out = [];
    const re = /\b(\d{1,2})\s*[/.-]\s*(\d{1,2})(?:\s*[/.-]\s*(\d{2,4}))?\b/g;
    let m;
    while ((m = re.exec(line))) {
      const d = +m[1]; const mo = +m[2];
      if (d < 1 || d > 31 || mo < 1 || mo > 12) continue;
      let y = m[3] ? +m[3] : null;
      if (y && y < 100) y += 2000;
      if (!y) y = mo >= 9 ? refYear.start : refYear.end;
      out.push(`${y}-${pad(mo)}-${pad(d)}`);
    }
    return out;
  }
  function anneeScolaire(todayStr) {
    const d = parseYmd(todayStr);
    const y = d.getMonth() >= 7 ? d.getFullYear() : d.getFullYear() - 1;
    return { start: y, end: y + 1 };
  }

  function localAnalyse(text, ctx) {
    const enfantDefaut = ctx.enfant || detectEnfant(text) || '';
    const ref = anneeScolaire(ctx.today);
    const lines = String(text).split(/\n+/).map((l) => l.trim()).filter(Boolean);
    const items = [];
    const t = norm(text);
    const looksTimetable = ctx.rubrique === 'emploi_du_temps' ||
      (lines.filter((l) => detectJour(l) >= 0).length >= 3 && /emploi|horaire|جدول|توقيت/.test(t + ' emploi'));

    if (looksTimetable) {
      for (const l of lines) {
        const j = detectJour(l);
        if (j < 0) continue;
        const times = findTimes(l);
        if (!times.length) continue;
        const sorted = times.slice().sort();
        const it = { rubrique: 'emploi_du_temps', enfant: enfantDefaut, jour: JOURS[j], heure: sorted[0], heure_fin: sorted[sorted.length - 1], matiere: '', pause: '', reprise: '', texte: l };
        if (sorted.length >= 4) { it.pause = sorted[1]; it.reprise = sorted[2]; }
        items.push(it);
      }
      if (items.length) return items;
    }
    for (const l of lines) {
      const tl = norm(l);
      const dates = findDates(l, ref);
      const times = findTimes(l);
      const matiere = detectMatiere(l);
      const enfant = detectEnfant(l) || enfantDefaut;
      const note = l.match(/(\d{1,2}(?:[.,]\d{1,2})?)\s*\/\s*(10|20|40|100)\b/);
      if (note && (matiere || /note|نقطة|علامة|moyenne|معدل/.test(tl))) {
        items.push({ rubrique: 'note', enfant, matiere, date: dates[0] || ctx.today, note: note[1].replace(',', '.'), sur: note[2], type: /compo|اختبار/.test(tl) ? 'composition' : 'devoir', texte: l });
        continue;
      }
      if (/compo|examen|اختبار|فرض|devoir surveille|controle|interro/.test(tl) && (dates.length || matiere)) {
        items.push({ rubrique: 'evaluation', enfant, matiere, date: dates[0] || '', date_fin: dates[1] || '', heure: times[0] || '', type: /compo|examen|اختبار/.test(tl) ? 'composition' : 'devoir', texte: l });
        continue;
      }
      if (/vacances|conge|عطلة/.test(tl) && dates.length) {
        items.push({ rubrique: 'vacances', date: dates[0], date_fin: dates[1] || dates[0], texte: l });
        continue;
      }
      if (/paiement|payer|da\b|dinars|دج|دفع/.test(tl) && (dates.length || /\d{3,}/.test(l))) {
        const mt = l.match(/(\d[\d\s.]{2,})\s*(da|dzd|dinars|دج)/i);
        items.push({ rubrique: 'paiement', enfant, matiere, date: dates[0] || '', montant: mt ? mt[1].replace(/\s/g, '') : '', texte: l });
        continue;
      }
      if (matiere && /exercice|ex\s*\d|page|p\.\s*\d|apprendre|reviser|lire|rediger|تمرين|صفحة|حفظ|واجب|انجز/.test(tl)) {
        items.push({ rubrique: 'devoir_maison', enfant, matiere, date: dates[0] || addDays(ctx.today, 1), texte: l });
        continue;
      }
      if (matiere && times.length && /cours|etude|درس/.test(tl)) {
        const j = detectJour(l);
        items.push({ rubrique: 'cours_particulier', enfant, matiere, jour: j >= 0 ? JOURS[j] : '', heure: times[0], heure_fin: times[1] || '', texte: l });
      }
    }
    return items;
  }

  // ---------- intégration d'un élément (IA, OCR, KMF) dans l'état ----------
  function jourIndex(v) {
    if (v === undefined || v === null || v === '') return -1;
    if (typeof v === 'number') return v;
    const n = Number(v);
    if (!Number.isNaN(n) && String(v).trim() !== '') return n;
    return detectJour(String(v));
  }
  function applyItem(state, it, source) {
    const enfant = normEnfant(it.enfant || '');
    const both = enfant ? [enfant] : ['yacine', 'kawther'];
    const src = source || 'import';
    switch (it.rubrique) {
      case 'emploi_du_temps': {
        const j = jourIndex(it.jour);
        if (j < 0) return 0;
        for (const e of both) {
          const day = state.timetable[e][j] || (state.timetable[e][j] = { entree: '', sortie: '', cours: [] });
          if (it.matiere) {
            day.cours = day.cours.filter((c) => !(c.debut === it.heure && c.matiere === it.matiere));
            day.cours.push({ debut: it.heure || '', fin: it.heure_fin || '', matiere: it.matiere });
            day.cours.sort((a, b) => a.debut.localeCompare(b.debut));
          }
          if (!it.matiere) { day.pause = it.pause || ''; day.reprise = it.reprise || ''; }
          if (it.heure && (!day.entree || it.heure < day.entree || !it.matiere)) day.entree = it.heure;
          if (it.heure_fin && (!day.sortie || it.heure_fin > day.sortie || !it.matiere)) day.sortie = it.heure_fin;
          if (!it.matiere) day.aConfirmer = false;
        }
        return both.length;
      }
      case 'devoir_maison':
        both.forEach((e) => state.homework.push({ id: uid(), child: e, date: it.date || '', matiere: it.matiere || '', texte: it.texte || '', done: false, source: src }));
        return both.length;
      case 'evaluation':
        if (!it.date) return 0;
        both.filter((e) => !state.evaluations.some((x) => x.child === e && x.date === it.date && x.matiere === (it.matiere || ''))).forEach((e) => state.evaluations.push({ id: uid(), child: e, type: it.type === 'composition' ? 'composition' : 'devoir', matiere: it.matiere || '', date: it.date, dateFin: it.date_fin || '', heure: it.heure || '', heureFin: it.heure_fin || '', texte: it.texte || '', source: src }));
        return both.length;
      case 'note':
        if (!it.note) return 0;
        both.forEach((e) => state.grades.push({ id: uid(), child: e, type: it.type === 'composition' ? 'composition' : 'devoir', matiere: it.matiere || '', date: it.date || '', note: parseFloat(String(it.note).replace(',', '.')), sur: parseFloat(it.sur || 20), remarque: it.texte || '', source: src }));
        return both.length;
      case 'cours_particulier': {
        const j = jourIndex(it.jour);
        if (j < 0 || !it.heure) return 0;
        both.forEach((e) => state.lessons.push({ id: uid(), child: e, matiere: it.matiere || '', jour: j, heure: it.heure, heureFin: it.heure_fin || '', lieu: it.lieu || '', source: src }));
        return both.length;
      }
      case 'paiement':
        both.forEach((e) => state.payments.push({ id: uid(), child: e, matiere: it.matiere || '', montant: it.montant || '', jourMois: it.date ? parseYmd(it.date).getDate() : 1, date: it.date || '', mensuel: it.mensuel !== false, payes: {}, source: src }));
        return both.length;
      case 'vacances':
        if (!it.date) return 0;
        state.holidays.push({ id: uid(), titre: it.texte || it.titre || 'Vacances', debut: it.date, fin: it.date_fin || it.date, source: src });
        return 1;
      default:
        return 0;
    }
  }

  // ---------- rappels (notifications locales) ----------
  function buildReminders(state, nowDate, days) {
    const S = state.settings;
    const today = ymd(nowDate);
    const end = addDays(today, days || 21);
    const out = [];
    const add = (at, title, body, child) => { if (at > nowDate) out.push({ at, title, body, child }); };
    const cal = (state.calendar || []);
    const allHolidays = state.holidays.concat(cal.filter((c) => c.cls && c.cls.rubrique === 'vacances').map((c) => ({ debut: c.date, fin: c.dateFin })));

    for (let d = today; d <= end; d = addDays(d, 1)) {
      const j = dow(d);
      const vac = enVacances(d, allHolidays);
      for (const c of ['yacine', 'kawther']) {
        const nom = ENFANTS[c].nom;
        const tt = state.timetable[c][j];
        if (!vac && JOURS_ECOLE.includes(j) && tt && tt.entree) {
          add(new Date(atTime(d, tt.entree) - S.rappelDepotMin * 60000), `🚗 Déposer ${nom} à l'école`, `Entrée à ${tt.entree} (${JOURS[j]})`, c);
          if (tt.sortie) add(new Date(atTime(d, tt.sortie) - S.rappelRetourMin * 60000), `🏠 Récupérer ${nom} — retour maison`, `Sortie à ${tt.sortie}`, c);
          if (tt.reprise && tt.pause) {
            add(new Date(atTime(d, tt.pause) - S.rappelRetourMin * 60000), `🏠 Sortie de midi — ${nom}`, `Sortie à ${tt.pause}`, c);
            add(new Date(atTime(d, tt.reprise) - S.rappelDepotMin * 60000), `🚗 Retour à l'école — ${nom}`, `Reprise à ${tt.reprise}`, c);
          }
        }
        if (!vac) {
          for (const l of state.lessons.filter((x) => x.child === c && x.jour === j)) {
            add(new Date(atTime(d, l.heure) - S.rappelCoursMin * 60000), `📚 Cours de ${l.matiere} — ${nom}`, `À ${l.heure}${l.lieu ? ' · ' + l.lieu : ''}`, c);
          }
        }
        for (const p of state.payments.filter((x) => x.child === c)) {
          const due = p.mensuel ? parseYmd(d).getDate() === Math.min(p.jourMois, 28) || (p.jourMois > 28 && parseYmd(addDays(d, 1)).getDate() === 1) : p.date === d;
          if (due && !(p.payes || {})[d.slice(0, 7)]) {
            add(atTime(addDays(d, -1), '18:00'), `💰 Demain : paiement ${p.matiere} — ${nom}`, p.montant ? `${p.montant} DA` : 'Cours particulier', c);
            add(atTime(d, '09:00'), `💰 Paiement ${p.matiere} — ${nom}`, p.montant ? `${p.montant} DA aujourd'hui` : "À régler aujourd'hui", c);
          }
        }
      }
      if (vac && vac.debut === d) add(atTime(addDays(d, -1), '18:00'), '🌴 Vacances demain', vac.titre || 'Pas d\'école', '');
    }
    // devoirs & compositions : rappel l'après-midi de la veille
    const precise = (c, d) => state.evaluations.some((e) => e.child === c && e.date === d && !e.dateFin && !/^Toutes mati/.test(e.matiere));
    for (const ev of state.evaluations) {
      const last = ev.dateFin || ev.date;
      const generique = /^Toutes mati/.test(ev.matiere);
      for (let d = ev.date; d && d <= last && d <= end; d = addDays(d, 1)) {
        if (d < today) continue;
        if (generique && precise(ev.child, d)) continue; // le calendrier détaillé remplace la période générale
        if (generique && !estJourEcole(d, [])) continue;
        const nom = ENFANTS[ev.child].nom;
        const quoi = ev.type === 'composition' ? 'Composition' : 'Devoir surveillé';
        add(atTime(addDays(d, -1), S.heureVeille), `📝 Demain : ${quoi}${ev.matiere ? ' de ' + ev.matiere : ''} — ${nom}`, `Révisions ce soir${ev.heure ? ' · ' + ev.heure : ''}`, ev.child);
      }
    }
    // devoirs à la maison : rappel le soir de la veille
    for (const h of state.homework.filter((x) => !x.done && x.date && x.date >= today && x.date <= end)) {
      add(atTime(addDays(h.date, -1), S.heureDevoirs), `✏️ Devoirs ${h.matiere} — ${ENFANTS[h.child].nom}`, h.texte.slice(0, 120), h.child);
    }
    // cours particuliers venant de Google Agenda (non récurrents dans l'app)
    for (const ev of cal) {
      if (!ev.heure || !ev.cls || ev.cls.rubrique !== 'cours' || ev.date > end) continue;
      const already = state.lessons.some((l) => l.child === ev.cls.enfant && l.jour === dow(ev.date) && l.heure === ev.heure);
      if (!already) add(new Date(atTime(ev.date, ev.heure) - S.rappelCoursMin * 60000), `📚 ${ev.titre}`, `À ${ev.heure}`, ev.cls.enfant || '');
    }
    out.sort((a, b) => a.at - b.at);
    return out.slice(0, 400).map((r, i) => Object.assign(r, { id: i + 1 }));
  }

  function moyenne(grades) {
    if (!grades.length) return null;
    const s = grades.reduce((a, g) => a + (g.note / (g.sur || 20)) * 20, 0);
    return Math.round((s / grades.length) * 100) / 100;
  }

  const api = {
    JOURS, JOURS_AR, JOURS_ECOLE, MATIERES, ENFANTS,
    pad, ymd, parseYmd, addDays, dow, hmToMin, minToHm, atTime, frDate, uid, norm,
    detectMatiere, detectEnfant, detectJour, findTimes, findDates, anneeScolaire,
    enVacances, estJourEcole, parseIcs, expandIcs, classifyEvent, extractKmf,
    localAnalyse, applyItem, buildReminders, moyenne,
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.KMFLogic = api;
})(typeof window !== 'undefined' ? window : globalThis);
