// The fixed pair comes from one model frame and a separate projection
// of the held-out Hubble rotation. See CLOUDS.md for camera and processing.
import observed from '../assets/sky-hubble.webp';
import model from '../assets/sky-model.webp';

export const skyPair={
  observed,model,
  date:['1. September 2026','1 September 2026'],
  position:['19° S · 12° W','19° S · 12° W'],
  measuredAlt:['Neptun in blassem Blau mit schwachen Helligkeitsunterschieden.','Pale blue Neptune with faint changes in brightness.'],
  modelAlt:['Neptun mit dem Großen Dunklen Fleck und hellen Wolken an dessen Südrand.','Neptune with the Great Dark Spot and bright clouds along its southern edge.'],
  measuredCaption:['Auf der Hubble-Karte wirkt Neptun blassblau. Die Wolkenbänder heben sich kaum ab. Die Schraffur im Norden markiert unsichere Messwerte.',
                   'Neptune looks pale blue in the Hubble map. The cloud bands are faint. Hatching marks uncertain data in the north.'],
  modelCaption:['Im Modell siehst du den Großen Dunklen Fleck mit hellen Wolken am Südrand. Voyager 2 fotografierte ihn 1989. Auf der Hubble-Karte von 2026 fehlt er.',
                'The model shows the Great Dark Spot with bright clouds along its southern edge. Voyager 2 photographed it in 1989. It is absent from the 2026 Hubble map.'],
  url:'https://archive.stsci.edu/hlsp/opal/opal-neptune-cycle-33'
};
