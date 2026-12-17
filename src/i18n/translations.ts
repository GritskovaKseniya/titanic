export type Language = 'en' | 'ru' | 'fr' | 'es' | 'de' | 'it';

/** Language switcher options, in display order. */
export const LANGUAGES: { code: Language; label: string }[] = [
  { code: 'en', label: 'English' },
  { code: 'ru', label: 'Русский' },
  { code: 'fr', label: 'Français' },
  { code: 'es', label: 'Español' },
  { code: 'de', label: 'Deutsch' },
  { code: 'it', label: 'Italiano' },
];

/** The name offered when adding the site to a phone's home screen — kept
    short on purpose (it's a proper noun in every one of these languages, so
    "Titanic" reads fine everywhere except Russian). Matches the per-language
    manifest files in public/manifests/. */
export const HOME_SCREEN_NAME: Record<Language, string> = {
  en: 'Titanic',
  ru: 'Титаник',
  fr: 'Titanic',
  es: 'Titanic',
  de: 'Titanic',
  it: 'Titanic',
};

export interface TranslationsShape {
  meta: {
    eyebrowLeft: string;
    eyebrowRight: string;
    year: string;
    genre: string;
    /** Length of one episode, phrased per episode ("~25 min each"). */
    runtime: string;
    /** "episode" in each plural form the language needs (Intl.PluralRules categories; `other` is the fallback). */
    episodeWord: Partial<Record<Intl.LDMLPluralRule, string>> & { other: string };
  };
  nav: { episodes: string; details: string; reconstructions: string };
  hero: {
    title: string;
    pitch: string;
    cta: string;
    subline: string;
    jumpLabel: string;
    /** Into the walk-through: the same ship, entered instead of read. */
    enterShip: string;
  };
  episodes: {
    label: string;
    heading: string;
    description: string;
    watch: string;
    comingSoon: string;
    /** Unit for an episode's length on its card ("27 min"). */
    minutes: string;
    season: string;
    readMore: string;
    readLess: string;
    /** Episodes that play only with an access code. */
    locked: { badge: string; title: string; placeholder: string; submit: string; wrong: string };
  };
  team: {
    roles: { producer: string; director: string; editor: string; aiFilmmaker: string };
  };
  about: { label: string; heading: string; paragraph1: string; paragraph2: string };
  details: { label: string; heading: string; description: string };
  footer: { tagline: string; rights: string; contact: string; producedBy: string };
  /** The walk: the words around the map and the rooms, which are not episode data. */
  walk: {
    skip: string;
    /** The switch that turns a hero's text into their own first-person words. */
    voice: string;
    /** The last words of the walk, under the crew. */
    finale: string;
    tide: [string, string, string, string];
    /** The view from above, before the trailer: a few words on the people the series follows. */
    aerial: { eyebrow: string; title: string; accent: string; lead: string; body: string; trailer: string; back: string };
    map: string;
    scroll: string;
    chooseWhere: string;
    mapTitle: string;
    pickBerth: string;
    waterLevel: string;
    startDate: string;
    startPlace: string;
    crewWhere: string;
    /** A day in April; `{d}` is the day number. */
    aprilOf: string;
    noon: string;
    evening: string;
    mapAria: string;
    backToMap: string;
    /** The chapter list, the route rail and the ways on. */
    chapters: string;
    route: string;
    prev: string;
    next: string;
    start: string;
    openStory: string;
    youAreHere: string;
    seen: string;
    unseen: string;
    ask: string;
    talkDone: string;
    /** The note that the words are written, not recorded. */
    dramatised: string;
    /** How the series is made, said on the page where its makers are named. */
    aiNote: string;
    /** Back to where the walk began, from its end. */
    backToStart: string;
    /** Picking the walk up where it was left. */
    resume: string;
    /** The stops that are not a passenger. */
    stops: { cover: string; trailer: string; ship: string; crew: string };
    /** Where each room is, by the place's id. */
    places: Record<string, string>;
  };
}

export const translations: Record<Language, TranslationsShape> = {
  en: {
    meta: {
      eyebrowLeft: 'Documentary TV series in the AI era',
      eyebrowRight: 'Season 1',
      year: '2026',
      genre: 'Documentary',
      runtime: '~25 min each',
      episodeWord: { one: 'episode', other: 'episodes' },
    },
    nav: {
      episodes: 'Episodes',
      details: 'Details',
      reconstructions: 'Reconstructions',
    },
    hero: {
      title: 'Titanic: Ship of Legends',
      pitch:
        "An iceberg. Dreams. Second chances.\nThe Titanic carried more than passengers. It carried ambition, desperation and hope.\nFollow ten lives from the shores they left behind to the choices that defined them.",
      cta: 'Watch Trailer',
      subline: 'archive · reconstruction · memory',
      jumpLabel: 'Choose an episode',
      enterShip: 'Walk the ship',
    },
    episodes: {
      label: 'Episodes',
      heading: 'Ten passengers, one night',
      description:
        'Every episode follows one person aboard: who they were before the Titanic, how they came to be on her, how they acted that night — and whether they survived.',
      watch: 'Watch',
      comingSoon: 'Coming soon on Vimeo',
      minutes: 'min',
      season: 'Season 1',
      readMore: 'Read more',
      readLess: 'Show less',
      locked: {
        badge: 'Access code',
        title: 'Watch with an access code',
        placeholder: 'Enter the code',
        submit: 'Watch',
        wrong: 'Wrong code — check it and try again',
      },
    },
    team: {
      roles: {
        producer: 'Executive Producer',
        director: 'Director',
        editor: 'Editor',
        aiFilmmaker: 'Associate Producer & AI Filmmaker',
      },
    },
    about: {
      label: 'About',
      heading: 'One ship, ten lives',
      paragraph1:
        'On the night of 14–15 April 1912, ten very different lives converged aboard the same ship — a shipbuilder, a journalist, a stewardess, a child among them. Titanic: Ship of Legends follows each of them back to where their story really began, long before the iceberg.',
      paragraph2:
        "Archival research carries every episode as far as the record allows — and where it runs out, AI reconstruction picks up the thread, rebuilding the faces, the rooms, and the final hours no camera was there to capture.",
    },
    details: {
      label: 'Details',
      heading: 'The team',
      description: "The people rebuilding the Titanic's stories through archives and AI.",
    },
    walk: {
      skip: 'Skip',
      voice: 'In their own words',
      finale: 'The sea kept the ship. We kept the stories.',
      tide: ["Water is in the forward holds", "The bow is settling into the sea", "The bow is going under, the deck lists", "The deck is tilting steeply"],
      aerial: {
        eyebrow: 'Welcome aboard',
        title: 'Behind every name,',
        accent: 'a life',
        lead: 'A shipbuilder who knew every rivet. A stewardess who had met danger at sea before. A young emigrant with a single suitcase. A couple who would not be parted.',
        body: 'The trailer opens ten of these stories, rebuilt from letters, archives and the voices that remain. Watch it, then step aboard and meet them in the rooms where their night unfolded.',
        trailer: 'Watch the trailer',
        back: 'Back to the trailer',
      },
      map: 'Map',
      scroll: 'Scroll to continue the story',
      chooseWhere: 'Choose where to go',
      mapTitle: 'Ten passengers, one ship',
      pickBerth: 'Pick a berth, or keep scrolling — the night goes on either way',
      waterLevel: "Water level",
      startDate: '10 April 1912',
      startPlace: 'Southampton',
      crewWhere: 'Boat deck, dawn',
      aprilOf: '{d} April',
      noon: 'noon',
      evening: 'evening',
      mapAria: 'Cutaway drawing of the Titanic with a berth marked for every passenger',
      backToMap: 'Back to the map',
      chapters: 'Chapters',
      route: 'Your route',
      prev: 'Previous',
      next: 'Next',
      start: 'Start the journey',
      openStory: 'Open the story',
      youAreHere: 'You are here',
      seen: 'Visited',
      unseen: 'Not opened yet',
      ask: 'Ask a question',
      talkDone: 'That is everything they wanted to say.',
      dramatised: 'The words are written from letters, archives and testimony; the pictures are reconstructions.',
      aiNote: 'Every episode is written from archives, letters and testimony. The images and voices are rebuilt with AI tools by the people named here; none of them are historical recordings.',
      backToStart: 'Back to the start',
      resume: 'Continue',
      stops: { cover: 'Cover', trailer: 'Trailer', ship: 'The ship', crew: 'The crew' },
      places: {
        'bridge': 'The bridge',
        'writing-room': 'The à la carte restaurant',
        'crew-corridor': 'Crew corridor',
        'promenade-suite': 'Promenade suite B-52',
        'third-class-berth': 'Third-class berth',
        'first-class-lounge': 'First-class lounge',
        'grand-staircase': 'The grand staircase',
        'second-class-cabin': 'Second-class cabin',
        'smoking-room': 'First-class smoking room',
        'first-class-cabin': 'First-class cabin C-55',
      },
    },
    footer: {
      tagline: 'A documentary series about the Titanic: archive and AI reconstruction.',
      rights: 'All rights reserved.',
      contact: 'Get in touch',
      producedBy: 'Produced by',
    },
  },
  ru: {
    meta: {
      eyebrowLeft: 'Документальный сериал в эпоху ИИ',
      eyebrowRight: '1 сезон',
      year: '2026',
      genre: 'Документальный',
      runtime: '~25 мин каждая',
      episodeWord: { one: 'серия', few: 'серии', many: 'серий', other: 'серии' },
    },
    nav: {
      episodes: 'Серии',
      details: 'Детали',
      reconstructions: 'Реконструкции',
    },
    hero: {
      title: 'Титаник: Корабль легенд',
      pitch:
        "Айсберг. Мечты. Второй шанс.\n«Титаник» вёз не только пассажиров. Он вёз амбиции, отчаяние и надежду.\nПроследите за десятью пассажирами — от берегов, которые они покинули, до решений, определивших их судьбу.",
      cta: 'Смотреть трейлер',
      subline: 'архив · реконструкция · память',
      jumpLabel: 'Выберите серию',
      enterShip: 'Пройти по кораблю',
    },
    episodes: {
      label: 'Серии',
      heading: 'Десять пассажиров, одна ночь',
      description:
        'Каждая серия — это один человек на борту: кем он был до «Титаника», как оказался на корабле, как повёл себя в ту ночь — и выжил ли.',
      watch: 'Смотреть',
      comingSoon: 'Скоро на Vimeo',
      minutes: 'мин',
      season: 'Сезон 1',
      readMore: 'Читать дальше',
      readLess: 'Свернуть',
      locked: {
        badge: 'По коду',
        title: 'Просмотр по коду доступа',
        placeholder: 'Введите код',
        submit: 'Смотреть',
        wrong: 'Неверный код — проверьте и попробуйте ещё раз',
      },
    },
    team: {
      roles: {
        producer: 'Исполнительный продюсер',
        director: 'Режиссёр',
        editor: 'Монтажёр',
        aiFilmmaker: 'Ассоциированный продюсер и ИИ-режиссёр',
      },
    },
    about: {
      label: 'О проекте',
      heading: 'Один корабль, десять судеб',
      paragraph1:
        'В ночь на 15 апреля 1912 года на борту одного корабля сошлись десять совсем разных судеб — кораблестроитель, журналист, стюардесса, ребёнок. «Титаник: Корабль легенд» возвращается к каждому из них туда, где их история началась по-настоящему, — задолго до айсберга.',
      paragraph2:
        'Архивные свидетельства ведут каждую серию до тех пор, пока хватает записей, — а там, где они обрываются, в дело вступает ИИ-реконструкция, восстанавливая лица, каюты и последние часы, которых не сохранила ни одна камера.',
    },
    details: {
      label: 'Детали',
      heading: 'Команда проекта',
      description: 'Люди, которые восстанавливают истории «Титаника» с помощью архивов и ИИ.',
    },
    walk: {
      skip: 'Пропустить',
      voice: 'От первого лица',
      finale: 'Море забрало корабль. Мы сохранили истории.',
      tide: ["Вода в носовых трюмах", "Нос оседает в море", "Нос уходит под воду, палуба кренится", "Палуба круто наклоняется"],
      aerial: {
        eyebrow: 'Добро пожаловать на борт',
        title: 'За каждым именем —',
        accent: 'жизнь',
        lead: 'Корабельный архитектор, знавший каждую заклёпку. Стюардесса, уже встречавшаяся с бедой на море. Юный эмигрант с единственным чемоданом. Супруги, которых нельзя было разлучить.',
        body: 'Трейлер приоткрывает десять таких историй, восстановленных по письмам, архивам и сохранившимся голосам. Посмотрите его, а затем поднимитесь на борт и встретьтесь с героями в тех комнатах, где разворачивалась их ночь.',
        trailer: 'Смотреть трейлер',
        back: 'Назад к трейлеру',
      },
      map: 'Карта',
      scroll: 'Прокрутите, чтобы продолжить историю',
      chooseWhere: 'Выберите, куда отправиться',
      mapTitle: 'Десять пассажиров, один корабль',
      pickBerth: 'Выберите каюту или прокручивайте дальше — ночь идёт в любом случае',
      waterLevel: "Уровень воды",
      startDate: '10 апреля 1912',
      startPlace: 'Саутгемптон',
      crewWhere: 'Шлюпочная палуба, рассвет',
      aprilOf: '{d} апреля',
      noon: 'полдень',
      evening: 'вечер',
      mapAria: 'Чертёж Титаника в разрезе с отмеченным местом для каждого пассажира',
      backToMap: 'Назад к карте',
      chapters: 'Главы',
      route: 'Ваш маршрут',
      prev: 'Назад',
      next: 'Далее',
      start: 'Начать путешествие',
      openStory: 'Открыть историю',
      youAreHere: 'Вы здесь',
      seen: 'Пройдено',
      unseen: 'Ещё не открыта',
      ask: 'Задайте вопрос',
      talkDone: 'Это всё, что герой хотел рассказать.',
      dramatised: 'Реплики написаны по письмам, архивам и свидетельствам; изображения — реконструкция.',
      aiNote: 'Каждый эпизод написан по архивам, письмам и свидетельствам. Изображения и голоса воссозданы с помощью ИИ людьми, названными здесь, — это не исторические записи.',
      backToStart: 'В начало',
      resume: 'Продолжить',
      stops: { cover: 'Обложка', trailer: 'Трейлер', ship: 'Корабль', crew: 'Команда' },
      places: {
        'bridge': 'Капитанский мостик',
        'writing-room': 'Ресторан «а-ля карт»',
        'crew-corridor': 'Коридор для экипажа',
        'promenade-suite': 'Прогулочный люкс B-52',
        'third-class-berth': 'Каюта третьего класса',
        'first-class-lounge': 'Салон первого класса',
        'grand-staircase': 'Парадная лестница',
        'second-class-cabin': 'Каюта второго класса',
        'smoking-room': 'Курительный салон первого класса',
        'first-class-cabin': 'Каюта первого класса C-55',
      },
    },
    footer: {
      tagline: 'Документальный сериал о «Титанике»: архив и ИИ-реконструкция.',
      rights: 'Все права защищены.',
      contact: 'Написать нам',
      producedBy: 'Производство',
    },
  },
  fr: {
    meta: {
      eyebrowLeft: "Série documentaire à l'ère de l'IA",
      eyebrowRight: 'Saison 1',
      year: '2026',
      genre: 'Documentaire',
      runtime: '~25 min chacun',
      episodeWord: { one: 'épisode', other: 'épisodes' },
    },
    nav: {
      episodes: 'Épisodes',
      details: 'Détails',
      reconstructions: 'Reconstructions',
    },
    hero: {
      title: 'Titanic : Le Navire des légendes',
      pitch:
        "Un iceberg. Des rêves. Une seconde chance.\nLe Titanic transportait bien plus que des passagers. Il transportait l'ambition, le désespoir et l'espoir.\nSuivez dix destins, des rivages qu'ils ont laissés derrière eux aux choix qui les ont définis.",
      cta: 'Voir la bande-annonce',
      subline: 'archives · reconstitution · mémoire',
      jumpLabel: 'Choisir un épisode',
      enterShip: 'Parcourir le navire',
    },
    episodes: {
      label: 'Épisodes',
      heading: 'Dix passagers, une seule nuit',
      description:
        "Chaque épisode suit une personne à bord : qui elle était avant le Titanic, comment elle s'est retrouvée à bord, comment elle a agi cette nuit-là — et si elle a survécu.",
      watch: 'Regarder',
      comingSoon: 'Bientôt sur Vimeo',
      minutes: 'min',
      season: 'Saison 1',
      readMore: 'Lire la suite',
      readLess: 'Réduire',
      locked: {
        badge: "Code d'accès",
        title: "Regarder avec un code d'accès",
        placeholder: 'Saisissez le code',
        submit: 'Regarder',
        wrong: 'Code incorrect — vérifiez-le et réessayez',
      },
    },
    team: {
      roles: {
        producer: 'Producteur exécutif',
        director: 'Réalisateur',
        editor: 'Monteur',
        aiFilmmaker: 'Producteur associé et réalisateur IA',
      },
    },
    about: {
      label: 'À propos',
      heading: 'Un navire, dix destins',
      paragraph1:
        "Dans la nuit du 14 au 15 avril 1912, dix destins bien différents se sont croisés à bord du même navire — un architecte naval, un journaliste, une hôtesse de bord, une enfant parmi eux. « Titanic : Le Navire des légendes » remonte le fil de chacune de ces vies, bien avant l'iceberg.",
      paragraph2:
        "La recherche d'archives porte chaque épisode aussi loin que les documents le permettent — et là où ils s'arrêtent, la reconstitution par IA prend le relais, recréant les visages, les cabines et les dernières heures qu'aucune caméra n'a pu saisir.",
    },
    details: {
      label: 'Détails',
      heading: "L'équipe",
      description: "Les personnes qui reconstituent les histoires du Titanic à travers les archives et l'IA.",
    },
    walk: {
      skip: 'Passer',
      voice: 'À la première personne',
      finale: 'La mer a gardé le navire. Nous avons gardé les histoires.',
      tide: ["L'eau envahit les cales avant", "L'étrave s'enfonce dans la mer", "La proue plonge, le pont gîte", "Le pont s'incline fortement"],
      aerial: {
        eyebrow: 'Bienvenue à bord',
        title: 'Derrière chaque nom,',
        accent: 'une vie',
        lead: 'Un constructeur qui connaissait chaque rivet. Une stewardess que la mer avait déjà éprouvée. Un jeune émigrant, une seule valise. Un couple que rien ne devait séparer.',
        body: 'La bande-annonce ouvre dix de ces histoires, reconstituées à partir de lettres, d’archives et des voix qui nous restent. Regardez-la, puis montez à bord et rencontrez-les là où leur nuit s’est jouée.',
        trailer: 'Voir la bande-annonce',
        back: 'Retour à la bande-annonce',
      },
      map: 'Carte',
      scroll: 'Faites défiler pour poursuivre l’histoire',
      chooseWhere: 'Choisissez où aller',
      mapTitle: 'Dix passagers, un seul navire',
      pickBerth: 'Choisissez une couchette, ou continuez à faire défiler — la nuit avance de toute façon',
      waterLevel: "Niveau de l'eau",
      startDate: '10 avril 1912',
      startPlace: 'Southampton',
      crewWhere: 'Pont des embarcations, à l’aube',
      aprilOf: '{d} avril',
      noon: 'midi',
      evening: 'soir',
      mapAria: 'Plan en coupe du Titanic, avec une place marquée pour chaque passager',
      backToMap: 'Retour à la carte',
      chapters: 'Chapitres',
      route: 'Votre parcours',
      prev: 'Précédent',
      next: 'Suivant',
      start: 'Commencer le voyage',
      openStory: 'Ouvrir l’histoire',
      youAreHere: 'Vous êtes ici',
      seen: 'Parcouru',
      unseen: 'Pas encore ouvert',
      ask: 'Posez une question',
      talkDone: 'C’est tout ce qu’il avait à dire.',
      dramatised: 'Les répliques sont écrites d’après des lettres, des archives et des témoignages ; les images sont des reconstitutions.',
      aiNote: 'Chaque épisode est écrit d’après des archives, des lettres et des témoignages. Les images et les voix sont recréées avec des outils d’IA par les personnes nommées ici ; ce ne sont pas des enregistrements d’époque.',
      backToStart: 'Retour au début',
      resume: 'Reprendre',
      stops: { cover: 'Couverture', trailer: 'Bande-annonce', ship: 'Le navire', crew: 'L’équipe' },
      places: {
        'bridge': 'La passerelle',
        'writing-room': 'Le restaurant à la carte',
        'crew-corridor': 'Coursive de l’équipage',
        'promenade-suite': 'Suite promenade B-52',
        'third-class-berth': 'Couchette de troisième classe',
        'first-class-lounge': 'Salon de première classe',
        'grand-staircase': 'Le grand escalier',
        'second-class-cabin': 'Cabine de deuxième classe',
        'smoking-room': 'Fumoir de première classe',
        'first-class-cabin': 'Cabine de première classe C-55',
      },
    },
    footer: {
      tagline: 'Une série documentaire sur le Titanic : archives et reconstitution par IA.',
      rights: 'Tous droits réservés.',
      contact: 'Nous contacter',
      producedBy: 'Production',
    },
  },
  es: {
    meta: {
      eyebrowLeft: 'Serie documental en la era de la IA',
      eyebrowRight: 'Temporada 1',
      year: '2026',
      genre: 'Documental',
      runtime: '~25 min cada uno',
      episodeWord: { one: 'episodio', other: 'episodios' },
    },
    nav: {
      episodes: 'Episodios',
      details: 'Detalles',
      reconstructions: 'Reconstrucciones',
    },
    hero: {
      title: 'Titanic: El barco de las leyendas',
      pitch:
        "Un iceberg. Sueños. Segundas oportunidades.\nEl Titanic llevaba mucho más que pasajeros. Llevaba ambición, desesperación y esperanza.\nSigue diez vidas, desde las orillas que dejaron atrás hasta las decisiones que las definieron.",
      cta: 'Ver el tráiler',
      subline: 'archivo · reconstrucción · memoria',
      jumpLabel: 'Elige un episodio',
      enterShip: 'Recorrer el barco',
    },
    episodes: {
      label: 'Episodios',
      heading: 'Diez pasajeros, una noche',
      description:
        'Cada episodio sigue a una persona a bordo: quién era antes del Titanic, cómo llegó a embarcar, cómo actuó esa noche — y si sobrevivió.',
      watch: 'Ver',
      comingSoon: 'Próximamente en Vimeo',
      minutes: 'min',
      season: 'Temporada 1',
      readMore: 'Leer más',
      readLess: 'Mostrar menos',
      locked: {
        badge: 'Código de acceso',
        title: 'Ver con código de acceso',
        placeholder: 'Introduce el código',
        submit: 'Ver',
        wrong: 'Código incorrecto: compruébalo e inténtalo de nuevo',
      },
    },
    team: {
      roles: {
        producer: 'Productor ejecutivo',
        director: 'Director',
        editor: 'Editor',
        aiFilmmaker: 'Productor asociado y cineasta de IA',
      },
    },
    about: {
      label: 'Acerca de',
      heading: 'Un barco, diez destinos',
      paragraph1:
        'En la noche del 14 al 15 de abril de 1912, diez vidas muy distintas confluyeron a bordo del mismo barco — un arquitecto naval, un periodista, una camarera, una niña entre ellos. Titanic: El barco de las leyendas vuelve a cada una de esas historias mucho antes del iceberg.',
      paragraph2:
        'La investigación de archivo sostiene cada episodio hasta donde alcanzan los documentos — y donde se agotan, la reconstrucción con IA toma el relevo, recreando los rostros, los camarotes y las últimas horas que ninguna cámara pudo captar.',
    },
    details: {
      label: 'Detalles',
      heading: 'El equipo',
      description: 'Las personas que reconstruyen las historias del Titanic a través de archivos e IA.',
    },
    walk: {
      skip: 'Omitir',
      voice: 'En primera persona',
      finale: 'El mar se quedó con el barco. Nosotros guardamos las historias.',
      tide: ["El agua llena las bodegas de proa", "La proa se hunde en el mar", "La proa se sumerge, la cubierta se inclina", "La cubierta se inclina bruscamente"],
      aerial: {
        eyebrow: 'Bienvenido a bordo',
        title: 'Detrás de cada nombre,',
        accent: 'una vida',
        lead: 'Un constructor naval que conocía cada remache. Una azafata que ya había conocido el peligro en el mar. Un joven emigrante con una sola maleta. Un matrimonio que no quiso separarse.',
        body: 'El tráiler abre diez de estas historias, reconstruidas a partir de cartas, archivos y las voces que perduran. Véalo y suba a bordo para conocerlos en las estancias donde transcurrió su noche.',
        trailer: 'Ver el tráiler',
        back: 'Volver al tráiler',
      },
      map: 'Mapa',
      scroll: 'Desplácese para seguir la historia',
      chooseWhere: 'Elija adónde ir',
      mapTitle: 'Diez pasajeros, un barco',
      pickBerth: 'Elija un camarote o siga desplazándose: la noche avanza de todos modos',
      waterLevel: "Nivel del agua",
      startDate: '10 de abril de 1912',
      startPlace: 'Southampton',
      crewWhere: 'Cubierta de botes, al amanecer',
      aprilOf: '{d} de abril',
      noon: 'mediodía',
      evening: 'tarde',
      mapAria: 'Plano en corte del Titanic con un lugar marcado para cada pasajero',
      backToMap: 'Volver al mapa',
      chapters: 'Capítulos',
      route: 'Tu recorrido',
      prev: 'Anterior',
      next: 'Siguiente',
      start: 'Comenzar el viaje',
      openStory: 'Abrir la historia',
      youAreHere: 'Estás aquí',
      seen: 'Visitado',
      unseen: 'Aún sin abrir',
      ask: 'Haz una pregunta',
      talkDone: 'Eso es todo lo que quería contar.',
      dramatised: 'Los diálogos están escritos a partir de cartas, archivos y testimonios; las imágenes son reconstrucciones.',
      aiNote: 'Cada episodio está escrito a partir de archivos, cartas y testimonios. Las imágenes y las voces se recrean con herramientas de IA por las personas aquí nombradas; no son grabaciones históricas.',
      backToStart: 'Volver al inicio',
      resume: 'Continuar',
      stops: { cover: 'Portada', trailer: 'Tráiler', ship: 'El barco', crew: 'El equipo' },
      places: {
        'bridge': 'El puente de mando',
        'writing-room': 'El restaurante a la carta',
        'crew-corridor': 'Pasillo de la tripulación',
        'promenade-suite': 'Suite de paseo B-52',
        'third-class-berth': 'Camarote de tercera clase',
        'first-class-lounge': 'Salón de primera clase',
        'grand-staircase': 'La gran escalera',
        'second-class-cabin': 'Camarote de segunda clase',
        'smoking-room': 'Sala de fumadores de primera clase',
        'first-class-cabin': 'Camarote de primera clase C-55',
      },
    },
    footer: {
      tagline: 'Una serie documental sobre el Titanic: archivo y reconstrucción con IA.',
      rights: 'Todos los derechos reservados.',
      contact: 'Contáctanos',
      producedBy: 'Producción',
    },
  },
  de: {
    meta: {
      eyebrowLeft: 'Dokuserie im Zeitalter der KI',
      eyebrowRight: 'Staffel 1',
      year: '2026',
      genre: 'Dokumentation',
      runtime: 'je ~25 Min.',
      episodeWord: { one: 'Folge', other: 'Folgen' },
    },
    nav: {
      episodes: 'Folgen',
      details: 'Details',
      reconstructions: 'Rekonstruktionen',
    },
    hero: {
      title: 'Titanic: Schiff der Legenden',
      pitch:
        "Ein Eisberg. Träume. Zweite Chancen.\nDie Titanic trug mehr als Passagiere. Sie trug Ehrgeiz, Verzweiflung und Hoffnung.\nZehn Leben – von den Ufern, die sie hinter sich ließen, bis zu den Entscheidungen, die sie prägten.",
      cta: 'Trailer ansehen',
      subline: 'Archiv · Rekonstruktion · Erinnerung',
      jumpLabel: 'Folge wählen',
      enterShip: 'Das Schiff begehen',
    },
    episodes: {
      label: 'Folgen',
      heading: 'Zehn Passagiere, eine Nacht',
      description:
        'Jede Folge begleitet eine Person an Bord: wer sie vor der Titanic war, wie sie an Bord kam, wie sie sich in jener Nacht verhielt — und ob sie überlebte.',
      watch: 'Ansehen',
      comingSoon: 'Demnächst auf Vimeo',
      minutes: 'Min.',
      season: 'Staffel 1',
      readMore: 'Weiterlesen',
      readLess: 'Weniger anzeigen',
      locked: {
        badge: 'Zugangscode',
        title: 'Mit Zugangscode ansehen',
        placeholder: 'Code eingeben',
        submit: 'Ansehen',
        wrong: 'Falscher Code – bitte prüfen und erneut versuchen',
      },
    },
    team: {
      roles: {
        producer: 'Ausführender Produzent',
        director: 'Regisseur',
        editor: 'Cutter',
        aiFilmmaker: 'Assoziierter Produzent und KI-Regisseur',
      },
    },
    about: {
      label: 'Über das Projekt',
      heading: 'Ein Schiff, zehn Schicksale',
      paragraph1:
        'In der Nacht vom 14. auf den 15. April 1912 trafen an Bord desselben Schiffs zehn ganz unterschiedliche Leben aufeinander — ein Schiffsarchitekt, ein Journalist, eine Stewardess, ein Kind unter ihnen. Titanic: Schiff der Legenden erzählt jede dieser Geschichten von Anfang an, lange vor dem Eisberg.',
      paragraph2:
        'Archivrecherche trägt jede Folge so weit, wie die Aufzeichnungen reichen — und wo sie enden, übernimmt die KI-Rekonstruktion: Sie erschafft die Gesichter, Kabinen und letzten Stunden neu, die keine Kamera festhalten konnte.',
    },
    details: {
      label: 'Details',
      heading: 'Das Team',
      description: 'Die Menschen, die die Geschichten der Titanic mithilfe von Archiven und KI rekonstruieren.',
    },
    walk: {
      skip: 'Überspringen',
      voice: 'In der Ich-Form',
      finale: 'Das Meer behielt das Schiff. Wir bewahrten die Geschichten.',
      tide: ["Wasser in den vorderen Laderäumen", "Der Bug sinkt ins Meer", "Der Bug taucht ein, das Deck neigt sich", "Das Deck neigt sich steil"],
      aerial: {
        eyebrow: 'Willkommen an Bord',
        title: 'Hinter jedem Namen steckt',
        accent: 'ein Leben',
        lead: 'Ein Schiffbauer, der jede Niete kannte. Eine Stewardess, die die Gefahren des Meeres schon erlebt hatte. Ein junger Auswanderer mit nur einem Koffer. Ein Ehepaar, das sich nicht trennen ließ.',
        body: 'Der Trailer öffnet zehn dieser Geschichten, rekonstruiert aus Briefen, Archiven und den Stimmen, die geblieben sind. Sehen Sie ihn sich an, gehen Sie dann an Bord und begegnen Sie ihnen in den Räumen, in denen ihre Nacht geschah.',
        trailer: 'Trailer ansehen',
        back: 'Zurück zum Trailer',
      },
      map: 'Karte',
      scroll: 'Weiter scrollen, um die Geschichte fortzusetzen',
      chooseWhere: 'Wohin soll es gehen?',
      mapTitle: 'Zehn Passagiere, ein Schiff',
      pickBerth: 'Eine Koje wählen oder weiterscrollen – die Nacht schreitet so oder so voran',
      waterLevel: "Wasserstand",
      startDate: '10. April 1912',
      startPlace: 'Southampton',
      crewWhere: 'Bootsdeck, Morgendämmerung',
      aprilOf: '{d}. April',
      noon: 'mittags',
      evening: 'abends',
      mapAria: 'Schnittzeichnung der Titanic mit einem markierten Platz für jeden Passagier',
      backToMap: 'Zurück zur Karte',
      chapters: 'Kapitel',
      route: 'Ihre Route',
      prev: 'Zurück',
      next: 'Weiter',
      start: 'Die Reise beginnen',
      openStory: 'Geschichte öffnen',
      youAreHere: 'Sie sind hier',
      seen: 'Besucht',
      unseen: 'Noch nicht geöffnet',
      ask: 'Stellen Sie eine Frage',
      talkDone: 'Mehr wollte er nicht erzählen.',
      dramatised: 'Die Worte sind nach Briefen, Archiven und Zeugenaussagen geschrieben; die Bilder sind Rekonstruktionen.',
      aiNote: 'Jede Folge ist nach Archiven, Briefen und Zeugenaussagen geschrieben. Bilder und Stimmen sind mit KI-Werkzeugen von den hier genannten Menschen nachgebaut; historische Aufnahmen sind es nicht.',
      backToStart: 'Zurück zum Anfang',
      resume: 'Fortsetzen',
      stops: { cover: 'Titelbild', trailer: 'Trailer', ship: 'Das Schiff', crew: 'Das Team' },
      places: {
        'bridge': 'Die Brücke',
        'writing-room': 'Das À-la-carte-Restaurant',
        'crew-corridor': 'Mannschaftsgang',
        'promenade-suite': 'Promenadensuite B-52',
        'third-class-berth': 'Koje der dritten Klasse',
        'first-class-lounge': 'Salon der ersten Klasse',
        'grand-staircase': 'Die Große Treppe',
        'second-class-cabin': 'Kabine der zweiten Klasse',
        'smoking-room': 'Rauchsalon der ersten Klasse',
        'first-class-cabin': 'Kabine der ersten Klasse C-55',
      },
    },
    footer: {
      tagline: 'Eine Dokumentarserie über die Titanic: Archiv und KI-Rekonstruktion.',
      rights: 'Alle Rechte vorbehalten.',
      contact: 'Kontakt aufnehmen',
      producedBy: 'Produktion',
    },
  },
  it: {
    meta: {
      eyebrowLeft: "Serie documentaria nell'era dell'IA",
      eyebrowRight: 'Stagione 1',
      year: '2026',
      genre: 'Documentario',
      runtime: '~25 min ciascuno',
      episodeWord: { one: 'episodio', other: 'episodi' },
    },
    nav: {
      episodes: 'Episodi',
      details: 'Dettagli',
      reconstructions: 'Ricostruzioni',
    },
    hero: {
      title: 'Titanic: La nave delle leggende',
      pitch:
        "Un iceberg. Sogni. Seconde possibilità.\nIl Titanic trasportava più che passeggeri. Trasportava ambizione, disperazione e speranza.\nSegui dieci vite, dalle coste che hanno lasciato alle spalle alle scelte che le hanno definite.",
      cta: 'Guarda il trailer',
      subline: 'archivio · ricostruzione · memoria',
      jumpLabel: 'Scegli un episodio',
      enterShip: 'Percorrere la nave',
    },
    episodes: {
      label: 'Episodi',
      heading: 'Dieci passeggeri, una notte',
      description:
        'Ogni episodio segue una persona a bordo: chi era prima del Titanic, come è arrivata a imbarcarsi, come si è comportata quella notte — e se è sopravvissuta.',
      watch: 'Guarda',
      comingSoon: 'Presto su Vimeo',
      minutes: 'min',
      season: 'Stagione 1',
      readMore: 'Continua a leggere',
      readLess: 'Mostra meno',
      locked: {
        badge: 'Codice di accesso',
        title: 'Guarda con codice di accesso',
        placeholder: 'Inserisci il codice',
        submit: 'Guarda',
        wrong: 'Codice errato: controllalo e riprova',
      },
    },
    team: {
      roles: {
        producer: 'Produttore esecutivo',
        director: 'Regista',
        editor: 'Montatore',
        aiFilmmaker: 'Produttore associato e regista IA',
      },
    },
    about: {
      label: 'Chi siamo',
      heading: 'Una nave, dieci destini',
      paragraph1:
        'Nella notte tra il 14 e il 15 aprile 1912, dieci vite molto diverse si incrociarono a bordo della stessa nave — un architetto navale, un giornalista, una assistente di bordo, una bambina tra loro. Titanic: La nave delle leggende ripercorre ciascuna di queste storie da molto prima dell\'iceberg.',
      paragraph2:
        "La ricerca d'archivio accompagna ogni episodio fin dove arrivano i documenti — e dove si fermano, subentra la ricostruzione con l'IA, che ricrea i volti, le cabine e le ultime ore che nessuna cinepresa ha potuto catturare.",
    },
    details: {
      label: 'Dettagli',
      heading: 'La squadra',
      description: 'Le persone che ricostruiscono le storie del Titanic attraverso archivi e IA.',
    },
    walk: {
      skip: 'Salta',
      voice: 'In prima persona',
      finale: 'Il mare si è tenuto la nave. Noi abbiamo custodito le storie.',
      tide: ["L'acqua invade le stive di prua", "La prua affonda nel mare", "La prua va sotto, il ponte si inclina", "Il ponte si inclina ripidamente"],
      aerial: {
        eyebrow: 'Benvenuti a bordo',
        title: 'Dietro ogni nome,',
        accent: 'una vita',
        lead: 'Un costruttore navale che conosceva ogni rivetto. Una cameriera di bordo che il mare aveva già messo alla prova. Un giovane emigrante con una sola valigia. Due coniugi che non vollero separarsi.',
        body: 'Il trailer apre dieci di queste storie, ricostruite da lettere, archivi e voci che restano. Guardatelo, poi salite a bordo e incontrateli nelle stanze dove si è svolta la loro notte.',
        trailer: 'Guarda il trailer',
        back: 'Torna al trailer',
      },
      map: 'Mappa',
      scroll: 'Scorri per continuare la storia',
      chooseWhere: 'Scegli dove andare',
      mapTitle: 'Dieci passeggeri, una nave',
      pickBerth: 'Scegli una cuccetta o continua a scorrere: la notte avanza comunque',
      waterLevel: "Livello dell'acqua",
      startDate: '10 aprile 1912',
      startPlace: 'Southampton',
      crewWhere: 'Ponte delle scialuppe, all’alba',
      aprilOf: '{d} aprile',
      noon: 'mezzogiorno',
      evening: 'sera',
      mapAria: 'Sezione del Titanic con un posto segnato per ogni passeggero',
      backToMap: 'Torna alla mappa',
      chapters: 'Capitoli',
      route: 'Il tuo percorso',
      prev: 'Precedente',
      next: 'Avanti',
      start: 'Inizia il viaggio',
      openStory: 'Apri la storia',
      youAreHere: 'Sei qui',
      seen: 'Visitato',
      unseen: 'Non ancora aperto',
      ask: 'Fai una domanda',
      talkDone: 'È tutto ciò che voleva raccontare.',
      dramatised: 'Le battute sono scritte da lettere, archivi e testimonianze; le immagini sono ricostruzioni.',
      aiNote: 'Ogni episodio è scritto da archivi, lettere e testimonianze. Le immagini e le voci sono ricostruite con strumenti di IA dalle persone qui nominate; non sono registrazioni storiche.',
      backToStart: 'Torna all’inizio',
      resume: 'Riprendi',
      stops: { cover: 'Copertina', trailer: 'Trailer', ship: 'La nave', crew: 'La squadra' },
      places: {
        'bridge': 'Il ponte di comando',
        'writing-room': 'Il ristorante à la carte',
        'crew-corridor': 'Corridoio dell’equipaggio',
        'promenade-suite': 'Suite sul ponte di passeggiata B-52',
        'third-class-berth': 'Cuccetta di terza classe',
        'first-class-lounge': 'Salone di prima classe',
        'grand-staircase': 'Il grande scalone',
        'second-class-cabin': 'Cabina di seconda classe',
        'smoking-room': 'Fumoir di prima classe',
        'first-class-cabin': 'Cabina di prima classe C-55',
      },
    },
    footer: {
      tagline: 'Una serie documentaria sul Titanic: archivio e ricostruzione IA.',
      rights: 'Tutti i diritti riservati.',
      contact: 'Contattaci',
      producedBy: 'Produzione',
    },
  },
};
