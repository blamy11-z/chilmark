# Chilmark

Your interpreter speaks for you. Chilmark shows you the words, next to what you signed.

A Deaf person at a hospital or in court can't tell when an interpreter softens "I do not want the surgery" into "I am not sure about the surgery". Chilmark is a web app for that moment.

1. **At home** you sign the three to six lines that must come out right. Sign-Speak IRIS 5 reads them live from your camera. You fix any wrong word and confirm. You can also watch the line signed back by an avatar.
2. **In the room** your phone listens. Each sentence the interpreter says is matched to your lines. A line is "said right", "doesn't match" or "not said yet".
3. **When something is wrong** you press once. The phone asks everyone to stop and says your line in the words you confirmed.

## What we measured

40 sentences, each voiced once wrongly on purpose and once faithfully in other words. Half were used for tuning, half were held out and scored once. Rules were written first: [bench/RULES.md](bench/RULES.md).

| | Lines said wrong (40) | Lines said right (40) |
|---|---|---|
| Marked as different | 37 | 3 (false alarms) |
| Left as "not said yet" | 3 | 0 |
| Ticked as said right | **0** | 37 |

The signer was Sign-Speak's avatar and the voice was synthetic. No Deaf person has tested it yet, and a real room is louder.

**Against the usual cheap way.** Counting shared words, on the same recordings, with its threshold tuned in its favour: on the 20 held-out lines it caught 0 wrong ones and flagged 5 right ones. The comparison step here caught 20 and flagged 2. Wrong lines share more words with the original than honest rephrasing does. Run it: `node bench/overlap.mjs`.

**Why you confirm the lines at home.** Our first version read signing live during the visit and compared it straight away. It blamed a faithful interpreter in 11 of 20 lines, because a short signed line without context is hard to read. Moving the reading home, with your own yes on every word, brought that to 1 of the same 20.

## How Sign-Speak is used

| Step | Call | Where |
|---|---|---|
| Read a signed line | Realtime over WebRTC, `iris.5.gaze` with `iris.5.glimpse` for live text | `server/handle.js`, `site/live.js` |
| Sign a line back | `POST /v1/sign/generations`, `slg.3.md` | `server/handle.js` |
| Say a line out loud | `POST /v1/audio/speech` | `server/handle.js` |

The API key and the client secret never reach the browser: the server seals the secret for one minute, swaps the WebRTC offer itself and hangs up after 27 seconds.

Hearing the room is Whisper, and the check is Llama 3.3, both on Cloudflare Workers AI. We tried Sign-Speak's `asr.1` for the room too and kept Whisper, which lost fewer words on our clips.

## How the check works

Two short questions, about a second in total. First: which of your lines is this sentence about, if any? Then: what did it change? The model may point at a difference only by quoting both sides. A quote that is not in the text is thrown out. Numbers are compared by plain code. An answer that can't be read never becomes a tick. See `core/visit.js` and `core/compare.js`.

## Privacy

Your lines stay in your browser. Sound is sent to be turned into words and is not stored. Nothing you say is logged. To stop abuse the server counts uses per day under a hash that changes daily.

## Run it

```
npm test
npx wrangler dev -c counter/wrangler.jsonc   # the daily counters, in one window
npx wrangler pages dev                       # the site, in another
```

`.dev.vars` needs `SIGN_SPEAK_API_KEY` and `SALT` (any long random text). Workers AI needs a Cloudflare login.

## What it can't do

ASL and English only. It checks the lines you prepared and nothing else. It can mishear: it once heard "heart" as "Hark", which is why you see the words and not only a red mark. It listens, so everyone in the room has to agree first.

Code is under the [MIT license](LICENSE). The people on the page are Sign-Speak avatars.
