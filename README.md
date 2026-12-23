# Black-Jack

A browser Blackjack game. Bet chips, hit, stand, double down and try to beat the dealer. Your chips and streak are saved in the browser.

**Live:** https://blackjack-by-ivan-kuper.netlify.app

![Screenshot](docs/screenshot.jpg)

**Built with:** HTML, CSS, Bootstrap 5 and plain JavaScript.

## Play

No install needed. Open `index.html` in a browser. Tests: `node --test` (no packages needed).

## How to play

1. Click the chips to place a bet and press **Deal**.
2. **Hit** takes another card. **Stand** ends your turn and the dealer plays.
3. **Double** doubles your bet and takes one card.
4. **New round** starts again with the same chips. **Reset Chips** clears your saved chips and streak.

## Project files

| File | What it is |
|---|---|
| `index.html` | Page layout and links |
| `app.js` | Game logic, dealing, scoring and saving state |
| `style.css` | Styling |
| `imgs/` | Logo and profile photo |

## Notes

- Keys: H hit, S stand, D double down, Enter deal or next round.
- Game state is stored in `localStorage` under the key `blackjack_state_v1`. Clear it, or press **Reset**, to start over.
- Fonts and Bootstrap load from the internet, so you need a connection the first time.
