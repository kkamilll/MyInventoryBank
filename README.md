# MyInventoryBank — Magazynek na Półce

Lekka, w pełni lokalna aplikacja do prowadzenia małego magazynu biurowego. Zamiast suchej tabeli pokazuje **rysunek regału** — od razu widać, na której półce i w której jej części leży dany towar.

Bez zależności, bez chmury, bez instalacji pakietów: czysty HTML/CSS/JS + mini‑serwer zapisujący dane na dysk.

## Funkcje

- **Wizualne półki** — regały, półki i przegródki z kreatorem układu (dodawanie, zmiana kolejności, szerokości, nazw).
- **Szybkie ruchy** — `−` / `+` bezpośrednio na towarze, większe dostawy i sprzedaż z notatką, cofanie operacji.
- **Przeciągnij i upuść** — przenoszenie towaru między półkami.
- **Inwentaryzacja miesięczna** — spis z natury półka po półce, wykrywanie różnic, archiwum zamkniętych miesięcy.
- **Eksport do Excela (.xlsx)** — stan, mapa półek, historia i raporty inwentaryzacji (generator wbudowany, offline).
- **Historia ruchów**, wyszukiwarka, filtry kategorii i niskich stanów, wydruk mapy półek (A4).
- **Responsywny interfejs** — działa na komputerze, tablecie i telefonie.

## Uruchomienie

**Windows:** dwuklik na `Uruchom Magazynek.bat`. Skrypt użyje Node.js, a gdy go brak — wbudowanego PowerShella.

**Dowolny system (Node.js ≥ 18):**

```bash
npm start
```

Aplikacja otworzy się pod adresem <http://localhost:3456> (port można zmienić zmienną `PORT`).

## Dane i kopie zapasowe

| Ścieżka | Zawartość |
|---|---|
| `dane/magazynek.json` | aktualny stan — zapisywany automatycznie po każdej zmianie |
| `dane/kopie/` | dzienne kopie (ostatnie 36) oraz snapshoty zamkniętych inwentaryzacji |

Folder `dane/` jest wyłączony z repozytorium. Kopię można też pobrać/wczytać ręcznie z menu **Kopia / Dane**.

## Bezpieczeństwo

- Serwer nasłuchuje wyłącznie na `127.0.0.1` — nie jest dostępny z sieci.
- Udostępniane są tylko pliki interfejsu; dane i kod serwera nie są serwowane.
- Weryfikacja nagłówków `Host` i `Origin` (ochrona przed DNS rebinding i CSRF), limit rozmiaru żądań, atomowy zapis pliku.
- Restrykcyjna Content Security Policy i escapowanie wszystkich danych wstawianych do HTML.

## Struktura

```
index.html        interfejs
styles.css        wygląd (w tym widok mobilny i wydruk)
app.js            logika aplikacji
xlsx-export.js    generator plików .xlsx bez bibliotek
server.js         serwer lokalny (Node.js)
server.ps1        serwer zapasowy (PowerShell)
```
