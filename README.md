# Skoleløftet

En responsiv, norsk nettside for skoleforslag. Forslag blir sendt inn til gjennomgang, og publiserte forslag og stemmer oppdateres automatisk for alle som besøker nettsiden.

## Før du begynner

Dette er et uoffisielt elevprosjekt og representerer ikke skolen. Ikke be elever skrive navn, klasse, kontaktinfo eller andre personlige opplysninger. Nettsiden samler ikke inn navn eller e-post, men Firebase lager en anonym nettleseridentitet for å hindre at samme nettleser stemmer flere ganger på samme forslag.

## 1. Lag Firebase-prosjektet

1. Gå til [Firebase Console](https://console.firebase.google.com/) og logg inn med en Google-konto.
2. Velg **Add project / Opprett prosjekt**. Gi prosjektet et navn, for eksempel `skoleloftet`.
3. Google Analytics trengs ikke for denne nettsiden; du kan slå det av.
4. Når prosjektet er klart, trykk på Web-ikonet (`</>`) for å registrere en web-app. Kall den for eksempel `Skoleløftet`.
5. Firebase viser et `firebaseConfig`-objekt. Kopier verdiene inn i `app.js`, og bytt ut de fire `LIM-INN-...`-verdiene øverst. Firebase web-konfigurasjonen er synlig i nettsiden; sikkerheten ligger i reglene i neste del. Ikke legg inn passord eller private nøkler her.

## 2. Slå på anonym innlogging

1. I Firebase Console, åpne **Authentication** → **Get started**.
2. Under **Sign-in method**, velg **Anonymous** og slå det på.
3. Lagre.

Dette gjør at nettsiden kan huske en anonym bruker-ID i nettleseren, uten å be om navn eller e-post. En person kan likevel omgå én-stemme-per-forslag ved å bruke en annen nettleser eller enhet. Stemmen kan endres fra opp til ned eller omvendt. Det er greit for en uformell avstemning, men ikke bruk resultatene som en sikker eller offisiell avstemning.

## 3. Opprett databasen og reglene

1. Åpne **Firestore Database** → **Create database**.
2. Velg produksjonsmodus, og velg et sted i nærheten, for eksempel et europeisk område hvis det tilbys.
3. Når databasen er opprettet, åpne fanen **Rules**.
4. Erstatt reglene der med alt innholdet i `firestore.rules`, og trykk **Publish**.

Reglene lar nettsiden sende inn forslag som `pending`, viser bare forslag med status `approved`, og lar hver anonym bruker-ID opprette én stemme per forslag. Forslag blir ikke synlige før de godkjennes.

### Godkjenne forslag

Du åpner **Firestore Database** → **Data** → `proposals`. Nye forslag står med `status: pending`. Les gjennom teksten før du godkjenner. Åpne dokumentet, endre `status` til `approved`, og lagre. Forslaget dukker da opp på nettsiden. Hvis du ikke vil publisere et forslag, kan du slette dokumentet fra konsollen. Ikke del innloggingen til Firebase-kontoen din.

## 4. Publiser nettsiden med GitHub Pages

1. Opprett et GitHub-repository, for eksempel `skoleloftet`. Hvis nettsiden skal være tilgjengelig for alle, må du regne med at kildekoden og den publiserte siden er offentlig.
2. Last opp `index.html`, `styles.css`, `app.js` og `firestore.rules` til repositoryets rotmappe. Du kan også legge til denne `README.md`.
3. På GitHub: åpne **Settings** → **Pages**.
4. Under **Build and deployment**, velg **Deploy from a branch**, velg `main` og `/ (root)`, og trykk **Save**.
5. Vent på at GitHub Pages publiserer. Siden får en adresse omtrent som `https://DITT-BRUKERNAVN.github.io/skoleloftet/`.
6. Åpne lenken på mobil og datamaskin. Send et testforslag, godkjenn det fra Firebase Console, og prøv begge pilene. Når en stemme registreres, skal resultatet oppdateres automatisk hos andre som har siden åpen.

GitHub Pages publiserer statiske HTML-, CSS- og JavaScript-filer. Firebase er den separate tjenesten som deler dataene mellom besøkende. [GitHub Pages-dokumentasjonen](https://docs.github.com/en/pages/getting-started-with-github-pages/what-is-github-pages)

## Endre design og innhold

- Tekst og struktur ligger i `index.html`.
- Farger, avstander og mobiltilpasning ligger i `styles.css`.
- Firebase-tilkobling og oppdateringer ligger i `app.js`.
- Uten Firebase-konfigurasjon viser siden eksempler for forhåndsvisning; ingen ekte innsendelser eller stemmer lagres.

## Kostnad og grenser

Firebase har et gratisnivå med grenser for bruk. Cloud Firestore oppgir blant annet 1 GiB lagring, 50 000 dokumentlesinger per dag og 20 000 skrivinger per dag på gratisnivået. Et lite skoleprosjekt bør være innenfor dette, men mange åpne besøkende kan bruke lesekvoten. Følg med på Firebase Usage-siden. [Firestore-kvoter](https://firebase.google.com/docs/firestore/quotas)

## Viktig om deling og personvern

Alle godkjente forslag er offentlige, og opp- og nedstemmer oppdateres for alle. Firebase-prosjektets database-ID og web-app-konfigurasjon ligger i nettsidekoden; det er forventet for denne typen nettside. Ikke lagre navn, e-post, klasse, bilder eller annen sensitiv informasjon i forslagene. Siden er uoffisiell og ikke en offisiell skoleavstemning.
