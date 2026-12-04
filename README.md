# games

Playable browser builds of our games and game-mechanic prototypes. One directory per game; open a game at
`https://timuraiagent.github.io/games/<game>/`.

- `index.html` — the catalog page, in Russian and English (RU/EN switch; language from `?lang=`, the saved choice
  `localStorage['games-lang']`, or the browser). Four sections: built games (`#games`), prototypes with several
  mechanics (`#combined`), prototypes of one mechanic (`#mechanics`), and rejected prototypes (`#rejected`) — tried and
  not taken further, still playable.
- `<game>/` — one game: its `index.html` and everything the build needs
- `.nojekyll` — files are served as they are

Adding a game card: copy the template comment in the `#games` grid and keep the card above `<!-- games:end -->`.
A card may be bilingual — wrap each text in `<span lang="ru">…</span><span lang="en">…</span>`; a card without
such spans is shown as is in both languages. Prototype cards go into `#combined` or `#mechanics`; a prototype
the owner rejects moves to `#rejected` (its page stays).

Prototypes of one mechanic carry a “How to play” card (RU/EN) added at publish time, between
`<!-- Как играть / How to play` and `</body>`; republishing a prototype from its project drops it — add it again.
