// =====================================================================
// THE ARTWORK CATALOG
// Each artwork is one recognized pose. To add or tune an artwork, edit
// this file only; sketch.js reads everything from here. The game plays
// them in the order they are listed.
//
// image: the simplified picture of the statue that stands on the
//   pedestal. This is what the player copies. The files are in images/.
// pose: the direction of each body segment, in degrees, as seen on the
//   (mirrored) screen. 0 = pointing right, 90 = pointing down,
//   180 = pointing left, -90 = pointing up.
//   "l" means the limb on the LEFT side of the screen, "r" the right.
//   The game also accepts the mirror image of every pose, so players can
//   use either arm.
//     lUpper / rUpper  shoulder -> elbow
//     lFore  / rFore   elbow    -> wrist
//     lThigh / rThigh  hip      -> knee
//     lShin  / rShin   knee     -> ankle
// lean: how far the torso tilts from upright (degrees, + = toward screen right).
// legWeight: how much the legs count (default 0.6; arms count 1).
// extra(): an optional extra check that returns 0..1 (for things angles
//   alone miss, like "hand on your hip"). It counts for 35% of the score.
// trained: true means this pose is also one of the labels in our custom
//   trained neural network (model/ folder, made with ../TRAINER). If the
//   network recognises the pose, that counts as a match too. The id has
//   to be one of TRAINED_LABELS in posedata.js. Statues without it are
//   scored with the angles only.
// If a picture can't be loaded, the game draws a simple figure from the
// pose numbers instead (props are for that figure).
// =====================================================================

const ARTWORKS = [
  {
    id: 'david',
    title: 'David',
    artist: 'Michelangelo',
    year: '1501–1504',
    place: "Galleria dell'Accademia, Florence",
    image: 'images/david.png',
    cue: 'Stand with your weight on one leg. Bring one hand up to your shoulder and let the other arm hang down.',
    pose: { lUpper: 100, lFore: -70, rUpper: 86, rFore: 88, lThigh: 92, lShin: 90, rThigh: 74, rShin: 100 },
    lean: 4,
    props: ['sling'],
    trained: true,
    extra: () => 0.6 * handAtShoulder() + 0.4 * legsStraight(),
    facts: [
      'Carved from a single block of marble that other sculptors had given up on.',
      'He stands 5.17 metres (about 17 feet) tall.',
      'His relaxed, weight-on-one-leg stance is called contrapposto.',
      'He moved indoors in 1873; a copy now stands in the Piazza della Signoria.',
    ],
  },
  {
    id: 'nereid',
    title: 'A Nereid',
    artist: 'Attributed to Giuseppe Mazzuoli',
    year: 'c. 1705–1715',
    place: 'National Gallery of Art, Washington',
    image: 'images/nereid.png',
    cue: 'Hold one arm across your chest. Reach your other arm out to the side with your palm up.',
    pose: { lUpper: 115, lFore: -8, rUpper: 57, rFore: 22, lThigh: 86, lShin: 96, rThigh: 94, rShin: 88 },
    lean: 0,
    props: [],
    legWeight: 0.4, // her legs are hidden under the cloth, so the arms matter most
    extra: () => 0.5 * handOnChest() + 0.5 * handOutToSide(),
    facts: [
      'In Greek myth the Nereids were the 50 sea nymphs, daughters of the sea god Nereus.',
      'She was carved from Carrara marble in the early 1700s.',
      'The sea monster at her feet also helps hold up the weight of the marble.',
      'The twists of cloth across her body make her look like she is moving.',
    ],
  },
  {
    id: 'hercules',
    title: 'Farnese Hercules',
    artist: 'Glykon of Athens',
    year: 'early 3rd century AD',
    place: 'National Archaeological Museum, Naples',
    image: 'images/hercules.png',
    cue: 'Put one hand on your hip with your elbow out. Bend your other arm and hold that fist up at your chest.',
    pose: { lUpper: 124, lFore: 48, rUpper: 70, rFore: -130, lThigh: 94, lShin: 86, rThigh: 78, rShin: 82 },
    lean: 0,
    props: [],
    extra: () => 0.5 * elbowOut() + 0.5 * handAtShoulder(),
    facts: [
      'It is a huge Roman marble copy of a lost Greek bronze, probably by Lysippos.',
      'He stands over 3 metres (about 10 feet) tall.',
      'He leans on his club. Behind his back he hides the golden apples of the Hesperides.',
      'It was dug up in 1546 in the ruins of the Baths of Caracalla in Rome.',
    ],
  },
  {
    id: 'discobolus',
    title: 'Discobolus (The Discus Thrower)',
    artist: 'Myron',
    year: 'c. 460–450 BC',
    place: 'Roman copies in Rome and London',
    image: 'images/discobolus.png',
    cue: 'Bend your knees, swing one arm back and up behind you, and reach the other hand down toward the opposite knee.',
    pose: { lUpper: -155, lFore: -150, rUpper: 115, rFore: 105, lThigh: 110, lShin: 78, rThigh: 62, rShin: 98 },
    lean: 18,
    props: ['disc'],
    trained: true,
    legWeight: 0.9,
    extra: () => 0.5 * anyWristAbove('left_shoulder', 0.1) + 0.5 * (1 - legsStraight()),
    facts: [
      'The Greek original was bronze and has been lost.',
      'We know it from Roman marble copies made centuries later.',
      'It freezes the instant before the throw, full of stored energy.',
      'It is one of the most copied athletic poses in art history.',
    ],
  },
  {
    id: 'bronze',
    title: 'The Age of Bronze',
    artist: 'Auguste Rodin',
    year: '1877',
    place: 'Musée Rodin, Paris',
    image: 'images/bronze.png',
    cue: 'Rest one hand on top of your head. Bend your other arm and hold that fist up next to your shoulder.',
    pose: { lUpper: -110, lFore: -20, rUpper: 75, rFore: -80, lThigh: 92, lShin: 90, rThigh: 78, rShin: 98 },
    lean: 0,
    props: [],
    trained: true,
    extra: () => 0.5 * anyWristAbove('nose', 0.15) + 0.5 * handAtShoulder(),
    facts: [
      'The model was Auguste Neyt, a 22 year old Belgian soldier.',
      'It looked so real that critics accused Rodin of making a mold of the model\'s body.',
      'He used to hold a spear in his raised hand. Rodin took it away before showing the statue.',
      'It was first shown in Brussels in 1877, then at the Salon in Paris.',
    ],
  },
];
