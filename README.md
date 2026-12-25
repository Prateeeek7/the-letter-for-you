# TheLetterForYou

Live at https://the-letter-for-you.vercel.app

Write a letter, send it as a link. It arrives in a sealed envelope, turns into a 3D flower,
and has a note on every petal you choose. At the end, their name is written in the stars.

Links are short: `/l#` and a 16-character code. The browser scrambles the letter (AES-256) before
it is stored in a private Vercel Blob store, `theletterforyou-private`. The code after `#` holds
the key, and browsers never send that part, so the store can't be read without the link. Deleting
a file there ends its link within minutes. If saving fails, the page gives a long link with the
whole message inside it (`#r.` or `#k.`) instead; those always work. A locked letter is also
encrypted with the answer (PBKDF2). "Opens on" is a courtesy: it runs in the page, so it isn't a security feature.

| File | What it does |
| --- | --- |
| `index.html`, `write.js`, `moods.js` | The main page: anyone can write one and get the link |
| `open.html`, `open.js` | What the recipient gets, at `/l`: opens a message, nothing else |
| `common.js`, `style.css` | Shared by both |
| `looks.js` | Every choice: flowers, colours, backgrounds, papers, seals, handwriting |
| `scene.js` | The flowers and skies (Three.js) |
| `music.js` | The songs, played live with Web Audio |
| `link.js` | Packs a message into a long link, and opens it again |
| `short.js` | Scrambles and stores it, for a short link |
| `server/letter.js` | Stores and hands back the scrambled letters |

```bash
python3 -m http.server 5174 --bind 127.0.0.1
```

Write at http://127.0.0.1:5174 (this simple server can't save, so you get long links). Links open
on `open.html`, which has no composer, reply or link back. The first links pointed at `/#…`; the
main page passes those on.

Saving is limited to 12 letters a day per person and 50 a day in all (`server/letter.js`), to stay
inside the free plan. Past that, people get the long link. On a paid plan, raise `PER_DAY`.

Deploy with `./deploy.sh`.

Add a colour or background in `looks.js`, or a feeling in `moods.js`. Keys end up inside links
people have already sent, so don't rename them.
