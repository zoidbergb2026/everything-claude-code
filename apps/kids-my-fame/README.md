# Kids My Fame

Application Android (Capacitor) d'organisation scolaire pour **Yacine** (chapitre bleu & noir)
et **Kawther** (chapitre rose & blanc).

## Rubriques (dans chaque chapitre)

| Rubrique | Contenu |
|---|---|
| Aujourd'hui | Programme du jour et du lendemain, devoirs à faire, prochaines évaluations |
| Emploi du temps | Heures d'entrée / sortie (et coupure de midi) par jour, séances par matière |
| Devoirs maison | Devoirs par matière, proposés selon les matières vues dans la journée |
| Devoirs & compositions | Tableau récapitulatif des dates, rappel la veille à 16:00 |
| Notes | Notes des devoirs et compositions, moyennes par matière |
| Cours particuliers | Maths, arabe, physique… (repris de Google Agenda), rappel 30 min avant |
| Paiements | Paiements mensuels des cours, rappel la veille et le jour même |
| Vacances & congés | Vacances scolaires 2026-2027 et jours fériés (Google Agenda) |
| Photos | Photos analysées et texte OCR |

## Rappels (notifications locales, sans Internet)

Déposer à l'école (20 min avant l'entrée), retour maison (15 min avant la sortie), cours
particuliers, veille des devoirs/compositions (16:00), devoirs maison (18:00 la veille),
paiements, veille des vacances. Aucun rappel d'école pendant les vacances.

## Photo → OCR → IA → rubriques

1. OCR local hors ligne (Tesseract, français + arabe, embarqué dans l'APK).
2. IA : Claude en ligne (clé API dans *Paramètres*, SDK officiel `@anthropic-ai/sdk`,
   sortie JSON structurée) ; sinon analyse locale par règles.
3. Vérification des éléments proposés puis intégration dans les rubriques.

## Google Agenda et lien avec Claude

Lecture de l'adresse secrète iCal (cours particuliers, paiements, examens, vacances) et
réception des éléments envoyés par Claude (blocs `KMF:`). Voir [CLAUDE-LINK.md](CLAUDE-LINK.md).

## Construire l'APK

```bash
npm install
npm test
export ANDROID_HOME=/chemin/vers/android-sdk   # platform 35 + build-tools
npm run apk    # -> android/app/build/outputs/apk/release/app-release.apk
```

L.APK est signé si `android/keystore.properties` (non versionné) pointe vers la clé familiale
pour que les mises à jour s'installent par-dessus la version précédente.
