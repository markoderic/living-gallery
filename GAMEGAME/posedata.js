// =====================================================================
// POSE DATA FOR THE TRAINED MODEL
// Shared by the trainer (../TRAINER) and the game, so both turn a body
// into numbers in exactly the same way. If you change anything here,
// you have to retrain the model.
//
// Based on the class ml5 training example. That one uses the face and
// normalizes to the face box. This one uses the body and normalizes to
// the body box.
// =====================================================================

// The statues we trained the neural network on. These match the ids in
// artwork.js. "none" is for when you are just standing or walking, so
// the model has an answer for "not a statue".
const TRAINED_LABELS = ['david', 'bronze', 'discobolus', 'none'];

// The body points the model looks at. No ankles or eyes or ears, since
// feet are often cut off by a laptop camera.
const MODEL_KEYPOINTS = [
  'nose',
  'left_shoulder', 'right_shoulder',
  'left_elbow', 'right_elbow',
  'left_wrist', 'right_wrist',
  'left_hip', 'right_hip',
  'left_knee', 'right_knee',
];

// Turn ml5 bodyPose keypoints into a name -> { x, y, c } lookup.
function keypointMap(keypoints) {
  const pts = {};
  for (const k of keypoints) pts[k.name] = { x: k.x, y: k.y, c: k.confidence };
  return pts;
}

// Convert the body points to a 1D array of x and y values for the model.
// Each point becomes how far it is into the box around the body (0 to 1),
// so it does not matter where you stand in the frame or how far away you are.
// Returns null if the camera can't see your shoulders and hips.
function flattenPose(pts, minConfidence = 0.3) {
  for (const name of ['left_shoulder', 'right_shoulder', 'left_hip', 'right_hip']) {
    if (!pts[name] || pts[name].c < minConfidence) return null;
  }
  let xMin = Infinity, xMax = -Infinity, yMin = Infinity, yMax = -Infinity;
  for (const name of MODEL_KEYPOINTS) {
    const p = pts[name];
    if (!p) return null;
    xMin = Math.min(xMin, p.x); xMax = Math.max(xMax, p.x);
    yMin = Math.min(yMin, p.y); yMax = Math.max(yMax, p.y);
  }
  const w = xMax - xMin, h = yMax - yMin;
  if (w <= 0 || h <= 0) return null;
  const data = [];
  for (const name of MODEL_KEYPOINTS) {
    data.push((pts[name].x - xMin) / w, (pts[name].y - yMin) / h);
  }
  return data;
}

// The same pose seen in a mirror: flip left and right. The trainer saves
// this too for every sample, so a statue works with either arm.
function mirrorPose(pts) {
  const out = {};
  for (const name in pts) {
    const other = name.startsWith('left_') ? name.replace('left_', 'right_')
      : name.startsWith('right_') ? name.replace('right_', 'left_') : name;
    out[other] = { x: -pts[name].x, y: pts[name].y, c: pts[name].c };
  }
  return out;
}
