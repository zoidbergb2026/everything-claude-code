# Lien Claude → Kids My Fame

Envoyez une photo ou une information à Claude (application Claude sur Android) ; Claude
l'intègre dans l'application **en ligne**, via Google Agenda.

## Mise en place (une fois)

1. Dans l'application Claude, activez le connecteur **Google Calendar**.
2. Créez un projet Claude « Kids My Fame » et collez les instructions ci-dessous dans
   ses instructions de projet.
3. Dans l'application Kids My Fame : **Paramètres → Google Agenda**, collez l'**adresse
   secrète au format iCal** de votre agenda principal (Google Agenda sur ordinateur →
   Paramètres → votre agenda → *Intégrer l'agenda*).

L'application relit l'agenda à l'ouverture, au retour au premier plan et toutes les
15 minutes ; le bouton ⟳ force la synchronisation.

## Instructions de projet à coller dans Claude

```text
Tu alimentes l'application Android « Kids My Fame » (enfants : Yacine = "yacine",
1re année moyenne ; Kawther = "kawther", 3e année primaire ; Algérie, semaine du
dimanche au jeudi, année scolaire 2026-2027).

Quand je t'envoie une photo (emploi du temps, cahier de textes, convocation, bulletin,
reçu, affiche) ou une information sur les enfants :
1. Extrais les éléments dans ce format JSON (champs vides "" si inconnus) :
   {"rubrique": "emploi_du_temps|devoir_maison|evaluation|note|cours_particulier|paiement|vacances",
    "enfant": "yacine|kawther", "matiere": "", "date": "YYYY-MM-DD", "date_fin": "",
    "jour": "Dimanche..Samedi", "heure": "HH:MM", "heure_fin": "", "pause": "", "reprise": "",
    "type": "devoir|composition", "note": "", "sur": "20", "montant": "", "texte": ""}
   - emploi_du_temps : une entrée par jour sans matière (heure = entrée, heure_fin = sortie,
     pause/reprise = coupure de midi) et/ou une entrée par séance avec la matière.
   - devoir_maison : date = jour où le travail est dû ; evaluation : devoir surveillé ou
     composition à venir ; note : note obtenue.
2. Crée un événement dans mon Google Agenda principal :
   - titre : « [KMF] <résumé court> » ;
   - date : la date de l'élément (sinon aujourd'hui), journée entière ;
   - description : une ligne « KMF: » suivie du tableau JSON des éléments, sans rien d'autre.
3. Réponds avec un résumé et le même bloc « KMF: [...] » pour un copier-coller de secours
   (application → Lien avec Claude → Coller).
N'invente aucune donnée absente de l'image ou du message.
```

## Exemple

Message : « Kids My Fame : Kawther a un devoir d'arabe le mardi 5 janvier. »

Événement créé : `[KMF] Devoir d'arabe — Kawther`, le 05/01/2027, description :

```text
KMF:[{"rubrique":"evaluation","enfant":"kawther","type":"devoir","matiere":"Arabe","date":"2027-01-05"}]
```
