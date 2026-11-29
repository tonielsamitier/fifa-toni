// ---------------------------------------------------------------------------
//  La base de datos maestra del juego: 8 ligas y 8 clubes por liga (64 equipos).
//
//  Es el único sitio donde viven los nombres y las equipaciones, para que todo
//  el juego hable el mismo idioma: el creador del entrenador (elegir liga y
//  club), la presentación del fichaje y los partidos. Ningún otro archivo debe
//  escribir colores de club a mano.
//
//  Cada club es:
//    id              texto corto y estable, el que se guarda en localStorage
//    nombre          el nombre que se lee en pantalla
//    liga            el id de la liga a la que pertenece
//    colorPrimario   el color del cuerpo de la camiseta, en hexadecimal
//    colorSecundario el segundo color de la equipación, en hexadecimal
//    patron          cómo está cortada la camiseta (ver PATRONES)
//    detalle         (opcional) qué forma tiene la franja cuando el patrón es
//                    franjaHorizontal: 'pecho' | 'diagonal' | 'central' | 'chevron'
//    banda           (opcional) una banda extra sobre una camiseta lisa ('central')
//    colorTercero    (opcional) un tercer color dentro de la franja
//
//  Los cinco patrones son los que pidió la persona:
//    lisa                 el color primario, con cuello y puños del secundario
//    franjasVerticales    rayas verticales alternas (Barça, Milan, Newcastle…)
//    franjaHorizontal     una franja: en el pecho, en diagonal, central o en V
//    mitades              mitad izquierda de un color, mitad derecha del otro
//    mangasContrastadas   cuerpo de un color y las mangas del otro (Arsenal…)
//
//  Cada liga es:
//    id       texto corto y estable
//    nombre   el nombre que se lee en pantalla
//    bandera  qué bandera hay que dibujar (la pinta src/escudos.js)
//
//  Solo son datos: este archivo no toca el DOM, ni el canvas, ni localStorage.
// ---------------------------------------------------------------------------

export const PATRONES = ['lisa', 'franjasVerticales', 'franjaHorizontal', 'mitades', 'mangasContrastadas'];

export const LIGAS = [
  { id: 'espana',      nombre: 'España',      bandera: 'espana',      zona: 'Europa' },
  { id: 'italia',      nombre: 'Italia',      bandera: 'italia',      zona: 'Europa' },
  { id: 'francia',     nombre: 'Francia',     bandera: 'francia',     zona: 'Europa' },
  { id: 'inglaterra',  nombre: 'Inglaterra',  bandera: 'inglaterra',  zona: 'Europa' },
  { id: 'alemania',    nombre: 'Alemania',    bandera: 'alemania',    zona: 'Europa' },
  { id: 'holanda',     nombre: 'Holanda',     bandera: 'holanda',     zona: 'Europa' },
  { id: 'portugal',    nombre: 'Portugal',    bandera: 'portugal',    zona: 'Europa' },
  { id: 'resto',       nombre: 'Resto',       bandera: 'union-europea', zona: 'Unión Europea' }
];

export const EQUIPOS = [
  // ---------------------------------------------------------------- España
  // azul y grana, rayas verticales
  { id: 'esp-barcelona',  nombre: 'FC Barcelona',      liga: 'espana', patron: 'franjasVerticales', colorPrimario: '#004D98', colorSecundario: '#A50044' },
  // blanco liso
  { id: 'esp-madrid',     nombre: 'Real Madrid',       liga: 'espana', patron: 'lisa',               colorPrimario: '#FFFFFF', colorSecundario: '#6F4E9C' },
  // rojo y blanco a rayas
  { id: 'esp-atletico',   nombre: 'Atlético de Madrid', liga: 'espana', patron: 'franjasVerticales', colorPrimario: '#CB3524', colorSecundario: '#FFFFFF' },
  { id: 'esp-athletic',   nombre: 'Athletic Bilbao',   liga: 'espana', patron: 'franjasVerticales', colorPrimario: '#EE2523', colorSecundario: '#FFFFFF' },
  { id: 'esp-sociedad',   nombre: 'Real Sociedad',     liga: 'espana', patron: 'franjasVerticales', colorPrimario: '#0067B1', colorSecundario: '#FFFFFF' },
  // blanco con detalles rojos
  { id: 'esp-sevilla',    nombre: 'Sevilla',           liga: 'espana', patron: 'lisa',               colorPrimario: '#FFFFFF', colorSecundario: '#D81920' },
  { id: 'esp-betis',      nombre: 'Betis',             liga: 'espana', patron: 'franjasVerticales', colorPrimario: '#00954C', colorSecundario: '#FFFFFF' },
  // amarillo liso
  { id: 'esp-villarreal', nombre: 'Villarreal',        liga: 'espana', patron: 'lisa',               colorPrimario: '#FFE667', colorSecundario: '#005187' },

  // ---------------------------------------------------------------- Italia
  { id: 'ita-milan',      nombre: 'AC Milan',          liga: 'italia', patron: 'franjasVerticales', colorPrimario: '#FB090B', colorSecundario: '#101010' },
  { id: 'ita-inter',      nombre: 'Inter de Milán',    liga: 'italia', patron: 'franjasVerticales', colorPrimario: '#0068A8', colorSecundario: '#101010' },
  { id: 'ita-juventus',   nombre: 'Juventus',          liga: 'italia', patron: 'franjasVerticales', colorPrimario: '#FFFFFF', colorSecundario: '#101010' },
  // granate liso
  { id: 'ita-roma',       nombre: 'AS Roma',           liga: 'italia', patron: 'lisa',               colorPrimario: '#8E1F2F', colorSecundario: '#F0BC42' },
  // celeste liso
  { id: 'ita-lazio',      nombre: 'Lazio',             liga: 'italia', patron: 'lisa',               colorPrimario: '#87D8F7', colorSecundario: '#FFFFFF' },
  { id: 'ita-atalanta',   nombre: 'Atalanta',          liga: 'italia', patron: 'franjasVerticales', colorPrimario: '#1E71B8', colorSecundario: '#101010' },
  // azul con franja blanca, roja y negra en el pecho
  { id: 'ita-sampdoria',  nombre: 'Sampdoria',         liga: 'italia', patron: 'franjaHorizontal', detalle: 'pecho',   colorPrimario: '#1B4C97', colorSecundario: '#FFFFFF', colorTercero: '#E2001A' },
  { id: 'ita-como',       nombre: 'Como',              liga: 'italia', patron: 'lisa',               colorPrimario: '#003B7A', colorSecundario: '#FFFFFF' },

  // ---------------------------------------------------------------- Francia
  // azul oscuro con la banda central roja
  { id: 'fra-psg',        nombre: 'PSG',               liga: 'francia', patron: 'lisa', banda: 'central', colorPrimario: '#004170', colorSecundario: '#DA291C' },
  // diagonal roja y blanca
  { id: 'fra-monaco',     nombre: 'Mónaco',            liga: 'francia', patron: 'franjaHorizontal', detalle: 'diagonal', colorPrimario: '#E51B22', colorSecundario: '#FFFFFF' },
  { id: 'fra-lille',      nombre: 'Lille',             liga: 'francia', patron: 'lisa',               colorPrimario: '#E01E13', colorSecundario: '#292F6B' },
  // blanco con detalles celestes
  { id: 'fra-marsella',   nombre: 'Ol. Marsella',      liga: 'francia', patron: 'lisa',               colorPrimario: '#FFFFFF', colorSecundario: '#2FAEE0' },
  { id: 'fra-lyon',       nombre: 'Ol. Lyon',          liga: 'francia', patron: 'lisa',               colorPrimario: '#FFFFFF', colorSecundario: '#1A3D8F' },
  // azul marino con la V blanca en el pecho
  { id: 'fra-burdeos',    nombre: 'Burdeos',           liga: 'francia', patron: 'franjaHorizontal', detalle: 'chevron',  colorPrimario: '#0A1E5A', colorSecundario: '#FFFFFF' },
  { id: 'fra-auxerre',    nombre: 'Auxerre',           liga: 'francia', patron: 'lisa',               colorPrimario: '#FFFFFF', colorSecundario: '#1B4A9C' },
  // rayas rojas y negras
  { id: 'fra-niza',       nombre: 'Niza',              liga: 'francia', patron: 'franjasVerticales', colorPrimario: '#C8102E', colorSecundario: '#101820' },

  // ---------------------------------------------------------------- Inglaterra
  // cuerpo rojo, mangas blancas
  { id: 'ing-arsenal',    nombre: 'Arsenal',           liga: 'inglaterra', patron: 'mangasContrastadas', colorPrimario: '#EF0107', colorSecundario: '#FFFFFF' },
  { id: 'ing-chelsea',    nombre: 'Chelsea',           liga: 'inglaterra', patron: 'lisa',               colorPrimario: '#034694', colorSecundario: '#FFFFFF' },
  { id: 'ing-united',     nombre: 'Manchester United', liga: 'inglaterra', patron: 'lisa',               colorPrimario: '#DA291C', colorSecundario: '#101820' },
  { id: 'ing-city',       nombre: 'Manchester City',   liga: 'inglaterra', patron: 'lisa',               colorPrimario: '#6CABDD', colorSecundario: '#FFFFFF' },
  { id: 'ing-liverpool',  nombre: 'Liverpool',         liga: 'inglaterra', patron: 'lisa',               colorPrimario: '#C8102E', colorSecundario: '#FFFFFF' },
  { id: 'ing-tottenham',  nombre: 'Tottenham',         liga: 'inglaterra', patron: 'lisa',               colorPrimario: '#FFFFFF', colorSecundario: '#132257' },
  // rayas negras y blancas
  { id: 'ing-newcastle',  nombre: 'Newcastle',         liga: 'inglaterra', patron: 'franjasVerticales', colorPrimario: '#241F20', colorSecundario: '#FFFFFF' },
  // cuerpo granate, mangas celestes
  { id: 'ing-villa',      nombre: 'Aston Villa',       liga: 'inglaterra', patron: 'mangasContrastadas', colorPrimario: '#670E36', colorSecundario: '#95BFE5' },

  // ---------------------------------------------------------------- Alemania
  { id: 'ale-bayern',     nombre: 'Bayern Múnich',     liga: 'alemania', patron: 'lisa',               colorPrimario: '#DC052D', colorSecundario: '#FFFFFF' },
  // amarillo liso
  { id: 'ale-dortmund',   nombre: 'Borussia Dortmund', liga: 'alemania', patron: 'lisa',               colorPrimario: '#FDE100', colorSecundario: '#101820' },
  // negro y rojo
  { id: 'ale-leverkusen', nombre: 'Bayer Leverkusen',  liga: 'alemania', patron: 'lisa',               colorPrimario: '#101820', colorSecundario: '#E32221' },
  { id: 'ale-leipzig',    nombre: 'RB Leipzig',        liga: 'alemania', patron: 'lisa',               colorPrimario: '#FFFFFF', colorSecundario: '#DD0741' },
  { id: 'ale-kaiserslautern', nombre: 'Kaiserslautern', liga: 'alemania', patron: 'lisa',              colorPrimario: '#E2001A', colorSecundario: '#FFFFFF' },
  // blanco y azul a rayas
  { id: 'ale-hamburgo',   nombre: 'Hamburgo',          liga: 'alemania', patron: 'franjasVerticales', colorPrimario: '#FFFFFF', colorSecundario: '#0A4EA2' },
  { id: 'ale-bremen',     nombre: 'Werder Bremen',     liga: 'alemania', patron: 'franjasVerticales', colorPrimario: '#1D9053', colorSecundario: '#FFFFFF' },
  { id: 'ale-schalke',    nombre: 'Schalke 04',        liga: 'alemania', patron: 'lisa',               colorPrimario: '#004D9D', colorSecundario: '#FFFFFF' },

  // ---------------------------------------------------------------- Holanda
  { id: 'hol-psv',        nombre: 'PSV',               liga: 'holanda', patron: 'franjasVerticales', colorPrimario: '#ED1C24', colorSecundario: '#FFFFFF' },
  // blanca con la franja vertical ancha roja en el centro
  { id: 'hol-ajax',       nombre: 'Ajax',              liga: 'holanda', patron: 'franjaHorizontal', detalle: 'central',  colorPrimario: '#FFFFFF', colorSecundario: '#D2122E' },
  // mitad roja, mitad blanca
  { id: 'hol-feyenoord',  nombre: 'Feyenoord',         liga: 'holanda', patron: 'mitades',            colorPrimario: '#E21E25', colorSecundario: '#FFFFFF' },
  { id: 'hol-utrecht',    nombre: 'Utrecht',           liga: 'holanda', patron: 'lisa',               colorPrimario: '#D3002C', colorSecundario: '#FFFFFF' },
  { id: 'hol-az',         nombre: 'AZ Alkmaar',        liga: 'holanda', patron: 'lisa',               colorPrimario: '#E4002B', colorSecundario: '#FFFFFF' },
  { id: 'hol-nac',        nombre: 'NAC Breda',         liga: 'holanda', patron: 'lisa',               colorPrimario: '#FFD100', colorSecundario: '#101820' },
  { id: 'hol-twente',     nombre: 'Twente',            liga: 'holanda', patron: 'lisa',               colorPrimario: '#E2001A', colorSecundario: '#FFFFFF' },
  { id: 'hol-groningen',  nombre: 'Groningen',         liga: 'holanda', patron: 'franjasVerticales', colorPrimario: '#009B48', colorSecundario: '#FFFFFF' },

  // ---------------------------------------------------------------- Portugal
  { id: 'por-oporto',     nombre: 'Oporto',            liga: 'portugal', patron: 'franjasVerticales', colorPrimario: '#0033A0', colorSecundario: '#FFFFFF' },
  { id: 'por-benfica',    nombre: 'Benfica',           liga: 'portugal', patron: 'lisa',               colorPrimario: '#E30613', colorSecundario: '#FFFFFF' },
  { id: 'por-sporting',   nombre: 'Sporting de Lisboa', liga: 'portugal', patron: 'franjasVerticales', colorPrimario: '#008057', colorSecundario: '#FFFFFF' },
  // cuerpo rojo, mangas blancas
  { id: 'por-braga',      nombre: 'Braga',             liga: 'portugal', patron: 'mangasContrastadas', colorPrimario: '#E4002B', colorSecundario: '#FFFFFF' },
  { id: 'por-guimaraes',  nombre: 'Guimarães',         liga: 'portugal', patron: 'lisa',               colorPrimario: '#FFFFFF', colorSecundario: '#101820' },
  // verde y rojo a rayas
  { id: 'por-maritimo',   nombre: 'Marítimo',          liga: 'portugal', patron: 'franjasVerticales', colorPrimario: '#00713C', colorSecundario: '#E30613' },
  { id: 'por-estoril',    nombre: 'Estoril',           liga: 'portugal', patron: 'lisa',               colorPrimario: '#FFD700', colorSecundario: '#004B8D' },
  { id: 'por-rioave',     nombre: 'Rio Ave',           liga: 'portugal', patron: 'lisa',               colorPrimario: '#007A33', colorSecundario: '#FFFFFF' },

  // ------------------------------------------------- Resto (Unión Europea)
  // azul y negro a rayas
  { id: 'res-brujas',     nombre: 'Brujas',            liga: 'resto', patron: 'franjasVerticales', colorPrimario: '#005AA9', colorSecundario: '#101820' },
  // blanco con detalles rojos
  { id: 'res-salzburgo',  nombre: 'Salzburgo',         liga: 'resto', patron: 'lisa',               colorPrimario: '#FFFFFF', colorSecundario: '#E2001A' },
  // mitad roja, mitad amarilla
  { id: 'res-galatasaray', nombre: 'Galatasaray',      liga: 'resto', patron: 'mitades',            colorPrimario: '#E30A17', colorSecundario: '#FDB912' },
  // azul y blanco a rayas
  { id: 'res-goteborg',   nombre: 'Göteborg',          liga: 'resto', patron: 'franjasVerticales', colorPrimario: '#004B9A', colorSecundario: '#FFFFFF' },
  { id: 'res-rosenborg',  nombre: 'Rosenborg',         liga: 'resto', patron: 'lisa',               colorPrimario: '#FFFFFF', colorSecundario: '#101820' },
  // rojo y azul
  { id: 'res-steaua',     nombre: 'Steaua Bucarest',   liga: 'resto', patron: 'lisa',               colorPrimario: '#E2001A', colorSecundario: '#0033A0' },
  { id: 'res-cska',       nombre: 'CSKA Moscú',        liga: 'resto', patron: 'lisa',               colorPrimario: '#E2001A', colorSecundario: '#0033A0' },
  // rojo y blanco a rayas
  { id: 'res-estrella',   nombre: 'Estrella Roja',     liga: 'resto', patron: 'franjasVerticales', colorPrimario: '#D40000', colorSecundario: '#FFFFFF' }
];

export const TOTAL_LIGAS = LIGAS.length;
export const TOTAL_EQUIPOS = EQUIPOS.length;

// Una liga por su id (o null si el id no existe).
export function ligaPorId(id) {
  return LIGAS.find((l) => l.id === id) || null;
}

// Los 8 clubes de una liga, en el orden en el que se escribieron aquí.
export function equiposDeLiga(ligaId) {
  return EQUIPOS.filter((e) => e.liga === ligaId);
}

// Un club por su id (o null). Es lo que se guarda en localStorage, así que un
// id desconocido significa que el club ya no está en la lista.
export function equipoPorId(id) {
  return EQUIPOS.find((e) => e.id === id) || null;
}

// La posición de una liga dentro del carrusel (-1 si no existe).
export function indiceDeLiga(id) {
  return LIGAS.findIndex((l) => l.id === id);
}

// El sitio de un club dentro de su liga, en orden de lista.
export function equiposOrdenados(ligaId) {
  return equiposDeLiga(ligaId);
}

// El patrón de un club, con 'lisa' por si algún día falta el campo: así el
// dibujado nunca se queda sin saber qué hacer.
export function patronDe(equipo) {
  if (!equipo || !equipo.patron) return 'lisa';
  return PATRONES.indexOf(equipo.patron) === -1 ? 'lisa' : equipo.patron;
}

// ---------------------------------------------------------------------------
//  Las plantillas de verdad: 64 clubes x 7 futbolistas = 448 jugadores.
//
//  Cada club trae sus siete, en el orden en el que juegan (1 portero, 2
//  defensas, 2 medios y 2 delanteros), con su puesto tal cual -GK es portero,
//  DEF defensa, MID medio y FWD delantero- y su nivel: 50 (normal), 75 (bueno),
//  90 (muy bueno) o 100 (estrella). El nivel es lo que hace que un 90 corra y
//  acierte más y que su equipo gane más partidos simulados.
//
//  La forma corta ['nombre', 'puesto', nivel] es a propósito: así la lista se
//  lee de un vistazo y se puede contar de siete en siete. Este es el único
//  sitio del juego donde viven los nombres de los futbolistas.
// ---------------------------------------------------------------------------
export const PLANTILLAS = {
  // ---------------------------------------------------------------- España
  'esp-barcelona': [['Joan García', 'GK', 75], ['Cubarsí', 'DEF', 90], ['Koundé', 'DEF', 75], ['Pedri', 'MID', 90], ['Rodri', 'MID', 90], ['Lamine Yamal', 'FWD', 100], ['Raphinha', 'FWD', 90]],
  'esp-madrid': [['Courtois', 'GK', 90], ['Rüdiger', 'DEF', 75], ['Huijsen', 'DEF', 75], ['Bellingham', 'MID', 90], ['Valverde', 'MID', 75], ['Vinícius Jr', 'FWD', 90], ['Mbappé', 'FWD', 100]],
  'esp-atletico': [['Oblak', 'GK', 90], ['Giménez', 'DEF', 75], ['Le Normand', 'DEF', 75], ['Barrios', 'MID', 75], ['Baena', 'MID', 75], ['Julián Álvarez', 'FWD', 90], ['Griezmann', 'FWD', 90]],
  'esp-athletic': [['Unai Simón', 'GK', 90], ['Vivian', 'DEF', 50], ['Paredes', 'DEF', 50], ['Sancet', 'MID', 50], ['Jauregizar', 'MID', 50], ['Nico Williams', 'FWD', 90], ['Iñaki Williams', 'FWD', 75]],
  'esp-sociedad': [['Remiro', 'GK', 75], ['Jon Martín', 'DEF', 50], ['Aramburu', 'DEF', 50], ['Carlos Soler', 'MID', 50], ['Sučić', 'MID', 50], ['Take Kubo', 'FWD', 75], ['Oyarzabal', 'FWD', 75]],
  'esp-sevilla': [['Nyland', 'GK', 50], ['Badé', 'DEF', 50], ['Salas', 'DEF', 50], ['Agoumé', 'MID', 50], ['Sow', 'MID', 50], ['Lukebakio', 'FWD', 75], ['Isaac Romero', 'FWD', 50]],
  'esp-betis': [['Álvaro Valles', 'GK', 75], ['Bartra', 'DEF', 50], ['Natan', 'DEF', 50], ['Isco', 'MID', 75], ['Fornals', 'MID', 50], ['Antony', 'FWD', 75], ['Cucho Hernández', 'FWD', 50]],
  'esp-villarreal': [['Luiz Júnior', 'GK', 75], ['Foyth', 'DEF', 75], ['Logan Costa', 'DEF', 75], ['Parejo', 'MID', 75], ['Pape Gueye', 'MID', 75], ['Gerard Moreno', 'FWD', 75], ['Ayoze Pérez', 'FWD', 75]],

  // ---------------------------------------------------------------- Italia
  'ita-milan': [['Maignan', 'GK', 75], ['Tomori', 'DEF', 75], ['Pavlovic', 'DEF', 75], ['Reijnders', 'MID', 75], ['Fofana', 'MID', 75], ['Rafael Leão', 'FWD', 90], ['Pulisic', 'FWD', 75]],
  'ita-inter': [['Sommer', 'GK', 75], ['Bastoni', 'DEF', 90], ['Dimarco', 'DEF', 75], ['Barella', 'MID', 90], ['Çalhanoğlu', 'MID', 75], ['Lautaro Martínez', 'FWD', 100], ['Marcus Thuram', 'FWD', 90]],
  'ita-juventus': [['Vicario', 'GK', 75], ['Bremer', 'DEF', 90], ['Cambiaso', 'DEF', 75], ['Koopmeiners', 'MID', 50], ['Khéphren Thuram', 'MID', 75], ['Vlahović', 'FWD', 90], ['Kenan Yıldız', 'FWD', 75]],
  'ita-roma': [['Svilar', 'GK', 75], ['Mancini', 'DEF', 75], ['Ndicka', 'DEF', 75], ['Koné', 'MID', 75], ['Pellegrini', 'MID', 50], ['Dybala', 'FWD', 90], ['Dovbyk', 'FWD', 75]],
  'ita-lazio': [['Provedel', 'GK', 50], ['Gila', 'DEF', 50], ['Romagnoli', 'DEF', 50], ['Guendouzi', 'MID', 50], ['Rovella', 'MID', 50], ['Zaccagni', 'FWD', 50], ['Castellanos', 'FWD', 50]],
  'ita-atalanta': [['Carnesecchi', 'GK', 50], ['Hien', 'DEF', 50], ['Scalvini', 'DEF', 50], ['Éderson', 'MID', 75], ['De Ketelaere', 'MID', 75], ['Lookman', 'FWD', 75], ['Retegui', 'FWD', 75]],
  'ita-sampdoria': [['Silvestri', 'GK', 50], ['Ferrari', 'DEF', 50], ['Riccio', 'DEF', 50], ['Bellemo', 'MID', 50], ['Meulensteen', 'MID', 50], ['Tutino', 'FWD', 50], ['Coda', 'FWD', 50]],
  'ita-como': [['Reina', 'GK', 50], ['Dossena', 'DEF', 50], ['Kempf', 'DEF', 50], ['Nico Paz', 'MID', 75], ['Sergi Roberto', 'MID', 50], ['Cutrone', 'FWD', 50], ['Belotti', 'FWD', 50]],

  // --------------------------------------------------------------- Francia
  'fra-psg': [['Chevalier', 'GK', 75], ['Marquinhos', 'DEF', 90], ['Achraf Hakimi', 'DEF', 90], ['Vitinha', 'MID', 90], ['João Neves', 'MID', 90], ['Dembélé', 'FWD', 100], ['Kvaratskhelia', 'FWD', 100]],
  'fra-monaco': [['Hrádecký', 'GK', 50], ['Dier', 'DEF', 50], ['Vanderson', 'DEF', 50], ['Zakaria', 'MID', 50], ['Lamine Camara', 'MID', 50], ['Minamino', 'FWD', 50], ['Balogun', 'FWD', 50]],
  'fra-lille': [['Özer', 'GK', 50], ['Diakité', 'DEF', 50], ['Alexsandro', 'DEF', 50], ['André', 'MID', 50], ['Bouaddi', 'MID', 75], ['Zhegrova', 'FWD', 50], ['Jonathan David', 'FWD', 90]],
  'fra-marsella': [['Rulli', 'GK', 75], ['Balerdi', 'DEF', 50], ['Murillo', 'DEF', 50], ['Højbjerg', 'MID', 75], ['Rabiot', 'MID', 75], ['Greenwood', 'FWD', 75], ['Gouiri', 'FWD', 75]],
  'fra-lyon': [['Perri', 'GK', 50], ['Niakhaté', 'DEF', 75], ['Tagliafico', 'DEF', 75], ['Tolisso', 'MID', 75], ['Cherki', 'MID', 90], ['Lacazette', 'FWD', 75], ['Mikautadze', 'FWD', 75]],
  'fra-burdeos': [['Diabaté', 'GK', 50], ['Grillot', 'DEF', 50], ['Bai', 'DEF', 50], ['Louveau', 'MID', 50], ['Depussay', 'MID', 50], ['Carroll', 'FWD', 50], ['Merdji', 'FWD', 50]],
  'fra-auxerre': [['Paul Nardi', 'GK', 50], ['Tuanzebe', 'DEF', 50], ['Diomandé', 'DEF', 50], ['Faivre', 'MID', 75], ['Ahamada', 'MID', 50], ['Sinayoko', 'FWD', 50], ['Cameron Archer', 'FWD', 50]],
  'fra-niza': [['Bulka', 'GK', 75], ['Dante', 'DEF', 50], ['Bombito', 'DEF', 75], ['Rosario', 'MID', 50], ['Ndombele', 'MID', 75], ['Guessand', 'FWD', 75], ['Moffi', 'FWD', 50]],

  // ------------------------------------------------------------- Inglaterra
  'ing-arsenal': [['David Raya', 'GK', 75], ['Saliba', 'DEF', 90], ['Gabriel', 'DEF', 90], ['Ødegaard', 'MID', 90], ['Declan Rice', 'MID', 90], ['Bukayo Saka', 'FWD', 90], ['Havertz', 'FWD', 75]],
  'ing-chelsea': [['Robert Sánchez', 'GK', 50], ['Colwill', 'DEF', 75], ['Cucurella', 'DEF', 75], ['Cole Palmer', 'MID', 90], ['Caicedo', 'MID', 90], ['João Pedro', 'FWD', 75], ['Nkunku', 'FWD', 75]],
  'ing-united': [['Onana', 'GK', 75], ['De Ligt', 'DEF', 75], ['Lisandro Martínez', 'DEF', 75], ['Bruno Fernandes', 'MID', 90], ['Mainoo', 'MID', 75], ['Rashford', 'FWD', 75], ['Højlund', 'FWD', 75]],
  'ing-city': [['Donnarumma', 'GK', 90], ['Rúben Dias', 'DEF', 90], ['Gvardiol', 'DEF', 90], ['Foden', 'MID', 90], ['Cherki', 'MID', 90], ['Haaland', 'FWD', 100], ['Marmoush', 'FWD', 90]],
  'ing-liverpool': [['Alisson', 'GK', 90], ['Van Dijk', 'DEF', 90], ['Konaté', 'DEF', 75], ['Wirtz', 'MID', 90], ['Szoboszlai', 'MID', 75], ['Mohamed Salah', 'FWD', 100], ['Alexander Isak', 'FWD', 90]],
  'ing-tottenham': [['Kinsky', 'GK', 50], ['Romero', 'DEF', 90], ['Van de Ven', 'DEF', 75], ['Maddison', 'MID', 75], ['Kulusevski', 'MID', 75], ['Son', 'FWD', 90], ['Solanke', 'FWD', 75]],
  'ing-newcastle': [['Pope', 'GK', 75], ['Botman', 'DEF', 50], ['Hall', 'DEF', 50], ['Bruno Guimarães', 'MID', 90], ['Tonali', 'MID', 75], ['Anthony Gordon', 'FWD', 90], ['Harvey Barnes', 'FWD', 75]],
  'ing-villa': [['Dibu Martínez', 'GK', 90], ['Pau Torres', 'DEF', 75], ['Konsa', 'DEF', 75], ['Tielemans', 'MID', 75], ['Morgan Rogers', 'MID', 75], ['Ollie Watkins', 'FWD', 90], ['Nicolas Jackson', 'FWD', 75]],

  // --------------------------------------------------------------- Alemania
  'ale-bayern': [['Neuer', 'GK', 75], ['Upamecano', 'DEF', 75], ['Alphonso Davies', 'DEF', 90], ['Kimmich', 'MID', 90], ['Musiala', 'MID', 90], ['Harry Kane', 'FWD', 100], ['Olise', 'FWD', 100]],
  'ale-dortmund': [['Kobel', 'GK', 90], ['Schlotterbeck', 'DEF', 75], ['Anton', 'DEF', 75], ['Felix Nmecha', 'MID', 75], ['Brandt', 'MID', 75], ['Adeyemi', 'FWD', 75], ['Guirassy', 'FWD', 90]],
  'ale-leverkusen': [['Flekken', 'GK', 75], ['Tah', 'DEF', 75], ['Tapsoba', 'DEF', 75], ['Xhaka', 'MID', 75], ['Palacios', 'MID', 75], ['Frimpong', 'FWD', 75], ['Boniface', 'FWD', 75]],
  'ale-leipzig': [['Gulácsi', 'GK', 75], ['Lukeba', 'DEF', 75], ['Orban', 'DEF', 75], ['Xavi Simons', 'MID', 90], ['Vermeeren', 'MID', 75], ['Šeško', 'FWD', 75], ['Openda', 'FWD', 75]],
  'ale-kaiserslautern': [['Krahl', 'GK', 50], ['Elvedi', 'DEF', 50], ['Tomiak', 'DEF', 50], ['Ritter', 'MID', 50], ['Kaloc', 'MID', 50], ['Ache', 'FWD', 50], ['Hanslik', 'FWD', 50]],
  'ale-hamburgo': [['Heuer Fernandes', 'GK', 50], ['Schonlau', 'DEF', 50], ['Muheim', 'DEF', 50], ['Reis', 'MID', 50], ['Karabec', 'MID', 50], ['Glatzel', 'FWD', 50], ['Dompé', 'FWD', 50]],
  'ale-bremen': [['Zetterer', 'GK', 50], ['Friedl', 'DEF', 50], ['Stark', 'DEF', 50], ['Stage', 'MID', 50], ['Schmid', 'MID', 75], ['Ducksch', 'FWD', 75], ['Njinmah', 'FWD', 50]],
  'ale-schalke': [['Karius', 'GK', 50], ['Katić', 'DEF', 50], ['Gosens', 'DEF', 75], ['Ljubičić', 'MID', 50], ['Hwang Hee-chan', 'MID', 75], ['Edin Džeko', 'FWD', 75], ['Karaman', 'FWD', 50]],

  // ---------------------------------------------------------------- Holanda
  'hol-psv': [['Benítez', 'GK', 75], ['Boscagli', 'DEF', 75], ['Dest', 'DEF', 75], ['Tillman', 'MID', 75], ['Saibari', 'MID', 75], ['Ricardo Pepi', 'FWD', 50], ['Bakayoko', 'FWD', 75]],
  'hol-ajax': [['Pasveer', 'GK', 50], ['Hato', 'DEF', 75], ['Sutalo', 'DEF', 75], ['Henderson', 'MID', 75], ['Taylor', 'MID', 75], ['Mika Godts', 'FWD', 75], ['Brobbey', 'FWD', 75]],
  'hol-feyenoord': [['Wellenreuther', 'GK', 50], ['Hancko', 'DEF', 75], ['Trauner', 'DEF', 50], ['Timber', 'MID', 75], ['Hwang In-beom', 'MID', 75], ['Ayase Ueda', 'FWD', 50], ['Paixão', 'FWD', 50]],
  'hol-utrecht': [['Barkas', 'GK', 50], ['Viergever', 'DEF', 50], ['El Karouani', 'DEF', 50], ['Aaronson', 'MID', 50], ['Iqbal', 'MID', 50], ['Cathline', 'FWD', 50], ['Min', 'FWD', 50]],
  'hol-az': [['Owusu-Oduro', 'GK', 50], ['Goes', 'DEF', 50], ['Wolfe', 'DEF', 50], ['Clasie', 'MID', 50], ['Mijnans', 'MID', 50], ['Troy Parrott', 'FWD', 75], ['Van Bommel', 'FWD', 50]],
  'hol-nac': [['Bielica', 'GK', 50], ['Greiml', 'DEF', 50], ['Kemper', 'DEF', 50], ['Leemans', 'MID', 50], ['Sauer', 'MID', 50], ['Ómarsson', 'FWD', 50], ['Kostorz', 'FWD', 50]],
  'hol-twente': [['Unnerstall', 'GK', 75], ['Hilgers', 'DEF', 50], ['Salah-Eddine', 'DEF', 50], ['Steijn', 'MID', 75], ['Vlap', 'MID', 50], ['Lammers', 'FWD', 50], ['Rots', 'FWD', 50]],
  'hol-groningen': [['Vaessen', 'GK', 50], ['Blokzijl', 'DEF', 50], ['Peersman', 'DEF', 50], ['Hove', 'MID', 50], ['Schreuders', 'MID', 50], ['Postema', 'FWD', 50], ['Van Bergen', 'FWD', 50]],

  // --------------------------------------------------------------- Portugal
  'por-oporto': [['Diogo Costa', 'GK', 90], ['Nehuén Pérez', 'DEF', 75], ['Moura', 'DEF', 75], ['Varela', 'MID', 75], ['Nico González', 'MID', 75], ['Samu Omorodion', 'FWD', 75], ['Galeno', 'FWD', 50]],
  'por-benfica': [['Trubin', 'GK', 75], ['António Silva', 'DEF', 75], ['Carreras', 'DEF', 75], ['Kökçü', 'MID', 75], ['Aursnes', 'MID', 50], ['Di María', 'FWD', 75], ['Pavlidis', 'FWD', 75]],
  'por-sporting': [['Franco Israel', 'GK', 50], ['Inácio', 'DEF', 75], ['Diomande', 'DEF', 75], ['Hjulmand', 'MID', 75], ['Pedro Gonçalves', 'MID', 75], ['Gyökeres', 'FWD', 90], ['Trincão', 'FWD', 75]],
  'por-braga': [['Matheus', 'GK', 75], ['Niakaté', 'DEF', 50], ['Gómez', 'DEF', 50], ['Zalazar', 'MID', 50], ['Moutinho', 'MID', 75], ['Ricardo Horta', 'FWD', 50], ['Bruma', 'FWD', 75]],
  'por-guimaraes': [['Varela', 'GK', 50], ['Borevković', 'DEF', 50], ['Alberto', 'DEF', 50], ['Tiago Silva', 'MID', 50], ['Handel', 'MID', 50], ['Nélson Oliveira', 'FWD', 50], ['Kaio César', 'FWD', 50]],
  'por-maritimo': [['Samú', 'GK', 50], ['Júnior', 'DEF', 50], ['China', 'DEF', 50], ['Danilović', 'MID', 50], ['Franca', 'MID', 50], ['Euller', 'FWD', 50], ['Patrick', 'FWD', 50]],
  'por-estoril': [['Robles', 'GK', 50], ['Boma', 'DEF', 50], ['Mangala', 'DEF', 50], ['Holsgrove', 'MID', 50], ['Zanocelo', 'MID', 50], ['Marqués', 'FWD', 50], ['Begraoui', 'FWD', 50]],
  'por-rioave': [['Miszta', 'GK', 50], ['Santos', 'DEF', 50], ['Richards', 'DEF', 50], ['Tiknaz', 'MID', 50], ['Novais', 'MID', 50], ['Clayton', 'FWD', 50], ['Morais', 'FWD', 50]],

  // ------------------------------------------------------ Resto de Europa
  'res-brujas': [['Mignolet', 'GK', 75], ['Ordoñez', 'DEF', 50], ['De Cuyper', 'DEF', 50], ['Vanaken', 'MID', 75], ['Jashari', 'MID', 50], ['Tzolis', 'FWD', 75], ['Jutglà', 'FWD', 75]],
  'res-salzburgo': [['Blaswich', 'GK', 50], ['Baidoo', 'DEF', 50], ['Terzić', 'DEF', 50], ['Gloukh', 'MID', 75], ['Bidstrup', 'MID', 50], ['Konaté', 'FWD', 75], ['Nene', 'FWD', 50]],
  'res-galatasaray': [['Muslera', 'GK', 75], ['Davinson Sánchez', 'DEF', 75], ['Bardakcı', 'DEF', 50], ['Torreira', 'MID', 75], ['Gabriel Sara', 'MID', 50], ['Osimhen', 'FWD', 90], ['Icardi', 'FWD', 75]],
  'res-goteborg': [['Bishesari', 'GK', 50], ['Svensson', 'DEF', 50], ['Hausner', 'DEF', 50], ['Thordarson', 'MID', 50], ['Carlén', 'MID', 50], ['Abraham', 'FWD', 50], ['Skjellerup', 'FWD', 50]],
  'res-rosenborg': [['Tangvik', 'GK', 50], ['Ceide', 'DEF', 50], ['Pereira', 'DEF', 50], ['Nypan', 'MID', 75], ['Selnæs', 'MID', 50], ['Broholm', 'FWD', 50], ['Holm', 'FWD', 50]],
  'res-steaua': [['Târnovanu', 'GK', 50], ['Dawa', 'DEF', 50], ['Ngezana', 'DEF', 50], ['Olaru', 'MID', 75], ['Șut', 'MID', 50], ['Bîrligea', 'FWD', 50], ['Miculescu', 'FWD', 50]],
  'res-cska': [['Akinfeev', 'GK', 50], ['Diveev', 'DEF', 50], ['Rocha', 'DEF', 50], ['Oblyakov', 'MID', 50], ['Fayzullaev', 'MID', 75], ['Musaev', 'FWD', 50], ['Guarirapa', 'FWD', 50]],
  'res-estrella': [['Glazer', 'GK', 50], ['Spajić', 'DEF', 50], ['Djiga', 'DEF', 50], ['Elšnik', 'MID', 50], ['Krunić', 'MID', 50], ['Ndiaye', 'FWD', 75], ['Silas', 'FWD', 50]]
};

export const TOTAL_JUGADORES = Object.keys(PLANTILLAS).reduce((n, id) => n + PLANTILLAS[id].length, 0);

// Los siete futbolistas de un club con su nombre largo: {nombre, rol, nivel}.
// Devuelve una lista vacía si el id no existe, para que nadie se caiga.
export function jugadoresDe(clubId) {
  const fila = PLANTILLAS[String(clubId)];
  if (!fila) return [];
  return fila.map((j) => ({ nombre: j[0], rol: j[1], nivel: j[2] }));
}

// El nivel medio de la plantilla (50 a 100): lo que mide la fuerza del club.
export function mediaDe(clubId) {
  const fila = PLANTILLAS[String(clubId)];
  if (!fila || !fila.length) return 75;
  return fila.reduce((suma, j) => suma + j[2], 0) / fila.length;
}

// ------------------------------------------- el presupuesto oficial de un club
// La lista manda: dos clubes con 200, cinco con 150, seis con 100 y los seis
// grandes de Portugal y Holanda con 60. El resto lo decide su liga: 80 en las
// cinco grandes y 20 en Portugal, Holanda y el Resto de Europa.
const PRESUPUESTOS_TOP = {
  'fra-psg': 200,
  'ing-city': 200,
  'esp-madrid': 150,
  'esp-barcelona': 150,
  'ing-liverpool': 150,
  'ing-chelsea': 150,
  'ale-bayern': 150,
  'esp-atletico': 100,
  'ita-milan': 100,
  'ita-juventus': 100,
  'ita-inter': 100,
  'ing-arsenal': 100,
  'ing-united': 100,
  'por-oporto': 60,
  'por-benfica': 60,
  'por-sporting': 60,
  'hol-ajax': 60,
  'hol-psv': 60,
  'hol-feyenoord': 60
};

// El presupuesto de salida de un club (en millones, como se enseña en la
// pantalla). Es un dato fijo del club, no se guarda hasta que se gasta.
export function presupuestoOficial(clubId) {
  const clave = String(clubId);
  if (PRESUPUESTOS_TOP[clave]) return PRESUPUESTOS_TOP[clave];
  const equipo = equipoPorId(clave);
  const liga = equipo ? equipo.liga : 'resto';
  if (liga === 'portugal' || liga === 'holanda' || liga === 'resto') return 20;
  return 80;
}

// ---------------------------------------- los cuatro reservas de cada plantilla
// Un portero, un defensa, un medio y un delantero más por club, todos de nivel
// 50 y con un nombre inventado pero creíble. El nombre sale de un sorteo con
// semilla (el id del club), así que es siempre el mismo: FICHAJES y la
// TEMPORADA ven los mismos cuatro jugadores aunque se reinicie el navegador.
const NOMBRES_POR_REGION = {
  esp: {
    nombres: ['Álvaro', 'Iker', 'Sergio', 'Pablo', 'Rubén', 'Marcos', 'Dani', 'Javi', 'Adrián', 'Hugo', 'Unai', 'Aitor', 'Nico', 'Bruno'],
    apellidos: ['García', 'Martínez', 'López', 'Sánchez', 'Romero', 'Navarro', 'Torres', 'Ruiz', 'Vega', 'Serrano', 'Iglesias', 'Molina', 'Campos', 'Herrera']
  },
  ita: {
    nombres: ['Matteo', 'Lorenzo', 'Andrea', 'Davide', 'Simone', 'Luca', 'Federico', 'Alessio', 'Riccardo', 'Tommaso', 'Gabriele', 'Nicolò'],
    apellidos: ['Rossi', 'Ferrari', 'Esposito', 'Bianchi', 'Romano', 'Colombo', 'Ricci', 'Marino', 'Greco', 'Gallo', 'Conti', 'Moretti', 'Fabbri', 'Costa']
  },
  fra: {
    nombres: ['Théo', 'Lucas', 'Hugo', 'Enzo', 'Nathan', 'Louis', 'Maxime', 'Antoine', 'Baptiste', 'Rémi', 'Yanis', 'Mathis'],
    apellidos: ['Martin', 'Bernard', 'Dubois', 'Thomas', 'Robert', 'Richard', 'Petit', 'Durand', 'Leroy', 'Moreau', 'Simon', 'Laurent', 'Girard', 'Fournier']
  },
  ing: {
    nombres: ['Jack', 'Harry', 'Owen', 'Callum', 'Reece', 'Mason', 'Liam', 'Connor', 'Ethan', 'Oliver', 'Lewis', 'Charlie'],
    apellidos: ['Smith', 'Taylor', 'Walker', 'Wright', 'Hughes', 'Barnes', 'Clarke', 'Palmer', 'Bennett', 'Foster', 'Ward', 'Dawson', 'Hartley', 'Mercer']
  },
  ale: {
    nombres: ['Lukas', 'Jonas', 'Felix', 'Niklas', 'Tim', 'Leon', 'Maximilian', 'Fabian', 'Moritz', 'Jan', 'Philipp', 'Tobias'],
    apellidos: ['Müller', 'Schmidt', 'Weber', 'Fischer', 'Wagner', 'Becker', 'Hoffmann', 'Schäfer', 'Koch', 'Bauer', 'Richter', 'Klein', 'Wolf', 'Neumann']
  },
  hol: {
    nombres: ['Daan', 'Sem', 'Luuk', 'Bram', 'Thijs', 'Jens', 'Stijn', 'Ruben', 'Niels', 'Sven', 'Joris', 'Koen'],
    apellidos: ['de Vries', 'van Dijk', 'Jansen', 'Bakker', 'Visser', 'Smit', 'Meijer', 'de Boer', 'Mulder', 'Bos', 'Vos', 'van Leeuwen', 'Kok', 'Prins']
  },
  por: {
    nombres: ['Diogo', 'Tiago', 'Rúben', 'João', 'Pedro', 'André', 'Miguel', 'Bruno', 'Nuno', 'Vasco', 'Gonçalo', 'Rafael'],
    apellidos: ['Silva', 'Santos', 'Ferreira', 'Pereira', 'Oliveira', 'Costa', 'Rodrigues', 'Martins', 'Sousa', 'Fernandes', 'Gonçalves', 'Almeida', 'Ribeiro', 'Carvalho']
  },
  eu: {
    nombres: ['Marco', 'Jonas', 'Sven', 'Milan', 'Tomas', 'Ivan', 'Erik', 'Nils', 'Andrei', 'Petar', 'Lars', 'Viktor'],
    apellidos: ['Novak', 'Kowalski', 'Horváth', 'Jensen', 'Larsen', 'Popescu', 'Ivanov', 'Sokolov', 'Kovač', 'Lindqvist', 'Nagy', 'Andersen', 'Vidal', 'Mertens']
  }
};

const REGION_POR_PREFIJO = {
  esp: 'esp', ita: 'ita', fra: 'fra', ing: 'ing',
  ale: 'ale', hol: 'hol', por: 'por', res: 'eu'
};

// Un sorteo reproducible: la misma palabra da siempre la misma serie de
// números, así los nombres no cambian de una visita a otra.
function azarConSemilla(texto) {
  let estado = 2166136261 >>> 0;
  for (let i = 0; i < texto.length; i++) {
    estado ^= texto.charCodeAt(i);
    estado = Math.imul(estado, 16777619) >>> 0;
  }
  return function () {
    estado = (Math.imul(estado, 1664525) + 1013904223) >>> 0;
    return estado / 4294967296;
  };
}

function bolsaDeNombres(clubId) {
  const clave = String(clubId);
  const region = REGION_POR_PREFIJO[clave.slice(0, 3)] || 'eu';
  return NOMBRES_POR_REGION[region] || NOMBRES_POR_REGION.eu;
}

// Un nombre inventado para un club, sin repetir ninguno de los que ya tiene.
// Lo usan los cuatro reservas y también los canteranos.
export function nombreGenerado(clubId, azar = Math.random) {
  const bolsa = bolsaDeNombres(clubId);
  const usados = new Set();
  jugadoresDe(clubId).forEach((j) => usados.add(j.nombre));
  let nombre = bolsa.nombres[Math.floor(azar() * bolsa.nombres.length)] + ' '
    + bolsa.apellidos[Math.floor(azar() * bolsa.apellidos.length)];
  for (let intento = 0; intento < 16 && usados.has(nombre); intento++) {
    nombre = bolsa.nombres[Math.floor(azar() * bolsa.nombres.length)] + ' '
      + bolsa.apellidos[Math.floor(azar() * bolsa.apellidos.length)];
  }
  return nombre;
}

const PUESTOS_RESERVA = ['GK', 'DEF', 'MID', 'FWD'];
const DORSALES_RESERVA = { GK: 13, DEF: 15, MID: 17, FWD: 19 };

// Los cuatro suplentes de un club: uno por puesto, nivel 50. Se calculan (no se
// guardan) para que no puedan perderse ni ocupar sitio en localStorage.
export function reservasDe(clubId) {
  const clave = String(clubId);
  const bolsa = bolsaDeNombres(clave);
  const azar = azarConSemilla('reservas-' + clave);
  const usados = new Set(jugadoresDe(clave).map((j) => j.nombre));
  return PUESTOS_RESERVA.map((rol, i) => {
    let nombre = bolsa.nombres[Math.floor(azar() * bolsa.nombres.length)] + ' '
      + bolsa.apellidos[Math.floor(azar() * bolsa.apellidos.length)];
    for (let intento = 0; intento < 16 && usados.has(nombre); intento++) {
      nombre = bolsa.nombres[Math.floor(azar() * bolsa.nombres.length)] + ' '
        + bolsa.apellidos[Math.floor(azar() * bolsa.apellidos.length)];
    }
    usados.add(nombre);
    return { id: 'r' + (i + 1), nombre, rol, nivel: 50, dorsal: DORSALES_RESERVA[rol], reserva: true };
  });
}
