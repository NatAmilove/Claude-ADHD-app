// Model danych aplikacji. Jeden obiekt AppData jest zapisywany lokalnie.
// Pola opcjonalne są naprawdę opcjonalne – nic nie musi być uzupełnione od razu.

/** Data w formacie YYYY-MM-DD (czas lokalny). */
export type DateStr = string;

export type Category = 'dom' | 'gotowanie' | 'praca' | 'rodzina' | 'zakupy' | 'inne';

export type Status = 'todo' | 'doing' | 'waiting' | 'done';

export type Energy = 'low' | 'mid' | 'high';

export interface Step {
  id: string;
  text: string;
  done: boolean;
}

export interface Task {
  id: string;
  title: string;
  /** 'note' = luźna notatka, nie zadanie do wykonania. */
  kind: 'task' | 'note';
  description?: string;
  /** Dawna kategoria (jedna). Nowe sprawy mają obszary – patrz `areas`. */
  category?: Category;
  /** Obszary życia (id), np. ['praca', 'dom']. Gdy brak – liczone z dawnej kategorii. */
  areas?: string[];
  steps: Step[];
  /** Szacowany czas w minutach. */
  estimateMin?: number;
  /** Termin (opcjonalny). */
  due?: DateStr;
  status: Status;
  /** Ile wysiłku wymaga zadanie – do planowania według energii. */
  effort?: Energy;
  /** Dzień, na który zaplanowano zadanie. Niezrobione przechodzi na kolejne dni (liczone przy wyświetlaniu), aż zostanie zrobione albo odesłane do Skrzynki. */
  plannedFor?: DateStr;
  /** Kolejność w planie dnia (rosnąco = w kolejności dodania do planu). */
  planOrder?: number;
  /** Czy to jeden z (maks. 3) priorytetów dnia `plannedFor`. */
  priority?: boolean;
  /** Odłożone – nie pokazuj w Skrzynce do tej daty. */
  snoozedUntil?: DateStr;
  /** Notatka „na czym skończyłam” zapisywana przy przerwaniu pracy. */
  resumeNote?: string;
  /** Kiedy ostatnio zatrzymano pracę (ISO). Służy do „Wróć do zadania”. */
  pausedAt?: string;
  createdAt: string;
  updatedAt: string;
  /** Dane przykładowe – można je usunąć jednym przyciskiem. */
  demo?: boolean;
  /** Kiedy oznaczono jako zrobione (ISO). Lista ta-dam. */
  doneAt?: string;
  /** Wpis „Odpoczęłam” na liście ta-dam – odpoczynek też się liczy. */
  rest?: boolean;
  /** Świadomie odpuszczone (ISO). Sprawa znika z list, ale można ją przywrócić. */
  droppedAt?: string;
  /** Godzina „HH:MM” w dniu plannedFor – zarezerwowany czas na zadanie (blok na osi dnia). */
  plannedTime?: string;
  /** Ile minut faktycznie zajęło (z „Zacznij teraz” albo wpisane ręcznie). */
  spentMin?: number;
  /** Projekt w module Praca – stoper przy tym zadaniu od razu liczy czas dla projektu. */
  projectId?: string;
  /** Kiedy ostatnio odpowiedziano „Nadal aktualne” na pytanie „Co z tym?” – pytamy znowu za kilka dni. */
  askedOn?: DateStr;
}

/** Powtarzanie wpisu w kalendarzu (podzbiór zasad znanych z innych kalendarzy). */
export interface Recurrence {
  freq: 'day' | 'week' | 'month' | 'year';
  /** Co ile (dni, tygodni, miesięcy, lat). */
  interval: number;
  /** Dla tygodni: dni tygodnia, 0 = poniedziałek … 6 = niedziela. */
  byDay?: number[];
  /** Dla miesięcy: dzień miesiąca; -1 = ostatni dzień. */
  monthDay?: number;
  /** Ostatni dzień powtarzania (włącznie). */
  until?: DateStr;
}

/** Jedna odsłona sprawy cyklicznej: zrobiona albo odpuszczona „ten raz”. */
export interface OccurrenceMark {
  /** Dzień odsłony. */
  d: DateStr;
  s: 'done' | 'skip';
  /** Kiedy (ISO) – do listy ta-dam. */
  at: string;
}

/** Wpis kalendarza: wydarzenie (coś się dzieje) albo sprawa cykliczna (coś do zrobienia). */
export interface CalEntry {
  id: string;
  title: string;
  type: 'event' | 'routine';
  /** Pierwszy (albo jedyny) dzień. */
  date: DateStr;
  /** Godzina „HH:MM” (opcjonalnie). */
  time?: string;
  /** Godzina końca „HH:MM” (opcjonalnie). */
  endTime?: string;
  /** Wydarzenie na cały dzień (bez godzin). */
  allDay?: boolean;
  location?: string;
  /** Przypomnienie: ile minut przed początkiem (0 = o czasie). Brak = bez przypomnienia. */
  remindMin?: number;
  repeat?: Recurrence;
  /** Sprawa cykliczna niezrobiona w terminie: czeka, aż zrobię, albo wraca w następnym terminie. */
  ifMissed?: 'wait' | 'next';
  label?: 'work' | 'personal';
  notes?: string;
  /** Odsłony zrobione / odpuszczone (tylko sprawy cykliczne). */
  marks?: OccurrenceMark[];
  /** „Już nieaktualne” – od tego dnia sprawa się nie powtarza. */
  endedOn?: DateStr;
  createdAt: string;
  updatedAt: string;
}

export interface DayState {
  energy?: Energy;
  /** Tryb „Mam dziś mało energii” – pokazuje tylko wersję minimum. */
  lowEnergy?: boolean;
  /** Czy tego dnia aplikacja była otwarta – za każdy taki dzień jest iskierka dla towarzysza. */
  opened?: boolean;
  /** Minuty skupienia w trybie „Zacznij teraz” tego dnia. */
  focusMin?: number;
  /** Czas ostatniej zmiany (ISO) – potrzebny do synchronizacji. */
  updatedAt?: string;
}

/** Trwający timer w trybie „Zacznij teraz”. Zapisany, żeby przetrwał odświeżenie strony. */
export interface FocusTimer {
  taskId: string;
  minutes: number;
  /** ISO – kiedy timer się kończy. */
  endsAt: string;
  /** ISO – kiedy timer wystartował (do liczenia, ile trwało skupienie). */
  startedAt?: string;
}

/** Moduły, które użytkownik sam włącza i wyłącza. */
export type ModuleId =
  | 'habits'
  | 'numbers'
  | 'companion'
  | 'think'
  | 'collections'
  | 'dates'
  | 'wishlist'
  | 'shopping'
  | 'prayer'
  | 'gratitude'
  | 'work'
  | 'home'
  | 'cooking'
  | 'rest';

export interface Settings {
  modules: Partial<Record<ModuleId, boolean>>;
  /** Własne obszary życia (oprócz wbudowanych). */
  areas?: { id: string; name: string }[];
  /** Kiedy przeszłaś ankietę startową (albo ją pominęłaś). */
  onboardedAt?: string;
  updatedAt?: string;
}

/** Cel nawyku: ile razy dziennie albo ile razy w tygodniu. */
export interface HabitGoal {
  times: number;
  per: 'day' | 'week';
}

export interface Habit {
  id: string;
  name: string;
  emoji?: string;
  goal: HabitGoal;
  /** Jednostka liczenia, np. „glass” (szklanki) albo własne słowo. Bez jednostki – zwykłe odhaczanie. */
  unit?: string;
  order: number;
  createdAt: string;
  updatedAt: string;
}

/** Ile razy nawyk został odhaczony danego dnia. Osobny rekord na dzień – dwa urządzenia nie nadpisują sobie historii. */
export interface HabitLog {
  habitId: string;
  date: DateStr;
  count: number;
  updatedAt: string;
}

export type PetSpecies = 'cat' | 'fox' | 'frog' | 'owl';
export type GadgetSlot = 'hat' | 'neck' | 'place';

/** Towarzysz: nigdy nie choruje, nie głodnieje i nie jest smutny przez użytkownika. */
export interface Pet {
  species: PetSpecies;
  name: string;
  /** Kupione gadżety (id z katalogu). Raz kupione zostają na zawsze. */
  owned: string[];
  wearing: Partial<Record<GadgetSlot, string>>;
  createdAt: string;
  updatedAt: string;
}

export type CollectionTemplate = 'books' | 'courses' | 'gifts' | 'custom';

/** Kolekcja użytkownika (np. Książki). Półki to etapy; ostatnia półka = „skończone” (trafia na listę ta-dam). */
export interface Collection {
  id: string;
  name: string;
  emoji?: string;
  template: CollectionTemplate;
  shelves: string[];
  /** Zwykła lista z odhaczaniem (zakupy, pakowanie) zamiast półek. */
  simple?: boolean;
  order: number;
  createdAt: string;
  updatedAt: string;
}

export interface CollectionItem {
  id: string;
  collectionId: string;
  title: string;
  shelf: number;
  note?: string;
  link?: string;
  /** Dla prezentów: dla kogo. Łączy się z modułem Ważne daty. */
  person?: string;
  /** „Gdzie skończyłam” – książka, kurs. */
  resumeNote?: string;
  /** Z modułem Liczby i postęp: strona / lekcja. */
  progress?: number;
  total?: number;
  doneAt?: string;
  createdAt: string;
  updatedAt: string;
}

export type DateKind = 'birthday' | 'nameday' | 'anniversary' | 'other';

export interface ImportantDate {
  id: string;
  title: string;
  /** Osoba, której dotyczy (do pomysłów na prezent). */
  person?: string;
  kind: DateKind;
  month: number;
  day: number;
  year?: number;
  /** Ile dni wcześniej przypomnieć. */
  remindDays: number;
  /** Urodziny i imieniny: pomysły na prezent. Inne daty: opis, szczegóły. */
  notes?: string;
  /** Rok, w którym dodano już zadanie „Prezent dla…” – żeby nie proponować drugi raz. */
  taskYear?: number;
  createdAt: string;
  updatedAt: string;
}

export interface Thought {
  id: string;
  title: string;
  notes?: string;
  /** Co trzeba sprawdzić lub uzupełnić, zanim zdecyduję. */
  toCheck: Step[];
  options: Step[];
  /** Kiedy wrócić do tematu. */
  revisitOn?: DateStr;
  status: 'open' | 'decided' | 'dropped';
  decision?: string;
  closedAt?: string;
  createdAt: string;
  updatedAt: string;
}

export interface AppData {
  version: 1;
  tasks: Task[];
  days: Record<DateStr, DayState>;
  timer?: FocusTimer;
  /** Trwający stoper (liczy w górę). Zapisany na tym urządzeniu, nie synchronizowany. */
  stopwatch?: Stopwatch;
  settings?: Settings;
  habits?: Habit[];
  /** Klucz: `${habitId}_${date}`. */
  habitLogs?: Record<string, HabitLog>;
  pet?: Pet;
  collections?: Collection[];
  items?: CollectionItem[];
  dates?: ImportantDate[];
  thoughts?: Thought[];
  wishes?: WishItem[];
  prayers?: PrayerIntention[];
  gratitude?: GratitudeEntry[];
  events?: CalEntry[];
  shops?: ShopList[];
  shopItems?: ShopItem[];
  projects?: Project[];
  timeEntries?: TimeEntry[];
}

/** Stoper: liczy czas w górę, aż go zatrzymasz. Po zatrzymaniu powstaje wpis czasu. */
export interface Stopwatch {
  /** ISO – kiedy wystartował. */
  startedAt: string;
  taskId?: string;
  /** Tytuł zadania z chwili startu – zostaje we wpisie, nawet gdy zadanie zniknie. */
  taskTitle?: string;
  /** Własny opis, gdy praca nie jest zadaniem z listy. */
  text?: string;
  projectId?: string;
}

/** Projekt („Zjedz słonia po kawałku”): duża sprawa podzielona na etapy. Etapy to zwykłe zadania z `projectId`. */
export interface Project {
  id: string;
  name: string;
  description?: string;
  /** Obszary życia (id). */
  areas?: string[];
  due?: DateStr;
  /** Kiedy projekt zakończono (ISO). */
  doneAt?: string;
  /** Klient – zwykły tekst; podsumowania grupują po nim. */
  client?: string;
  /** Stawka za godzinę w zł (opcjonalnie) – do wyliczenia kwoty w podsumowaniu. */
  rate?: number;
  archived?: boolean;
  createdAt: string;
  updatedAt: string;
}

/** Wpis czasu: ze stopera albo dodany ręcznie. */
export interface TimeEntry {
  id: string;
  /** ISO – początek i koniec. */
  start: string;
  end: string;
  minutes: number;
  /** Opis (przy zadaniu – tytuł zadania z chwili zapisu). */
  text: string;
  taskId?: string;
  projectId?: string;
  createdAt: string;
  updatedAt: string;
}

/** Lista zakupów w konkretnym sklepie (np. Biedronka, apteka). Produkty bez sklepu są na liście „Gdziekolwiek”. */
export interface ShopList {
  id: string;
  name: string;
  /** Kolejność na liście sklepów. */
  order?: number;
  createdAt: string;
  updatedAt: string;
}

/** Produkt na liście zakupów. Każdy osobno – odhaczanie na telefonie nie gryzie się z dopisywaniem na komputerze. */
export interface ShopItem {
  id: string;
  /** Sklep albo 'any' – „Gdziekolwiek”. */
  listId: string;
  text: string;
  /** W koszyku (kupione). */
  done?: boolean;
  doneAt?: string;
  /** Po „Wyczyść kupione” – schowane, służy do podpowiedzi „Kupowane wcześniej”. */
  cleared?: boolean;
  /** Na wspólnej liście: kto dopisał (podpis z serwera). */
  addedBy?: string;
  createdAt: string;
  updatedAt: string;
}

/** „Chcę kupić”: rzecz na liście przemyślanych zakupów. Zanim kupisz – dajesz sobie czas. */
export interface WishItem {
  id: string;
  title: string;
  /** true = potrzebuję, false = chciałabym */
  need: boolean;
  link?: string;
  /** Cena w zł (opcjonalnie). */
  price?: number;
  /** Do kiedy trwa promocja. */
  promoUntil?: DateStr;
  /** Dlaczego tego chcę / do czego będzie mi potrzebne. */
  why?: string;
  /** Do tego dnia „czekam z decyzją”. */
  waitUntil?: DateStr;
  status: 'waiting' | 'bought' | 'skipped';
  closedAt?: string;
  createdAt: string;
  updatedAt: string;
}

/** Intencja modlitewna. */
export interface PrayerIntention {
  id: string;
  text: string;
  person?: string;
  /** open – aktualna; answered – wysłuchana; closed – temat zamknięty. Obie ostatnie to „Historia modlitw”. */
  status: 'open' | 'answered' | 'closed';
  /** Jak zostało wysłuchane / dlaczego temat zamknięty. */
  answerNote?: string;
  answeredAt?: string;
  /** Dzień dodania intencji (można zmienić, np. przy wpisywaniu starszych intencji). */
  addedOn?: DateStr;
  /** Dzień odpowiedzi / wysłuchania albo zamknięcia tematu. */
  answeredOn?: DateStr;
  /** Aktualizacje: co się zmieniło w sprawie (np. „po badaniach – wyniki lepsze”). */
  updates?: PrayerUpdate[];
  createdAt: string;
  updatedAt: string;
}

export interface PrayerUpdate {
  id: string;
  date: DateStr;
  text: string;
}

/** Jedna rzecz, za którą jestem wdzięczna danego dnia. */
export interface GratitudeEntry {
  id: string;
  date: DateStr;
  text: string;
  createdAt: string;
  updatedAt: string;
}

export const CATEGORIES: { id: Category; label: string }[] = [
  { id: 'dom', label: 'Dom' },
  { id: 'gotowanie', label: 'Gotowanie' },
  { id: 'praca', label: 'Praca' },
  { id: 'rodzina', label: 'Rodzina' },
  { id: 'zakupy', label: 'Zakupy' },
  { id: 'inne', label: 'Inne' },
];

export const STATUSES: { id: Status; label: string }[] = [
  { id: 'todo', label: 'Do zrobienia' },
  { id: 'doing', label: 'W trakcie' },
  { id: 'waiting', label: 'Czeka' },
  { id: 'done', label: 'Zrobione' },
];

export const ENERGIES: { id: Energy; label: string }[] = [
  { id: 'low', label: 'Niska' },
  { id: 'mid', label: 'Średnia' },
  { id: 'high', label: 'Wysoka' },
];

export const MAX_PRIORITIES = 3;
/** Powyżej tylu zadań na dziś pokazujemy neutralną sugestię. */
export const LONG_PLAN = 6;
