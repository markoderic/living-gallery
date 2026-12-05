# The Living Gallery

IMS 228 final project, Final Project group 4: Jacob Brztowski, Malia Collins, Marko Deric, Carmen Knotts.

Play it here: https://markoderic.github.io/living-gallery/

A full body red light, green light game for one player and a webcam. You sneak through a museum at night by walking in place. When the guard turns around you freeze in the pose of the statue next to you. Built with p5.js and ml5.js.

## How to run it on your own computer

It has to be opened from a web server, not by double clicking index.html, or the camera and the trained model won't load.

- On a Mac: double click `start.command`. It starts a small local server and opens the game in Chrome.
- Or open Terminal in this folder, run `python3 -m http.server 8228`, then open `http://localhost:8228/GAMEGAME/`.
- Or open this folder in VS Code and use Live Server.

Allow the camera, then stand back far enough that it can see you from your head to your knees.

## How to play

| What you do | What happens |
|---|---|
| Hold one arm straight up (torch pose) | Starts the tour, or plays again at the end |
| 3 jumping jacks | Next page in the menus, or skip the fact card |
| Walk in place | Sneak forward while the guard looks away |
| Freeze in the statue's pose | Fool the guard when they turn around |
| Hand to your ear | Audio guide reads about the artwork |

The game plays five statues in this order: David, A Nereid, Farnese Hercules, Discobolus (the discus thrower) and The Age of Bronze. They are in `GAMEGAME/artwork.js`. The statue on the pedestal is a simplified picture of the real statue, and that picture is the pose you copy. The pictures are in `GAMEGAME/images`.

Keys for testing: D shows debug numbers, K is keyboard mode (space to step, hold P for a perfect pose, T to start), M mutes, G plays the audio guide, Enter counts as a jumping jack.

## The trained poses

Every statue is scored by comparing the angles of your arms, legs and torso to the statue's angles. Three of the five statues are also scored a second way: David, Discobolus and The Age of Bronze are recognised by a neural network we trained ourselves with the ml5 NeuralNetwork classifier. If the network is at least 80 percent sure you are doing the statue, that counts as a match too. Whichever of the two is more sure wins. A Nereid and Farnese Hercules are not trained, so they use the angle scoring only.

The model is the 3 files in `GAMEGAME/model`. If they are missing the game still runs with the angle scoring only. Press D in the game to see what the model thinks you are doing.

## Training the poses again

1. Run the server like above and open `http://localhost:8228/TRAINER/`.
2. Pick a label (keys 1 to 4): david, bronze, discobolus, or none. A gold outline on the video shows the pose for that label.
3. Press space or click Add training data. You get a 5 second countdown to step back and get in the pose. It takes 8 samples in each of 3 rounds and tells you to move to a new spot between rounds.
4. Do that for all 4 labels. For none, just stand, walk in place and move your arms around.
5. Click Train the model. The label it thinks you are doing shows at the top, so you can check it works.
6. Click Save the model. Move the 3 downloaded files (model.json, model_meta.json, model.weights.bin) into `GAMEGAME/model`, replacing the old ones.
7. Reload the game.

Train it with the camera where it will be when people play. A model trained in one spot works best in that spot.

## Files

- `GAMEGAME/index.html`: loads p5.js 1.11.1 and ml5.js. Keep p5 on version 1, the code uses preload() which p5 version 2 removed
- `GAMEGAME/sketch.js`: the game, the gestures and the pose scoring
- `GAMEGAME/artwork.js`: the statues, their poses and their facts
- `GAMEGAME/images`: the picture of each statue that stands on the pedestal
- `GAMEGAME/posedata.js`: turns the body points into numbers for the neural network. The trainer and the game both use it
- `GAMEGAME/model`: the trained model
- `TRAINER`: the sketch that records poses and trains the model, adapted from the class ml5 training example
- `index.html`: sends the website's front page to the game
- `start.command`: runs the game on a Mac

## Tuning

The numbers at the top of `sketch.js` (CONFIG) change how strict the game is. `passThreshold` is how close a pose has to be, and `modelConfidence` is how sure the trained network has to be.
