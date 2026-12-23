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
- Every raw answer is kept in `results/`.
