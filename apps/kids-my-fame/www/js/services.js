/* Services plateforme : stockage, notifications, Google Agenda (ICS), OCR local, IA Claude. */
(function (root) {
  'use strict';
  const L = root.KMFLogic;
  const Cap = root.Capacitor;
  const isNative = !!(Cap && Cap.isNativePlatform && Cap.isNativePlatform());
  const plugin = (name) => (Cap && Cap.Plugins ? Cap.Plugins[name] : null);

  // ---------- stockage local ----------
  const KEY = 'kmf-state-v2';
  const Store = {
    load() {
      const base = root.KMFData.defaults();
      try {
        const raw = localStorage.getItem(KEY);
        if (!raw) return base;
        const saved = JSON.parse(raw);
        saved.settings = Object.assign({}, base.settings, saved.settings || {});
        for (const k of Object.keys(base)) if (saved[k] === undefined && k !== 'dataRev') saved[k] = base[k];
        const rev = saved.dataRev;
        root.KMFData.migrate(saved);
        if (rev !== saved.dataRev) Store.save(saved); // migration appliquée une seule fois
        return saved;
      } catch (_) { return base; }
    },
    save(state) {
      try { localStorage.setItem(KEY, JSON.stringify(state)); return true; } catch (e) { return false; }
    },
  };

  // ---------- notifications ----------
  const Notify = {
    async ensurePermission() {
      const LN = plugin('LocalNotifications');
      if (!LN) return false;
      try {
        let p = await LN.checkPermissions();
        if (p.display !== 'granted') p = await LN.requestPermissions();
        return p.display === 'granted';
      } catch (_) { return false; }
    },
    async reschedule(state) {
      const LN = plugin('LocalNotifications');
      const reminders = L.buildReminders(state, new Date(), 21);
      if (!LN) return { count: reminders.length, native: false, reminders };
      try {
        const pending = await LN.getPending();
        if (pending.notifications.length) await LN.cancel({ notifications: pending.notifications.map((n) => ({ id: n.id })) });
        try {
          await LN.createChannel({ id: 'kmf', name: 'Kids My Fame', description: 'Rappels école, devoirs, cours', importance: 5, visibility: 1, vibration: true });
        } catch (_) { /* canal déjà créé */ }
        const notifications = reminders.map((r) => ({
          id: r.id, title: r.title, body: r.body, channelId: 'kmf',
          schedule: { at: r.at, allowWhileIdle: true },
          extra: { child: r.child },
          smallIcon: 'ic_stat_kmf', iconColor: r.child === 'kawther' ? '#E91E63' : '#1565C0',
        }));
        for (let i = 0; i < notifications.length; i += 60) await LN.schedule({ notifications: notifications.slice(i, i + 60) });
        return { count: notifications.length, native: true, reminders };
      } catch (e) {
        return { count: 0, native: true, error: String(e && e.message || e), reminders };
      }
    },
  };

  // ---------- Google Agenda (adresse secrète iCal) ----------
  const Calendar = {
    async fetchIcs(url) {
      const u = url.trim().replace(/^webcal:/i, 'https:');
      const res = await fetch(u, { headers: { Accept: 'text/calendar' } });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      return res.text();
    },
    async sync(state) {
      const urls = (state.settings.icsUrls || []).filter(Boolean);
      if (!urls.length) return { ok: false, message: 'Aucune adresse iCal configurée (Paramètres).' };
      const today = L.ymd(new Date());
      const from = L.addDays(today, -60);
      const to = L.addDays(today, 240);
      let all = [];
      const errors = [];
      for (const u of urls) {
        try { all = all.concat(L.expandIcs(L.parseIcs(await this.fetchIcs(u)), from, to)); } catch (e) { errors.push(`${u.slice(0, 40)}… : ${e.message}`); }
      }
      const kept = [];
      let kmfCount = 0;
      state.importedKmf = state.importedKmf || [];
      for (const ev of all) {
        const cls = L.classifyEvent(ev);
        if (!cls) continue;
        if (cls.rubrique === 'kmf') {
          const key = `${ev.uid}|${ev.date}`;
          if (!state.importedKmf.includes(key)) {
            for (const it of cls.items) kmfCount += L.applyItem(state, Object.assign({ date: ev.date }, it), 'Claude via Google Agenda');
            state.importedKmf.push(key);
          }
          continue;
        }
        kept.push(Object.assign(ev, { cls }));
      }
      state.calendar = kept;
      state.calendarSync = new Date().toISOString();
      return { ok: !errors.length || all.length > 0, total: kept.length, kmf: kmfCount, errors };
    },
    // Ouvre Google Agenda pré-rempli (création d'un événement depuis l'application)
    addUrl({ titre, date, heure, heureFin, details }) {
      const compact = (d, h) => d.replace(/-/g, '') + (h ? 'T' + h.replace(':', '') + '00' : '');
      let dates;
      if (heure) dates = `${compact(date, heure)}/${compact(date, heureFin || L.minToHm(Math.min(L.hmToMin(heure) + 60, 1439)))}`;
      else dates = `${compact(date)}/${compact(L.addDays(date, 1))}`;
      const q = new URLSearchParams({ action: 'TEMPLATE', text: titre, dates, details: details || '', ctz: 'Africa/Algiers' });
      return `https://calendar.google.com/calendar/render?${q.toString()}`;
    },
  };

  // ---------- images ----------
  async function fileToImage(file, maxSide) {
    const url = URL.createObjectURL(file);
    try {
      const img = await new Promise((resolve, reject) => { const i = new Image(); i.onload = () => resolve(i); i.onerror = reject; i.src = url; });
      const scale = Math.min(1, maxSide / Math.max(img.width, img.height));
      const c = document.createElement('canvas');
      c.width = Math.round(img.width * scale); c.height = Math.round(img.height * scale);
      c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
      return c;
    } finally { URL.revokeObjectURL(url); }
  }

  // ---------- OCR local (Tesseract, français + arabe, hors ligne) ----------
  let worker = null;
  const OCR = {
    async recognize(canvas, onProgress) {
      if (!worker) {
        worker = await root.Tesseract.createWorker(['fra', 'ara'], 1, {
          workerPath: 'vendor/tess/worker.min.js',
          corePath: 'vendor/tess/',
          langPath: 'vendor/tess',
          gzip: false,
          cacheMethod: 'none',
          workerBlobURL: false,
          logger: (m) => { if (onProgress && m.status === 'recognizing text') onProgress(m.progress); },
        });
      }
      const { data } = await worker.recognize(canvas);
      return data.text || '';
    },
  };

  // ---------- IA en ligne (Claude, SDK officiel Anthropic) ----------
  const ITEM_SCHEMA = {
    type: 'object',
    additionalProperties: false,
    required: ['resume', 'elements'],
    properties: {
      resume: { type: 'string' },
      elements: {
        type: 'array',
        items: {
          type: 'object',
          additionalProperties: false,
          required: ['rubrique', 'enfant', 'matiere', 'date', 'date_fin', 'jour', 'heure', 'heure_fin', 'pause', 'reprise', 'type', 'note', 'sur', 'montant', 'texte'],
          properties: {
            rubrique: { type: 'string', enum: ['emploi_du_temps', 'devoir_maison', 'evaluation', 'note', 'cours_particulier', 'paiement', 'vacances'] },
            enfant: { type: 'string', enum: ['yacine', 'kawther', ''] },
            matiere: { type: 'string' },
            date: { type: 'string', description: 'YYYY-MM-DD ou vide' },
            date_fin: { type: 'string' },
            jour: { type: 'string', description: 'Dimanche..Samedi ou vide' },
            heure: { type: 'string', description: 'HH:MM ou vide' },
            heure_fin: { type: 'string' },
            pause: { type: 'string', description: 'emploi_du_temps sans matiere : sortie de midi HH:MM' },
            reprise: { type: 'string', description: 'emploi_du_temps sans matiere : reprise après-midi HH:MM' },
            type: { type: 'string', enum: ['devoir', 'composition', ''] },
            note: { type: 'string' },
            sur: { type: 'string' },
            montant: { type: 'string' },
            texte: { type: 'string' },
          },
        },
      },
    },
  };

  function systemPrompt(today) {
    return [
      "Tu es l'assistant de l'application familiale « Kids My Fame » (Algérie, semaine scolaire du dimanche au jeudi).",
      'Enfants : Yacine (enfant="yacine", 1re année moyenne CEM) et Kawther (enfant="kawther", 3e année primaire).',
      `Date du jour : ${today}. Année scolaire 2026-2027 : un mois de septembre à décembre est en 2026, de janvier à août en 2027.`,
      "Analyse l'image (emploi du temps, cahier de textes, convocation, bulletin, reçu, affiche…) et/ou le texte, en français ou en arabe.",
      'Rubriques : emploi_du_temps (une entrée par séance : jour, heure, heure_fin, matiere ; ou une entrée par jour sans matiere avec heure = entrée, heure_fin = sortie finale, pause/reprise = coupure de midi),',
      'devoir_maison (travail à faire à la maison : date = jour où il est dû, texte = consigne), evaluation (devoir surveillé ou composition à venir),',
      'note (note obtenue : note, sur, type), cours_particulier (jour, heure), paiement (date, montant en DA), vacances (date, date_fin).',
      'Écris les matières en français (Mathématiques, Arabe, Physique, Français, Anglais, Sciences naturelles, Éducation islamique, Éducation civique, Histoire-Géographie…).',
      "Laisse un champ vide (\"\") s'il est inconnu. N'invente rien. resume = une phrase en français décrivant ce que tu as trouvé.",
    ].join('\n');
  }

  const AI = {
    available(state) { return !!(state.settings.iaEnLigne && state.settings.apiKey && root.Anthropic); },
    async analyse(state, { canvas, text, enfant, rubrique }) {
      const client = new root.Anthropic({
        apiKey: state.settings.apiKey,
        dangerouslyAllowBrowser: true,
        fetch: root.CapacitorWebFetch || root.fetch.bind(root),
      });
      const content = [];
      if (canvas) {
        content.push({ type: 'image', source: { type: 'base64', media_type: 'image/jpeg', data: canvas.toDataURL('image/jpeg', 0.85).split(',')[1] } });
      }
      const consigne = [
        enfant ? `Cette information concerne ${enfant === 'yacine' ? 'Yacine' : 'Kawther'} (sauf mention contraire).` : '',
        rubrique ? `Rubrique attendue en priorité : ${rubrique}.` : '',
        text ? `Texte fourni / OCR local :\n${text}` : '',
        'Extrais les éléments à intégrer dans les rubriques.',
      ].filter(Boolean).join('\n');
      content.push({ type: 'text', text: consigne });
      const response = await client.beta.messages.create({
        model: state.settings.model || 'claude-opus-5-5',
        max_tokens: 16000,
        betas: ['server-side-fallback-2026-07-01'],
        fallbacks: 'default',
        output_config: { effort: 'medium', format: { type: 'json_schema', schema: ITEM_SCHEMA } },
        system: systemPrompt(L.ymd(new Date())),
        messages: [{ role: 'user', content }],
      });
      if (response.stop_reason === 'refusal') throw new Error('Claude a refusé cette demande.');
      if (response.stop_reason === 'max_tokens') throw new Error('Réponse incomplète (trop longue).');
      const txt = response.content.filter((b) => b.type === 'text').map((b) => b.text).join('');
      return JSON.parse(txt);
    },
    describeError(e) {
      const A = root.Anthropic;
      if (A && e instanceof A.AuthenticationError) return 'Clé API Claude invalide (Paramètres).';
      if (A && e instanceof A.RateLimitError) return 'Trop de demandes, réessayez dans une minute.';
      if (A && e instanceof A.APIConnectionError) return 'Pas de connexion Internet : analyse locale utilisée.';
      if (A && e instanceof A.APIError) return `Erreur Claude (${e.status}) : ${e.message}`;
      return String(e && e.message || e);
    },
  };

  function openExternal(url) {
    const B = plugin('Browser');
    if (B) return B.open({ url });
    root.location.href = url; // Capacitor ouvre les liens externes dans l'appli adaptée
    return null;
  }

  root.KMFServices = { isNative, Store, Notify, Calendar, OCR, AI, fileToImage, openExternal };
})(window);
