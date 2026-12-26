# Chilmark

Your interpreter voices what you sign. Chilmark shows you the words, next to what you signed.

**[Try it in your browser](https://chilmark.pages.dev)**, no account. The check in [JUDGES.md](JUDGES.md) takes about five minutes.

![Your line, "I am allergic to penicillin", above what the interpreter said, "I take penicillin". The threads between them are broken.](site/og.jpg)

A Deaf person at a hospital or in court can't tell when an interpreter softens "I do not want the surgery" into "I am not sure about the surgery". Chilmark is a web app for that moment.

1. **At home** you sign the three to six lines that must come out right. Sign-Speak IRIS 5 reads them live from your camera. You fix any wrong word and confirm. You can also watch the line signed back by an avatar.
2. **In the room** your phone listens. What the interpreter says is matched to your lines. A line is "said right", "doesn't match", "not heard yet", or "not sure" when something said right after it could not be checked. You watch the interpreter, not the phone, so on a mismatch the whole screen lights up and shows what was said.
3. **When something is wrong** you press once. The phone asks everyone to stop and says your line in the words you confirmed.

## What we measured

40 lines, each voiced once wrongly on purpose and once faithfully in other words. The lines were typed, as if confirmed at home. The voice was synthetic and went through the same hearing and checking as in the app.

| | Lines said wrong (40) | Lines said right (40) |
|---|---|---|
| Marked as different | 36 | 3 (false alarms, all three misheard words) |
| Left as "not heard yet" | 4 | 1 |
| Marked as said right | **0** | 36 |

We looked at these 80 while building. So we wrote 24 new bits of room talk: two facts in one breath, a greeting first, a doctor's question, a correction. They ran once, by voice, on code that was frozen first (tag `room-freeze-2`):

- 20 of 24 came out exactly right, for all four lines at once
- all 10 wrong lines were marked, none passed as right
- 11 of 13 right lines were marked right, 2 were marked by mistake
- 2 more lines were marked though nobody had said them

**Then a tester broke it.** They typed 24 sentences made to fool the check, and 11 wrong ones passed as right. The line was said right, the next sentence took it back ("I don't want the surgery. No, that's wrong."), and the check had ignored that sentence. Before touching the code we wrote 26 new utterances of this kind. On the changed code, by voice, once: all 13 undone lines were marked and none passed, but 6 of the 13 harmless ones were marked too. One more change brought that to 4 on the same 26.

**Then once more, unseen.** After the last change to how it decides we froze the code (tag `room-freeze-4`) and ran 24 more utterances about two other visits, once: all 12 wrong lines were marked and none passed as right. Of 13 right lines 10 were marked right and 3 were marked by mistake.

The rules for every run were written first: [bench/RULES.md](bench/RULES.md). `node bench/page.mjs` prints the numbers from the raw results, no key needed.

**Against the usual cheap way.** Counting shared words, on the same recordings, with its threshold tuned in its favor: on 20 lines it caught 0 wrong ones and flagged 5 right ones. Our comparison step alone caught 20 and flagged 2 on the same lines. Wrong lines share more words with the original than honest rephrasing does. Run it: `node bench/overlap.mjs`.

**Why you confirm the lines at home.** The first plan was to read signing live during the visit and compare it straight away. We measured that before building the app: it blamed a faithful interpreter in 11 of 20 lines, because a short signed line without context is hard to read. Moving the reading home, with your own yes on every word, brought that to 1 of the same 20.

## How Sign-Speak is used

| Step | Call | Where |
|---|---|---|
| Read a signed line | Realtime over WebRTC, `iris.5.gaze` with `iris.5.glimpse` for live text | `server/handle.js`, `site/live.js` |
| Sign a line back | `POST /v1/sign/generations`, `slg.3.md` | `server/handle.js` |
| Say a line out loud | `POST /v1/audio/speech` | `server/handle.js` |

The API key and the client secret never reach the browser: the server seals the secret for one minute, swaps the WebRTC offer itself and hangs up after 27 seconds.

Hearing the room is Whisper, and the check is Llama 3.3, both on Cloudflare Workers AI. We tried Sign-Speak's `asr.1` for the room too and kept Whisper, which lost fewer words on our clips.

## How the check works

What comes from the microphone is not one neat sentence. So a few short questions are asked, about two seconds in total:

1. **Route.** Which of your lines is this about, if any? Most talk in a room is about none, and stops here.
2. **Cut.** The words are cut into statements, and each gets a speaker. A question to the signer is skipped. The cut is used only if it gives back exactly the words that were heard. This question never sees your lines, because when it did, it bent the text towards them.
3. **Compare.** What did it change? The model may point at a difference only by quoting both sides.
4. **Undo.** Do the words around a line take it back? "I don't want the surgery. No, that's wrong." must not count as said right, also when the second half comes after a pause of up to half a minute. If words right after a line can't be checked, "Said right" turns into "Not sure".

Then plain code decides (`core/listen.js`, `core/compare.js`). Numbers and left or right are compared without a model. If a quote is not in the text, or an answer can't be read, the line never gets "Said right". One bit of sound asks at most 14 questions, and a failed one is tried once more.

## Privacy

Your lines are saved only in your browser. What leaves it, and when:

- **At home:** the camera picture goes to Sign-Speak while it reads you, and so does a line you want signed back. [Its policy](https://www.sign-speak.com/legal/privacy) lets it keep what it gets and train its own AI on it. A typed line goes there only when you ask to see it signed or hear it said.
- **In the room:** nothing is heard before you showed the card "Is it OK if my phone listens?" and pressed "They agreed". Then each bit of sound goes to the server together with your lines. Whisper and Llama run on Cloudflare Workers AI. What is said after a pause goes there once more with the line before it, to see whether it takes the line back.
- **When you press "Let the phone say it":** that line goes to Sign-Speak for its voice, a woman's or a man's. The opening words you chose, "Please stop. That's not what I signed." or "One moment, please. That's not what I signed.", are already on the phone, so it speaks up at once and the line follows. Dana's four sample lines and the interpreter in the practice visit are recordings made with Gemini.

- **From a computer to your phone:** "My lines" shows a QR code, drawn in the browser (`site/qr.js`). The lines are inside the code, after the `#` of the address, so moving them sends nothing to our server. The phone shows them and saves them only when you say so. That address stays in the phone's browser history, and after "Erase" the page says to clear it there.

Our server stores and logs none of it. To stop abuse it counts uses per day under a hash of the internet address that changes daily, and the counts are deleted after two days. "Erase my lines and this visit" clears the lines and the visit in every open tab.

## The trial is small

It runs on free quotas: 60 short pieces of speech a day for one internet connection, so people on the same Wi-Fi share them, and 150 for everybody together. The camera reads 8 lines a day for one connection and 22 for everybody, and signs back 8 and 50. Sign-Speak's voice says 25 lines a day for one connection and 120 for everybody. They start again at midnight UTC, 7 PM Eastern. When the speech runs out, the microphone goes off, the whole screen says so, and the practice visit still plays with recorded answers. When the camera runs out, a line can be typed. When the voice runs out, the phone uses its own built-in one, or shows the line in large letters. If the connection drops during a visit, the whole screen says that nothing is being checked, until it works again. A real service needs a paid quota.

## Run it

```
npm test
npx wrangler dev -c counter/wrangler.jsonc   # the daily counters, in one window
npx wrangler pages dev                       # the site, in another
```

`.dev.vars` needs `SIGN_SPEAK_API_KEY` and `SALT` (any long random text). Workers AI needs a Cloudflare login.

To put it online on Cloudflare, the counters go first, because the site looks for them:

```
npx wrangler deploy -c counter/wrangler.jsonc
npx wrangler pages project create chilmark
npx wrangler pages secret put SIGN_SPEAK_API_KEY
npx wrangler pages secret put SALT
npx wrangler pages deploy
```

Without the two secrets the server answers 503 and the practice visit still plays.

## What it can't do

ASL and English only. It checks the lines you prepared and nothing else. It goes by the words and doesn't know voices, so it can't tell who said your line. A doctor's remark about the same thing can light up your screen. A correction in the middle of a sentence can leave a line marked until it is said again. It can mishear: it once heard "heart" as "Hark", which is why you see the words and not only a mark. It listens, so everyone in the room has to agree first.

Code is under the [MIT license](LICENSE). The typefaces are [Source Serif 4](https://github.com/adobe-fonts/source-serif) and [Hanken Grotesk](https://github.com/marcologous/hanken-grotesk), under the [SIL Open Font License](site/fonts/OFL.txt). The people on the page and in the "Watch in ASL" films are Sign-Speak avatars.
