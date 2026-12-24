# Check it in five minutes

No sign-up and no install.

1. **The idea, 20 seconds.** Open the first page. A person signs, then you see what was said for them. Press "See another line".
2. **A whole visit, 1 minute, no camera needed.** Press "Try a practice visit" on the first page, then "Start the practice visit". Recorded sentences go through the real check. One of them is wrong. Press "Let the phone say it", then "Back to listening", and the interpreter corrects it.
3. **Your own signing, 1 minute.** "My lines", "Open the camera", "Sign a line". Wait for the red clock, sign one sentence, press "I'm done". Fix a word by pressing it. "See it signed" gives the line back in ASL. On a computer, "Open these lines on your phone" shows a code: scan it, and the lines are on your phone.
4. **A real voice, 1 minute.** With a line saved, press "Start listening". A card asks the room first, then the phone listens. Say the line in other words. Then say it wrong. Then say it right and add "no, that's wrong" after a pause.
5. **The numbers.** `node bench/page.mjs` prints every number on the page from the raw results, no key needed. `results/path/*-visits-after.json` and `room-fresh.json` hold what was said, what was heard, the model's answers and the verdict.

Live checks have a daily limit, for each internet connection and in total. One connection has 60 bits of speech a day, and people on the same Wi-Fi share them. If you reach it, the app says so, switches the microphone off, and the practice visit still plays.
