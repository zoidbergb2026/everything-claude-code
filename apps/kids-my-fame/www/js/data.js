/* Données initiales 2026-2027, reprises de Google Agenda (agenda principal + jours fériés Algérie)
 * le 04/12/2026. Tout est modifiable dans l'application ; l'emploi du temps est marqué
 * « à confirmer » tant qu'il n'a pas été importé depuis la photo du tableau (OCR). */
(function (root) {
  'use strict';

  function jourEcole(entree, pause, reprise, sortie) {
    return { entree, pause, reprise, sortie, cours: [], aConfirmer: true };
  }

  const c = (debut, fin, matiere) => ({ debut, fin, matiere });

  // Compositions du 1er trimestre, d'après les deux tableaux photographiés le 04/12/2026.
  // Le tableau manuscrit avec horaires (physique, sciences naturelles : niveau CEM) est celui de Yacine ;
  // le premier tableau (matières du primaire, تربية تشكيلية) est attribué à Kawther.
  const COMPOS_T1 = {
    yacine: [
      ['2026-12-06', 'Arabe', '08:00', '10:00'], ['2026-12-06', 'Histoire-Géographie', '10:00', '12:00'],
      ['2026-12-07', 'Anglais', '08:00', '09:30'], ['2026-12-07', 'Sciences naturelles', '09:45', '10:15'],
      ['2026-12-08', 'Mathématiques', '08:00', '10:00'],
      ['2026-12-09', 'Physique', '08:00', '09:30'], ['2026-12-09', 'Éducation civique', '09:45', '10:45'],
      ['2026-12-10', 'Français', '', ''], ['2026-12-10', 'Éducation islamique', '', ''],
    ],
    kawther: [
      ['2026-12-06', 'Éducation islamique'], ['2026-12-06', 'Anglais'],
      ['2026-12-07', 'Arabe'], ['2026-12-07', 'Éducation civique'],
      ['2026-12-08', 'Mathématiques'], ['2026-12-09', 'Histoire-Géographie'],
      ['2026-12-10', 'Éducation artistique'],
    ],
  };

  function compositionsT1() {
    return Object.entries(COMPOS_T1).flatMap(([child, rows]) => rows.map(([date, matiere, heure, heureFin], i) => ({
      id: `c${child[0]}1-${i}`, child, type: 'composition', matiere, date, dateFin: '', heure: heure || '', heureFin: heureFin || '',
      texte: heure || child === 'kawther' ? '1er trimestre' : '1er trimestre (horaire non indiqué)',
      source: 'Photo',
    })));
  }

  // Révisions des données : appliquées une seule fois aux données déjà enregistrées sur le téléphone.
  const DATA_REV = 1;
  function migrate(state) {
    const rev = state.dataRev || 0;
    if (rev < 1) {
      // v2.4 : remplace les compositions détaillées du 1er trimestre (06–10/12/2026) par les deux tableaux.
      const detail = (e) => e.date >= '2026-12-06' && e.date <= '2026-12-10' && !e.dateFin && e.type === 'composition'
        && !/^Toutes mati/.test(e.matiere) && (e.source === 'Photo' || /Google Agenda/.test(e.source || ''));
      state.evaluations = (state.evaluations || []).filter((e) => !detail(e)).concat(compositionsT1());
    }
    state.dataRev = DATA_REV;
    return state;
  }

  function defaults() {
    return {
      version: 2,
      dataRev: DATA_REV,
      children: {
        yacine: { nom: 'Yacine', niveau: '1re année moyenne (CEM)', ecole: '' },
        kawther: { nom: 'Kawther', niveau: '3e année primaire', ecole: '' },
      },
      // 0 = dimanche … 4 = jeudi. Mardi après-midi libre (horaires usuels, à confirmer par OCR).
      timetable: {
        // Yacine : tableau « جدول حصصي الأسبوعي » fourni le 04/12/2026
        yacine: {
          0: { entree: '08:00', sortie: '15:30', pause: '12:00', reprise: '13:30', aConfirmer: false, cours: [c('08:00', '09:00', 'Technologie'), c('09:00', '10:00', 'Arabe ou Mathématiques'), c('10:00', '11:00', 'Éducation islamique'), c('11:00', '12:00', 'Mathématiques'), c('13:30', '14:30', 'Arabe'), c('14:30', '15:30', 'Anglais')] },
          1: { entree: '08:00', sortie: '15:30', pause: '12:00', reprise: '13:30', aConfirmer: false, cours: [c('08:00', '09:00', 'Anglais'), c('09:00', '10:00', 'Sciences sociales'), c('10:00', '11:00', 'Mathématiques'), c('11:00', '12:00', 'Français'), c('13:30', '14:30', 'Éducation physique'), c('14:30', '15:30', 'Éducation physique')] },
          2: { entree: '08:00', sortie: '12:00', aConfirmer: false, cours: [c('08:00', '09:00', 'Sciences'), c('09:00', '10:00', 'Technologie'), c('10:00', '11:00', 'Mathématiques'), c('11:00', '12:00', 'Arabe')] },
          3: { entree: '08:00', sortie: '15:30', pause: '12:00', reprise: '13:30', aConfirmer: false, cours: [c('08:00', '09:00', 'Arabe'), c('09:00', '10:00', 'Arabe'), c('10:00', '11:00', 'Français'), c('11:00', '12:00', 'Mathématiques'), c('13:30', '14:30', 'Anglais'), c('14:30', '15:30', 'Sciences sociales')] },
          4: { entree: '08:00', sortie: '15:30', pause: '11:00', reprise: '13:30', aConfirmer: false, cours: [c('08:00', '09:00', 'Français ou Anglais'), c('09:00', '10:00', 'Français'), c('10:00', '11:00', 'Sciences sociales'), c('13:30', '14:30', 'Sciences naturelles'), c('14:30', '15:30', 'Arabe')] },
        },
        // Kawther : tableau fourni le 04/12/2026 (matières par demi-journée, horaires à confirmer)
        kawther: {
          0: { entree: '08:00', pause: '11:30', reprise: '13:00', sortie: '15:00', aConfirmer: true, cours: [c('08:00', '11:30', 'Éducation islamique'), c('08:00', '11:30', 'Mathématiques'), c('08:00', '11:30', 'Lecture'), c('13:00', '15:00', 'Anglais'), c('13:00', '15:00', 'Français')] },
          1: { entree: '08:00', pause: '11:30', reprise: '13:00', sortie: '15:00', aConfirmer: true, cours: [c('08:00', '11:30', 'Sport'), c('08:00', '11:30', 'Français'), c('08:00', '11:30', "Compréhension de l'oral"), c('08:00', '11:30', 'Éducation physique'), c('13:00', '15:00', 'Expression orale'), c('13:00', '15:00', 'Éducation scientifique'), c('13:00', '15:00', 'Histoire'), c('13:00', '15:00', 'Éducation artistique')] },
          2: { entree: '08:00', sortie: '11:30', aConfirmer: true, cours: [c('08:00', '11:30', 'Français'), c('08:00', '11:30', 'Éducation islamique'), c('08:00', '11:30', 'Lecture'), c('08:00', '11:30', 'Règles scientifiques')] },
          3: { entree: '08:00', pause: '11:30', reprise: '13:00', sortie: '15:00', aConfirmer: true, cours: [c('08:00', '11:30', 'Mathématiques'), c('08:00', '11:30', 'Éducation islamique'), c('08:00', '11:30', 'Anglais'), c('13:00', '15:00', 'Lecture'), c('13:00', '15:00', 'Conjugaison (صرف)'), c('13:00', '15:00', 'Dictée'), c('13:00', '15:00', 'Géographie'), c('13:00', '15:00', 'Éducation artistique')] },
          4: { entree: '08:00', pause: '11:30', reprise: '13:00', sortie: '15:00', aConfirmer: true, cours: [c('08:00', '11:30', 'Éducation islamique'), c('08:00', '11:30', 'Mathématiques'), c('08:00', '11:30', 'Éducation civique'), c('08:00', '11:30', 'Récitation (محفوظات)'), c('13:00', '15:00', 'Production écrite')] },
        },
      },
      // Cours particuliers (Google Agenda : événements récurrents existants)
      lessons: [
        { id: 'l1', child: 'yacine', matiere: 'Arabe', jour: 6, heure: '10:00', heureFin: '11:00', lieu: '', source: 'Google Agenda' },
        { id: 'l2', child: 'yacine', matiere: 'Mathématiques', jour: 2, heure: '14:45', heureFin: '', lieu: '', source: 'Google Agenda' },
        { id: 'l3', child: 'yacine', matiere: 'Physique', jour: 6, heure: '16:45', heureFin: '', lieu: '', source: 'Google Agenda' },
        { id: 'l4', child: 'kawther', matiere: 'Mathématiques', jour: 4, heure: '15:30', heureFin: '16:30', lieu: '', source: 'Google Agenda' },
      ],
      // Paiements mensuels (Google Agenda)
      payments: [
        { id: 'p1', child: 'yacine', matiere: 'Arabe', montant: '', jourMois: 28, mensuel: true, payes: {}, source: 'Google Agenda' },
        { id: 'p2', child: 'yacine', matiere: 'Mathématiques + Physique', montant: '', jourMois: 15, mensuel: true, payes: {}, source: 'Google Agenda' },
        { id: 'p3', child: 'kawther', matiere: 'Arabe + Mathématiques', montant: '', jourMois: 1, mensuel: true, payes: {}, source: 'Google Agenda' },
      ],
      // Compositions trimestrielles (note n°03 du 05/10/2026 — Primaire et Moyen 1AM-3AM)
      evaluations: ['yacine', 'kawther'].flatMap((c) => [
        { id: `c1${c}`, child: c, type: 'composition', matiere: 'Toutes matières (1er trimestre)', date: '2026-12-06', dateFin: '2026-12-10', heure: '', texte: 'Examens du 1er trimestre', source: 'Google Agenda' },
        { id: `c2${c}`, child: c, type: 'composition', matiere: 'Toutes matières (2e trimestre)', date: '2027-03-02', dateFin: '2027-03-08', heure: '', texte: 'Jours : 2, 3, 4, 7 et 8 mars 2027', source: 'Google Agenda' },
        { id: `c3${c}`, child: c, type: 'composition', matiere: 'Toutes matières (3e trimestre)', date: '2027-05-23', dateFin: '2027-05-27', heure: '', texte: 'Examens du 3e trimestre', source: 'Google Agenda' },
      ]).concat(compositionsT1()),
      homework: [],
      grades: [],
      // Vacances scolaires (décision n°41 du 28/09/2026) + jours fériés Algérie
      holidays: [
        { id: 'v1', titre: '🍂 Vacances d\'automne', debut: '2026-10-28', fin: '2026-11-01', source: 'Google Agenda' },
        { id: 'v2', titre: '❄️ Vacances d\'hiver', debut: '2026-12-18', fin: '2027-01-02', source: 'Google Agenda' },
        { id: 'v3', titre: '🌸 Vacances de printemps', debut: '2027-03-19', fin: '2027-04-03', source: 'Google Agenda' },
        { id: 'f1', titre: 'Jour de l\'An', debut: '2027-01-01', fin: '2027-01-01', source: 'Jours fériés' },
        { id: 'f2', titre: 'Yennayer', debut: '2027-01-12', fin: '2027-01-12', source: 'Jours fériés' },
        { id: 'f3', titre: 'Aïd el-Fitr (provisoire)', debut: '2027-03-10', fin: '2027-03-12', source: 'Jours fériés' },
        { id: 'f4', titre: 'Fête du Travail', debut: '2027-05-01', fin: '2027-05-01', source: 'Jours fériés' },
        { id: 'f5', titre: 'Aïd al-Adha (provisoire)', debut: '2027-05-17', fin: '2027-05-18', source: 'Jours fériés' },
        { id: 'f6', titre: 'Awal Muharram (provisoire)', debut: '2027-06-06', fin: '2027-06-06', source: 'Jours fériés' },
        { id: 'f7', titre: 'Achoura (provisoire)', debut: '2027-06-15', fin: '2027-06-15', source: 'Jours fériés' },
        { id: 'f8', titre: 'Fête de l\'Indépendance', debut: '2027-07-05', fin: '2027-07-05', source: 'Jours fériés' },
      ],
      photos: [],
      calendar: [],
      calendarSync: null,
      importedKmf: [],
      settings: {
        icsUrls: [],
        apiKey: '',
        model: 'claude-opus-5-5',
        iaEnLigne: true,
        rappelDepotMin: 20,
        rappelRetourMin: 15,
        rappelCoursMin: 30,
        heureVeille: '16:00',
        heureDevoirs: '18:00',
      },
    };
  }

  root.KMFData = { defaults, migrate, DATA_REV };
})(window);
