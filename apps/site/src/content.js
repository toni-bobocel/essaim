import boxes from './towers.json'

const src = (path) => `https://github.com/toni-bobocel/essaim/blob/main/${path}`

// The flow screen, one row per thing that happens to a request, in order.
export const steps = [
  {
    id: 'key',
    title: 'Key',
    file: 'apps/gateway/src/auth.ts',
    en: [
      'The bearer key becomes a team.',
      'Compared by SHA-256 in constant time; the config only holds hashes, so it can live in a repo.',
    ],
    fr: [
      'La clé devient une équipe.',
      'Comparée par SHA-256 en temps constant ; la config ne garde que des empreintes, elle peut vivre dans un dépôt.',
    ],
  },
  {
    id: 'budget',
    title: 'Budget',
    file: 'apps/gateway/src/finops/ledger.ts',
    en: [
      'Month-to-date spend is read before the call.',
      'Past the team’s limit the answer is a 402, not a surprise at the end of the month.',
    ],
    fr: [
      'Les dépenses du mois sont lues avant l’appel.',
      'Au-delà de la limite de l’équipe, la réponse est un 402, pas une surprise en fin de mois.',
    ],
  },
  {
    id: 'redact',
    title: 'Redact',
    file: 'packages/pii/src/vault.ts',
    en: [
      'Personal data becomes tokens before a model is chosen.',
      'Structured values are checksummed (Luhn, IBAN mod 97, NIR key), so order numbers are left alone.',
    ],
    fr: [
      'Les données personnelles deviennent des jetons avant le choix du modèle.',
      'Les valeurs structurées sont vérifiées (Luhn, IBAN mod 97, clé NIR), les numéros de commande restent intacts.',
    ],
  },
  {
    id: 'route',
    title: 'Route',
    file: 'apps/gateway/src/routing/classify.ts',
    en: [
      'Free signals score the prompt into a tier.',
      'Length, reasoning cues, code, triage words. No model in the loop, so it adds no latency and can explain itself.',
    ],
    fr: [
      'Des signaux gratuits classent le prompt dans un palier.',
      'Longueur, indices de raisonnement, code, mots de tri. Aucun modèle dans la boucle : pas de latence, et chaque choix s’explique.',
    ],
  },
  {
    id: 'dispatch',
    title: 'Dispatch',
    file: 'apps/gateway/src/routing/dispatch.ts',
    en: [
      'The first vendor whose breaker is closed gets the call.',
      'A 429, a 5xx or a timeout moves to the next one; a 400 comes back as it is. Streams fall back only before the first byte.',
    ],
    fr: [
      'Le premier fournisseur dont le disjoncteur est fermé reçoit l’appel.',
      'Un 429, un 5xx ou un délai dépassé passent au suivant ; un 400 revient tel quel. Un flux ne bascule qu’avant le premier octet.',
    ],
  },
  {
    id: 'record',
    title: 'Record',
    file: 'packages/pii/src/vault.ts',
    en: [
      'Tokens go back into the answer, and one row is written.',
      'Even a token split across two stream chunks is restored. The row says which team, feature, tier and model.',
    ],
    fr: [
      'Les jetons retrouvent leur place dans la réponse, et une ligne est écrite.',
      'Même un jeton coupé entre deux morceaux du flux est restauré. La ligne dit quelle équipe, quelle fonction, quel palier, quel modèle.',
    ],
  },
].map((s) => ({ ...s, image: `img/step-${s.id}.webp`, href: src(s.file) }))

// The model screen. Heights in the picture follow the heaviest tier a model serves.
const MODELS = {
  'mistral-small': {
    vendor: 'Mistral',
    region: 'eu',
    tiers: ['fast'],
    en: 'First pick for triage and short answers, and the data stays in Europe.',
    fr: 'Premier choix pour le tri et les réponses courtes, et les données restent en Europe.',
  },
  'claude-sonnet': {
    vendor: 'Anthropic',
    region: 'us',
    tiers: ['balanced'],
    en: 'Most of the day’s work: writing, code, anything a little longer.',
    fr: 'L’essentiel du travail : rédaction, code, tout ce qui demande un peu plus.',
  },
  'claude-opus': {
    vendor: 'Anthropic',
    region: 'us',
    tiers: ['reasoning'],
    en: 'Only when the prompt asks for real reasoning. Teams bound to Europe never reach it.',
    fr: 'Seulement quand le prompt demande un vrai raisonnement. Les équipes tenues à l’Europe n’y arrivent jamais.',
  },
  'mistral-large': {
    vendor: 'Mistral',
    region: 'eu',
    tiers: ['balanced', 'reasoning'],
    en: 'Second in two tiers, and the first for any team whose data must stay in the EU.',
    fr: 'Deuxième dans deux paliers, et premier pour toute équipe dont les données doivent rester dans l’UE.',
  },
  'claude-haiku': {
    vendor: 'Anthropic',
    region: 'us',
    tiers: ['fast'],
    en: 'The fast tier’s last resort when the other two are down.',
    fr: 'Le dernier recours du palier rapide quand les deux autres sont tombés.',
  },
  'qwen-local': {
    vendor: 'Ollama',
    region: 'on-prem',
    tiers: ['fast', 'balanced', 'reasoning'],
    en: 'Runs on our own machine. It sits in every tier, last in the heavy ones, so the product answers even when every cloud is down.',
    fr: 'Tourne sur notre propre machine. Présent dans chaque palier, dernier dans les plus lourds : le produit répond même quand tous les clouds sont tombés.',
  },
}

export const towers = boxes.map(({ id, box }) => ({ id, box, ...MODELS[id] }))
