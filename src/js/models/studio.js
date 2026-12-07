import { DirectionalLight, PMREMGenerator } from "three/webgpu"
import { RoomEnvironment } from "three/addons/environments/RoomEnvironment.js"

// The studio's light is a presentation choice: soft reflections from a room, a key light from the front left, and a rim from behind that draws a dark case's edges against the dark.
// At night the three are turned low and the screen lights the desk, and the eye, adapted to the dark, lifts all that the room is lit by, the screen's light on it with the rest, and nothing that glows by itself, as the tube and the lamps do. The night's figures were turned by eye: a presentation choice as well.
const ROOM_BLUR = 0.04,
  KEY_PLACE = [-0.8, 0.9, 0.6],
  RIM_PLACE = [0.4, 0.5, -1],
  DAY = { room: 0.3, key: 3.2, rim: 4.5, adaptation: 1 },
  NIGHT = { room: 0.03, key: 0.4, rim: 0.1, adaptation: 4.3 }

const CANNOT_DRAW = "This browser cannot draw the desk"

// One room's reflections light every scene the studio holds. They are kept as
// the render target they were drawn into: disposing its texture alone frees
// nothing on the GPU.
export default class Studio {
  #reflections

  // The studio opens once the renderer it lights scenes for has started; where
  // the browser cannot start one, the reader is told so.
  static async open(renderer) {
    try {
      await renderer.init()
    } catch (cause) {
      throw new Error(CANNOT_DRAW, { cause })
    }

    return new Studio(renderer)
  }

  constructor(renderer) {
    const room = new RoomEnvironment(),
      generator = new PMREMGenerator(renderer)

    this.#reflections = generator.fromScene(room, ROOM_BLUR)
    room.dispose()
    generator.dispose()
  }

  light(scene) {
    this.#light(scene, DAY)
  }

  // The desk at night, lit by the light its screen throws.
  lightAtNight(scene, screen) {
    screen.intensity = NIGHT.adaptation
    scene.add(screen)
    this.#light(scene, NIGHT)
  }

  dispose() {
    this.#reflections.dispose()
  }

  #light(scene, { room, key, rim, adaptation }) {
    const keyLight = new DirectionalLight(0xffffff, key * adaptation),
      rimLight = new DirectionalLight(0xffffff, rim * adaptation)

    scene.environment = this.#reflections.texture
    scene.environmentIntensity = room * adaptation
    keyLight.position.set(...KEY_PLACE)
    rimLight.position.set(...RIM_PLACE)
    scene.add(keyLight, rimLight)
  }
}
