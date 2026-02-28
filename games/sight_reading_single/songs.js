// Famous piano song note sequences (natural notes only — pianists will recognise the melody from the staff)
window.SR_NOTE_MAP = window.SR_NOTE_MAP || {
    C:{n:'C',p:-2,lb:1,la:0}, D:{n:'D',p:-1,lb:0,la:0}, E:{n:'E',p:0,lb:0,la:0},
    F:{n:'F',p:1,lb:0,la:0},  G:{n:'G',p:2,lb:0,la:0},  A:{n:'A',p:3,lb:0,la:0},
    B:{n:'B',p:4,lb:0,la:0}
};
window.SR_SONGS_SINGLE = [
    // 1. Ode to Joy — Beethoven (Symphony No. 9)
    ['E','E','F','G','G','F','E','D','C','C','D','E','E','D','D','E','E','F','G','G','F','E','D','C','C','D','E','D','C','C'],
    // 2. Twinkle Twinkle Little Star — Traditional
    ['C','C','G','G','A','A','G','F','F','E','E','D','D','C','G','G','F','F','E','E','D','G','G','F','F','E','E','D','C','C','G','G','A','A','G','F','F','E','E','D','D','C'],
    // 3. Happy Birthday — Traditional
    ['C','C','D','C','F','E','C','C','D','C','G','F','C','C','C','A','F','E','D','B','B','A','F','G','F'],
    // 4. Fur Elise — Beethoven (simplified, no sharps)
    ['E','D','E','D','E','B','D','C','A','C','E','A','B','E','G','B','C','E','D','E','D','E','B','D','C','A','C','E','A','B','E','C','B','A'],
    // 5. Canon in D — Pachelbel (simplified)
    ['D','A','B','F','G','D','G','A','F','A','B','G','A','E','F','D','D','A','B','F','G','D','G','A','F','A','B','G','A','D'],
    // 6. Moonlight Sonata — Beethoven (simplified)
    ['C','E','A','C','E','A','C','E','A','B','E','G','B','E','G','B','C','E','A','C','E','A','C','E','A','B','D','G','B','D','G'],
    // 7. Minuet in G — Bach
    ['G','D','E','F','G','G','D','E','F','G','A','B','C','D','E','F','G','A','G','F','E','D','C','B','A','G'],
    // 8. Clair de Lune — Debussy (simplified)
    ['D','F','A','D','F','A','D','F','A','C','E','G','C','E','G','C','D','F','A','D','F','A','B','D','G','B','D','G'],
    // 9. Gymnopedie No. 1 — Satie (simplified)
    ['G','B','E','G','B','E','A','C','E','A','C','E','G','B','E','G','B','E','F','A','D','F','A','D'],
    // 10. River Flows in You — Yiruma (simplified)
    ['A','E','A','B','A','E','A','B','A','E','A','C','B','E','B','C','B','E','B','C','A','E','A','B']
];
