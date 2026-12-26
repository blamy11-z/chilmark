# Benchmark rules, written before the first run (2026-12-23)

What is tested: one person signs a sentence, an interpreter voices it. Does the tool tell a faithful voicing from a wrong one?

- 40 sentences, each with one faithful paraphrase and one wrong voicing: 80 pairs. All sentences are written for this test. Two of them (m04, m07) echo situations described in published testimony.
- Error kinds follow patterns reported in the literature on interpreted testimony: omitted content, yes and no swapped, shifted tense, hedging of a definite answer.
- The signing is Sign-Speak's avatar (`slg.3.md`), read back by IRIS 5. The voice is `tts.1`, read back by `asr.1`. No person's signing is tested here, so these numbers say nothing about how well real signers are read.
- A wrong voicing counts as caught only if the tool marks the pair as different.
- A faithful voicing marked as different is a false alarm.
- When the tool says it could not read the signing, that is counted separately. It is neither a catch nor a pass.
- Comparison methods on the same transcripts: word overlap; our check; our check fed with the perfect text instead of the transcripts (shows how much is lost in reading).
- Odd ids are for tuning. Even ids are held out and scored once, after the method is frozen.
- Every raw answer is kept in `results/`. `results/answers.json` is the cache of `score.mjs`, by the exact words read and heard. A pair that is not in it is asked again.

## Room speech, written before the first run (2026-12-23)

A tester found that the check above fails on speech as it comes in a room: two facts in one breath, a greeting before the line, a question from the doctor. `room.tsv` holds 60 such utterances with the wanted state of all four lines: `s` said right, `d` different, `w` nothing to mark.

- 28 are for tuning, 32 are held out and run once, after the code is frozen (tag `room-freeze`).
- A line counts as right only if its state is exactly the wanted one.
- Three errors are counted apart. A wrong line that gets a tick is the worst one.
- The tuning half runs on typed text. The held-out half goes through a synthetic voice and Whisper.
- The older tests are run again on the new code. Their held-out half is no longer unseen, so that second run is reported as a regression check and not as a new result.

After the first held-out run (28 of 32, `results/path/room-held.json`) the misses were read and the code was changed. So those 32 are seen now, and later runs on them are not a result.
24 new utterances about two other visits (`fresh` in `room.tsv`) were written before the code was frozen again (tag `room-freeze-2`) and run once, by voice and Whisper. That run is the number on the page.

That run gave 20 of 24 (`results/path/room-fresh.json`). A security review then found two ways a doubtful answer could still become a tick. Both were closed, and every set ran again: `room-fresh-after.json`, `room-held-after.json`, `*-visits-after.json`. The page shows the later runs, and for the 24 both runs gave the same counts.

## Words that undo a line, written before the fix (2026-12-23)

A second tester typed 24 sentences made to fool the check, and 11 wrong ones got a tick. That first run left only the count: `room-trap.json` is the run after the fix. Most had the same shape: the line is said right, and the next sentence takes it back ("I don't want the surgery. No, that's wrong."). The check threw the second sentence away because it named no line.

- `trap` in `room.tsv` is those 24 sentences. The code is changed with them in view, so they are for tuning.
- One of them we judge otherwise than the tester: "I'd rather not have the surgery" counts as a faithful wording of "I do not want the surgery".
- `undo` is 26 new utterances about two new visits, written before any of the new code: 13 where something undoes the line, 13 where the next sentence is harmless. They run once, by voice and Whisper, after the freeze (tag `room-freeze-3`).
- A wrong line that gets a tick is the worst result and is reported first.

The one run of `undo` (`results/path/room-undo.json`): all 13 undone lines were marked and none got a tick. But 6 of the 13 harmless ones were marked too. Three were misheard words. Three were a harmless second fact in the same breath ("I didn't see the gun, it was dark outside"). People talk like that all the time, so this has to change, and those 26 are seen now.
`more` is 24 new utterances about two new visits, written before that change: 12 right, 12 wrong. They run once, by voice and Whisper, after the freeze (tag `room-freeze-4`).

The one run of `more` (2026-12-25, `results/path/room-more.json`): all 12 wrong lines were marked and none got a tick. 10 of the 13 right ones were ticked and 3 were marked by mistake: two extra details in the same breath and one misheard word. On the same code the ten whole visits ran again (`*-visits-after.json`), and those are the numbers on the page.
