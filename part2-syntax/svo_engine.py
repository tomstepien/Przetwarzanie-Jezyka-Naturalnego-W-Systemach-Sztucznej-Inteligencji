"""Spanish SVO sentence engine: lexicon, morphology, conjugation and sentence building.

Used by svo_sentence_generator.ipynb (documentation and tests) and by api.py.
"""
import random
import re
from collections import namedtuple

Noun = namedtuple("Noun", "sg gender gloss flags")

NOUNS = [Noun(*w) for w in [
    ("hombre", "m", "mężczyzna", "p"), ("mujer", "f", "kobieta", "p"), ("niño", "m", "chłopiec", "p"),
    ("niña", "f", "dziewczynka", "p"), ("chico", "m", "chłopak", "p"), ("chica", "f", "dziewczyna", "p"),
    ("amigo", "m", "przyjaciel", "p"), ("amiga", "f", "przyjaciółka", "p"), ("profesor", "m", "nauczyciel", "p"),
    ("profesora", "f", "nauczycielka", "p"), ("estudiante", "m", "student", "p"), ("médico", "m", "lekarz", "p"),
    ("médica", "f", "lekarka", "p"), ("padre", "m", "ojciec", "p"), ("madre", "f", "matka", "p"),
    ("hermano", "m", "brat", "p"), ("hermana", "f", "siostra", "p"), ("abuelo", "m", "dziadek", "p"),
    ("abuela", "f", "babcia", "p"), ("vecino", "m", "sąsiad", "p"), ("vecina", "f", "sąsiadka", "p"),
    ("rey", "m", "król", "p"), ("reina", "f", "królowa", "p"), ("policía", "m", "policjant", "p"),
    ("cocinero", "m", "kucharz", "p"), ("cocinera", "f", "kucharka", "p"), ("escritor", "m", "pisarz", "p"),
    ("actor", "m", "aktor", "p"), ("actriz", "f", "aktorka", "p"), ("turista", "m", "turysta", "p"),
    ("bebé", "m", "niemowlę", "p"), ("jefe", "m", "szef", "p"), ("ladrón", "m", "złodziej", "p"),
    ("príncipe", "m", "książę", "p"), ("princesa", "f", "księżniczka", "p"), ("soldado", "m", "żołnierz", "p"),
    ("pirata", "m", "pirat", "p"), ("bruja", "f", "czarownica", "p"), ("mago", "m", "czarodziej", "p"),
    ("perro", "m", "pies", ""), ("gato", "m", "kot", ""), ("caballo", "m", "koń", ""),
    ("pájaro", "m", "ptak", ""), ("ratón", "m", "mysz", ""), ("pez", "m", "ryba", ""),
    ("vaca", "f", "krowa", ""), ("oso", "m", "niedźwiedź", ""), ("lobo", "m", "wilk", ""),
    ("león", "m", "lew", ""), ("tigre", "m", "tygrys", ""), ("mono", "m", "małpa", ""),
    ("elefante", "m", "słoń", ""), ("serpiente", "f", "wąż", ""), ("dragón", "m", "smok", ""),
    ("gallina", "f", "kura", ""), ("conejo", "m", "królik", ""), ("araña", "f", "pająk", ""),
    ("libro", "m", "książka", ""), ("mesa", "f", "stół", ""), ("silla", "f", "krzesło", ""),
    ("casa", "f", "dom", ""), ("coche", "m", "samochód", ""), ("bicicleta", "f", "rower", ""),
    ("ordenador", "m", "komputer", ""), ("teléfono", "m", "telefon", ""), ("carta", "f", "list", ""),
    ("puerta", "f", "drzwi", ""), ("ventana", "f", "okno", ""), ("llave", "f", "klucz", ""),
    ("lápiz", "m", "ołówek", ""), ("cuaderno", "m", "zeszyt", ""), ("mochila", "f", "plecak", ""),
    ("reloj", "m", "zegarek", ""), ("cama", "f", "łóżko", ""), ("camisa", "f", "koszula", ""),
    ("zapato", "m", "but", ""), ("sombrero", "m", "kapelusz", ""), ("vaso", "m", "szklanka", ""),
    ("botella", "f", "butelka", ""), ("taza", "f", "filiżanka", ""), ("plato", "m", "talerz", ""),
    ("cuchillo", "m", "nóż", ""), ("pelota", "f", "piłka", ""), ("juguete", "m", "zabawka", ""),
    ("regalo", "m", "prezent", ""), ("foto", "f", "zdjęcie", ""), ("cuadro", "m", "obraz", ""),
    ("película", "f", "film", ""), ("canción", "f", "piosenka", ""), ("periódico", "m", "gazeta", ""),
    ("mapa", "m", "mapa", ""), ("guitarra", "f", "gitara", ""), ("árbol", "m", "drzewo", ""),
    ("flor", "f", "kwiat", ""), ("piedra", "f", "kamień", ""), ("espada", "f", "miecz", ""),
    ("tesoro", "m", "skarb", ""), ("barco", "m", "statek", ""), ("avión", "m", "samolot", ""),
    ("tren", "m", "pociąg", ""),
    ("manzana", "f", "jabłko", ""), ("naranja", "f", "pomarańcza", ""), ("pan", "m", "chleb", "n"),
    ("queso", "m", "ser", "n"), ("sopa", "f", "zupa", "n"), ("pastel", "m", "ciasto", ""),
    ("helado", "m", "lody", ""), ("leche", "f", "mleko", "n"), ("café", "m", "kawa", "n"),
    ("zumo", "m", "sok", "n"), ("chocolate", "m", "czekolada", "n"), ("pizza", "f", "pizza", ""),
    ("galleta", "f", "ciastko", ""), ("huevo", "m", "jajko", ""), ("pescado", "m", "ryba (danie)", "n"),
    ("arroz", "m", "ryż", "n"), ("ensalada", "f", "sałatka", ""), ("tomate", "m", "pomidor", ""),
    ("plátano", "m", "banan", ""),
    ("idea", "f", "pomysł", ""), ("problema", "m", "problem", ""), ("pregunta", "f", "pytanie", ""),
    ("respuesta", "f", "odpowiedź", ""), ("historia", "f", "historia", ""), ("secreto", "m", "sekret", ""),
    ("verdad", "f", "prawda", ""), ("mentira", "f", "kłamstwo", ""), ("noticia", "f", "wiadomość", ""),
]]
NOUN_MAP = {r.sg: r for r in NOUNS}

Adjective = namedtuple("Adjective", "m gloss")

ADJECTIVES = [Adjective(*w) for w in [
    ("grande", "duży"), ("pequeño", "mały"), ("alto", "wysoki"), ("bajo", "niski"), ("bonito", "ładny"),
    ("feo", "brzydki"), ("nuevo", "nowy"), ("viejo", "stary"), ("joven", "młody"), ("rojo", "czerwony"),
    ("azul", "niebieski"), ("verde", "zielony"), ("amarillo", "żółty"), ("blanco", "biały"), ("negro", "czarny"),
    ("gris", "szary"), ("feliz", "szczęśliwy"), ("triste", "smutny"), ("rico", "bogaty / smaczny"), ("pobre", "biedny"),
    ("fuerte", "silny"), ("débil", "słaby"), ("rápido", "szybki"), ("lento", "powolny"), ("inteligente", "inteligentny"),
    ("tonto", "głupi"), ("simpático", "sympatyczny"), ("antipático", "niesympatyczny"), ("amable", "uprzejmy"),
    ("divertido", "zabawny"), ("aburrido", "nudny"), ("interesante", "ciekawy"), ("caro", "drogi"), ("barato", "tani"),
    ("limpio", "czysty"), ("sucio", "brudny"), ("largo", "długi"), ("corto", "krótki"), ("gordo", "gruby"),
    ("delgado", "szczupły"), ("guapo", "przystojny"), ("hermoso", "piękny"), ("moderno", "nowoczesny"),
    ("antiguo", "dawny / zabytkowy"), ("famoso", "sławny"), ("delicioso", "pyszny"), ("frío", "zimny"),
    ("caliente", "gorący"), ("dulce", "słodki"), ("amargo", "gorzki"), ("salado", "słony"), ("nervioso", "nerwowy"),
    ("tranquilo", "spokojny"), ("valiente", "odważny"), ("cobarde", "tchórzliwy"), ("perezoso", "leniwy"),
    ("trabajador", "pracowity"), ("honesto", "uczciwy"), ("generoso", "hojny"), ("tímido", "nieśmiały"),
    ("alegre", "wesoły"), ("serio", "poważny"), ("enorme", "ogromny"), ("diminuto", "malutki"), ("oscuro", "ciemny"),
    ("claro", "jasny"), ("brillante", "błyszczący"), ("suave", "delikatny"), ("duro", "twardy"), ("blando", "miękki"),
    ("pesado", "ciężki"), ("ligero", "lekki"), ("fácil", "łatwy"), ("difícil", "trudny"), ("importante", "ważny"),
    ("peligroso", "niebezpieczny"), ("seguro", "bezpieczny"), ("extraño", "dziwny"), ("raro", "rzadki / dziwny"),
    ("normal", "zwyczajny"), ("especial", "wyjątkowy"), ("popular", "popularny"), ("elegante", "elegancki"),
    ("sencillo", "prosty"), ("complicado", "skomplikowany"), ("español", "hiszpański"), ("francés", "francuski"),
    ("alemán", "niemiecki"), ("inglés", "angielski"), ("italiano", "włoski"), ("mexicano", "meksykański"),
    ("polaco", "polski"), ("salvaje", "dziki"), ("doméstico", "domowy"), ("enfermo", "chory"), ("sano", "zdrowy"),
    ("cansado", "zmęczony"), ("contento", "zadowolony"), ("ocupado", "zajęty"), ("libre", "wolny"),
    ("lleno", "pełny"), ("vacío", "pusty"), ("mágico", "magiczny"), ("misterioso", "tajemniczy"),
    ("increíble", "niesamowity"), ("horrible", "okropny"), ("maravilloso", "cudowny"), ("precioso", "śliczny"),
    ("útil", "przydatny"), ("inútil", "bezużyteczny"), ("gracioso", "śmieszny"), ("curioso", "ciekawski"),
    ("peludo", "włochaty"),
]]
ADJ_MAP = {p.m: p for p in ADJECTIVES}

Determiner = namedtuple("Determiner", "key desc forms")
DETERMINERS = [Determiner(*w) for w in [
    ("def", "el / la — rodzajnik określony", ("el", "la", "los", "las")),
    ("indef", "un / una — rodzajnik nieokreślony", ("un", "una", "unos", "unas")),
    ("mi", "mi — mój (dzierżawczy)", ("mi", "mi", "mis", "mis")),
    ("tu", "tu — twój (dzierżawczy)", ("tu", "tu", "tus", "tus")),
    ("su", "su — jego / jej / Pana (dzierżawczy)", ("su", "su", "sus", "sus")),
    ("nuestro", "nuestro — nasz (dzierżawczy)", ("nuestro", "nuestra", "nuestros", "nuestras")),
    ("vuestro", "vuestro — wasz (dzierżawczy)", ("vuestro", "vuestra", "vuestros", "vuestras")),
    ("su_pl", "su — ich / Państwa (dzierżawczy)", ("su", "su", "sus", "sus")),
    ("este", "este — ten (wskazujący, blisko)", ("este", "esta", "estos", "estas")),
    ("ese", "ese — tamten (wskazujący, dalej)", ("ese", "esa", "esos", "esas")),
    ("aquel", "aquel — tamten (wskazujący, daleko)", ("aquel", "aquella", "aquellos", "aquellas")),
    ("alguno", "algún — jakiś / niektóre", ("algún", "alguna", "algunos", "algunas")),
    ("otro", "otro — inny", ("otro", "otra", "otros", "otras")),
    ("mucho", "mucho — dużo, wiele", ("mucho", "mucha", "muchos", "muchas")),
    ("poco", "poco — mało, niewiele", ("poco", "poca", "pocos", "pocas")),
    ("none", "— bez określnika —", ("", "", "", "")),
]]
DET_MAP = {o.key: o for o in DETERMINERS}

Pronoun = namedtuple("Pronoun", "id form gloss person gender obj obj_gloss")
PRONOUNS = [Pronoun(*w) for w in [
    ("yo", "yo", "ja", 0, "m", "me", "mnie"),
    ("tu", "tú", "ty", 1, "m", "te", "cię"),
    ("el", "él", "on", 2, "m", "lo", "jego"),
    ("ella", "ella", "ona", 2, "f", "la", "ją"),
    ("usted", "usted", "Pan / Pani", 2, "m", "lo", "Pana"),
    ("nosotros", "nosotros", "my (m.)", 3, "m", "nos", "nas"),
    ("nosotras", "nosotras", "my (ż.)", 3, "f", "nos", "nas"),
    ("vosotros", "vosotros", "wy (m.)", 4, "m", "os", "was"),
    ("vosotras", "vosotras", "wy (ż.)", 4, "f", "os", "was"),
    ("ellos", "ellos", "oni", 5, "m", "los", "ich"),
    ("ellas", "ellas", "one", 5, "f", "las", "je"),
    ("ustedes", "ustedes", "Państwo", 5, "m", "los", "Państwa"),
]]
PRON_MAP = {z.id: z for z in PRONOUNS}
REFLEXIVE = ["me", "te", "se", "nos", "os", "se"]
PERSONS = ["1. os. l.poj.", "2. os. l.poj.", "3. os. l.poj.", "1. os. l.mn.", "2. os. l.mn.", "3. os. l.mn."]

SYNTAX_FEATURES = {"no_a"}
NONSPECIFIC_DETERMINERS = {"indef", "alguno", "otro", "mucho", "poco", "none"}

IRREGULAR = {
    "ser":   dict(tab=dict(pres="soy eres es somos sois son", pret="fui fuiste fue fuimos fuisteis fueron",
                           imp="era eras era éramos erais eran", subj="sea seas sea seamos seáis sean"), imp_tu="sé"),
    "estar": dict(tab=dict(pres="estoy estás está estamos estáis están",
                           subj="esté estés esté estemos estéis estén"), pret_stem="estuv"),
    "haber": dict(tab=dict(pres="he has ha hemos habéis han",
                           subj="haya hayas haya hayamos hayáis hayan"), pret_stem="hub", fut="habr"),
    "ir":    dict(tab=dict(pres="voy vas va vamos vais van", pret="fui fuiste fue fuimos fuisteis fueron",
                           imp="iba ibas iba íbamos ibais iban", subj="vaya vayas vaya vayamos vayáis vayan"),
                  ger="yendo", imp_tu="ve", imp_nos="vamos"),
    "dar":   dict(tab=dict(pres="doy das da damos dais dan", pret="di diste dio dimos disteis dieron",
                           subj="dé des dé demos deis den")),
    "ver":   dict(yo="veo", tab=dict(pres="veo ves ve vemos veis ven", pret="vi viste vio vimos visteis vieron",
                                     imp="veía veías veía veíamos veíais veían"), part="visto"),
    "saber": dict(yo="sé", tab=dict(subj="sepa sepas sepa sepamos sepáis sepan"), pret_stem="sup", fut="sabr"),
    "tener": dict(st="ie", yo="tengo", pret_stem="tuv", fut="tendr", imp_tu="ten"),
    "venir": dict(st="ie", yo="vengo", pret_stem="vin", fut="vendr", imp_tu="ven"),
    "hacer": dict(yo="hago", pret_stem="hic", fut="har", part="hecho", imp_tu="haz"),
    "poner": dict(yo="pongo", pret_stem="pus", fut="pondr", part="puesto", imp_tu="pon"),
    "decir": dict(st="i", yo="digo", pret_stem="dij", fut="dir", part="dicho", imp_tu="di"),
    "salir": dict(yo="salgo", fut="saldr", imp_tu="sal"),
    "poder": dict(st="ue", pret_stem="pud", fut="podr", ger="pudiendo"),
    "querer": dict(st="ie", pret_stem="quis", fut="querr"),
    "traer": dict(yo="traigo", pret_stem="traj"),
    "caer":  dict(yo="caigo"),
    "oír":   dict(yo="oigo", tab=dict(pres="oigo oyes oye oímos oís oyen"), fut="oir"),
    "conducir": dict(zc=True, pret_stem="conduj"),
}

VERB_LEXICON = [
    ("comer", "ti", "jeść", {}), ("beber", "ti", "pić", {}), ("leer", "ti", "czytać", {}),
    ("escribir", "ti", "pisać", dict(part="escrito")), ("comprar", "t", "kupować", {}),
    ("vender", "t", "sprzedawać", {}), ("abrir", "t", "otwierać", dict(part="abierto")),
    ("cerrar", "t", "zamykać", dict(st="ie")), ("ver", "t", "widzieć", {}), ("mirar", "t", "oglądać", {}),
    ("buscar", "t", "szukać", {}), ("encontrar", "t", "znajdować", dict(st="ue")), ("tener", "t", "mieć", dict(no_a=True)),
    ("hacer", "t", "robić", {}), ("querer", "t", "chcieć / kochać", {}), ("necesitar", "t", "potrzebować", {}),
    ("tomar", "t", "brać / pić", {}), ("coger", "t", "brać / łapać", {}), ("llevar", "t", "nosić / zanosić", {}),
    ("traer", "t", "przynosić", {}), ("romper", "t", "psuć / łamać", dict(part="roto")),
    ("cocinar", "ti", "gotować", {}), ("preparar", "t", "przygotowywać", {}), ("limpiar", "ti", "sprzątać / czyścić", {}),
    ("lavar", "t", "myć / prać", {}), ("pintar", "ti", "malować", {}), ("dibujar", "ti", "rysować", {}),
    ("cantar", "ti", "śpiewać", {}), ("tocar", "t", "grać na / dotykać", {}), ("escuchar", "t", "słuchać", {}),
    ("oír", "t", "słyszeć", {}), ("conocer", "t", "znać", dict(zc=True)), ("saber", "t", "wiedzieć / umieć", {}),
    ("visitar", "t", "odwiedzać", {}), ("ayudar", "t", "pomagać", {}), ("llamar", "t", "wołać / dzwonić do", {}),
    ("esperar", "ti", "czekać (na)", {}), ("amar", "t", "kochać", {}), ("odiar", "t", "nienawidzić", {}),
    ("besar", "t", "całować", {}), ("abrazar", "t", "przytulać", {}), ("invitar", "t", "zapraszać", {}),
    ("saludar", "t", "witać", {}), ("olvidar", "t", "zapominać", {}), ("recordar", "t", "pamiętać", dict(st="ue")),
    ("perder", "t", "gubić / przegrywać", dict(st="ie")), ("ganar", "ti", "wygrywać / zarabiać", {}),
    ("usar", "t", "używać", {}), ("conducir", "ti", "prowadzić (pojazd)", {}), ("construir", "t", "budować", dict(uir=True)),
    ("destruir", "t", "niszczyć", dict(uir=True)), ("robar", "t", "kraść", {}), ("pedir", "t", "prosić o / zamawiać", dict(st="i")),
    ("servir", "t", "podawać", dict(st="i")), ("preferir", "t", "woleć", dict(st="ie")), ("entender", "t", "rozumieć", dict(st="ie")),
    ("explicar", "t", "wyjaśniać", {}), ("enseñar", "t", "uczyć / pokazywać", {}), ("aprender", "t", "uczyć się (czegoś)", {}),
    ("estudiar", "ti", "uczyć się / studiować", {}), ("contar", "t", "liczyć / opowiadać", dict(st="ue")),
    ("mostrar", "t", "pokazywać", dict(st="ue")), ("cortar", "t", "kroić / ciąć", {}), ("tirar", "t", "rzucać / wyrzucać", {}),
    ("empujar", "t", "pchać", {}), ("elegir", "t", "wybierać", dict(st="i")), ("seguir", "t", "śledzić / iść za", dict(st="i")),
    ("proteger", "t", "chronić", {}), ("devolver", "t", "oddawać", dict(st="ue", part="devuelto")),
    ("cuidar", "t", "opiekować się", {}), ("atrapar", "t", "łapać", {}), ("morder", "t", "gryźć", dict(st="ue")),
    ("decir", "t", "mówić (coś)", {}), ("poner", "t", "kłaść / stawiać", {}),
    ("descubrir", "t", "odkrywać", dict(part="descubierto")), ("dar", "t", "dawać", {}),
    ("dormir", "i", "spać", dict(st="ue")), ("correr", "i", "biegać", {}), ("caminar", "i", "chodzić", {}),
    ("nadar", "i", "pływać", {}), ("bailar", "i", "tańczyć", {}), ("llorar", "i", "płakać", {}),
    ("trabajar", "i", "pracować", {}), ("viajar", "i", "podróżować", {}), ("llegar", "i", "przybywać", {}),
    ("salir", "i", "wychodzić", {}), ("entrar", "i", "wchodzić", {}),
    ("volver", "i", "wracać", dict(st="ue", part="vuelto")), ("venir", "i", "przychodzić", {}),
    ("ir", "i", "iść / jechać", {}), ("vivir", "i", "żyć / mieszkać", {}),
    ("morir", "i", "umierać", dict(st="ue", part="muerto")), ("nacer", "i", "rodzić się", dict(zc=True)),
    ("saltar", "i", "skakać", {}), ("gritar", "i", "krzyczeć", {}), ("volar", "i", "latać", dict(st="ue")),
    ("caer", "i", "spadać", {}), ("crecer", "i", "rosnąć", dict(zc=True)), ("descansar", "i", "odpoczywać", {}),
    ("jugar", "i", "bawić się / grać", dict(st="jugar")), ("hablar", "i", "mówić / rozmawiać", {}),
    ("desaparecer", "i", "znikać", dict(zc=True)), ("existir", "i", "istnieć", {}), ("sufrir", "i", "cierpieć", {}),
    ("temblar", "i", "drżeć", dict(st="ie")), ("brillar", "i", "świecić", {}),
    ("levantarse", "r", "wstawać", {}), ("despertarse", "r", "budzić się", dict(st="ie")),
    ("acostarse", "r", "kłaść się spać", dict(st="ue")), ("ducharse", "r", "brać prysznic", {}),
    ("bañarse", "r", "kąpać się", {}), ("lavarse", "r", "myć się", {}), ("vestirse", "r", "ubierać się", dict(st="i")),
    ("peinarse", "r", "czesać się", {}), ("afeitarse", "r", "golić się", {}), ("maquillarse", "r", "malować się", {}),
    ("sentarse", "r", "siadać", dict(st="ie")), ("divertirse", "r", "bawić się", dict(st="ie")),
    ("aburrirse", "r", "nudzić się", {}), ("enfadarse", "r", "złościć się", {}), ("preocuparse", "r", "martwić się", {}),
    ("quejarse", "r", "narzekać", {}), ("cansarse", "r", "męczyć się", {}), ("dormirse", "r", "zasypiać", dict(st="ue")),
    ("irse", "r", "odchodzić / wychodzić", {}), ("caerse", "r", "przewracać się", {}),
    ("perderse", "r", "gubić się", dict(st="ie")), ("esconderse", "r", "chować się", {}),
    ("moverse", "r", "ruszać się", dict(st="ue")), ("relajarse", "r", "odprężać się", {}),
    ("enamorarse", "r", "zakochiwać się", {}), ("casarse", "r", "brać ślub", {}), ("equivocarse", "r", "mylić się", {}),
    ("arrepentirse", "r", "żałować", dict(st="ie")), ("quedarse", "r", "zostawać", {}),
    ("despedirse", "r", "żegnać się", dict(st="i")), ("mirarse", "r", "przeglądać się", {}),
]

VOWELS = "aeiouáéíóúü"
STRONG_VOWELS = set("aeoáéíóú")
ADD_ACCENT = str.maketrans("aeiou", "áéíóú")
REMOVE_ACCENT = str.maketrans("áéíóú", "aeiou")


def pluralize(noun):
    if noun[-1] in "aeiouáéó":
        return noun + "s"
    if noun.endswith("z"):
        return noun[:-1] + "ces"
    if re.search(r"[áéíóú][ns]$", noun):
        return noun.translate(REMOVE_ACCENT) + "es"
    return noun + "es"


ADJ_FORM_EXCEPTIONS = {
    "joven": ("joven", "joven", "jóvenes", "jóvenes"),
    "español": ("español", "española", "españoles", "españolas"),
}


def adjective_forms(a):
    """Return the forms (m. sg., f. sg., m. pl., f. pl.)."""
    if a in ADJ_FORM_EXCEPTIONS:
        return ADJ_FORM_EXCEPTIONS[a]
    if a.endswith("o"):
        return a, a[:-1] + "a", a + "s", a[:-1] + "as"
    if a.endswith("e"):
        return a, a, a + "s", a + "s"
    if a.endswith("or"):
        return a, a + "a", a + "es", a + "as"
    if re.search(r"(és|án|ón)$", a):
        b = a.translate(REMOVE_ACCENT)
        return a, b + "a", b + "es", b + "as"
    if a.endswith("z"):
        return a, a, a[:-1] + "ces", a[:-1] + "ces"
    return a, a, a + "es", a + "es"


def _nuclei(word):
    """Vowel positions of consecutive syllable nuclei."""
    w, nuclei, i = word.lower(), [], 0
    while i < len(w):
        silent_u = w[i] == "u" and i > 0 and (w[i - 1] == "q" or (w[i - 1] == "g" and i + 1 < len(w) and w[i + 1] in "eéií"))
        if w[i] in VOWELS and not silent_u:
            group, j = [i], i + 1
            while j < len(w) and w[j] in VOWELS:
                group.append(j)
                j += 1
            current = [group[0]]
            for k in group[1:]:
                if w[k] in STRONG_VOWELS and w[current[-1]] in STRONG_VOWELS:
                    nuclei.append(current)
                    current = [k]
                else:
                    current.append(k)
            nuclei.append(current)
            i = j
        else:
            i += 1
    return nuclei


def _stressed_syllable(word, nuclei):
    for n, nucleus in enumerate(nuclei):
        if any(word[k] in "áéíóú" for k in nucleus):
            return n
    if len(nuclei) < 2:
        return len(nuclei) - 1
    return len(nuclei) - 2 if word[-1] in "aeiouns" else len(nuclei) - 1


def attach(form, *pronouns):
    """Attach unstressed pronouns to the end of a form, adding a written accent if needed."""
    stress = _stressed_syllable(form, _nuclei(form))
    accent = next((k for k, c in enumerate(form) if c in "áéíóú"), None)
    if accent is not None:
        around = form[max(accent - 1, 0):accent] + form[accent + 1:accent + 2]
        if form[accent] in "íú" and any(c in VOWELS for c in around):
            return form + "".join(pronouns)
        form = form.translate(REMOVE_ACCENT)
    new_word = form + "".join(pronouns)
    nuclei = _nuclei(new_word)
    if _stressed_syllable(new_word, nuclei) == stress:
        return new_word
    nucleus = nuclei[stress]
    strong = [k for k in nucleus if new_word[k] in "aeo"]
    k = strong[0] if strong else nucleus[-1]
    return new_word[:k] + new_word[k].translate(ADD_ACCENT) + new_word[k + 1:]

ENDINGS = {
    "ar": dict(pres="o as a amos áis an", pret="é aste ó amos asteis aron",
               imp="aba abas aba ábamos abais aban", subj="e es e emos éis en"),
    "er": dict(pres="o es e emos éis en", pret="í iste ió imos isteis ieron",
               imp="ía ías ía íamos íais ían", subj="a as a amos áis an"),
    "ir": dict(pres="o es e imos ís en", pret="í iste ió imos isteis ieron",
               imp="ía ías ía íamos íais ían", subj="a as a amos áis an"),
}
ENDINGS = {k: {tense: s.split() for tense, s in v.items()} for k, v in ENDINGS.items()}
FUT = "é ás á emos éis án".split()
COND = "ía ías ía íamos íais ían".split()
STRONG_PRET = "e iste o imos isteis ieron".split()


def stem_change(r, st):
    """Stem change in the stressed syllable: e→ie, o→ue, e→i, u→ue (jugar)."""
    if st == "jugar":
        return r.replace("u", "ue", 1)
    old, new_form = {"ie": ("e", "ie"), "ue": ("o", "ue"), "i": ("e", "i")}[st]
    i = r.rfind(old)
    return r[:i] + new_form + r[i + 1:]


def raise_vowel(r):
    """Stem-changing -ir verbs: e→i, o→u (sintió, durmió, pidiendo)."""
    i = max(r.rfind("e"), r.rfind("o"))
    return r[:i] + ("i" if r[i] == "e" else "u") + r[i + 1:]


class Verb:
    def __init__(self, infinitive, types="", gloss="", **features):
        self.inf, self.types, self.gloss = infinitive, types, gloss
        self.reflexive = infinitive.endswith("se")
        self.base = infinitive[:-2] if self.reflexive else infinitive
        self.c = {**IRREGULAR.get(self.base, {}), **features}
        self.conj_class = self.base[-2:] if self.base[-2:] in ("ar", "er") else "ir"
        self.root = self.base[:-2]
        self.irregular = bool(set(self.c) - SYNTAX_FEATURES)
        pres = self._pres()
        fut_stem = self.c.get("fut", self.base)
        self.forms = dict(
            presente=pres,
            indefinido=self._pret(),
            imperfecto=self._tab("imp") or [self.root + k for k in ENDINGS[self.conj_class]["imp"]],
            futuro=[fut_stem + k for k in FUT],
            condicional=[fut_stem + k for k in COND],
            subj=self._subj(pres),
        )
        self.participle = self._participle()
        self.gerund = self._gerund()

    def _tab(self, tense):
        t = self.c.get("tab", {}).get(tense)
        return t.split() if t else None

    def _spell(self, stem, ending):
        """Spelling changes of the stem before an ending (busqué, cojo, sigo, venzo)."""
        if self.conj_class == "ar" and ending[:1] in ("e", "é"):
            for a, b in (("c", "qu"), ("g", "gu"), ("z", "c")):
                if stem.endswith(a):
                    return stem[:-1] + b + ending
        if self.conj_class != "ar" and ending[:1] in ("a", "o", "á", "ó"):
            if stem.endswith("gu"):
                return stem[:-2] + "g" + ending
            if stem.endswith("g"):
                return stem[:-1] + "j" + ending
        return stem + ending

    def _pres(self):
        if (t := self._tab("pres")):
            return t
        st, r = self.c.get("st"), self.root
        forms = []
        for p, k in enumerate(ENDINGS[self.conj_class]["pres"]):
            stem = r
            if p in (0, 1, 2, 5):
                if st:
                    stem = stem_change(r, st)
                if self.c.get("uir"):
                    stem = r + "y"
            forms.append(self._spell(stem, k))
        if "yo" in self.c:
            forms[0] = self.c["yo"]
        elif self.c.get("zc"):
            forms[0] = r[:-1] + "zco"
        return forms

    def _subj(self, pres):
        if (t := self._tab("subj")):
            return t
        ending = ENDINGS[self.conj_class]["subj"]
        if "yo" in self.c or self.c.get("zc"):
            return [pres[0][:-1] + k for k in ending]
        st, r = self.c.get("st"), self.root
        forms = []
        for p, k in enumerate(ending):
            stem = r
            if st and p in (0, 1, 2, 5):
                stem = stem_change(r, st)
            elif st and self.conj_class == "ir":
                stem = raise_vowel(r)
            if self.c.get("uir"):
                stem = r + "y"
            forms.append(self._spell(stem, k))
        return forms

    def _pret(self):
        if (t := self._tab("pret")):
            return t
        r = self.root
        if (m := self.c.get("pret_stem")):
            forms = [m + k for k in STRONG_PRET]
            if m.endswith("j"):
                forms[5] = m + "eron"
            if self.base == "hacer":
                forms[2] = "hizo"
            return forms
        if self.conj_class == "ar":
            return [self._spell(r, k) for k in ENDINGS["ar"]["pret"]]
        if self.c.get("uir"):
            return [r + k for k in "í iste yó imos isteis yeron".split()]
        if r and r[-1] in "aeo":
            return [r + k for k in "í íste yó ímos ísteis yeron".split()]
        st = self.c.get("st")
        return [(raise_vowel(r) if st and self.conj_class == "ir" and p in (2, 5) else r) + k
                for p, k in enumerate(ENDINGS[self.conj_class]["pret"])]

    def _participle(self):
        if "part" in self.c:
            return self.c["part"]
        if self.conj_class == "ar":
            return self.root + "ado"
        if self.root and self.root[-1] in "aeo":
            return self.root + "ído"
        return self.root + "ido"

    def _gerund(self):
        if "ger" in self.c:
            return self.c["ger"]
        if self.conj_class == "ar":
            return self.root + "ando"
        if self.root and self.root[-1] in "aeou" and not self.root.endswith(("gu", "qu")):
            return self.root + "yendo"
        stem = raise_vowel(self.root) if self.c.get("st") and self.conj_class == "ir" else self.root
        return stem + "iendo"

    def imperative(self, pronoun_id, clitic=""):
        """Affirmative imperative, optionally with an attached pronoun."""
        p = PRON_MAP[pronoun_id].person
        if p == 1:
            form = self.c.get("imp_tu", self.forms["presente"][2])
        elif p == 4:
            form = self.base[:-1] + "d"
        elif p == 3:
            form = self.c.get("imp_nos", self.forms["subj"][3])
        else:
            form = self.forms["subj"][p]
        if not clitic:
            return form
        if clitic == "os" and p == 4:
            if self.base == "ir":
                return "idos"
            return form[:-2] + ("íos" if self.conj_class == "ir" else form[-2] + "os")
        if clitic == "nos" and p == 3:
            form = form[:-1]
        return attach(form, clitic)


VERBS = [Verb(inf, types, gloss, **c) for inf, types, gloss, c in VERB_LEXICON]
VERB_MAP = {c.inf: c for c in VERBS}
HABER, ESTAR, IR = Verb("haber"), Verb("estar"), Verb("ir")

TENSES = {
    "presente": "Presente — teraźniejszy",
    "continuo": "Presente continuo — estar + gerundio",
    "perfecto": "Pretérito perfecto — he + participio",
    "indefinido": "Pretérito indefinido — przeszły dokonany",
    "imperfecto": "Pretérito imperfecto — przeszły niedokonany",
    "pluscuamperfecto": "Pluscuamperfecto — había + participio",
    "proximo": "Futuro próximo — voy a + bezokolicznik",
    "futuro": "Futuro simple — przyszły",
    "condicional": "Condicional — tryb przypuszczający",
}
SENTENCE_FORMS = {
    "affirmative": "✔  oznajmujące twierdzące",
    "negative": "✘  oznajmujące przeczące",
    "interrogative": "?  pytające",
    "interrogative_negative": "?✘  pytające przeczące",
    "imperative": "!  rozkazujące",
    "imperative_negative": "!✘  rozkazujące przeczące",
}
IMPERATIVE_PERSONS = ["tu", "usted", "nosotros", "nosotras", "vosotros", "vosotras", "ustedes"]
VERB_TYPES = {"t": "przechodni", "i": "nieprzechodni", "r": "zwrotny"}

Sentence = namedtuple("Sentence", "groups opening closing notes")


def token(t, tag, info, hidden=False):
    return dict(t=t, tag=tag, info=info, hidden=hidden)


def allowed_determiners(role, number, noun):
    """A subject needs a determiner; an object may drop it in the plural or for uncountable nouns."""
    uncountable = "n" in NOUN_MAP[noun].flags
    result = []
    for o in DETERMINERS:
        if o.key == "none" and (role == "S" or (number == "sg" and not uncountable)):
            continue
        if o.key in ("mucho", "poco") and number == "sg" and not uncountable:
            continue
        result.append(o.key)
    return result


def noun_phrase(f, notes, role):
    n = NOUN_MAP[f["noun"]]
    plural = f["number"] == "pl"
    i = (1 if n.gender == "f" else 0) + (2 if plural else 0)
    gender_number = f"rodz. {'ż.' if n.gender == 'f' else 'm.'}, l. {'mn.' if plural else 'poj.'}"
    tokens = []
    det = DET_MAP[f["determiner"]]
    if det.key not in allowed_determiners(role, f["number"], n.sg):
        if det.key == "none":
            raise ValueError(f"Rzeczownik „{n.sg}” wymaga tutaj określnika — bez określnika może stać tylko dopełnienie "
                             f"w liczbie mnogiej albo niepoliczalne.")
        raise ValueError(f"Określnik „{det.forms[0]}” w liczbie pojedynczej łączy się tylko z rzeczownikami niepoliczalnymi.")
    if det.forms[i]:
        tokens.append(token(det.forms[i], "Det", f"{det.desc} · {gender_number}"))
    noun_form = pluralize(n.sg) if plural else n.sg
    tokens.append(token(noun_form, "N", f"{n.sg} — {n.gloss} · rzeczownik, {gender_number}"))
    if f.get("adjective"):
        a = ADJ_MAP[f["adjective"]]
        form = adjective_forms(a.m)[i]
        tokens.append(token(form, "Adj", f"{a.m} — {a.gloss} · przymiotnik, {gender_number}"))
        if form != a.m:
            notes.append(f"Przymiotnik <b>{a.m}</b> uzgadnia się z rzeczownikiem ({gender_number}) → <b>{form}</b>.")
    if det.key == "none":
        notes.append("Rzeczownik bez określnika jest możliwy tylko w dopełnieniu — w liczbie mnogiej "
                     "albo przy rzeczowniku niepoliczalnym.")
    elif det.key in ("nuestro", "vuestro") and n.gender == "f":
        notes.append(f"Zaimek dzierżawczy <b>{det.forms[i]}</b> uzgadnia się z rzeczą posiadaną, nie z posiadaczem.")
    return tokens, (5 if plural else 2), n


def verb_group(v, tense, p):
    """Return the tokens of the verb group (without negation and pronouns)."""
    desc = f"{v.inf} — {v.gloss} · {PERSONS[p]} · {TENSES[tense].split(' — ')[0]}"
    simple = {"presente", "indefinido", "imperfecto", "futuro", "condicional"}
    if tense in simple:
        return [token(v.forms[tense][p], "V", desc)]
    if tense == "perfecto":
        return [token(HABER.forms["presente"][p], "Aux", f"haber · {PERSONS[p]}"), token(v.participle, "V", f"{v.inf} — participio")]
    if tense == "pluscuamperfecto":
        return [token(HABER.forms["imperfecto"][p], "Aux", f"haber · {PERSONS[p]}"), token(v.participle, "V", f"{v.inf} — participio")]
    if tense == "continuo":
        return [token(ESTAR.forms["presente"][p], "Aux", f"estar · {PERSONS[p]}"), token(v.gerund, "V", f"{v.inf} — gerundio")]
    if tense == "proximo":
        return [token(IR.forms["presente"][p], "Aux", f"ir · {PERSONS[p]}"), token("a", "Prep", "przyimek a"),
                token(v.base, "V", f"{v.inf} — bezokolicznik")]
    raise ValueError(f"Nieznany czas: {tense}")


def build_sentence(subject, predicate, direct_object=None):
    notes = []
    v = VERB_MAP[predicate["verb"]]
    form = predicate.get("form", "affirmative")
    tense = predicate.get("tense", "presente")
    imperative = form.startswith("imperative")
    negation = form.endswith("negative")

    if subject["kind"] == "pronoun":
        z = PRON_MAP[subject["pronoun"]]
        p = z.person
        if imperative and z.id not in IMPERATIVE_PERSONS:
            raise ValueError("Tryb rozkazujący wymaga podmiotu: tú, usted, nosotros/as, vosotros/as lub ustedes.")
        hidden = imperative or subject.get("drop", False)
        tokens_s = [token(f"∅ ({z.form})" if hidden else z.form, "Pron", f"{z.form} — {z.gloss} · {PERSONS[p]}", hidden)]
        if imperative:
            notes.append(f"W trybie rozkazującym podmiot (<b>{z.form}</b>) się pomija — wskazuje go forma czasownika.")
        elif hidden:
            notes.append(f"Zaimek <b>{z.form}</b> pominięty (<i>pro-drop</i>) — końcówka czasownika sama wskazuje "
                         f"osobę ({PERSONS[p]}).")
        else:
            notes.append(f"Podmiot to zaimek <b>{z.form}</b> ({z.gloss}) → orzeczenie w {PERSONS[p]}")
    else:
        if imperative:
            raise ValueError("Tryb rozkazujący wymaga podmiotu w postaci zaimka.")
        tokens_s, p, _ = noun_phrase(subject, notes, "S")
        notes.insert(0, f"Podmiot jest frazą rzeczownikową w l. {'mn.' if p == 5 else 'poj.'} → orzeczenie w {PERSONS[p]}")

    tokens_o, clitics = [], []
    if "t" in v.types and direct_object and not v.reflexive:
        if direct_object["kind"] == "pronoun":
            obj_pron = PRON_MAP[direct_object["pronoun"]]
            clitics.append(token(obj_pron.obj, "Cl·O", f"{obj_pron.obj} — {obj_pron.obj_gloss} · dopełnienie wyrażone zaimkiem nieakcentowanym"))
        else:
            tokens_o, _, n = noun_phrase(direct_object, notes, "O")
            if "p" in n.flags and v.c.get("no_a") and direct_object["determiner"] in NONSPECIFIC_DETERMINERS:
                notes.append(f"Po czasowniku <b>{v.inf}</b> nieokreślone dopełnienie-osoba stoi bez przyimka <b>a</b> "
                             f"(<i>tengo un hermano</i>, ale <i>tengo a mi madre</i>).")
            elif "p" in n.flags:
                if tokens_o[0]["t"] == "el":
                    tokens_o[0] = token("al", "Prep+Det", "a + el = al · przyimek przed dopełnieniem-osobą")
                else:
                    tokens_o.insert(0, token("a", "Prep", "„a” osobowe · dopełnienie oznacza osobę"))
                notes.append("Dopełnienie oznacza osobę → poprzedza je przyimek <b>a</b>"
                             + (" (<b>a + el = al</b>)." if tokens_o[0]["t"] == "al" else "."))
    elif v.types == "t":
        raise ValueError("Czasownik przechodni wymaga dopełnienia.")
    used_type = "r" if v.reflexive else ("t" if tokens_o or clitics else "i")
    if v.reflexive:
        clitics.insert(0, token(REFLEXIVE[p], "Cl", f"{REFLEXIVE[p]} — się · zaimek zwrotny, {PERSONS[p]}"))
        notes.append(f"Czasownik zwrotny → zaimek zwrotny <b>{REFLEXIVE[p]}</b> zgodny z osobą podmiotu.")
    elif direct_object is None or "t" not in v.types:
        notes.append("Czasownik nieprzechodni — zdanie nie ma dopełnienia bliższego (struktura SV).")

    tokens_v = []
    if imperative:
        if negation:
            verb_form = v.forms["subj"][p]
            tokens_v = [token("no", "Neg", "przeczenie"), *clitics, token(verb_form, "V", f"{v.inf} — {v.gloss} · subjuntivo, {PERSONS[p]}")]
            notes.append("Przeczący tryb rozkazujący używa form <b>presente de subjuntivo</b>; zaimki stoją przed czasownikiem.")
        else:
            clit = "".join(k["t"] for k in clitics)
            verb_form = v.imperative(z.id, clit)
            tag = ("V+O" if not v.reflexive else "V+Cl") if clit else "V"
            tokens_v = [token(verb_form, tag, f"{v.inf} — {v.gloss} · rozkaźnik, {z.form}")]
            if clit:
                notes.append(f"W twierdzącym trybie rozkazującym zaimek <b>{clit}</b> dokleja się na końcu czasownika "
                             f"(w razie potrzeby z akcentem graficznym) → <b>{verb_form}</b>.")
    else:
        group = verb_group(v, tense, p)
        if clitics and predicate.get("attach") and tense in ("continuo", "proximo"):
            last = group[-1]
            new_form = attach(last["t"], *(k["t"] for k in clitics))
            group[-1] = token(new_form, "V+Cl" if v.reflexive else "V+O", last["info"] + " + zaimek")
            what = "Zaimek zwrotny" if v.reflexive else "Dopełnienie wyrażone zaimkiem"
            notes.append(f"{what} doklejony do {'gerundium' if tense == 'continuo' else 'bezokolicznika'} → <b>{new_form}</b>.")
            clitics = []
        elif clitics and not v.reflexive:
            notes.append(f"Dopełnienie wyrażone zaimkiem nieakcentowanym <b>{clitics[-1]['t']}</b> → stoi przed odmienionym czasownikiem.")
        tokens_v = ([token("no", "Neg", "przeczenie")] if negation else []) + clitics + group
        if negation:
            notes.append("Przeczenie <b>no</b> stoi bezpośrednio przed czasownikiem (i przed zaimkami nieakcentowanymi).")
        label = TENSES[tense].split(" — ")[0]
        kind = "nieregularny" if v.irregular else "regularny"
        notes.append(f"Czasownik <b>{v.inf}</b> ({v.gloss}; {kind}, {VERB_TYPES[used_type]}) "
                     f"w czasie <b>{label}</b> → <b>{' '.join(t['t'] for t in group)}</b>.")

    if imperative:
        groups, opening_, closing_ = [("S", tokens_s), ("V", tokens_v)], "¡", "!"
    elif form.startswith("interrogative"):
        groups, opening_, closing_ = [("V", tokens_v), ("S", tokens_s)], "¿", "?"
        notes.append("Pytanie: <b>inwersja</b> — orzeczenie stoi przed podmiotem; znak <b>¿</b> na początku i <b>?</b> na końcu.")
    else:
        groups, opening_, closing_ = [("S", tokens_s), ("V", tokens_v)], "", "."
    if tokens_o:
        groups.append(("O", tokens_o))

    for _, toks in groups:
        visible = [t for t in toks if not t["hidden"]]
        if visible:
            visible[0]["t"] = visible[0]["t"][0].upper() + visible[0]["t"][1:]
            break
    return Sentence(groups, opening_, closing_, notes)


def sentence_text(w):
    words = [t["t"] for _, toks in w.groups for t in toks if not t["hidden"]]
    return w.opening + " ".join(words) + w.closing

def NP(det_key, noun, number="sg", adj=None):
    return dict(kind="np", determiner=det_key, noun=noun, number=number, adjective=adj)


def PRON(z, drop=False):
    return dict(kind="pronoun", pronoun=z, drop=drop)


def PRED(verb_inf, tense="presente", form="affirmative", attach=False):
    return dict(verb=verb_inf, tense=tense, form=form, attach=attach)

def sort_key(s):
    return s.translate(REMOVE_ACCENT).replace("ñ", "nz")

def random_sentence():
    """Random but syntactically valid sentence parameters."""
    form = random.choices(list(SENTENCE_FORMS), weights=[5, 2, 3, 1, 2, 1])[0]
    imperative = form.startswith("imperative")
    vtype = random.choices("tir", weights=[3, 1, 1])[0]
    v = random.choice([c for c in VERBS if vtype in c.types])

    def phrase(role):
        if (role == "S" and imperative) or random.random() < 0.3:
            ids = IMPERATIVE_PERSONS if role == "S" and imperative else [z.id for z in PRONOUNS]
            return PRON(random.choice(ids), random.random() < 0.4)
        pool = NOUNS[:57] if role == "S" and random.random() < 0.85 else NOUNS
        noun = random.choice(pool)
        number = random.choice(["sg", "pl"])
        det_key = random.choice(allowed_determiners(role, number, noun.sg))
        adj = random.choice(ADJECTIVES).m if random.random() < 0.55 else None
        return NP(det_key, noun.sg, number, adj)

    return (vtype, phrase("S"), PRED(v.inf, random.choice(list(TENSES)), form, random.random() < 0.5), phrase("O"))


CONJUGATION_TENSES = [("presente", "Presente"), ("indefinido", "Indefinido"), ("imperfecto", "Imperfecto"),
                      ("futuro", "Futuro"), ("condicional", "Condicional"), ("subj", "Subjuntivo")]
CONJUGATION_PERSONS = ["yo", "tú", "él / ella / usted", "nosotros", "vosotros", "ellos / ustedes"]


def conjugation(verb):
    """Full conjugation of a verb as data (reflexive pronoun included for reflexive verbs)."""
    imperative_ids = [None, "tu", "usted", "nosotros", "vosotros", "ustedes"]
    rows = []
    for p, person in enumerate(CONJUGATION_PERSONS):
        refl = REFLEXIVE[p] + " " if verb.reflexive else ""
        forms = {key: refl + verb.forms[key][p] for key, _ in CONJUGATION_TENSES}
        pid = imperative_ids[p]
        forms["imperativo"] = verb.imperative(pid, REFLEXIVE[p] if verb.reflexive else "") if pid else None
        rows.append({"person": person, "forms": forms})
    return {"infinitive": verb.inf, "gloss": verb.gloss, "participle": verb.participle, "gerund": verb.gerund,
            "irregular": verb.irregular, "tenses": CONJUGATION_TENSES + [("imperativo", "Imperativo")], "rows": rows}
