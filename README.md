# Oficio Growth

**Nine small tools for growth marketing and paid media that share one campaign file.**

Bring an export you already have (Google Trends, Keyword Planner, Search Console, Google Ads, Meta, Google Analytics). Each tool gives you one clear answer, says what to do next, and tells you when there is too little data to know.

👉 **[Try the nine tools](https://amachadod.github.io/oficio-growth/)**. They run in your browser and nothing is uploaded.

[![Nine new apps and the first nine Oficio apps on one curved line, with the words: One campaign. Every tool knows it.](docs/film/poster.jpg)](https://amachadod.github.io/oficio-growth/)

*Portfolio project by [Alberto Machado Domínguez](https://albertomachado.com). The brand in the demo, Kettle & Co, and all its numbers are fictional.*

**Status:** built and tested on example files and difficult made-up cases. It has **not** been run on exports from a live ad account yet. If a file has a column the tools do not know, they say which one is missing and what they found.

## The tools

| | Tool | What it answers | It reads |
|---|---|---|---|
| <img src="docs/assets/icons/marea.webp" width="44" alt=""> | **[Marea](https://amachadod.github.io/oficio-growth/marea/)** (a tide) | Is this trend still growing, near the top, or over? | Google Trends |
| <img src="docs/assets/icons/faro.webp" width="44" alt=""> | **[Faro](https://amachadod.github.io/oficio-growth/faro/)** (a lighthouse) | Which pages are worth writing, and which are better improved? | Keyword Planner, Search Console |
| <img src="docs/assets/icons/gancho.webp" width="44" alt=""> | **[Gancho](https://amachadod.github.io/oficio-growth/gancho/)** (a hook) | Where does a short video lose people, and what is wrong with its first words? | Retention per second |
| <img src="docs/assets/icons/compas.webp" width="44" alt=""> | **[Compás](https://amachadod.github.io/oficio-growth/compas/)** (a compass, a beat) | What happens when, and what clashes? | The campaign file, any plan in CSV |
| <img src="docs/assets/icons/salida.webp" width="44" alt=""> | **[Salida](https://amachadod.github.io/oficio-growth/salida/)** (a start) | Is this launch safe to pay for? Links, tags, conversion event, audiences, dates, budget, product feed | Campaign plan |
| <img src="docs/assets/icons/caudal.webp" width="44" alt=""> | **[Caudal](https://amachadod.github.io/oficio-growth/caudal/)** (the flow of a river) | Is the budget going too fast, and how much is left per day? | Daily spending |
| <img src="docs/assets/icons/criba.webp" width="44" alt=""> | **[Criba](https://amachadod.github.io/oficio-growth/criba/)** (a sieve) | Which searches cost money and never sell? | Google Ads search terms |
| <img src="docs/assets/icons/duelo.webp" width="44" alt=""> | **[Duelo](https://amachadod.github.io/oficio-growth/duelo/)** (a duel) | Is ad B really better, or is it luck? | Four numbers |
| <img src="docs/assets/icons/embudo.webp" width="44" alt=""> | **[Embudo](https://amachadod.github.io/oficio-growth/embudo/)** (a funnel) | Where do people leave, and what would fixing it be worth? | Funnel from Google Analytics |

## How they work together

```
 your exports ──▶ marea  faro  gancho  salida  caudal  criba  duelo  embudo
                     └──────┴──────┴───── campaign.json ─────┴──────┘
                                              │
                                           compás ──▶ calendar.ics ──▶ Google Calendar, Outlook
```

1. Open a file in any tool. It finds the header, reads column names in English, Spanish and Portuguese, and both number styles (`1,234.56` and `1.234,56`).
2. It gives one answer, the reasons, and its limits.
3. **Add to the calendar** saves the result in one small campaign file. Adding it again updates it.
4. Compás puts everything in order and warns about clashes: a blocked launch, a video planned after the ads start, two posts on the same network on the same day.

## Decisions worth knowing

- **It says "not yet".** Criba does not block a search with 14 clicks and no sale. Duelo does not choose a winner with fewer than 15 results or less than a week. Marea does not read a trend that is too small.
- **It protects what sells.** If blocking the word "free" would also block "free delivery tea", which sells, Criba blocks only the exact search.
- **It fixes only what is safe.** Salida can repair capital letters, missing tags and http links. It never chooses the conversion event for you.
- **It compares you with yourself.** Embudo uses your own best group (mobile against desktop), not industry averages that nobody can check.
- **It never acts.** No tool changes a budget, blocks a search or publishes. It prepares the decision and a person takes it.
- **Text from files is data.** Search terms and names are escaped and never treated as instructions. Exported cells cannot run as formulas in a spreadsheet.

## Where is the AI?

Mostly, there is none, on purpose. A budget or an A/B test is a sum, and a sum should give the same answer every time. Claude is optional and only drafts words: openings for Gancho and page outlines for Faro (`--ai`). Its output is structured, shortened, and any number that you did not type is flagged. This part was tested with fake answers, not with the live API.

## Run it yourself

Needs Node.js 20 or newer. No packages to install.

```bash
git clone https://github.com/amachadod/oficio-growth
cd oficio-growth
npm test          # 49 tests
npm run demo      # the whole fictional campaign, from the first trend to the calendar
```

With your own files:

```bash
node bin/growth.js caudal spend.csv --budget 900 --start 2027-04-01 --end 2027-04-30 --campaign campaign.json
node bin/growth.js salida plan.csv --budget 900 --feed products.csv --fix fixed.csv
node bin/growth.js compas campaign.json --ics calendar.ics
```

`node bin/growth.js --help` lists every option.

## Limitations

- Not run on live exports yet. Column names are the common ones, not a complete list.
- Google's official Trends API is still a closed test, so Marea reads the file you download. Trends shows interest from 0 to 100, not the number of searches.
- Salida reads the plan, not the platform or your site. Send one test order to be sure that the tag fires.
- One currency per file. Nothing is converted.
- The browser version keeps the campaign in that browser only. Save the campaign file to move it.

## Inside

```
src/        one file per tool, plus csv, table, dates, campaign, ics and the optional ai
bin/        the command line
examples/   the fictional campaign (npm run build:demo writes it again)
docs/       the demo pages; docs/lib is a copy of src
test/       49 tests
```

Plain JavaScript, no dependencies, Node.js 20+, `node:test`. The duel is an exact Bayesian calculation (Beta-Binomial), not a simulation.

## Part of Oficio

[Oficio](https://amachadod.github.io/oficio/) is the first set. Its nine tools run the work: [AdsDetective](https://github.com/amachadod/adsdetective), [Plano](https://github.com/amachadod/plano), [Rodaje](https://github.com/amachadod/rodaje), [Signalpost](https://github.com/amachadod/signalpost), [Recado](https://github.com/amachadod/recado), [Barrio](https://github.com/amachadod/barrio), [Pulso](https://github.com/amachadod/pulso), [Minuta](https://github.com/amachadod/minuta) and [Posta](https://github.com/amachadod/posta).

## Contact

[albertomachado.com](https://albertomachado.com) · [albertomachdom@gmail.com](mailto:albertomachdom@gmail.com) · [LinkedIn](https://www.linkedin.com/in/alberto-machado-dom%C3%ADnguez-708290251/)

## Licence

MIT. The font is Host Grotesk (SIL Open Font License). Google, Meta, TikTok and other names belong to their owners. This project is not affiliated with them.
