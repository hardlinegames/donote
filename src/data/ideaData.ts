import type { SlotCategory } from '../lib/types';

export interface SlotEntry {
  id: string;
  /** Main text shown on the slot card and stored in the idea. */
  text: string;
  /** Optional short title (genre label, world name). */
  title?: string;
  /** Optional secondary line for genre and world. */
  detail?: string;
}

export interface SlotDef {
  key: SlotCategory;
  label: string;
  number: string;
  hint: string;
}

export const SLOT_DEFS: SlotDef[] = [
  { key: 'genre', label: 'Genre', number: '01', hint: 'Die Spielform' },
  { key: 'world', label: 'Welt', number: '02', hint: 'Der Schauplatz' },
  { key: 'mechanic', label: 'Kernmechanik', number: '03', hint: 'Was du tust' },
  { key: 'twist', label: 'Wendung', number: '04', hint: 'Was alles kippt' },
  { key: 'mood', label: 'Look & Gefühl', number: '05', hint: 'Wie es sich anfühlt' },
  { key: 'constraint', label: 'Challenge', number: '06', hint: 'Die mutige Begrenzung' },
];

const genre = (id: string, title: string, detail: string): SlotEntry => ({ id, title, text: title, detail });
const world = (id: string, title: string, detail: string): SlotEntry => ({ id, title, text: title, detail });
const plain = (id: string, text: string): SlotEntry => ({ id, text });

export const POOLS: Record<SlotCategory, SlotEntry[]> = {
  genre: [
    genre('g1', 'Koop-Aufbauspiel', 'Du baust mit Freunden eine kleine Welt auf.'),
    genre('g2', 'Roguelike-Deckbuilder', 'Jeder Lauf ist kurz, jeder Fehler lehrt dich etwas.'),
    genre('g3', 'Metroidvania', 'Du entdeckst eine verschachtelte Welt, Stück für Stück.'),
    genre('g4', 'Immersive Sim', 'Du löst jede Aufgabe so, wie du willst – das Spiel merkt sich deinen Weg.'),
    genre('g5', 'Puzzle-Adventure', 'Du kombinierst Gegenstände und Ideen zu überraschenden Lösungen.'),
    genre('g6', 'Survival-Crafting', 'Du sammelst, baust und hältst dich gegen die Umgebung am Leben.'),
    genre('g7', 'Taktik-RPG', 'Du führst ein kleines Team durch Kämpfe, in denen Position alles ist.'),
    genre('g8', 'Präzisions-Plattformer', 'Du lernst einen einzigen Sprung so gut, dass er wie ein Gespräch wirkt.'),
    genre('g9', 'Narrative Exploration', 'Du entdeckst die Geschichte durch Orte, Gegenstände und Gespräche.'),
    genre('g10', 'Physik-Sandbox', 'Du bekommst Werkzeuge statt Regeln und baust dir deine eigene Lösung.'),
    genre('g11', 'Stealth-Taktik', 'Du gewinnst, indem du unsichtbar bleibst und Pläne änderst.'),
    genre('g12', 'Management-Sim', 'Du bringst ein kleines System zum Laufen und siehst zu, wie es wächst.'),
    genre('g13', 'Rhythmus-Action', 'Deine Eingaben folgen dem Takt, und die Welt antwortet im selben Rhythmus.'),
    genre('g14', 'Soziales Deduktionsspiel', 'Du findest heraus, wem du trauen kannst, bevor die Zeit abläuft.'),
    genre('g15', 'Idle-Experiment', 'Du richtest ein System ein, das auch ohne dich weiterdenkt.'),
    genre('g16', 'Speedrun-Plattformer', 'Du optimierst deinen Weg, bis jede Bewegung sitzt.'),
  ],
  world: [
    world('w1', 'Versunkene Bibliothek', 'Das Abenteuer spielt in einer versunkenen Bibliothek, deren Regale bei Nacht wandern.'),
    world('w2', 'Wanderplanet', 'Das Abenteuer spielt auf einem Planeten, der langsam seine Umlaufbahn verlässt.'),
    world('w3', 'Stadt ohne Dunkelheit', 'Das Abenteuer spielt in einer Stadt, in der nie die Sonne untergeht.'),
    world('w4', 'Generationenschiff', 'Das Abenteuer spielt an Bord eines Generationenschiffs, das sein Ziel vergessen hat.'),
    world('w5', 'Schwebende Gärten', 'Das Abenteuer spielt zwischen schwebenden Gärten, die von alten Maschinen getragen werden.'),
    world('w6', 'Uhrwerk-Küste', 'Das Abenteuer spielt an einer Küste, an der jede Flut von einem gigantischen Uhrwerk gesteuert wird.'),
    world('w7', 'U-Bahn der Erinnerungen', 'Das Abenteuer spielt in einem U-Bahnnetz, das nur Stationen besucht, die jemand vermisst.'),
    world('w8', 'Der letzte Radiosender', 'Das Abenteuer spielt in einem Tal, in dem ein einzelner Radiosender Nachrichten aus der Zukunft sendet.'),
    world('w9', 'Insektengroße Wildnis', 'Das Abenteuer spielt in einer Wildnis, in der du so groß bist wie ein Käfer.'),
    world('w10', 'Die schlafende Stadt', 'Das Abenteuer spielt in einer Stadt, die nur erwacht, solange du dich bewegst.'),
    world('w11', 'Zug ohne Endstation', 'Das Abenteuer spielt in einem Zug, der niemals hält und dessen Waggons sich ständig neu anordnen.'),
    world('w12', 'Tiefsee-Insel', 'Das Abenteuer spielt auf einer Insel, die nur bei Ebbe auftaucht.'),
    world('w13', 'Gefrorene Grenze', 'Das Abenteuer spielt an einer Grenze aus Eis, die jedes Jahr ein Stück weiter wandert.'),
    world('w14', 'Dorf auf einem Wal', 'Das Abenteuer spielt in einem Dorf, das auf dem Rücken eines wandernden Wals gebaut wurde.'),
    world('w15', 'Gläserne Wüste', 'Das Abenteuer spielt in einer Wüste aus Glas, unter der ein zweiter Himmel sichtbar ist.'),
    world('w16', 'Archiv der Töne', 'Das Abenteuer spielt in einem Archiv, in dem jeder Gegenstand einen Ton hat, der nie wieder klingt.'),
    world('w17', 'Haus der vielen Zimmer', 'Das Abenteuer spielt in einem Haus, das innen größer ist als außen und seine Räume austauscht.'),
    world('w18', 'Die zweite Erde', 'Das Abenteuer spielt auf einer Welt, an deren Himmel eine zweite, bewohnte Erde hängt.'),
    world('w19', 'Pilzwald im Herbst', 'Das Abenteuer spielt in einem riesigen Pilzwald, in dem jedes Leuchten eine Erinnerung ist.'),
    world('w20', 'Stadt der Jahrhunderte', 'Das Abenteuer spielt in einer Stadt, in der verschiedene Jahrhunderte gleichzeitig regieren.'),
  ],
  mechanic: [
    plain('m1', 'Du nimmst dir Zeit von einer Stelle und gibst sie an einer anderen wieder aus.'),
    plain('m2', 'Du kannst genau einen Gegenstand tragen – und nichts, was du nicht berühren kannst.'),
    plain('m3', 'Jede Aktion hinterlässt eine sichtbare Spur, die später zur Lösung wird.'),
    plain('m4', 'Du überspringst deinen eigenen früheren Versuch und spielst mit ihm als Verbündetem weiter.'),
    plain('m5', 'Du tauschst Fähigkeiten mit deinen Gegnern, nachdem du sie beobachtet hast.'),
    plain('m6', 'Du baust aus dem Klang der Umgebung neue Werkzeuge.'),
    plain('m7', 'Du kannst die Schwerkraft für einen Atemzug lang in eine beliebige Richtung drehen.'),
    plain('m8', 'Alles, was du berührst, wächst – und alles, was du loslässt, vergeht.'),
    plain('m9', 'Du siehst die Welt nur durch die Augen anderer Figuren und musst sie dirigieren.'),
    plain('m10', 'Du kombinierst zwei Gegenstände, die nicht zusammenpassen, und die Welt passt sich an.'),
    plain('m11', 'Du zeichnest deinen Weg vorher auf, und dein Charakter folgt ihm ohne anzuhalten.'),
    plain('m12', 'Jeder Schritt wird zu einem kleinen Stück Boden, auf dem du später zurücklaufen kannst.'),
    plain('m13', 'Du gibst Befehle nicht direkt, sondern über eine Karte, die alle gleichzeitig lesen.'),
    plain('m14', 'Du musst deine Bewegungen mit deinem eigenen Echo synchronisieren.'),
    plain('m15', 'Du sammelst keine Punkte, sondern Gerüchte, die die Welt um dich herum wahr macht.'),
    plain('m16', 'Du kannst einen Moment rückgängig machen, aber nicht deine Erinnerung daran.'),
    plain('m17', 'Du steuerst zwei Figuren gleichzeitig mit denselben Eingaben.'),
    plain('m18', 'Du reparierst die Welt, indem du ihre Fehler absichtlich ausnutzt.'),
    plain('m19', 'Du entscheidest, was deine Figur vergisst, und verlierst damit auch Fähigkeiten.'),
    plain('m20', 'Du handelst mit einer Währung, die nur du selbst herstellen kannst.'),
    plain('m21', 'Du hinterlässt Wegweiser, die nicht dir, sondern anderen Spieler:innen helfen.'),
    plain('m22', 'Du veränderst die Regeln, indem du sie eine Zeit lang wortwörtlich nimmst.'),
  ],
  twist: [
    plain('t1', 'Jede Niederlage bleibt dauerhaft und wird zu einer neuen Ressource.'),
    plain('t2', 'Das Spiel endet nicht, wenn du stirbst – sondern wenn du aufgibst.'),
    plain('t3', 'Der Weg zurück ist immer schwieriger als der Weg nach vorn.'),
    plain('t4', 'Deine stärkste Fähigkeit funktioniert nur, wenn du sie nicht benennst.'),
    plain('t5', 'Die Welt verändert sich nur, während du schläfst.'),
    plain('t6', 'Jeder Verbündete hat ein eigenes Ziel, das nicht zu deinem passt.'),
    plain('t7', 'Es gibt keine explizite Belohnung – nur das Echo deiner Entscheidungen.'),
    plain('t8', 'Du kannst nur gewinnen, wenn du etwas verlierst, das dir etwas bedeutet.'),
    plain('t9', 'Der Gegner spielt nach denselben Regeln und lernt aus deinen Zügen.'),
    plain('t10', 'Die Karte lügt, bis du sie mit eigenen Augen widerlegst.'),
    plain('t11', 'Zeit vergeht nur, wenn du dich bewegst – auch in Gesprächen.'),
    plain('t12', 'Was du speicherst, verschwindet aus der Welt.'),
    plain('t13', 'Jede Fähigkeit, die du freischaltest, verändert auch deine Umgebung.'),
    plain('t14', 'Der wahre Fortschritt liegt darin, eine bessere Frage zu stellen.'),
    plain('t15', 'Du kannst jederzeit aufhören – und das Spiel erinnert sich daran.'),
    plain('t16', 'Die schönsten Orte sind nur erreichbar, wenn du etwas zurücklässt.'),
    plain('t17', 'Niemand im Spiel kann deinen Namen aussprechen, auch du nicht.'),
    plain('t18', 'Am Ende stellt sich heraus, dass du die Regeln selbst geschrieben hast.'),
  ],
  mood: [
    plain('a1', 'Warm und handgezeichnet, mit weichen Farben und leisen Momenten.'),
    plain('a2', 'Kühl, klar und geometrisch, mit viel Negativraum.'),
    plain('a3', 'Märchenhaft und ein wenig melancholisch, wie ein altes Bilderbuch.'),
    plain('a4', 'Roh und körnig, mit starkem Kontrast und analogen Texturen.'),
    plain('a5', 'Verspielt und leuchtend, mit runden Formen und viel Humor.'),
    plain('a6', 'Ruhig und meditativ, mit langsamen Übergängen und viel Naturgeräusch.'),
    plain('a7', 'Futuristisch, aber gemütlich – wie eine Raumstation mit Teppich.'),
    plain('a8', 'Verträumt und surreal, mit unerwarteten Größenverhältnissen.'),
    plain('a9', 'Nüchtern und dokumentarisch, als würdest du ein echtes Archiv öffnen.'),
    plain('a10', 'Theatralisch und elegant, mit Bühnenlicht und starken Silhouetten.'),
    plain('a11', 'Herbstlich und nostalgisch, mit goldenem Licht und langen Schatten.'),
    plain('a12', 'Monochrom mit einem einzigen kräftigen Akzent pro Szene.'),
    plain('a13', 'Lebendig und rhythmisch, mit Mustern, die sich ständig weiterentwickeln.'),
    plain('a14', 'Still und weit, mit viel Himmel und kleinen Figuren.'),
    plain('a15', 'Skurril und liebevoll, mit schrulligen Details und trockenem Witz.'),
    plain('a16', 'Elegant und geheimnisvoll, mit tiefen Schatten und wenigen Lichtquellen.'),
  ],
  constraint: [
    plain('c1', 'Nur eine einzige Eingabe.'),
    plain('c2', 'Kein Text im gesamten Spiel.'),
    plain('c3', 'Alles spielt in einem einzigen Raum.'),
    plain('c4', 'Eine Partie dauert höchstens zehn Minuten.'),
    plain('c5', 'Es gibt keinen Kampf.'),
    plain('c6', 'Die Kamera steht still.'),
    plain('c7', 'Der Tod ist der zentrale Teil des Spiels.'),
    plain('c8', 'Alles, was du siehst, ist auch benutzbar.'),
    plain('c9', 'Kein Menü, kein Tutorial.'),
    plain('c10', 'Zwei Figuren, aber nur ein Körper.'),
    plain('c11', 'Die Welt ist nur schwarz und weiß – bis auf eine Farbe.'),
    plain('c12', 'Jede Ebene ist ein einziger Bildschirm.'),
    plain('c13', 'Der Boden existiert nicht.'),
    plain('c14', 'Alles wird rückwärts erzählt.'),
    plain('c15', 'Es gibt genau einen Gegner, und er ist überall.'),
    plain('c16', 'Man kann nichts mitnehmen.'),
  ],
};

export const QUESTIONS: string[] = [
  'Welche Entscheidung würden Spieler:innen noch ihren Freunden erzählen?',
  'Was passiert, wenn man die Kernmechanik absichtlich falsch benutzt?',
  'Welche Emotion soll der erste Bildschirm auslösen?',
  'Wie fühlt sich das Spiel in den letzten fünf Minuten an?',
  'Welche Regel kannst du streichen, ohne dass das Spiel verliert?',
  'Womit können Spieler:innen prahlen?',
  'Was sieht man auf einem Screenshot, der sofort neugierig macht?',
  'Welcher Moment verdient einen eigenen Sound?',
  'Wovor haben die Figuren Angst – und wie zeigt sich das ohne Worte?',
  'Was macht das Spiel beim ersten Mal anders als alles davor?',
  'Welche Belohnung ist schöner: die, die du bekommst, oder die, die du erkennst?',
  'Wie erklärt das Spiel seine Regeln, ohne es zu sagen?',
  'Welche Kleinigkeit würden Spieler:innen nach zehn Minuten lieben?',
  'Was passiert, wenn die Kernmechanik auf die Spitze getrieben wird?',
  'Welche Rolle spielt Zeit in deinem Spiel?',
  'Womit beginnt eine neue Partie – mit einer Frage oder mit einer Möglichkeit?',
  'Welches Geräusch fehlt dir, wenn du nur an den Ort denkst?',
  'Was wäre die überraschendste, aber trotzdem faire Lösung?',
  'Wie würde ein Kind diese Idee weiterspinnen?',
  'Welche eine Szene willst du unbedingt bauen?',
];
