# Vendored libraries

| Library | Version | Licence | Files |
|---|---|---|---|
| marked | 18.0.12 | MIT | marked/marked.esm.js |
| Hikaru stones and board, by upsided (from github.com/upsided/upsided-sabaki-themes `hikaru/`, copied 2026-11-17, unchanged; the board is a potrace trace) | 1.0.0 | MIT (`stones/hikaru/LICENSE`) | stones/hikaru/*.svg |

Update by `npm pack <lib>@<ver>` in a scratch folder and copying the same files.
The board component (`js/goban.js`) and the rules (`js/rules/go.js`) are our own; no Go library is vendored. The stone and board artwork it draws is Hikaru's (above).
