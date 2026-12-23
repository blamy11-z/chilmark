// Recorded phrases in /voice: the second at which each word starts, so the words on the screen light up with the voice.
// stop-0 to ask-3 are Dana's four sample lines, spoken by Gemini. open-* is Sign-Speak's voice: it starts at once, while the line itself is still on its way.
export const STARTS = {
  'ask-0': [0.0, 0.18, 0.36, 1.38, 1.7, 2.14, 2.7, 3.5],
  'ask-1': [0.0, 0.28, 0.44, 1.54, 1.74, 2.18, 2.94, 3.16, 3.34, 3.72, 4.2],
  'ask-2': [0.0, 0.26, 0.4, 1.42, 1.62, 1.96, 2.4, 2.94, 3.1],
  'ask-3': [0.0, 0.22, 0.38, 1.22, 1.3, 1.46, 1.58, 1.74, 2.04, 2.42, 2.9, 3.48, 3.62],
  'open-ask-female': [0.0, 0.3, 0.48],
  'open-ask-male': [0.0, 0.16, 0.32],
  'open-stop-female': [0.0, 0.24, 1.12, 1.38, 1.5, 1.64, 1.76],
  'open-stop-male': [0.0, 0.18, 1.12, 1.36, 1.5, 1.66, 1.78],
  'stop-0': [0.0, 0.24, 1.52, 1.88, 2.14, 2.34, 2.48, 3.72, 4.02, 4.18, 4.7, 5.06],
  'stop-1': [0.0, 0.2, 1.36, 1.62, 1.76, 1.9, 2.04, 3.26, 3.56, 3.78, 4.06, 4.2, 4.36, 4.6, 4.88],
  'stop-2': [0.0, 0.3, 1.6, 1.88, 2.16, 2.36, 2.52, 3.72, 3.84, 4.12, 4.48, 4.8, 5.04],
  'stop-3': [0.0, 0.2, 1.24, 1.54, 1.78, 1.94, 2.08, 3.28, 3.5, 3.64, 3.76, 3.9, 4.2, 4.5, 4.84, 5.04, 5.14],
};
