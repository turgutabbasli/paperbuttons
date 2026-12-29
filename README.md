# Paper Buttons

Draw a button on paper. Then press it.

**Try it:** https://turgutabbasli.github.io/paperbuttons/ (it starts with a pretend page, so you do not need a camera)

Draw closed shapes on white paper with a thick marker and point a webcam or phone at the page. Every shape becomes a working button. The buttons can play notes, speak words you choose, or steer a small game.

## How it works

1. **Find the ink.** A spot counts as ink if it is darker than its own surroundings, so uneven light is fine.
2. **Find the buttons.** A closed outline cuts off a patch of paper. Each patch is a button.
3. **Find the hand.** The code looks for changes in colour. A shadow makes paper darker but keeps its colour, so shadows are ignored.
4. **Find the fingertip.** The hand comes in over the edge of the page. Its farthest point is the tip.
5. **Press.** The tip has to rest on a shape for three frames.

It is plain JavaScript with no libraries, no AI service and no server. The picture never leaves the device.

## Pass a board on

Make a board on screen, type the words and copy the link. Whoever opens it gets the same shapes and words, and can print them and press the paper. The board travels inside the link itself, so there is still no server. You can also record your own voice for a button. Recordings stay in your browser and are not part of the link.

## What testing changed

`node evaluate.js` draws pretend camera pictures with a known right answer: six skin tones, warm and cold light, shadows, camera noise and four kinds of desk.

| Version | Presses that hit only the right button |
|---|---|
| Simple method: press whatever changes | 11% (360 presses) |
| Fingertip, hand must touch the edge of the picture | 73% (144 presses) |
| Fingertip, hand comes in over the edge of the paper | 98.5% (480 presses) |
| The same, and pale desks handled | 359 of 360 |

- The 73% version failed on wooden desks. Wood can look like skin, so the arm vanished there and the hand seemed to float.
- A unit test then caught pale desks, where the edge of the paper is hard to see.

## Limits

- These numbers come from drawn pictures, not real rooms.
- A camera cannot feel touch. A finger held still just above the paper also counts.
- It sees one fingertip per hand.

## Run it

```
python -m http.server 8000   # then open http://localhost:8000
node --test                  # 15 tests
node evaluate.js             # about a minute, writes results.json
```

First built for the Silicon Valley Buildathon. Links, printing and recorded voices were added for Dev Winter of Creativity. Made with help from Claude (AI). Font: Familjen Grotesk (Google Fonts). MIT license.
