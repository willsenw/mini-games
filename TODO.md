# Task: Famous Piano Songs + Instruction Modal Fix

## Steps

- [x] 1. Add sight_reading_sprint and sight_reading_single to defaultGameCatalog in index.html
- [x] 2. Update games/sight_reading_sprint/songs.js — 10 famous piano song note sequences
- [x] 3. Update games/sight_reading_sprint/main.js:
       - Loads songs.js via preload()
       - Removed in-game renderInstructions() screen (goes directly to renderSel())
       - Uses buildSongPool() — randomly picks 1 song per session, plays notes in order
- [x] 4. Update games/sight_reading_single/songs.js — 10 famous piano song note sequences
- [x] 5. Update games/sight_reading_single/main.js:
       - Same changes as sprint version
- [ ] 6. Push to GitHub
