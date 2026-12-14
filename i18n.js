// Dutch and English texts. The English texts of the page itself are in index.html (elements with data-i18n) and are
// read from there at startup; the climate zones have their Dutch texts in koppen_classes.js (fields *_nl).
// English unless the visitor chose Dutch before.
let lang = 'en';
try {
  if (localStorage.getItem('lang') === 'nl') lang = 'nl';
} catch (e) { /* no storage: keep English */ }

const STRINGS = {
  en: {
    title: 'Climate zones of the world',
    months: ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'],
    dirs: ['N', 'S', 'E', 'W'], decimal: '.', locale: 'en-GB',
    world: 'Show the whole world',
    fold: 'Close this box', unfold: 'Open this box',
    sea: 'Sea',
    seaClick: 'that is sea. Click on land!',
    kmFrom: (km, town) => `${km} km from ${town}`,
    same: 'same as the observations',
    different: 'different from the observations',
    temperature: 'Temperature', precipitation: 'Precipitation',
    axisT: 'Temperature (°C)', axisP: 'Precipitation (mm per month)',
    group: 'Group',
    yes: 'yes', no: 'no',
    drySummer: 'Dry summer?', dryWinter: 'Dry winter?',
    treeEmpty: 'Click on land on the map to see the path through the tree for that place.',
    treeMismatch: code => `The map shows ${code} here. The numbers on this website are rounded, so a place right at `
      + 'the edge between two zones can come out differently.',
    treeMismatchObs: code => `The map shows ${code} here. Beck et al. made the map of the observations from many separate `
      + 'climate datasets, each with its own climate zone, and took the zone that most of them give. The tree uses the '
      + 'average of the datasets, which can give another zone, mostly near the edge of a dry zone.',
    symbol: 'Symbol', meaning: 'Meaning',
    symbols: {
      MAP: 'precipitation in a whole year',
      MAT: 'average temperature over the year',
      'P_{th}': 'precipitation limit for a dry climate: 2 × MAT, plus 28 if at least 70% of the precipitation falls in '
        + 'summer, or plus 14 if it falls in summer and winter (never below 0)',
      'T_{cold}': 'temperature of the coldest month',
      'T_{hot}': 'temperature of the warmest month',
      'T_{mon10}': 'number of months warmer than 10 °C',
      'P_{dry}': 'precipitation of the driest month',
      'P_{sdry}': 'precipitation of the driest summer month',
      'P_{wdry}': 'precipitation of the driest winter month',
      'P_{swet}': 'precipitation of the wettest summer month',
      'P_{wwet}': 'precipitation of the wettest winter month',
    },
    towns: 'Towns',
    noData: 'No data',
    noDataFile: 'The map cannot load its data when the page is opened as a file. In the folder of this page, run '
      + '<code>python3 -m http.server 8000</code> and open <a href="http://localhost:8000">http://localhost:8000</a>.',
    noDataServer: 'Could not load the map data. Run prepare_data.py first.',
  },
  nl: {
    title: 'Klimaatzones van de wereld',
    months: ['jan', 'feb', 'mrt', 'apr', 'mei', 'jun', 'jul', 'aug', 'sep', 'okt', 'nov', 'dec'],
    dirs: ['N', 'Z', 'O', 'W'], decimal: ',', locale: 'nl-NL',
    world: 'Toon de hele wereld',
    fold: 'Klap dit vak in', unfold: 'Klap dit vak uit',
    sea: 'Zee',
    seaClick: 'dat is zee. Klik op land!',
    kmFrom: (km, town) => `${km} km van ${town}`,
    same: 'hetzelfde als de waarnemingen',
    different: 'anders dan de waarnemingen',
    temperature: 'Temperatuur', precipitation: 'Neerslag',
    axisT: 'Temperatuur (°C)', axisP: 'Neerslag (mm per maand)',
    group: 'Groep',
    yes: 'ja', no: 'nee',
    drySummer: 'Droge zomer?', dryWinter: 'Droge winter?',
    treeEmpty: 'Klik op land op de kaart om de route door de boom voor die plek te zien.',
    treeMismatch: code => `De kaart geeft hier ${code}. De getallen op deze website zijn afgerond, dus een plek precies `
      + 'op de grens tussen twee zones kan anders uitkomen.',
    treeMismatchObs: code => `De kaart geeft hier ${code}. Beck et al. hebben de kaart van de waarnemingen gemaakt uit veel `
      + 'losse klimaatdatasets, elk met een eigen klimaatzone, en namen de zone die de meeste daarvan geven. De boom gebruikt '
      + 'het gemiddelde van de datasets, en dat kan een andere zone geven, vooral bij de rand van een droge zone.',
    symbol: 'Symbool', meaning: 'Betekenis',
    symbols: {
      MAP: 'neerslag in een heel jaar',
      MAT: 'gemiddelde temperatuur over het jaar',
      'P_{th}': 'neerslaggrens voor een droog klimaat: 2 × MAT, plus 28 als minstens 70% van de neerslag in de zomer '
        + 'valt, of plus 14 als die in zomer en winter valt (nooit onder 0)',
      'T_{cold}': 'temperatuur van de koudste maand',
      'T_{hot}': 'temperatuur van de warmste maand',
      'T_{mon10}': 'aantal maanden warmer dan 10 °C',
      'P_{dry}': 'neerslag in de droogste maand',
      'P_{sdry}': 'neerslag in de droogste zomermaand',
      'P_{wdry}': 'neerslag in de droogste wintermaand',
      'P_{swet}': 'neerslag in de natste zomermaand',
      'P_{wwet}': 'neerslag in de natste wintermaand',
    },
    towns: 'Plaatsen',
    noData: 'Geen gegevens',
    noDataFile: 'De kaart kan zijn gegevens niet laden als de pagina als bestand is geopend. Voer in de map van deze pagina '
      + '<code>python3 -m http.server 8000</code> uit en open <a href="http://localhost:8000">http://localhost:8000</a>.',
    noDataServer: 'De kaartgegevens konden niet worden geladen. Voer eerst prepare_data.py uit.',

    // Texts of index.html, by their data-i18n key.
    'page.lead': `Is het warm of koud waar jij woont? Nat of droog? Regent het het hele jaar, of alleen in de zomer?
      De <b>klimaatindeling van Köppen-Geiger</b> deelt elke plek op aarde in bij een klimaatzone, op basis van maar twee dingen:
      de <b>temperatuur</b> en de <b>neerslag</b> (regen en sneeuw) in elke maand van het jaar.`,
    'page.introTitle': 'Gemeten of gesimuleerd?',
    'page.intro': `Je kunt naar drie kaarten kijken. De <b>waarnemingen</b> zijn gebaseerd op metingen van weerstations en satellieten.
      <b>ICON</b> en <b>IFS-FESOM</b> zijn twee <b>klimaatmodellen van de nieuwe generatie</b>: computerprogramma's die het weer op de hele planeet simuleren
      met de wetten van de natuurkunde. Deze twee modellen zijn heel gedetailleerd: ze berekenen het weer op een rooster van
      vakjes van maar ongeveer 5 km breed. Als een model goed is, lijkt zijn kaart op de kaart van de waarnemingen.
      Alle kaarten tonen het <b>gemiddelde klimaat van 1991-2020</b>, gemeten en gesimuleerd.`,
    'page.howTitle': 'Zo werkt de kaart',
    'page.how': `<li>Kies een kaart met de knoppen.</li>
      <li>Beweeg je muis over de kaart om de klimaatzone te zien.</li>
      <li><b>Klik</b> ergens op land om de temperatuur en de neerslag door het jaar heen te zien.</li>
      <li>Zit een model goed bij jouw woonplaats? En zo niet: is het daar te warm, te koud, te nat of te droog?</li>`,
    'page.mapTitle': 'Wereldkaart',
    'page.hover': 'Beweeg je muis over de kaart',
    'page.showTowns': 'Toon plaatsen',
    'page.reset': 'Opnieuw beginnen',
    'page.note': `De <b>staven</b> laten zien hoeveel neerslag er in elke maand valt (rechteras, in mm). De <b>lijnen</b> laten
      de gemiddelde temperatuur van elke maand zien (linkeras, in °C). Alle waarden zijn gemiddelden over 1991-2020.`,
    'page.treeTitle': 'Hoe wordt de klimaatzone bepaald?',
    'page.treeIntro': `De klimaatzone volgt uit een reeks ja/nee-vragen over de temperatuur en de neerslag. Begin links en
      volg de dikke blauwe lijn: die laat de antwoorden zien voor de plek waarop je hebt geklikt, met de getallen in elk
      vakje. De symbolen staan in de tabel onder de boom. De <b>zomer</b> is de warmste helft van het jaar: april tot en
      met september op het noordelijk halfrond, oktober tot en met maart op het zuidelijk halfrond.`,
    'page.zonesTitle': 'De klimaatzones',
    'page.zones': `Elke zone heeft een code. De <b>eerste letter</b> is de hoofdgroep. De andere letters vertellen meer over
      wanneer het regent (s: droge zomer, w: droge winter, f: geen droge tijd) en hoe warm de zomer is (a: heet, b: warm,
      c: koel, d: heel koude winter). Klik op een zone om meer te lezen.`,
    'page.copyright': '© 2026 Wageningen University &amp; Research. Gemaakt door Chiel van Heerwaarden.',
    'page.footer': `Gebaseerd op het artikel <i>Evaluating local climate in global storm-resolving models
      with the Köppen-Geiger classification</i> door van Heerwaarden, Veerman, et al. (ingediend,
      <a href="https://arxiv.org/abs/2604.25447">arXiv:2604.25447</a>). Waarnemingen: Beck et al., <i>Scientific Data</i>
      10, 724 (2023). Modellen: ICON en IFS-FESOM, ontwikkeld in nextGEMS, in de simulaties van de tweede generatie van de klimaat-digital-twin
      van Destination Earth (Doblas-Reyes et al., <a href="https://doi.org/10.5194/gmd-19-2821-2026"><i>GMD</i> 19, 2821 (2026)</a>): resolutie ongeveer 5 km, historische forcering
      tot 2014 en daarna SSP3-7.0. Plaatsen: GeoNames (CC BY 4.0). De kaarten en grafieken tonen vakjes van 0,1° x 0,1° (ongeveer 10 km).
      De modelkaarten en -grafieken zijn gemaakt op basis van gegevens van de Europese Unie, met het Destination Earth Platform,
      maar aangepast door Chiel van Heerwaarden: gemiddeld over 1991–2020 zonder biascorrectie, genomen van het roosterpunt
      dat het dichtst bij het midden van elk vakje ligt, en geclassificeerd.`,
  },
};

// Keep the English page texts of index.html, before they are replaced.
document.querySelectorAll('[data-i18n]').forEach(e => { STRINGS.en[e.dataset.i18n] = e.innerHTML; });

const t = key => STRINGS[lang][key] ?? STRINGS.en[key];
// Field of an object in the current language: obj.name_nl in Dutch if it exists, else obj.name.
const tr = (obj, field) => (lang === 'nl' && obj[`${field}_nl`]) || obj[field];

function applyPageText() {
  document.documentElement.lang = lang;
  document.title = t('title');
  document.querySelectorAll('[data-i18n]').forEach(e => { e.innerHTML = t(e.dataset.i18n); });
  document.querySelectorAll('.lang-switch button').forEach(b => b.classList.toggle('active', b.dataset.lang === lang));
}
