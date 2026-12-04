/* Kids My Fame — interface. Deux chapitres : Yacine (bleu & noir) et Kawther (rose & blanc). */
(function () {
  'use strict';
  const L = window.KMFLogic;
  const S = window.KMFServices;
  const $ = (sel, el) => (el || document).querySelector(sel);
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const today = () => L.ymd(new Date());
  const childChip = (c) => (c ? `<span class="chip ${c === 'yacine' ? 'y' : 'k'}">${L.ENFANTS[c].nom}</span>` : '');

  let state = S.Store.load();
  let route = { view: 'home' };
  let saveTimer = null;

  function save(reschedule) {
    S.Store.save(state);
    if (reschedule !== false) {
      clearTimeout(saveTimer);
      saveTimer = setTimeout(() => S.Notify.reschedule(state), 600);
    }
  }
  function toast(msg, ms) {
    const t = $('#toast'); t.textContent = msg; t.classList.add('show');
    clearTimeout(t._h); t._h = setTimeout(() => t.classList.remove('show'), ms || 2600);
  }

  // ---------- navigation ----------
  const TABS = [
    ['jour', "Aujourd'hui"], ['edt', 'Emploi du temps'], ['devoirs', 'Devoirs maison'], ['evals', 'Devoirs & compositions'],
    ['notes', 'Notes'], ['cours', 'Cours particuliers'], ['paiements', 'Paiements'], ['vacances', 'Vacances & congés'], ['photos', 'Photos'],
  ];
  function go(r) { route = r; render(); window.scrollTo(0, 0); }
  function render() {
    const child = route.view === 'child' ? route.child : null;
    document.body.className = child ? `theme-${child}` : 'theme-home';
    $('#back').hidden = route.view === 'home';
    $('#title').textContent = child ? `${L.ENFANTS[child].nom} — ${state.children[child].niveau}` : ({ home: 'Kids My Fame', import: 'Photo → rubriques', agenda: 'Google Agenda', settings: 'Paramètres', claude: 'Lien avec Claude' }[route.view]);
    const tabs = $('#tabs');
    tabs.hidden = !child;
    if (child) {
      tabs.innerHTML = TABS.map(([k, lbl]) => `<button data-tab="${k}" class="${route.tab === k ? 'active' : ''}">${lbl}</button>`).join('');
      const act = tabs.querySelector('.active'); if (act) act.scrollIntoView({ inline: 'center', block: 'nearest' });
    }
    const v = $('#view');
    if (route.view === 'home') v.innerHTML = viewHome();
    else if (route.view === 'child') v.innerHTML = VIEWS[route.tab](child);
    else if (route.view === 'import') v.innerHTML = viewImport();
    else if (route.view === 'agenda') v.innerHTML = viewAgenda();
    else if (route.view === 'claude') v.innerHTML = viewClaude();
    else if (route.view === 'settings') v.innerHTML = viewSettings();
  }

  // ---------- accueil ----------
  function nextEvents(c, n) {
    const t = today();
    const list = [];
    state.evaluations.filter((e) => e.child === c && (e.dateFin || e.date) >= t).forEach((e) => list.push({ d: e.date, txt: `📝 ${e.type === 'composition' ? 'Composition' : 'Devoir'} ${e.matiere}` }));
    state.homework.filter((h) => h.child === c && !h.done && h.date >= t).forEach((h) => list.push({ d: h.date, txt: `✏️ ${h.matiere} : ${h.texte}` }));
    return list.sort((a, b) => a.d.localeCompare(b.d)).slice(0, n);
  }
  function viewHome() {
    const t = today();
    const vac = L.enVacances(t, allHolidays());
    const upcoming = state.holidays.filter((h) => h.debut > t).sort((a, b) => a.debut.localeCompare(b.debut))[0];
    const card = (c) => {
      const ev = nextEvents(c, 1)[0];
      return `<button class="chapter ${c}" data-go="child" data-child="${c}">
        <span><span class="big">${L.ENFANTS[c].nom}</span><br><span class="sub">${esc(state.children[c].niveau)}</span></span>
        <span class="sub">${ev ? `${L.frDate(ev.d)}<br>${esc(ev.txt).slice(0, 60)}` : 'Rien à signaler'}</span></button>`;
    };
    return `
      <div class="chapters">${card('yacine')}${card('kawther')}</div>
      <div class="card">
        <div class="day-head"><h3>Aujourd'hui · ${L.frDate(t)}</h3>${vac ? `<span class="chip ok">${esc(vac.titre)}</span>` : ''}</div>
        ${agendaJour(t, null)}
        ${upcoming ? `<p class="muted">Prochaines vacances : ${esc(upcoming.titre)} dès le ${L.frDate(upcoming.debut)}.</p>` : ''}
      </div>
      <div class="tools">
        <button class="tool" data-go="import"><b>📷</b>Photo → OCR + IA</button>
        <button class="tool" data-go="claude"><b>🤖</b>Lien avec Claude</button>
        <button class="tool" data-go="agenda"><b>📅</b>Google Agenda</button>
        <button class="tool" data-go="settings"><b>⚙️</b>Paramètres</button>
      </div>
      <p class="muted">Dernière synchro Google Agenda : ${state.calendarSync ? new Date(state.calendarSync).toLocaleString('fr-FR') : 'jamais'}.</p>`;
  }

  // Programme d'une journée (école, cours particuliers, évaluations, agenda Google)
  function allHolidays() {
    return state.holidays.concat((state.calendar || []).filter((c) => c.cls.rubrique === 'vacances').map((c) => ({ titre: c.titre, debut: c.date, fin: c.dateFin })));
  }
  function agendaJour(d, onlyChild) {
    const j = L.dow(d);
    const items = [];
    const vac = L.enVacances(d, allHolidays());
    for (const c of onlyChild ? [onlyChild] : ['yacine', 'kawther']) {
      const tt = state.timetable[c][j];
      if (!vac && L.JOURS_ECOLE.includes(j) && tt && tt.entree) {
        items.push({ h: L.minToHm(L.hmToMin(tt.entree) - state.settings.rappelDepotMin), c, t: `🚗 Déposer à l'école (entrée ${tt.entree})` });
        if (tt.pause && tt.reprise) items.push({ h: tt.pause, c, t: `🏠 Sortie midi ${tt.pause} · reprise ${tt.reprise}` });
        if (tt.sortie) items.push({ h: tt.sortie, c, t: `🏠 Sortie ${tt.sortie} — retour maison` });
      }
      if (!vac) state.lessons.filter((l) => l.child === c && l.jour === j).forEach((l) => items.push({ h: l.heure, c, t: `📚 Cours particulier de ${l.matiere}${l.lieu ? ' · ' + l.lieu : ''}` }));
      state.evaluations.filter((e) => e.child === c && d >= e.date && d <= (e.dateFin || e.date)).forEach((e) => items.push({ h: e.heure || '', c, t: `📝 ${e.type === 'composition' ? 'Composition' : 'Devoir surveillé'} : ${e.matiere}` }));
      state.homework.filter((h) => h.child === c && h.date === L.addDays(d, 1) && !h.done).forEach((h) => items.push({ h: state.settings.heureDevoirs, c, t: `✏️ Devoir pour demain — ${h.matiere} : ${h.texte}` }));
    }
    for (const ev of (state.calendar || []).filter((e) => e.date === d && ['cours', 'paiement', 'autre', 'evaluation'].includes(e.cls.rubrique))) {
      if (onlyChild && ev.cls.enfant && ev.cls.enfant !== onlyChild) continue;
      const dup = ev.cls.rubrique === 'cours' && state.lessons.some((l) => l.jour === j && l.heure === ev.heure);
      if (!dup) items.push({ h: ev.heure || '', c: ev.cls.enfant, t: `📅 ${ev.titre}` });
    }
    if (!items.length) return `<p class="empty">${vac ? '🌴 ' + esc(vac.titre) : 'Aucun programme.'}</p>`;
    items.sort((a, b) => (a.h || '99').localeCompare(b.h || '99'));
    return `<ul class="list">${items.map((i) => `<li><span class="time">${esc(i.h || '—')}</span><span class="grow">${esc(i.t)} ${onlyChild ? '' : childChip(i.c)}</span></li>`).join('')}</ul>`;
  }

  // ---------- rubriques d'un enfant ----------
  const VIEWS = {
    jour(c) {
      const t = today();
      const dem = L.addDays(t, 1);
      const todo = state.homework.filter((h) => h.child === c && !h.done).sort((a, b) => a.date.localeCompare(b.date));
      return `
        <div class="card"><h3>Aujourd'hui · ${L.frDate(t)}</h3>${agendaJour(t, c)}</div>
        <div class="card"><h3>Demain · ${L.frDate(dem)}</h3>${agendaJour(dem, c)}</div>
        <div class="card"><h3>Devoirs à faire (${todo.length})</h3>${todo.length ? `<ul class="list">${todo.slice(0, 6).map(hwItem).join('')}</ul>` : '<p class="empty">Tout est fait 🎉</p>'}</div>
        <div class="card"><h3>Prochains devoirs & compositions</h3>${evalTable(c, true)}</div>`;
    },
    edt(c) {
      const days = L.JOURS_ECOLE.map((j) => {
        const tt = state.timetable[c][j] || { entree: '', sortie: '', cours: [] };
        const hours = tt.entree ? `${tt.entree} → ${tt.sortie || '?'}` : 'Pas de cours';
        return `<div class="card">
          <div class="day-head"><h3>${L.JOURS[j]} <span class="muted">${L.JOURS_AR[j]}</span></h3><span class="hours">${hours}</span></div>
          ${tt.pause && tt.reprise ? `<p class="muted">Pause midi : sortie ${tt.pause}, reprise ${tt.reprise}</p>` : ''}
          ${tt.aConfirmer ? '<span class="chip warn">Horaires d\'entrée et de sortie à confirmer (Modifier les horaires)</span>' : ''}
          ${tt.cours && tt.cours.length ? `<ul class="list">${tt.cours.map((x) => `<li><span class="time">${esc(periode(x))}</span><span class="grow">${esc(x.matiere)} <span class="muted">${esc(x.fin && periode(x) === x.debut ? '→ ' + x.fin : '')}</span></span></li>`).join('')}</ul>` : '<p class="muted">Matières du jour non renseignées.</p>'}
          <div class="row wrap"><button class="btn small ghost" data-act="edit-day" data-day="${j}">Modifier les horaires</button>
          <button class="btn small ghost" data-act="add-seance" data-day="${j}">+ Séance</button>
          ${tt.cours && tt.cours.length ? `<button class="btn small ghost" data-act="clear-seances" data-day="${j}">Vider</button>` : ''}</div>
        </div>`;
      }).join('');
      return `<p class="muted">Heures d'entrée et de sortie selon le tableau d'emploi du temps. Les rappels « déposer » et « retour maison » en découlent.</p>
        <button class="btn block" data-go="import" data-child="${c}" data-rubrique="emploi_du_temps">📷 Importer la photo de l'emploi du temps</button>${days}`;
    },
    devoirs(c) {
      const list = state.homework.filter((h) => h.child === c).sort((a, b) => (a.done - b.done) || a.date.localeCompare(b.date));
      const t = today();
      const j = L.dow(t);
      const tt = state.timetable[c][j];
      const matieresJour = tt && tt.cours ? [...new Set(tt.cours.map((x) => x.matiere))] : [];
      return `
        <div class="card"><h3>Matières vues aujourd'hui (${L.JOURS[j]})</h3>
          ${matieresJour.length ? `<div class="row wrap">${matieresJour.map((m) => `<button class="btn small ghost" data-act="add-hw" data-matiere="${esc(m)}">+ ${esc(m)}</button>`).join('')}</div>` : '<p class="muted">Renseignez les séances dans l\'emploi du temps pour proposer les matières du jour.</p>'}
        </div>
        <div class="row"><button class="btn grow" data-act="add-hw">+ Ajouter un devoir</button><button class="btn ghost" data-go="import" data-child="${c}" data-rubrique="devoir_maison">📷 Cahier</button></div>
        <div class="card">${list.length ? `<ul class="list">${list.map(hwItem).join('')}</ul>` : '<p class="empty">Aucun devoir enregistré.</p>'}</div>`;
    },
    evals(c) {
      return `<p class="muted">Rappel automatique l'après-midi de la veille à ${state.settings.heureVeille}.</p>
        <div class="row"><button class="btn grow" data-act="add-eval">+ Devoir / composition</button><button class="btn ghost" data-go="import" data-child="${c}" data-rubrique="evaluation">📷 Convocation</button></div>
        <h2>Tableau récapitulatif</h2>${evalTable(c, false)}`;
    },
    notes(c) {
      const g = state.grades.filter((x) => x.child === c).sort((a, b) => b.date.localeCompare(a.date));
      const dev = g.filter((x) => x.type === 'devoir');
      const comp = g.filter((x) => x.type === 'composition');
      const fmt = (v) => (v == null ? '—' : v.toFixed(2));
      const parMat = {};
      g.forEach((x) => { (parMat[x.matiere || '—'] = parMat[x.matiere || '—'] || []).push(x); });
      return `<div class="stat"><div><b>${fmt(L.moyenne(g))}</b>Moyenne /20</div><div><b>${fmt(L.moyenne(dev))}</b>Devoirs</div><div><b>${fmt(L.moyenne(comp))}</b>Compositions</div></div>
        <div class="row" style="margin-top:12px"><button class="btn grow" data-act="add-grade">+ Ajouter une note</button><button class="btn ghost" data-go="import" data-child="${c}" data-rubrique="note">📷 Bulletin</button></div>
        ${Object.keys(parMat).length ? `<h2>Par matière</h2><div class="table-wrap"><table><tr><th>Matière</th><th>Devoirs</th><th>Compositions</th><th>Moy.</th></tr>
          ${Object.entries(parMat).map(([m, arr]) => `<tr><td>${esc(m)}</td><td>${arr.filter((x) => x.type === 'devoir').map((x) => `${x.note}/${x.sur}`).join(', ') || '—'}</td><td>${arr.filter((x) => x.type === 'composition').map((x) => `${x.note}/${x.sur}`).join(', ') || '—'}</td><td><b>${fmt(L.moyenne(arr))}</b></td></tr>`).join('')}</table></div>` : ''}
        <h2>Historique</h2><div class="card">${g.length ? `<ul class="list">${g.map((x) => `<li><span class="grow"><b>${esc(x.matiere || '—')}</b> <span class="chip">${x.type}</span><br><span class="muted">${x.date ? L.frDate(x.date) : ''} ${esc(x.remarque || '')}</span></span><span class="grade">${x.note}/${x.sur}</span><button class="btn small ghost" data-act="del" data-coll="grades" data-id="${x.id}">✕</button></li>`).join('')}</ul>` : '<p class="empty">Aucune note.</p>'}</div>`;
    },
    cours(c) {
      const list = state.lessons.filter((l) => l.child === c).sort((a, b) => ((a.jour + 1) % 7) - ((b.jour + 1) % 7) || a.heure.localeCompare(b.heure));
      const t = today();
      const gcal = (state.calendar || []).filter((e) => e.cls.rubrique === 'cours' && (!e.cls.enfant || e.cls.enfant === c) && e.date >= t).slice(0, 12);
      return `<p class="muted">Rappel ${state.settings.rappelCoursMin} min avant chaque cours (mathématiques, arabe, physique…).</p>
        <button class="btn block" data-act="add-lesson">+ Cours particulier hebdomadaire</button>
        <div class="card"><h3>Chaque semaine</h3>${list.length ? `<ul class="list">${list.map((l) => `<li><span class="time">${esc(l.heure)}</span><span class="grow"><b>${esc(l.matiere)}</b> — ${L.JOURS[l.jour]}${l.heureFin ? ' → ' + esc(l.heureFin) : ''}<br><span class="muted">${esc(l.lieu || '')} ${l.source ? '· ' + esc(l.source) : ''}</span></span><button class="btn small ghost" data-act="cal-lesson" data-id="${l.id}">📅</button><button class="btn small ghost" data-act="del" data-coll="lessons" data-id="${l.id}">✕</button></li>`).join('')}</ul>` : '<p class="empty">Aucun cours.</p>'}</div>
        <div class="card"><h3>Depuis Google Agenda</h3>${gcal.length ? `<ul class="list">${gcal.map((e) => `<li><span class="time">${esc(e.heure || '')}</span><span class="grow">${esc(e.titre)}<br><span class="muted">${L.frDate(e.date)}</span></span></li>`).join('')}</ul>` : '<p class="muted">Synchronisez Google Agenda (⟳) pour voir les prochaines séances.</p>'}</div>`;
    },
    paiements(c) {
      const list = state.payments.filter((p) => p.child === c);
      const mois = today().slice(0, 7);
      return `<p class="muted">Rappel la veille à 18:00 et le jour même à 09:00 tant que le mois n'est pas marqué payé.</p>
        <button class="btn block" data-act="add-pay">+ Paiement de cours</button>
        <div class="card">${list.length ? `<ul class="list">${list.map((p) => {
          const paid = (p.payes || {})[mois];
          return `<li><input type="checkbox" class="check" data-act="toggle-pay" data-id="${p.id}" ${paid ? 'checked' : ''} aria-label="Payé ce mois"><span class="grow"><b>${esc(p.matiere)}</b>${p.montant ? ` · ${esc(p.montant)} DA` : ''}<br><span class="muted">${p.mensuel ? `Chaque mois le ${p.jourMois}` : L.frDate(p.date)} · ${paid ? 'payé ce mois ✔' : 'à payer ce mois'}</span></span><button class="btn small ghost" data-act="edit-pay" data-id="${p.id}">✎</button><button class="btn small ghost" data-act="del" data-coll="payments" data-id="${p.id}">✕</button></li>`;
        }).join('')}</ul>` : '<p class="empty">Aucun paiement.</p>'}</div>`;
    },
    vacances() {
      const t = today();
      const list = allHolidays().slice().sort((a, b) => a.debut.localeCompare(b.debut));
      const seen = new Set();
      const rows = list.filter((h) => { const k = h.debut + h.fin; if (seen.has(k)) return false; seen.add(k); return true; });
      return `<p class="muted">Congés et vacances fournis + Google Agenda (agenda principal et jours fériés d'Algérie).</p>
        <button class="btn block" data-act="add-hol">+ Ajouter un congé</button>
        <div class="table-wrap" style="margin-top:10px"><table><tr><th>Période</th><th>Du</th><th>Au</th><th></th></tr>
        ${rows.map((h) => `<tr class="${(h.fin || h.debut) < t ? 'past' : ''}"><td>${esc(h.titre)}<br><span class="muted">${esc(h.source || 'Google Agenda')}</span></td><td>${L.frDate(h.debut)}</td><td>${L.frDate(h.fin || h.debut)}</td><td>${h.id ? `<button class="btn small ghost" data-act="del" data-coll="holidays" data-id="${h.id}">✕</button>` : ''}</td></tr>`).join('')}
        </table></div>`;
    },
    photos(c) {
      const list = state.photos.filter((p) => p.child === c).sort((a, b) => b.date.localeCompare(a.date));
      return `<button class="btn block" data-go="import" data-child="${c}">📷 Ajouter une photo à analyser</button>
        <div class="card">${list.length ? `<div class="photos">${list.map((p) => `<img src="${p.thumb}" alt="${esc(p.rubrique)}" data-act="photo" data-id="${p.id}">`).join('')}</div>` : '<p class="empty">Aucune photo.</p>'}</div>`;
    },
  };

  // Séance d'une demi-journée sans horaire précis : afficher « Matin » / « A-midi »
  function periode(x) {
    if (!x.fin || L.hmToMin(x.fin) - L.hmToMin(x.debut) <= 90) return x.debut;
    return L.hmToMin(x.debut) < 720 ? 'Matin' : 'A-midi';
  }
  function hwItem(h) {
    const late = !h.done && h.date && h.date < today();
    return `<li><input type="checkbox" class="check" data-act="toggle-hw" data-id="${h.id}" ${h.done ? 'checked' : ''} aria-label="Fait">
      <span class="grow ${h.done ? 'done' : ''}"><b>${esc(h.matiere || 'Devoir')}</b> ${late ? '<span class="chip danger">en retard</span>' : ''}<br>${esc(h.texte)}<br><span class="muted">Pour le ${h.date ? L.frDate(h.date) : '—'}</span></span>
      <button class="btn small ghost" data-act="del" data-coll="homework" data-id="${h.id}">✕</button></li>`;
  }
  function evalTable(c, upcomingOnly) {
    const t = today();
    let list = state.evaluations.filter((e) => e.child === c).sort((a, b) => a.date.localeCompare(b.date));
    if (upcomingOnly) list = list.filter((e) => (e.dateFin || e.date) >= t).slice(0, 4);
    if (!list.length) return '<p class="empty">Aucun devoir ni composition à venir.</p>';
    return `<div class="table-wrap"><table><tr><th>Date</th><th>Type</th><th>Matière</th><th>Rappel</th>${upcomingOnly ? '' : '<th></th>'}</tr>
      ${list.map((e) => {
        const last = e.dateFin || e.date;
        const cls = last < t ? 'past' : (e.date <= L.addDays(t, 3) ? 'soon' : '');
        const graded = state.grades.some((g) => g.child === c && g.matiere === e.matiere && g.date >= e.date && g.date <= L.addDays(last, 30));
        return `<tr class="${cls}"><td>${L.frDate(e.date)}${e.dateFin && e.dateFin !== e.date ? '<br>→ ' + L.frDate(e.dateFin) : ''}${e.heure ? '<br>' + esc(e.heure + (e.heureFin ? '–' + e.heureFin : '')) : ''}</td>
        <td>${e.type === 'composition' ? 'Composition' : 'Devoir'}</td><td>${esc(e.matiere)}${e.texte ? `<br><span class="muted">${esc(e.texte)}</span>` : ''}</td>
        <td>${last < t ? (graded ? '<span class="chip ok">noté</span>' : '<span class="chip">passé</span>') : `${L.frDate(L.addDays(e.date, -1)).slice(0, 10)} ${esc(state.settings.heureVeille)}`}</td>
        ${upcomingOnly ? '' : `<td><button class="btn small ghost" data-act="cal-eval" data-id="${e.id}">📅</button> <button class="btn small ghost" data-act="del" data-coll="evaluations" data-id="${e.id}">✕</button></td>`}</tr>`;
      }).join('')}</table></div>`;
  }

  // ---------- import photo / OCR / IA ----------
  let pending = null; // { items, canvas, text, child, rubrique }
  function viewImport() {
    const c = route.child || '';
    const r = route.rubrique || '';
    const RUB = [['', 'Auto'], ['emploi_du_temps', 'Emploi du temps'], ['devoir_maison', 'Devoirs maison'], ['evaluation', 'Devoirs / compo'], ['note', 'Notes'], ['cours_particulier', 'Cours part.'], ['paiement', 'Paiement'], ['vacances', 'Vacances']];
    return `
      <div class="card">
        <label>Enfant</label>
        <div class="seg" data-seg="child">${[['', 'Les deux / auto'], ['yacine', 'Yacine'], ['kawther', 'Kawther']].map(([k, l]) => `<button type="button" data-val="${k}" class="${c === k ? 'on' : ''}">${l}</button>`).join('')}</div>
        <label>Rubrique</label>
        <select id="imp-rub">${RUB.map(([k, l]) => `<option value="${k}" ${r === k ? 'selected' : ''}>${l}</option>`).join('')}</select>
        <label>Photo (appareil photo ou galerie)</label>
        <input type="file" id="imp-file" accept="image/*">
        <label>…ou texte / message à analyser (ex. « Yacine : compo de maths le 12/01 »)</label>
        <textarea id="imp-text" placeholder="Collez ici un texte, ou un bloc KMF fourni par Claude"></textarea>
        <div class="row" style="margin-top:10px"><button class="btn grow" data-act="analyse">🔍 Analyser</button></div>
        <p class="muted">OCR local hors ligne (français + arabe), puis IA : ${S.AI.available(state) ? `Claude en ligne (${esc(state.settings.model)})` : 'analyse locale (ajoutez une clé Claude dans Paramètres pour l\'IA en ligne)'}.</p>
        <div class="progress" id="imp-prog" hidden><div></div></div>
        <p id="imp-status" class="muted"></p>
      </div>
      <div id="imp-result"></div>`;
  }
  function renderPending() {
    const box = $('#imp-result');
    if (!box || !pending) return;
    const LBL = { emploi_du_temps: 'Emploi du temps', devoir_maison: 'Devoir maison', evaluation: 'Devoir / composition', note: 'Note', cours_particulier: 'Cours particulier', paiement: 'Paiement', vacances: 'Vacances' };
    box.innerHTML = `<div class="card"><h3>Éléments trouvés (${pending.items.length})</h3>
      ${pending.resume ? `<p>${esc(pending.resume)}</p>` : ''}
      ${pending.items.length ? `<ul class="list">${pending.items.map((it, i) => `<li><input type="checkbox" class="check" data-pick="${i}" checked>
        <span class="grow"><b>${LBL[it.rubrique] || it.rubrique}</b> ${childChip(L.detectEnfant(it.enfant || '') || '')}<br>
        ${esc([it.jour, it.date && L.frDate(it.date), it.date_fin && '→ ' + L.frDate(it.date_fin), it.heure, it.heure_fin && '→ ' + it.heure_fin, it.matiere, it.note && `${it.note}/${it.sur || 20}`, it.montant && it.montant + ' DA'].filter(Boolean).join(' · '))}
        <br><span class="muted">${esc(it.texte || '')}</span></span></li>`).join('')}</ul>
        <button class="btn block" data-act="integrate">✅ Intégrer dans les rubriques</button>` : '<p class="empty">Rien de reconnu automatiquement. Vérifiez le texte ci-dessous, corrigez-le puis relancez l\'analyse.</p>'}
      ${pending.text ? `<h3>Texte OCR</h3><pre class="code" dir="auto">${esc(pending.text)}</pre>` : ''}</div>`;
  }
  async function runAnalyse() {
    const file = $('#imp-file').files[0];
    const typed = $('#imp-text').value.trim();
    const child = route.child || '';
    const rubrique = $('#imp-rub').value;
    const status = $('#imp-status');
    const prog = $('#imp-prog');
    if (!file && !typed) { toast('Choisissez une photo ou saisissez un texte.'); return; }
    // Bloc KMF collé depuis Claude : intégration directe
    const kmf = typed ? L.extractKmf(typed) : null;
    if (!file && kmf && kmf.length) {
      pending = { items: kmf, text: '', child, resume: 'Bloc KMF reçu de Claude.' };
      renderPending(); return;
    }
    let canvas = null; let ocrText = '';
    try {
      if (file) {
        canvas = await S.fileToImage(file, 1800);
        status.textContent = 'Lecture OCR locale de la photo…'; prog.hidden = false;
        try {
          ocrText = await S.OCR.recognize(canvas, (p) => { prog.firstElementChild.style.width = `${Math.round(p * 100)}%`; });
        } catch (e) { ocrText = ''; status.textContent = 'OCR local indisponible : ' + e.message; }
        prog.hidden = true;
      }
      const text = [typed, ocrText].filter(Boolean).join('\n');
      let result = null;
      if (S.AI.available(state)) {
        status.textContent = 'Analyse par Claude…';
        try { result = await S.AI.analyse(state, { canvas, text, enfant: child, rubrique }); } catch (e) { status.textContent = S.AI.describeError(e); }
      }
      if (!result) result = { resume: 'Analyse locale (hors ligne).', elements: L.localAnalyse(text, { enfant: child, rubrique, today: today() }) };
      const items = result.elements.map((it) => Object.assign({}, it, { enfant: it.enfant || child }));
      pending = { items, text: ocrText, canvas, child, rubrique, resume: result.resume };
      if (!status.textContent.startsWith('Erreur') && !status.textContent.startsWith('Clé')) status.textContent = '';
      renderPending();
    } catch (e) {
      prog.hidden = true; status.textContent = 'Erreur : ' + e.message;
    }
  }
  function integrate() {
    if (!pending) return;
    const picks = [...document.querySelectorAll('[data-pick]')].filter((x) => x.checked).map((x) => pending.items[+x.dataset.pick]);
    let n = 0;
    for (const it of picks) n += L.applyItem(state, it, pending.canvas ? 'Photo' : 'Texte');
    if (pending.canvas) {
      const thumb = document.createElement('canvas');
      const s = 360 / Math.max(pending.canvas.width, pending.canvas.height);
      thumb.width = Math.round(pending.canvas.width * s); thumb.height = Math.round(pending.canvas.height * s);
      thumb.getContext('2d').drawImage(pending.canvas, 0, 0, thumb.width, thumb.height);
      const owners = pending.child ? [pending.child] : [...new Set(picks.map((p) => L.detectEnfant(p.enfant || '')).filter(Boolean))];
      (owners.length ? owners : ['yacine', 'kawther']).forEach((c) => state.photos.push({ id: L.uid(), child: c, date: today(), rubrique: pending.rubrique || 'auto', thumb: thumb.toDataURL('image/jpeg', 0.7), texte: pending.text.slice(0, 4000) }));
    }
    save();
    toast(`${n} élément(s) intégré(s).`);
    const c = pending.child;
    pending = null;
    if (c) go({ view: 'child', child: c, tab: 'jour' }); else go({ view: 'home' });
  }

  // ---------- Google Agenda ----------
  function viewAgenda() {
    const list = (state.calendar || []).filter((e) => e.date >= L.addDays(today(), -1)).slice(0, 60);
    const LBL = { cours: '📚 Cours', vacances: '🌴 Vacances', evaluation: '📝 Examen', paiement: '💰 Paiement', autre: '📅' };
    return `<div class="card"><p>Les événements de Google Agenda (cours particuliers de maths, d'arabe, de physique, paiements, examens, vacances) sont lus via l'<b>adresse secrète iCal</b> de vos agendas et classés automatiquement dans les rubriques.</p>
      <button class="btn block" data-act="sync">⟳ Synchroniser maintenant</button>
      <p class="muted">Dernière synchro : ${state.calendarSync ? new Date(state.calendarSync).toLocaleString('fr-FR') : 'jamais'} · ${state.settings.icsUrls.length} agenda(s) configuré(s).</p>
      <button class="btn ghost block" data-go="settings">Configurer les agendas</button></div>
      <div class="card"><h3>Prochains événements liés aux enfants</h3>${list.length ? `<ul class="list">${list.map((e) => `<li><span class="time">${esc(e.heure || '')}</span><span class="grow">${esc(e.titre)} ${childChip(e.cls.enfant)}<br><span class="muted">${L.frDate(e.date)}${e.dateFin && e.dateFin !== e.date ? ' → ' + L.frDate(e.dateFin) : ''} · ${LBL[e.cls.rubrique] || ''}</span></span></li>`).join('')}</ul>` : '<p class="empty">Aucun événement synchronisé.</p>'}</div>`;
  }
  async function doSync(silent) {
    if (!state.settings.icsUrls.length) { if (!silent) { toast('Ajoutez d\'abord l\'adresse iCal dans Paramètres.'); go({ view: 'settings' }); } return; }
    if (!silent) toast('Synchronisation Google Agenda…');
    try {
      const r = await S.Calendar.sync(state);
      save();
      if (!silent) toast(r.ok ? `${r.total} événement(s) · ${r.kmf} élément(s) reçus de Claude` : `Erreur : ${r.errors.join(' / ')}`, 4000);
      else if (r.kmf) toast(`${r.kmf} nouvel(s) élément(s) reçu(s) de Claude`);
      render();
    } catch (e) { if (!silent) toast('Erreur de synchro : ' + e.message, 4000); }
  }

  // ---------- lien Claude ----------
  function viewClaude() {
    const ex = 'KMF:[{"rubrique":"evaluation","enfant":"yacine","type":"composition","matiere":"Mathématiques","date":"2027-01-12"}]';
    return `<div class="card"><h3>Envoyer une image ou une info depuis Claude</h3>
      <p>Depuis l'application Claude de votre téléphone, envoyez une photo (emploi du temps, cahier de textes, convocation, bulletin…) ou un message en commençant par <b>« Kids My Fame : »</b>. Claude l'analyse et :</p>
      <ol><li><b>en ligne, automatiquement</b> : il crée un événement dans votre Google Agenda contenant un bloc <code>KMF:</code>. Cette application le récupère à chaque ouverture et toutes les 15 minutes, et l'intègre dans la bonne rubrique ;</li>
      <li><b>par copier-coller</b> : il vous répond par un bloc <code>KMF:</code> que vous collez ci-dessous.</li></ol>
      <label>Coller un bloc KMF reçu de Claude</label><textarea id="kmf-text" placeholder='${esc(ex)}'></textarea>
      <button class="btn block" data-act="kmf-paste" style="margin-top:8px">Intégrer</button></div>
      <div class="card"><h3>Format KMF</h3><pre class="code">${esc(ex)}</pre>
      <p class="muted">rubrique : emploi_du_temps · devoir_maison · evaluation · note · cours_particulier · paiement · vacances. Champs : enfant (yacine/kawther), matiere, date, date_fin, jour, heure, heure_fin, type (devoir/composition), note, sur, montant, texte.</p></div>`;
  }

  // ---------- paramètres ----------
  function viewSettings() {
    const s = state.settings;
    return `<div class="card"><h3>Google Agenda</h3>
      <p class="muted">Sur un ordinateur : Google Agenda → Paramètres → votre agenda → « Intégrer l'agenda » → copiez l'<b>Adresse secrète au format iCal</b>. Une adresse par ligne (agenda principal, Famille…). Le calendrier public des jours fériés d'Algérie peut aussi être ajouté.</p>
      <textarea id="set-ics" placeholder="https://calendar.google.com/calendar/ical/…/basic.ics">${esc(s.icsUrls.join('\n'))}</textarea>
      <button class="btn small ghost" data-act="add-dz" style="margin-top:6px">+ Jours fériés d'Algérie</button></div>
      <div class="card"><h3>IA en ligne (Claude)</h3>
      <label>Clé API Claude (console.anthropic.com → API Keys) — reste sur ce téléphone</label><input id="set-key" type="password" value="${esc(s.apiKey)}" placeholder="sk-ant-…" autocomplete="off">
      <label>Modèle</label><input id="set-model" value="${esc(s.model)}">
      <label><input type="checkbox" id="set-ia" ${s.iaEnLigne ? 'checked' : ''} style="width:auto;min-height:0"> Utiliser l'IA en ligne quand Internet est disponible (sinon OCR + analyse locale)</label></div>
      <div class="card"><h3>Rappels</h3>
      <label>Déposer à l'école : minutes avant l'entrée</label><input id="set-depot" type="number" min="0" value="${s.rappelDepotMin}">
      <label>Retour maison : minutes avant la sortie</label><input id="set-retour" type="number" min="0" value="${s.rappelRetourMin}">
      <label>Cours particuliers : minutes avant</label><input id="set-cours" type="number" min="0" value="${s.rappelCoursMin}">
      <label>Veille d'un devoir / d'une composition (après-midi)</label><input id="set-veille" type="time" value="${s.heureVeille}">
      <label>Devoirs à la maison (soir de la veille)</label><input id="set-devoirs" type="time" value="${s.heureDevoirs}"></div>
      <div class="card"><h3>Enfants</h3>
      <label>Niveau de Yacine</label><input id="set-ny" value="${esc(state.children.yacine.niveau)}">
      <label>Niveau de Kawther</label><input id="set-nk" value="${esc(state.children.kawther.niveau)}"></div>
      <button class="btn block" data-act="save-settings">Enregistrer</button>
      <div class="card"><h3>Sauvegarde</h3><div class="row wrap"><button class="btn small ghost" data-act="export">Exporter (copier)</button><button class="btn small ghost" data-act="import-json">Restaurer</button><button class="btn small ghost" data-act="test-notif">Tester un rappel</button></div>
      <p class="muted" id="notif-info"></p></div>`;
  }

  // ---------- formulaires ----------
  function modal(title, fields, onOk) {
    const f = $('#modal-form');
    f.innerHTML = `<h3>${esc(title)}</h3>${fields.map((x) => {
      const v = x.value == null ? '' : x.value;
      if (x.type === 'select') return `<label>${esc(x.label)}</label><select name="${x.name}">${x.options.map(([k, l]) => `<option value="${esc(k)}" ${String(k) === String(v) ? 'selected' : ''}>${esc(l)}</option>`).join('')}</select>`;
      if (x.type === 'textarea') return `<label>${esc(x.label)}</label><textarea name="${x.name}" dir="auto">${esc(v)}</textarea>`;
      return `<label>${esc(x.label)}</label><input name="${x.name}" type="${x.type || 'text'}" value="${esc(v)}" ${x.list ? `list="dl-${x.name}"` : ''} dir="auto">${x.list ? `<datalist id="dl-${x.name}">${x.list.map((o) => `<option value="${esc(o)}">`).join('')}</datalist>` : ''}`;
    }).join('')}<div class="modal-actions"><button class="btn ghost" value="cancel" formnovalidate>Annuler</button><button class="btn" value="ok">OK</button></div>`;
    const dlg = $('#modal');
    dlg.onclose = () => {
      if (dlg.returnValue !== 'ok') return;
      const data = {};
      fields.forEach((x) => { data[x.name] = f.elements[x.name].value.trim(); });
      onOk(data); save(); render();
    };
    dlg.returnValue = '';
    dlg.showModal();
  }
  const MAT = L.MATIERES.map((m) => m.nom);
  const JOUR_OPTS = L.JOURS.map((j, i) => [i, j]);

  const ACTIONS = {
    'edit-day'(d) {
      const c = route.child; const j = +d.day;
      const tt = state.timetable[c][j] || { cours: [] };
      modal(`${L.JOURS[j]} — horaires`, [
        { name: 'entree', label: 'Entrée (vide = pas d\'école)', type: 'time', value: tt.entree },
        { name: 'pause', label: 'Sortie de midi (optionnel)', type: 'time', value: tt.pause },
        { name: 'reprise', label: 'Reprise après-midi (optionnel)', type: 'time', value: tt.reprise },
        { name: 'sortie', label: 'Sortie finale', type: 'time', value: tt.sortie },
      ], (v) => { state.timetable[c][j] = Object.assign(tt, v, { aConfirmer: false }); });
    },
    'add-seance'(d) {
      const c = route.child; const j = +d.day;
      modal(`${L.JOURS[j]} — nouvelle séance`, [
        { name: 'matiere', label: 'Matière', list: MAT }, { name: 'debut', label: 'Début', type: 'time' }, { name: 'fin', label: 'Fin', type: 'time' },
      ], (v) => { L.applyItem(state, { rubrique: 'emploi_du_temps', enfant: c, jour: j, matiere: v.matiere, heure: v.debut, heure_fin: v.fin }, 'Saisie'); });
    },
    'clear-seances'(d) { const tt = state.timetable[route.child][+d.day]; tt.cours = []; save(); render(); },
    'add-hw'(d) {
      const c = route.child;
      modal('Devoir à la maison', [
        { name: 'matiere', label: 'Matière', list: MAT, value: d.matiere || '' },
        { name: 'texte', label: 'À faire (exercices, leçon à apprendre…)', type: 'textarea' },
        { name: 'date', label: 'Pour le', type: 'date', value: L.addDays(today(), 1) },
      ], (v) => { if (v.texte || v.matiere) L.applyItem(state, Object.assign({ rubrique: 'devoir_maison', enfant: c }, v), 'Saisie'); });
    },
    'toggle-hw'(d, el) { const h = state.homework.find((x) => x.id === d.id); if (h) { h.done = el.checked; save(); render(); } },
    'add-eval'() {
      const c = route.child;
      modal('Devoir surveillé / composition', [
        { name: 'type', label: 'Type', type: 'select', options: [['devoir', 'Devoir surveillé'], ['composition', 'Composition']] },
        { name: 'matiere', label: 'Matière', list: MAT }, { name: 'date', label: 'Date', type: 'date' },
        { name: 'date_fin', label: 'Date de fin (période, optionnel)', type: 'date' }, { name: 'heure', label: 'Heure (optionnel)', type: 'time' },
        { name: 'texte', label: 'Chapitres à réviser', type: 'textarea' },
      ], (v) => { if (v.date) L.applyItem(state, Object.assign({ rubrique: 'evaluation', enfant: c }, v), 'Saisie'); });
    },
    'add-grade'() {
      const c = route.child;
      modal('Note obtenue', [
        { name: 'type', label: 'Type', type: 'select', options: [['devoir', 'Devoir'], ['composition', 'Composition']] },
        { name: 'matiere', label: 'Matière', list: MAT }, { name: 'note', label: 'Note', type: 'number' }, { name: 'sur', label: 'Sur', type: 'number', value: 20 },
        { name: 'date', label: 'Date', type: 'date', value: today() }, { name: 'texte', label: 'Remarque' },
      ], (v) => { if (v.note) L.applyItem(state, Object.assign({ rubrique: 'note', enfant: c }, v), 'Saisie'); });
    },
    'add-lesson'() {
      const c = route.child;
      modal('Cours particulier hebdomadaire', [
        { name: 'matiere', label: 'Matière', list: ['Mathématiques', 'Arabe', 'Physique', ...MAT] }, { name: 'jour', label: 'Jour', type: 'select', options: JOUR_OPTS, value: 6 },
        { name: 'heure', label: 'Début', type: 'time' }, { name: 'heure_fin', label: 'Fin', type: 'time' }, { name: 'lieu', label: 'Lieu / professeur' },
      ], (v) => { if (v.heure) L.applyItem(state, Object.assign({ rubrique: 'cours_particulier', enfant: c }, v), 'Saisie'); });
    },
    'cal-lesson'(d) {
      const l = state.lessons.find((x) => x.id === d.id); if (!l) return;
      let date = today(); while (L.dow(date) !== l.jour) date = L.addDays(date, 1);
      S.openExternal(S.Calendar.addUrl({ titre: `📚 Cours de ${l.matiere} — ${L.ENFANTS[l.child].nom}`, date, heure: l.heure, heureFin: l.heureFin, details: 'Ajouté depuis Kids My Fame. Choisissez « Toutes les semaines » dans Google Agenda.' }));
    },
    'cal-eval'(d) {
      const e = state.evaluations.find((x) => x.id === d.id); if (!e) return;
      S.openExternal(S.Calendar.addUrl({ titre: `📝 ${e.type === 'composition' ? 'Composition' : 'Devoir'} ${e.matiere} — ${L.ENFANTS[e.child].nom}`, date: e.date, heure: e.heure, heureFin: e.heureFin, details: e.texte }));
    },
    'add-pay'() { payForm(null); },
    'edit-pay'(d) { payForm(state.payments.find((x) => x.id === d.id)); },
    'toggle-pay'(d, el) {
      const p = state.payments.find((x) => x.id === d.id); if (!p) return;
      p.payes = p.payes || {}; p.payes[today().slice(0, 7)] = el.checked; save(); render();
    },
    'add-hol'() {
      modal('Congé / vacances', [{ name: 'titre', label: 'Intitulé' }, { name: 'debut', label: 'Du', type: 'date' }, { name: 'fin', label: 'Au', type: 'date' }],
        (v) => { if (v.debut) state.holidays.push({ id: L.uid(), titre: v.titre || 'Congé', debut: v.debut, fin: v.fin || v.debut, source: 'Saisie' }); });
    },
    del(d) {
      if (!confirm('Supprimer cet élément ?')) return;
      state[d.coll] = state[d.coll].filter((x) => x.id !== d.id); save(); render();
    },
    photo(d) {
      const p = state.photos.find((x) => x.id === d.id); if (!p) return;
      const f = $('#modal-form');
      f.innerHTML = `<img src="${p.thumb}" style="width:100%;border-radius:10px"><p class="muted">${L.frDate(p.date)} · ${esc(p.rubrique)}</p>${p.texte ? `<pre class="code" dir="auto">${esc(p.texte)}</pre>` : ''}<div class="modal-actions"><button class="btn danger" value="del">Supprimer</button><button class="btn" value="ok">Fermer</button></div>`;
      const dlg = $('#modal');
      dlg.onclose = () => { if (dlg.returnValue === 'del') { state.photos = state.photos.filter((x) => x.id !== p.id); save(false); render(); } };
      dlg.showModal();
    },
    analyse() { runAnalyse(); },
    integrate() { integrate(); },
    sync() { doSync(false); },
    'kmf-paste'() {
      const items = L.extractKmf($('#kmf-text').value);
      if (!items || !items.length) { toast('Bloc KMF non reconnu.'); return; }
      let n = 0; items.forEach((it) => { n += L.applyItem(state, it, 'Claude (copier-coller)'); });
      save(); toast(`${n} élément(s) intégré(s).`); go({ view: 'home' });
    },
    'add-dz'() {
      const ta = $('#set-ics');
      const dz = 'https://calendar.google.com/calendar/ical/fr.dz%23holiday%40group.v.calendar.google.com/public/basic.ics';
      if (!ta.value.includes('fr.dz')) ta.value = (ta.value.trim() + '\n' + dz).trim();
    },
    'save-settings'() {
      const s = state.settings;
      s.icsUrls = $('#set-ics').value.split(/\s+/).map((x) => x.trim()).filter((x) => /^(https?|webcal):\/\//i.test(x));
      s.apiKey = $('#set-key').value.trim();
      s.model = $('#set-model').value.trim() || 'claude-opus-5-5';
      s.iaEnLigne = $('#set-ia').checked;
      s.rappelDepotMin = +$('#set-depot').value || 0; s.rappelRetourMin = +$('#set-retour').value || 0; s.rappelCoursMin = +$('#set-cours').value || 0;
      s.heureVeille = $('#set-veille').value || '16:00'; s.heureDevoirs = $('#set-devoirs').value || '18:00';
      state.children.yacine.niveau = $('#set-ny').value.trim(); state.children.kawther.niveau = $('#set-nk').value.trim();
      save(); toast('Paramètres enregistrés.'); doSync(true);
    },
    async export() {
      const json = JSON.stringify(Object.assign({}, state, { settings: Object.assign({}, state.settings, { apiKey: '' }) }));
      try { await navigator.clipboard.writeText(json); toast('Sauvegarde copiée (sans la clé API).'); } catch (_) { prompt('Copiez la sauvegarde :', json); }
    },
    'import-json'() {
      const raw = prompt('Collez la sauvegarde JSON :');
      if (!raw) return;
      try { const v = JSON.parse(raw); v.settings = Object.assign({}, state.settings, v.settings, { apiKey: state.settings.apiKey }); state = v; save(); toast('Sauvegarde restaurée.'); go({ view: 'home' }); } catch (_) { toast('JSON invalide.'); }
    },
    async 'test-notif'() {
      const ok = await S.Notify.ensurePermission();
      const r = await S.Notify.reschedule(state);
      const next = r.reminders[0];
      $('#notif-info').textContent = `${ok ? 'Notifications autorisées' : 'Notifications non autorisées'} · ${r.count} rappel(s) programmé(s) sur 21 jours. Prochain : ${next ? next.at.toLocaleString('fr-FR') + ' — ' + next.title : 'aucun'}${r.error ? ' · ' + r.error : ''}`;
    },
  };
  function payForm(p) {
    const c = route.child;
    modal(p ? 'Modifier le paiement' : 'Paiement de cours', [
      { name: 'matiere', label: 'Cours', list: ['Mathématiques', 'Arabe', 'Physique'], value: p ? p.matiere : '' },
      { name: 'montant', label: 'Montant (DA)', type: 'number', value: p ? p.montant : '' },
      { name: 'jourMois', label: 'Jour du mois', type: 'number', value: p ? p.jourMois : 1 },
    ], (v) => {
      if (p) Object.assign(p, { matiere: v.matiere, montant: v.montant, jourMois: Math.max(1, Math.min(31, +v.jourMois || 1)) });
      else state.payments.push({ id: L.uid(), child: c, matiere: v.matiere, montant: v.montant, jourMois: Math.max(1, Math.min(31, +v.jourMois || 1)), mensuel: true, payes: {}, source: 'Saisie' });
    });
  }

  // ---------- événements ----------
  document.addEventListener('click', (e) => {
    const t = e.target.closest('[data-go],[data-tab],[data-act],.seg button');
    if (!t) return;
    if (t.matches('.seg button')) {
      t.parentElement.querySelectorAll('button').forEach((b) => b.classList.toggle('on', b === t));
      if (t.parentElement.dataset.seg === 'child') route.child = t.dataset.val || undefined;
      return;
    }
    if (t.dataset.tab) { go({ view: 'child', child: route.child, tab: t.dataset.tab }); return; }
    if (t.dataset.go) {
      if (t.dataset.go === 'child') go({ view: 'child', child: t.dataset.child, tab: 'jour' });
      else go({ view: t.dataset.go, child: t.dataset.child, rubrique: t.dataset.rubrique, back: route });
      return;
    }
    const a = ACTIONS[t.dataset.act];
    if (a && t.type !== 'checkbox') { e.preventDefault(); a(t.dataset, t); }
  });
  document.addEventListener('change', (e) => {
    const t = e.target;
    if (t.matches('input[type=checkbox][data-act]')) { const a = ACTIONS[t.dataset.act]; if (a) a(t.dataset, t); }
  });
  $('#back').addEventListener('click', () => {
    if (route.view === 'child' || !route.back) go({ view: 'home' }); else go(route.back);
  });
  $('#sync').addEventListener('click', () => doSync(false));
  document.addEventListener('backbutton', (e) => { if (route.view !== 'home') { e.preventDefault(); $('#back').click(); } });

  // Retour Android (Capacitor App plugin absent : on gère l'historique du WebView)
  history.pushState(null, '', location.href);
  window.addEventListener('popstate', () => {
    if (route.view !== 'home') { $('#back').click(); history.pushState(null, '', location.href); }
  });

  // Ouverture depuis une notification : aller au chapitre de l'enfant
  const LN = window.Capacitor && window.Capacitor.Plugins && window.Capacitor.Plugins.LocalNotifications;
  if (LN && LN.addListener) {
    LN.addListener('localNotificationActionPerformed', (ev) => {
      const c = ev.notification && ev.notification.extra && ev.notification.extra.child;
      if (c) go({ view: 'child', child: c, tab: 'jour' });
    });
  }

  render();
  S.Notify.ensurePermission().then(() => S.Notify.reschedule(state));
  doSync(true);
  setInterval(() => doSync(true), 15 * 60 * 1000);
  document.addEventListener('visibilitychange', () => { if (!document.hidden) doSync(true); });
})();
