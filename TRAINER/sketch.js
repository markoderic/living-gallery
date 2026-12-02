// =====================================================================
// POSE TRAINER
// Records examples of each statue pose, trains the ml5 NeuralNetwork
// classifier on them and saves the model for the game to load.
//
// Adapted from the class ml5_training_example. Changes from that one:
//   - bodyPose (MoveNet) instead of faceMesh, same settings as the game
//   - points are normalized to the box around the body (see posedata.js)
//   - a countdown and timed samples, since you can't click a button
//     while you are standing back holding a pose
// =====================================================================

let video;
let bodyPose;
let pts = null;              // latest body points: name -> { x, y, c }
let lastPoseAt = -99999;

let classifier;
let isTrained = false;
let isTraining = false;
let classifying = false;
let classification = "";
let notice = "";              // a short message for the top of the screen

// Every sample we recorded, so the model can be retrained from scratch
// any time more data is added. Each one is { input, label, take }.
let samples = [];
let takeNumber = 0;
const STORAGE_KEY = "statue-trainer-samples";

// How one recording works. Samples are single frames spaced apart, not
// continuous video, and you move between rounds so the model sees the
// pose in more than one part of the frame.
const CAPTURE = {
  countdown: 5,   // seconds to get into the pose
  rounds: 3,      // how many spots you stand in
  perRound: 8,    // samples per spot
  gap: 0.5,       // seconds between samples
  moveTime: 4,    // seconds to move to the next spot
};
let rec = { state: "idle", t: 0, round: 0, taken: 0, misses: 0, label: "", lastTick: 0 };

function preload() {
  bodyPose = ml5.bodyPose("MoveNet", { flipped: true });
}

function setup() {
  createCanvas(960, 720).parent("stage");
  textFont("Georgia");

  // Same camera settings as the game
  video = createCapture({ video: { width: 640, height: 480 }, audio: false }, { flipped: true });
  video.size(640, 480);
  video.hide();

  ml5.setBackend("webgl");
  newClassifier();

  bodyPose.detectStart(video, gotPoses);

  const select = document.getElementById("label-select");
  TRAINED_LABELS.forEach((label, i) => {
    const option = document.createElement("option");
    option.value = label;
    option.textContent = `${i + 1}: ${label}`;
    select.appendChild(option);
  });

  loadSamples();
  showCounts();
}

function newClassifier() {
  let classifierOptions = {
    task: "classification",
    debug: true,
  };
  classifier = ml5.neuralNetwork(classifierOptions);
}

// Same as the game: in a busy room, use the biggest (closest) person.
function gotPoses(results) {
  let best = null, bestArea = -1;
  for (const p of results || []) {
    const good = p.keypoints.filter((k) => k.confidence > 0.3);
    if (good.length < 5) continue;
    const xs = good.map((k) => k.x), ys = good.map((k) => k.y);
    const area = (Math.max(...xs) - Math.min(...xs)) * (Math.max(...ys) - Math.min(...ys));
    if (area > bestArea) { bestArea = area; best = p; }
  }
  if (!best) return;
  pts = keypointMap(best.keypoints);
  lastPoseAt = millis();
}

function tracking() {
  return pts && millis() - lastPoseAt < 700;
}

function draw() {
  const dt = Math.min(deltaTime / 1000, 0.1);
  background(0);
  image(video, 0, 0, width, height);

  const input = tracking() ? flattenPose(pts) : null;
  drawGuide();
  drawBody(input !== null);
  updateRecording(dt);
  drawRecording();

  // If the model is trained, make a classification and display the results
  if (isTrained && input && !classifying && rec.state === "idle") {
    classifying = true;
    classifier.classify(input, gotClassification);
  }
  if (notice && rec.state === "idle" && !isTraining) {
    banner(notice, color(255, 179, 71));
  } else if (isTrained && rec.state === "idle") {
    banner(classification, color(0, 255, 0));
  } else if (isTraining) {
    banner("Training...", color(255, 179, 71));
  } else if (!tracking()) {
    banner("Waiting for the camera to find you", color(255, 179, 71));
  } else if (!input && rec.state === "idle") {
    banner("Step back: I need to see your shoulders and hips", color(255, 179, 71));
  }
}

// Callback function for when the classifier makes a classification
function gotClassification(results) {
  classifying = false;
  // results[0] will always be the label with the highest confidence
  if (results && results[0]) {
    classification = `${results[0].label}: ${results[0].confidence.toFixed(2)}`;
  }
}

// Draw the points the model looks at, and the box they are normalized to.
function drawBody(usable) {
  if (!tracking()) return;
  const sx = width / 640, sy = height / 480;
  let xMin = Infinity, xMax = -Infinity, yMin = Infinity, yMax = -Infinity;
  noStroke();
  for (const name of MODEL_KEYPOINTS) {
    const p = pts[name];
    if (!p) continue;
    fill(p.c > 0.3 ? color(0, 255, 0) : color(255, 77, 94));
    circle(p.x * sx, p.y * sy, 12);
    xMin = Math.min(xMin, p.x); xMax = Math.max(xMax, p.x);
    yMin = Math.min(yMin, p.y); yMax = Math.max(yMax, p.y);
  }
  noFill();
  stroke(usable ? color(0, 255, 0) : color(255, 77, 94));
  strokeWeight(2);
  rect(xMin * sx, yMin * sy, (xMax - xMin) * sx, (yMax - yMin) * sy);
  noStroke();
}

function banner(msg, col) {
  if (!msg) return;
  fill(0, 0, 0, 170);
  rect(0, 0, width, 70);
  fill(col);
  textAlign(LEFT, CENTER);
  textSize(36);
  text(msg, 20, 36);
}

// =====================================================================
// Pose guide: a gold outline of the statue's pose, drawn on top of you,
// so you can see where your arms and legs should go. It uses the same
// angles from artwork.js that the game draws its statues from.
// =====================================================================
const GUIDE_BONES = [
  ["left_shoulder", "right_shoulder"], ["left_hip", "right_hip"],
  ["left_shoulder", "left_hip"], ["right_shoulder", "right_hip"],
  ["left_shoulder", "left_elbow"], ["left_elbow", "left_wrist"],
  ["right_shoulder", "right_elbow"], ["right_elbow", "right_wrist"],
  ["left_hip", "left_knee"], ["left_knee", "left_ankle"],
  ["right_hip", "right_knee"], ["right_knee", "right_ankle"],
];

// Same math as referencePoints() in the game: a stick figure in torso
// lengths with the hips at 0,0, built from an artwork's angles.
function guidePoints(art) {
  const P = {};
  const lean = radians(art.lean || 0);
  const up = { x: Math.sin(lean), y: -Math.cos(lean) };
  const across = { x: Math.cos(lean), y: Math.sin(lean) };
  P.left_shoulder = { x: up.x - across.x * 0.33, y: up.y - across.y * 0.33 };
  P.right_shoulder = { x: up.x + across.x * 0.33, y: up.y + across.y * 0.33 };
  P.left_hip = { x: -0.17, y: 0 };
  P.right_hip = { x: 0.17, y: 0 };
  P.nose = { x: up.x * 1.4, y: up.y * 1.4 };
  const seg = (from, ang, len) => ({ x: from.x + Math.cos(radians(ang)) * len, y: from.y + Math.sin(radians(ang)) * len });
  const p = art.pose;
  P.left_elbow = seg(P.left_shoulder, p.lUpper, 0.5);
  P.left_wrist = seg(P.left_elbow, p.lFore, 0.45);
  P.right_elbow = seg(P.right_shoulder, p.rUpper, 0.5);
  P.right_wrist = seg(P.right_elbow, p.rFore, 0.45);
  P.left_knee = seg(P.left_hip, p.lThigh, 0.72);
  P.left_ankle = seg(P.left_knee, p.lShin, 0.68);
  P.right_knee = seg(P.right_hip, p.rThigh, 0.72);
  P.right_ankle = seg(P.right_knee, p.rShin, 0.68);
  return P;
}

function drawGuide() {
  const label = rec.state === "idle" ? document.getElementById("label-select").value : rec.label;
  const art = typeof ARTWORKS !== "undefined" ? ARTWORKS.find((a) => a.id === label) : null;

  // What to do, in words
  const cue = art ? `${art.title}: ${art.cue}` : "none: just stand, walk in place and move your arms around. Anything that is not a statue.";
  fill(0, 0, 0, 170);
  rect(0, 70, width, 64);
  fill(245, 197, 66);
  textAlign(LEFT, CENTER);
  textSize(19);
  text(cue, 20, 74, width - 40, 56);
  if (!art) return;

  // Put the outline on your hips and make it your size. If the camera
  // can't see you yet, draw it in the middle of the picture.
  const sx = width / 640, sy = height / 480;
  let ox = width / 2, oy = height * 0.6, S = height * 0.22;
  if (tracking()) {
    const ls = pts.left_shoulder, rs = pts.right_shoulder, lh = pts.left_hip, rh = pts.right_hip;
    if ([ls, rs, lh, rh].every((p) => p && p.c > 0.3)) {
      const hx = (lh.x + rh.x) / 2, hy = (lh.y + rh.y) / 2;
      const shx = (ls.x + rs.x) / 2, shy = (ls.y + rs.y) / 2;
      const torso = dist(hx, hy, shx, shy);
      if (torso > 20) { ox = hx * sx; oy = hy * sy; S = torso * sy; }
    }
  }
  const P = guidePoints(art);
  const at = (name) => ({ x: ox + P[name].x * S, y: oy + P[name].y * S });
  stroke(245, 197, 66, 200);
  strokeWeight(6);
  for (const [a, b] of GUIDE_BONES) {
    const p = at(a), q = at(b);
    line(p.x, p.y, q.x, q.y);
  }
  noFill();
  const head = at("nose");
  circle(head.x, head.y, S * 0.45);
  noStroke();
  fill(245, 197, 66);
  for (const name in P) {
    if (name === "nose") continue;
    const p = at(name);
    circle(p.x, p.y, 14);
  }
}

// =====================================================================
// Recording
// =====================================================================
function startRecording() {
  if (rec.state !== "idle" || isTraining) return;
  notice = "";
  startAudio();
  const label = document.getElementById("label-select").value;
  takeNumber++;
  rec = { state: "countdown", t: CAPTURE.countdown, round: 0, taken: 0, misses: 0, label, lastTick: CAPTURE.countdown + 1 };
  say(`Get ready for ${label}`);
}

function updateRecording(dt) {
  if (rec.state === "idle") return;
  rec.t -= dt;

  if (rec.state === "countdown" || rec.state === "move") {
    // One beep per second so you can hear the countdown from across the room
    const secondsLeft = Math.ceil(rec.t);
    if (secondsLeft < rec.lastTick && secondsLeft > 0) { rec.lastTick = secondsLeft; beep(440, 0.08); }
    if (rec.t <= 0) {
      rec.state = "record";
      rec.t = 0;
      rec.taken = 0;
      beep(880, 0.25);
    }
  } else if (rec.state === "record") {
    if (rec.t <= 0) {
      rec.t = CAPTURE.gap;
      if (addSample(rec.label)) {
        rec.taken++;
        beep(660, 0.05);
      } else {
        rec.misses++;
        beep(160, 0.15);
      }
      if (rec.taken >= CAPTURE.perRound || rec.misses >= 20) nextRound();
    }
  }
}

function nextRound() {
  rec.round++;
  rec.misses = 0;
  if (rec.round >= CAPTURE.rounds) {
    rec.state = "idle";
    beep(990, 0.4);
    say("Done");
    saveSamples();
    showCounts();
  } else {
    rec.state = "move";
    rec.t = CAPTURE.moveTime;
    rec.lastTick = CAPTURE.moveTime + 1;
    say("Move to a new spot");
  }
}

function drawRecording() {
  if (rec.state === "idle") return;
  let big, small, col;
  if (rec.state === "countdown") {
    big = Math.ceil(rec.t);
    small = `Get into the ${rec.label} pose`;
    col = color(255, 179, 71);
  } else if (rec.state === "move") {
    big = Math.ceil(rec.t);
    small = `Move to a new spot, then ${rec.label} again`;
    col = color(255, 179, 71);
  } else {
    big = `${rec.taken}/${CAPTURE.perRound}`;
    small = rec.misses > 0 ? "I can't see your shoulders and hips" : `Recording ${rec.label}, round ${rec.round + 1} of ${CAPTURE.rounds}. Hold it.`;
    col = color(255, 77, 94);
  }
  fill(0, 0, 0, 170);
  rect(0, height - 200, width, 200);
  fill(col);
  textAlign(CENTER, CENTER);
  textSize(120);
  text(big, width / 2, height - 125);
  textSize(28);
  fill(255);
  text(small, width / 2, height - 35);
}

// Take one sample of the current pose. The mirror image is saved too,
// so each statue works with either arm.
function addSample(label) {
  if (!tracking()) return false;
  const input = flattenPose(pts);
  const mirrored = flattenPose(mirrorPose(pts));
  if (!input || !mirrored) return false;
  samples.push({ input, label, take: takeNumber });
  samples.push({ input: mirrored, label, take: takeNumber });
  showCounts();
  return true;
}

function showCounts() {
  // Keep track of the number of samples recorded with a specific label
  const sampleCount = {};
  for (const s of samples) sampleCount[s.label] = (sampleCount[s.label] || 0) + 1;
  let html = "";
  for (const label of TRAINED_LABELS) {
    html += `<p>${label}: ${sampleCount[label] || 0}</p>`;
  }
  html += `<p style="font-size:13px">(every pose counts twice, once normal and once mirrored)</p>`;
  document.getElementById("sample-count-display").innerHTML = html;
}

// Samples are kept in the browser so a page reload doesn't lose them.
function saveSamples() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(samples));
  } catch (e) {
    console.warn("Could not save the samples in the browser", e);
  }
}

function loadSamples() {
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) || "[]");
    const size = MODEL_KEYPOINTS.length * 2;
    samples = saved.filter((s) => s && Array.isArray(s.input) && s.input.length === size && TRAINED_LABELS.includes(s.label));
    takeNumber = samples.reduce((m, s) => Math.max(m, s.take || 0), 0);
  } catch (e) {
    samples = [];
  }
}

// =====================================================================
// Buttons and keys
// =====================================================================
// Take the focus off a button after it is clicked, so pressing space
// later only starts a recording and doesn't press that button again.
for (const button of document.querySelectorAll("button")) {
  button.addEventListener("click", () => button.blur());
}

document.getElementById("add-button").addEventListener("click", startRecording);

document.getElementById("undo-button").addEventListener("click", () => {
  if (rec.state !== "idle" || samples.length === 0) return;
  const last = samples[samples.length - 1].take;
  samples = samples.filter((s) => s.take !== last);
  saveSamples();
  showCounts();
});

document.getElementById("clear-button").addEventListener("click", () => {
  if (rec.state !== "idle") return;
  samples = [];
  isTrained = false;
  classification = "";
  notice = "";
  saveSamples();
  showCounts();
});

document.getElementById("save-button").addEventListener("click", saveClassifier);

function saveClassifier() {
  if (!isTrained || isTraining || rec.state !== "idle") {
    notice = "Train the model before saving";
    return;
  }
  classifier.save();
}

document.getElementById("train-button").addEventListener("click", train);

function train() {
  if (isTraining || rec.state !== "idle") return;
  const labels = new Set(samples.map((s) => s.label));
  if (labels.size < 2) {
    notice = "Record at least 2 labels first";
    return;
  }
  notice = "";

  // Start from a fresh network and give it everything recorded so far
  isTrained = false;
  isTraining = true;
  newClassifier();
  for (const s of samples) classifier.addData(s.input, [s.label]);

  // The data should be normalized before training
  classifier.normalizeData();

  // Train the model
  // The class example uses 50 epochs. With 4 body poses that was not
  // enough: David and "none" look alike and it stayed unsure about them.
  // 200 got held out David samples right.
  let trainingOptions = {
    epochs: 200,
  };
  classifier.train(trainingOptions, finishedTraining);
}

function finishedTraining() {
  console.log("Training finished!");
  isTraining = false;
  isTrained = true;
  classification = "";
  say("Training finished");
}

function keyPressed() {
  if (key >= "1" && key <= String(TRAINED_LABELS.length)) {
    document.getElementById("label-select").value = TRAINED_LABELS[Number(key) - 1];
  } else if (key === " ") {
    startRecording();
    return false; // don't scroll the page
  }
}

// =====================================================================
// Sound, so you know what is happening without reading the screen
// =====================================================================
let audioCtx = null;

function startAudio() {
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!audioCtx && AC) audioCtx = new AC();
  if (audioCtx) audioCtx.resume();
}

function beep(freq, dur) {
  if (!audioCtx) return;
  const t = audioCtx.currentTime;
  const o = audioCtx.createOscillator();
  const g = audioCtx.createGain();
  o.frequency.value = freq;
  g.gain.setValueAtTime(0.3, t);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g).connect(audioCtx.destination);
  o.start(t);
  o.stop(t + dur + 0.05);
}

function say(text) {
  if (!window.speechSynthesis) return;
  speechSynthesis.cancel();
  speechSynthesis.speak(new SpeechSynthesisUtterance(text));
}
