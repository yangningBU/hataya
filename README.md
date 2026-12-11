# Hataya · הַטָּיָה

A small installable web app (PWA) for Hebrew learners. Type any Hebrew word and see:

- **Nouns**: masculine or feminine, singular and plural, plus notes on irregular cases (עִיר is feminine, לַיְלָה is masculine, מִלָּה takes ־ִים…)
- **Verbs**: root, binyan, and every form: past, present, future, imperative, infinitive
- **Adjectives**: masculine and feminine, singular and plural
- **Adverbs** (מַהֵר, תָּמִיד, בְּדֶרֶךְ כְּלָל) and any other dictionary word: the meaning and an example
- **An example sentence** for every result, with the word highlighted and an English translation

You can type *any* form (הָלַכְתִּי, גְּדוֹלוֹת, וְהַסְּפָרִים) with or without nikkud, or an English word. A toggle shows forms with vowels (nikkud) or in standard plain spelling.

## How it works

**Offline first.** A built-in dictionary of about 310 nouns, 110 adjectives, 60 adverbs and 220 verbs (counting each binyan separately) works with no connection. When a spelling fits more than one word (טוֹחֵן is both the noun "grinder" and the present tense of טָחַן), every match is shown, with dictionary forms first. Verbs aren't stored form by form. A rule-based engine (`public/lib/conjugate.js`) generates them from the root and binyan. It handles:

- regular verbs in all seven binyanim
- guttural roots (פ"ג, ע"ג, ל"ג)
- ל"ה, ל"א, ע"ו/ע"י, פ"נ, פ"י and פ"א verbs
- four-letter roots
- hitpa'el letter-swapping (הִסְתַּדֵּר, הִצְטַלֵּם)

Plain spellings follow the Academy of the Hebrew Language's ktiv male rules (`public/lib/hebrew.js`).

**Example sentences.** Every built-in word has a hand-written example (`public/lib/examples.js`) that works offline. If you type a form that the example doesn't use (you search הָלַכְתִּי but the example says הָלַכְנוּ) and you're online, the app asks AI (`/api/example`) for a sentence with that exact form. Until it arrives, the built-in example is shown. AI examples are saved on the device and cached at the edge, so each form costs one call at most. Words answered by the AI lookup get their example in that same response.

**AI fallback.** For any other dictionary word (noun, verb, adjective, adverb or other), the app calls `/api/lookup`. This small Cloudflare Worker asks Claude for a structured analysis in the same format. Answers are cached at the edge and saved on the device, so a word you've looked up once also works offline. AI answers are marked **✦ AI**.

## Project layout

```
public/              static app (no build step)
  index.html, app.js, styles.css, sw.js, manifest.webmanifest, icons/
  lib/hebrew.js      nikkud utilities, plain-spelling conversion, search keys
  lib/conjugate.js   verb conjugation engine
  lib/lexicon.js     built-in nouns, adjectives, adverbs, verbs
  lib/dictionary.js  search index over every form
src/worker.js        Cloudflare Worker: serves public/ and routes /api/lookup
src/lookup.js        AI word lookup (/api/lookup)
src/example.js       AI example sentences (/api/example)
src/shared.js        shared API helpers (validation, caching, Claude call)
public/lib/examples.js    built-in example sentences
public/lib/sentence.js    example parsing and plain spelling for sentences
tests/               node:test unit tests
```

## Develop

```sh
npm install
npm test                      # unit tests
npm start                     # static app only (no AI), at http://localhost:3000
cp .dev.vars.example .dev.vars   # add your Anthropic API key
npm run dev                   # app + AI lookup via wrangler, at http://localhost:8787
```

## Deploy (Cloudflare Workers)

The app deploys as a Worker with static assets. `wrangler.toml` already says where the files are (`public/`) and which code handles `/api/*`.

1. In the Cloudflare dashboard, go to **Workers & Pages → Create → Import a repository** and pick this repo.
2. Name the Worker **`hataya`**. It must match `name` in `wrangler.toml`.
3. Leave the build command empty. Keep the default deploy command (`npx wrangler deploy`) and the default non-production command.
4. After the first deploy, go to the Worker's **Settings → Variables and Secrets** and add `ANTHROPIC_API_KEY` as a **Secret**.
5. Every push to `main` redeploys.

Or from the command line: `npx wrangler deploy`, then `npx wrangler secret put ANTHROPIC_API_KEY`.

Without an API key the app still works fully offline. Unknown words then show a friendly "not configured" message.

### Cost notes

AI lookups use `claude-opus-5-5` and run only when a word isn't in the offline dictionary and the user presses Enter (or taps **Ask AI**). AI example sentences run (at low effort) only when the typed form differs from the built-in example's, for at most the top 3 results, and only after typing pauses. Results are cached per word for 30 days at the edge, and on each device indefinitely. The endpoint has no rate limiting yet. If you share the app widely, consider adding Cloudflare rate-limiting rules for `/api/lookup`.

## Adding words

Add a line to `public/lib/lexicon.js`:

- **Noun**: `singular|gender|plural|English`, with gender `m`, `f` or `mf`, and `-` for no plural.
- **Adjective**: `ms|fs|mp|fp|English`
- **Adverb**: `word|English`, with an optional plain spelling after `~` (`פֹּה~פה`).
- **Verb**: an object such as `{ r: 'כתב', b: 'paal', g: 'to write' }`. Flags cover verbs the rules can't infer: `fut` (future vowel), `py`/`pn`/`pa` (weak first letter), `c1Silent`, and `forms` (to override individual forms).

Every word also needs an example line in `public/lib/examples.js`: `key|Hebrew sentence with the {word} in braces|English`, where the key is `n:`, `a:`, `d:` (adverb) or `v:root:binyan`.

Run `npm test`. The tests check that every verb conjugates cleanly and that every word has an example whose highlighted word really is one of its forms.
