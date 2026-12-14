# VELOCITY

A browser racing game with a fixed-step arcade simulation, three circuits, six vehicles and a local driver profile. The car on the title screen is the same procedural model you drive.

## Play

Open the standalone **VELOCITY.html** in a modern desktop browser with WebGL 2. The file includes the renderer, physics runtime, typography, art and game. An HTTP or HTTPS origin is preferable for persistent saves. Mobile file preview apps may block scripts.

Select **Quick Race**, choose a car with the arrows, then select **Start Race**. Hold the accelerator through the countdown. Stay off the shoulders, brake before the chevrons and steer into the bend. Pass all 12 gates in order on each of three laps. Results show actual finish times and remaining distance for unfinished rivals at the moment you finish.

### Play on a phone

Connect the phone and computer to the same trusted Wi-Fi. With the compiled project in this directory, run `node mobile.mjs` using Node 22.12 or newer. Open the address printed in the terminal in Safari or Chrome. The server serves only files from the built game to devices on the same IPv4 subnet. Keep the computer awake and the server running. Press Ctrl+C to stop. Run `npm run mobile` to rebuild first. Set HOST to a specific private interface address or PORT to override the default 4174.

If a guest network isolates devices, the local address will be unreachable. Serve the static build over HTTPS for a persistent phone link, installation, offline caching and sensor features. Each origin and device has a separate save.

- Hold **Gas** with your right thumb. Use your left thumb to steer. Brake slows the car and then reverses. Nitro includes throttle. Hold Drift and steer to slide.
- The upper buttons toggle the map, switch cameras, recover the car and pause. The touch layout adapts to portrait and landscape. Try landscape for better peripheral vision.
- Touch controls default to Auto. Change this in Settings → Controls. Tilt is optional and depends on the device, secure context and motion permission. Gamepad rumble and phone vibration depend on browser support.
- Drag and pinch in the garage to inspect the car. Use + and − to zoom with one finger. On slower phones select Low in Settings → Video.

### Keyboard and gamepad

| Action | Keyboard | Standard gamepad |
| --- | --- | --- |
| Accelerate | W / ↑ | RT |
| Brake or reverse | S / ↓ | LT |
| Steer | A D / ← → | Left stick |
| Drift | Space | A |
| Nitro | Shift | B |
| Cycle cameras | C | Y |
| Rear view | Hold B | LB |
| Recover | R | X |
| Pause / resume | Esc | Start |
| Headlights / map / fullscreen | H / M / F | Use keyboard or view controls |

The main menu supports arrow keys and Enter. Audio starts on interaction. In Settings → Audio, use Guardrail or Car impact to audition the crash mix. Master, Effects and Collisions all affect hit volume. Settings → Controls lets you turn off impact shake and vibration independently.

## Events and progression

- **Quick Race** has five opponents, four skill levels, sector splits and three laps.
- **Time Trial** is a one-lap run against your best time-trial ghost for that track, where IndexedDB is available.
- **Free Roam** has traffic, no time limit and a wider outside road around the first bend. Use Pause → End run to save the result.
- **Drift Challenge** scores two laps by slip angle, speed, duration and combo. A hard hit breaks the chain.
- **Highway Traffic** increases traffic with distance, rewards close passes and ends on a major vehicle collision. You can bank your run from Pause.
- **Career** has six events on the three tracks. Finish in the top three to advance. Every second completed event awards a vehicle. The garage also allows direct purchases, paint and hardware changes, and three levels of seven upgrades.
- Select the helmet to edit the driver name and see the local daily challenge and achievements. The leaderboard is personal. The most recent 100 results are stored locally. Replays retain roughly the last seven minutes of a run in memory. Photo mode saves the rendered view as PNG.

## Build, test and deploy

Use Node 22.12+ and npm. The lockfile pins the dependencies.

```sh
npm ci
npm run dev
npm test
npm run build
npm run preview
```

- `npm run standalone` builds and creates a portable VELOCITY.html.
- `npm run build` checks TypeScript, bundles the app and generates a service worker with a content-based cache version. Deploy the whole **dist** directory. For Vercel or Cloudflare Pages select Vite, use `npm run build` and publish `dist`. No API keys, login or backend are needed.
- To install, open the HTTPS deployment and use the browser's install or Add to Home Screen command where available. Complete an online load first. The service worker caches local assets on HTTPS and localhost. A plain HTTP Wi-Fi preview cannot install the service worker.
- `npm test` exercises three-lap AI races on each track, controls, checkpoint ordering, fixed-step consistency, collision detection, generated audio, replay, traffic and rewards. Test drivers send steering, accelerator, brake and nitro inputs to the actual simulation.

## Implementation

The project uses TypeScript, React, Vite, Three.js, React Three Fiber, Drei, Rapier, Zustand, Tailwind, Framer Motion, Lucide, React Three Postprocessing and Web Audio. See [ART.md](ART.md) for the generated menu background and [notices](public/notices.txt) for library and font notices.

| Area | Source |
| --- | --- |
| Tunable cars, road data, quality and physics | src/config |
| Race rules, AI, scoring, recordings | src/game/engine |
| Fixed 120 Hz drive model, collisions | src/game/physics |
| Road sampling and procedural vehicle meshes | src/game/tracks, src/game/vehicles |
| Scene, cameras, weather, effects | src/game/rendering |
| Keyboard, gamepad, touch, sound synthesis | src/game/controls, src/game/audio |
| Menus and instruments | src/components, src/ui.css |
| Session and save adapters | src/stores, src/services |

Rapier resolves car contacts on an unwrapped road surface. Track coordinates are projected back onto the banked 3D spline. The player and opponents share drivetrain and traction code. Collision effects use the measured change in velocity, surface, direction and mass. Continuous scraping uses speed and lateral pressure. A bounded pool draws bouncing sparks and fragments. The audio engine generates separate metal and body samples, applies pitch variation, stereo placement and tunnel echoes, and briefly reduces engine and music levels on large impacts.

## Scope and limitations

This is an arcade implementation. Steering assistance follows the route. Cars cannot leave the road network, flip or sustain permanent damage. Barrier response is analytic and suspension uses road alignment and visual roll and pitch. There is no four-wheel raycast chassis. The car family shares procedural construction and simplified interiors. Free Roam is circuit-based. Highway Traffic loops the chosen route. Career is a short series. Replays approximate visual states from sampled poses and recorded impacts.

The real-time menu car uses a fixed sunset background plate. The driving world is procedurally modeled. Reflections use a generated HDR environment. There is no full screen-space reflection, screen-space ambient occlusion, full-scene motion blur or true volumetric lighting. Rain, fog, tunnel acoustics and engine sounds are approximations. The loading percentage tracks Three.js assets, not shader compilation. Complex effects are reduced on lower presets. The art uses procedural geometry, so there are no external GLB models or compressed GLTF assets.

The browser checks used a desktop WebGL browser and phone-sized viewports. Physical Android and iOS devices, tilt sensors, controller vibration, installation, uninterrupted offline play and target frame rates across hardware have not been certified. The game needs a WebGL 2-capable device. Browser privacy settings can prevent storage or downloads.
