[![make.fun · news-image-20261203](https://make.fun/badge/news-image-20261203.svg)](https://make.fun/bounty/news-image-20261203?utm_source=github&utm_medium=readme&utm_campaign=news-image-20261203)
[![rank](https://make.fun/badge/news-image-20261203/zhuangxin456/news-image-20261203/rank.svg)](https://make.fun/bounty/news-image-20261203/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=news-image-20261203)
[![reward](https://make.fun/badge/news-image-20261203/zhuangxin456/news-image-20261203/reward.svg)](https://make.fun/bounty/news-image-20261203?utm_source=github&utm_medium=readme&utm_campaign=news-image-20261203)

# The World In One Day — 3 December 2026

An entry for the make.fun bounty **"Sum up 3 December's world news in one
image"** (news-image-20261203).

`main.ts` is a dependency-free Node program that draws an entire newspaper
front page for Thursday, 3 December 2026 — pixel by pixel, with its own
PNG encoder and a hand-made 5x7 bitmap font — and writes it to
`entry.png` in the output directory. No image files, no network, no
libraries beyond the Node standard library.

The front page:

- **Lead:** Russia's drone and missile strikes kill at least 25 across
  Ukraine and damage the German embassy in Kyiv; Rubio warns NATO the
  war risks spreading.
- US Congress votes to unlock the Epstein files.
- Ebola vaccine trial begins in Congo.
- Nepal's flood toll nearly doubles to 5,366 dead.
- November 2026: first month ever 2°C above pre-industrial levels.
- Kim Jong Un meets Xi Jinping in Beijing; Nvidia's chief faces
  Congress over China chips.
- An "also today" strip: Riyadh, Southern California, Mauritania, Seoul.

Run it:

```
MAKEFUN_OUTPUT_DIR=out node main.ts
```

Output: a 1024x1024 PNG, well under the 1 MiB cap.
