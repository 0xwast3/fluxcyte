// every word the 3D panel and the footer show, in one place
export const TXT = {
  // callouts, in the order of the camera stations, then two on the track
  parts: [
    { name: 'Nucleus' }, { name: 'Ribosomes' }, { name: 'Rough ER' }, { name: 'Golgi body' },
    { name: 'Mitochondrion' }, { name: 'Membrane' }, { name: 'Superconductor' }, { name: 'Magnet track' }
  ],
  // the status line on the right of the footer, by loop time
  events: [
    [0, 'TRACK · 77.4 K, the cup locks 12 mm over the rail'],
    [0.4, 'SCAN · the arm locks on, colour runs through the cell'],
    [2.5, 'NUCLEUS · a pore lets one mRNA out'],
    [5, 'RIBOSOMES · they read it three letters a step'],
    [7.5, 'ROUGH ER · the chain folds as it threads in'],
    [10, 'GOLGI · sugars go on, a vesicle buds off'],
    [12.5, 'MITOCHONDRION · 36 ATP from one sugar'],
    [15, 'MEMBRANE · the vesicle fuses, the cargo leaves'],
    [17.5, 'FAR BEND · flux stays pinned, the cup leans in'],
    [20, 'CUP · disc at 77.4 K, vapour spills off the rim'],
    [22.5, 'HOME · one lap, 1.34 m in 25 s, still cold']
  ]
};
