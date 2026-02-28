# Sight Reading Sprint (Single Player) — Assets

## Audio

Musical note sounds are **synthesized in real-time** using the Web Audio API (no audio files required).

### Solfège Mapping
| Note | Solfège | Frequency |
|------|---------|-----------|
| C    | Do      | 261.63 Hz |
| D    | Re      | 293.66 Hz |
| E    | Mi      | 329.63 Hz |
| F    | Fa      | 349.23 Hz |
| G    | Sol     | 392.00 Hz |
| A    | La      | 440.00 Hz |
| B    | Si      | 493.88 Hz |

### How it works
- When a player taps an answer button, `playNoteSound(noteName)` is called.
- Two sine oscillators (fundamental + 1st harmonic) are combined for a piano-like tone.
- The sound has a quick attack (20ms) and natural decay (~700ms).
- Volume respects the game's `masterVolume` setting.

To replace with real audio files in the future, add `.mp3` or `.ogg` files named `C.mp3`, `D.mp3`, etc. and update `playNoteSound()` in `main.js` to use `Phaser.Sound`.
