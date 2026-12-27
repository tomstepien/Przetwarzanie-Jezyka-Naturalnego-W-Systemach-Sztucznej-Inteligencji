# Język hiszpański w NLP

Projekt z przedmiotu *Przetwarzanie języka naturalnego w systemach sztucznej inteligencji*. Składa się z trzech części — analizy statystycznej, składniowej i semantycznej języka hiszpańskiego — oraz aplikacji webowej, która prezentuje wyniki dwóch ostatnich.

## Części projektu

- **`part1-statistics/`** — budowa korpusu (~200 tys. wyrazów z Project Gutenberg i losowych artykułów Wikipedii) i jego analiza: częstość liter i entropia, kompresja kodowaniem Huffmana, prawo Zipfa oraz wyrazy o największej liczbie różnych sąsiadów.
- **`part2-syntax/`** — generator poprawnych zdań w szyku SVO. Moduł `svo_engine.py` odmienia czasowniki (także nieregularne), uzgadnia rodzaj i liczbę, ustawia zaimki i buduje pytania, przeczenia oraz tryb rozkazujący.
- **`part3-semantics/`** — grupowanie 1000 rzeczowników w 50 kategorii siecią Kohonena na podstawie tego, z jakimi czasownikami występują jako dopełnienie.
- **`gui/`** — aplikacja (FastAPI + React) z trzema widokami: generatorem zdań, mapą kategorii rzeczowników i tabelami odmiany czasowników.

Każdy notebook zawiera opis metody, wyniki i wnioski.

## Instalacja

Projekt wymaga Pythona 3.13 i Node 24.

```bash
pip install -r requirements.txt
python -m spacy download es_core_news_md
cd gui && npm ci && cd ..
```

## Uruchomienie

Korpus znajduje się już w repozytorium, więc notebooki działają bez pobierania danych. Notebook z części 1 tworzy korpus, z którego korzysta część 3, a część 3 zapisuje wyniki dla aplikacji. Część 2 jest niezależna.

Aplikacja uruchamia się poleceniami:

```bash
cd gui
npm run build
uvicorn api:app --port 8000
```

Po uruchomieniu jest dostępna pod adresem <http://localhost:8000>.
