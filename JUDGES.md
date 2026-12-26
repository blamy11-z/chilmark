# Check it in five minutes

No sign-up and no install.

1. **The idea, 20 seconds.** Open the first page. The upper sentence is signed, the lower one is what the interpreter said, and a thread runs from word to word. Where a word never came, the threads break. Press "Changed" and "Left out".
2. **A whole visit, 1 minute, no camera needed.** Press "Try a practice visit" on the first page, then "Start the practice visit". Recorded sentences go through the real check. One of them is wrong. Press "Let the phone say it", then "Back to listening", and the interpreter corrects it.
3. **Your own signing, 1 minute.** "My lines", "Open the camera", "Sign a line". Wait for the clock, sign one sentence, press "I'm done". Fix a word by pressing it. "See it signed" gives the line back in ASL. On a computer there is a code next to your lines: scan it, and the lines are on your phone.
4. **A real voice, 1 minute.** With a line saved, press "Get ready for the visit", then "Start listening". A card asks the room first, then the phone listens. Say the line in other words. Then say it wrong. Then say it right and add "no, that's wrong" after a pause.
5. **The numbers.** `node bench/page.mjs` prints the numbers of the test from the raw results and says if the page, the app or the README differ. No key needed. `results/path/*-visits-after.json`, `room-fresh.json` and `room-more.json` hold what was heard, the model's answers and the verdict. What was said is in `bench/cases.tsv` and `bench/room.tsv`.

Live checks have a daily limit, for each internet connection and in total. One connection has 60 bits of speech a day, and people on the same Wi-Fi share them. The camera reads 8 lines a day for one connection and 22 for everybody, 8 lines can be signed back, and Sign-Speak's voice says 25 lines. After that the phone uses its built-in voice. If you reach a limit, the app says so: the microphone goes off, a line can still be typed, and the practice visit still plays. It all starts again at 7 PM Eastern.
