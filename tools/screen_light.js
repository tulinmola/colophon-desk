import {
  Box3,
  BufferAttribute,
  BufferGeometry,
  Group,
  Matrix3,
  Mesh,
  Raycaster,
  Vector2,
  Vector3
} from "three"
import { gzipSync } from "node:zlib"
import { remapAttribute } from "three/addons/utils/BufferGeometryUtils.js"
import { unwrapUVs } from "three/addons/utils/unwrapUVs.js"

// The light a display's glass throws, worked once where the model is made, on the model alone in its own frame, since it depends on nothing but where a point stands against the glass. The display's own parts before the glass, which never move against it, keep it in an atlas they are laid out in by a second uv; for whatever the desk stands before the display, which moves as pieces join it, it is kept as a field on a grid before the glass, read where each point stands.
// A texel keeps where on the glass its light comes from, how widely, and how much: the vector form factor of each facet of the glass's front, Φ = (1/2π) Σ θk (vk × vk+1) / |vk × vk+1| (Lambert's polygon formula, in Arvo's vector form: https://www.cs.cornell.edu/courses/cs6630/2020fa/notes/09area-lights.pdf), its share Φ·n, and the middle and spread of the facets weighed by their shares. Each facet is first cut to the part above the surface's horizon, as the LTC code cuts its polygon (Heitz et al. 2016, ClipQuadToHorizon: https://eheitzresearch.wordpress.com/415-2/), or a surface a few millimetres from the glass, as the groove round it, loses a whole facet that half stands behind it.
// The field keeps at each point of its grid the vector form factor Φ of the whole glass, whose share on a surface there is Φ·n wherever the glass stands wholly above the surface's horizon, and where on the glass the light comes from and how widely. It covers FIELD.aside either side of the glass's middle, from the foot of the model to FIELD.above over the glass, and from FIELD.behind its rim to FIELD.ahead before it, room for the computer and what stands beside it, every FIELD.spacing.
// The atlas is laid out by three's unwrapUVs: https://github.com/mrdoob/three.js/blob/r187/examples/jsm/utils/unwrapUVs.js. It lets a chart run over an edge of the solid as sharp as 48°, where a texel would mix two faces' light, so a chart is ended at any edge where the normals of the faces meeting there part by more than CREASE, as across a fillet's join they part by none. A texel takes the light where a triangle covers its middle, or else where a triangle passes within half its diagonal, so that a chart smaller than a texel is still written; one in a chart's gutter takes the mean of its written neighbours, as three's LightMapper fills its own: https://github.com/mrdoob/three.js/blob/r187/examples/jsm/lighting/LightMapper.js.
// The page is given each figure in a byte. Where on the glass the light comes from, how widely, and which way the field's Φ points are each one of 256 even steps across the glass's width, its height, half its diagonal, which a spread of facets laid over the glass never passes, and from −1 to 1 on each axis. An amount is one of 254 steps over STOPS halvings below 1, the glass filling all the sky over a surface, each a 254th of STOPS halvings above the last, 2.8% at ten, and anything fainter is none.
// The facets' number, the atlas's size, the gutter, CREASE, FIELD and STOPS are choices of how finely to work the light and carry it, not figures of any machine.
const FACETS = { across: 12, down: 9 },
  ATLAS = 1024,
  PADDING = 2,
  REACH = 2,
  RAY_START = 1,
  CREASE = Math.cos((15 * Math.PI) / 180),
  FIELD = { spacing: 0.025, aside: 0.7, above: 0.1, behind: 0.03, ahead: 0.7 },
  STOPS = 10

const HALF_DIAGONAL = Math.SQRT1_2

// The vertex lying furthest along a measure of it.
function furthest(count, along) {
  let found = 0

  for (let index = 1; index < count; index++) {
    const further = along(index) > along(found)

    if (further) {
      found = index
    }
  }

  return found
}

// How far toward the room the edge of the glass's front stands at its
// shallowest, along the part's own y: where the surround meets the glass, so
// that everything round the glass stands before a plane taken there.
function rimOf(geometry, roomward) {
  const position = geometry.getAttribute("position"),
    normal = geometry.getAttribute("normal"),
    { min, max } = geometry.boundingBox,
    near = (max.z - min.z) / 100

  let rim = -Infinity

  for (let index = 0; index < position.count; index++) {
    const x = position.getX(index),
      z = position.getZ(index),
      front = normal.getY(index) * roomward > 0.5,
      atTopOrBottom = Math.min(z - min.z, max.z - z) < near,
      atSide = Math.min(x - min.x, max.x - x) < near,
      onRim = front && (atTopOrBottom || atSide)

    if (onRim) {
      rim = Math.max(rim, position.getY(index) * roomward)
    }
  }

  return rim * roomward
}

// The glass of a tube, read off its mesh: the part's own x runs across the
// picture, its z down it and its y through the glass, the plane its uv is laid
// in, as every screen is built. The plane is taken through the edge of the
// glass's front.
function glassOf(screen) {
  const { geometry, matrixWorld } = screen,
    position = geometry.getAttribute("position"),
    uv = geometry.getAttribute("uv"),
    { count } = position,
    left = furthest(count, index => -position.getX(index)),
    right = furthest(count, index => position.getX(index)),
    top = furthest(count, index => -position.getZ(index)),
    bottom = furthest(count, index => position.getZ(index))

  const through = new Vector3(0, 1, 0).transformDirection(matrixWorld),
    forward = new Vector3(0, 0, 1),
    facesRoom = through.dot(forward) > 0,
    roomward = facesRoom ? 1 : -1,
    facing = through.clone().multiplyScalar(roomward),
    { min, max } = geometry.boundingBox,
    width = max.x - min.x,
    height = max.z - min.z,
    uAcross = (uv.getX(right) - uv.getX(left)) / width,
    vDown = (uv.getY(bottom) - uv.getY(top)) / height,
    rim = rimOf(geometry, roomward),
    middle = new Vector3((min.x + max.x) / 2, rim, (min.z + max.z) / 2),
    uvMiddle = new Vector2(
      uv.getX(left) + (middle.x - position.getX(left)) * uAcross,
      uv.getY(top) + (middle.z - position.getZ(top)) * vDown
    ),
    centre = middle.clone().applyMatrix4(matrixWorld),
    across = new Vector3(1, 0, 0).transformDirection(matrixWorld),
    down = new Vector3(0, 0, 1).transformDirection(matrixWorld)

  return { centre, across, down, facing, width, height, uAcross, vDown, uvMiddle }
}

// The glass's front, read by rays off its own mesh at the corners of a grid of
// facets, where a rounded corner leaving no glass has the plane stand in: each
// facet's four corners, its middle, the way it faces the room, and where its
// middle stands on the glass, across and down from the glass's own middle.
function facetsOf(screen, glass) {
  const { centre, across, down, facing, width, height } = glass,
    raycaster = new Raycaster(),
    backward = facing.clone().negate(),
    stride = FACETS.across + 1,
    count = FACETS.across * FACETS.down,
    points = [],
    corners = new Float64Array(count * 12),
    middles = new Float64Array(count * 3),
    outwards = new Float64Array(count * 3),
    places = new Float64Array(count * 2)

  for (let row = 0; row <= FACETS.down; row++) {
    for (let column = 0; column <= FACETS.across; column++) {
      const sideways = (column / FACETS.across - 0.5) * width,
        downward = (row / FACETS.down - 0.5) * height,
        onPlane = centre.clone().addScaledVector(across, sideways).addScaledVector(down, downward),
        origin = onPlane.clone().addScaledVector(facing, RAY_START)

      raycaster.set(origin, backward)

      const [hit] = raycaster.intersectObject(screen, false)

      points.push(hit ? hit.point : onPlane)
    }
  }

  for (let row = 0; row < FACETS.down; row++) {
    for (let column = 0; column < FACETS.across; column++) {
      const facet = row * FACETS.across + column,
        first = row * stride + column,
        [a, b, c, d] = [
          points[first],
          points[first + 1],
          points[first + stride + 1],
          points[first + stride]
        ],
        middle = a.clone().add(b).add(c).add(d).multiplyScalar(0.25),
        rightward = b.clone().sub(a),
        downward = d.clone().sub(a),
        raw = rightward.cross(downward),
        roomward = Math.sign(raw.dot(facing)),
        outward = raw.multiplyScalar(roomward)

      for (const [corner, point] of [a, b, c, d].entries()) {
        point.toArray(corners, facet * 12 + corner * 3)
      }

      middle.toArray(middles, facet * 3)
      outward.toArray(outwards, facet * 3)
      places[facet * 2] = ((column + 0.5) / FACETS.across - 0.5) * width
      places[facet * 2 + 1] = ((row + 0.5) / FACETS.down - 0.5) * height
    }
  }

  const facetAcross = width / FACETS.across,
    facetDown = height / FACETS.down,
    ownSquare = (facetAcross ** 2 + facetDown ** 2) / 12

  return { count, corners, middles, outwards, places, ownSquare }
}

// The working space of one point lit, kept between facets and points so that
// none of them builds anything: the flux gathered, the corners' heights over
// the horizon, the unit directions to the four corners and then to where the
// edges leave the horizon and re-enter it, and those two places.
const LEAVING = 12,
  ENTERING = 15

function workingSpace() {
  return {
    flux: new Float64Array(3),
    heights: new Float64Array(4),
    directions: new Float64Array(18),
    crossings: new Float64Array(6)
  }
}

// The unit direction from a point to a place in an array of places, written
// into another array at a place of its own.
function directionInto(out, outAt, point, places, at) {
  const x = places[at] - point[0],
    y = places[at + 1] - point[1],
    z = places[at + 2] - point[2],
    length = Math.sqrt(x * x + y * y + z * z) || 1e-12

  out[outAt] = x / length
  out[outAt + 1] = y / length
  out[outAt + 2] = z / length
}

// One edge's term of the polygon's sum, between two unit directions: their
// cross product's direction, as long as the angle between them.
function addEdge(flux, directions, fromAt, toAt) {
  const [ax, ay, az] = [directions[fromAt], directions[fromAt + 1], directions[fromAt + 2]],
    [bx, by, bz] = [directions[toAt], directions[toAt + 1], directions[toAt + 2]],
    x = ay * bz - az * by,
    y = az * bx - ax * bz,
    z = ax * by - ay * bx,
    length = Math.sqrt(x * x + y * y + z * z),
    turned = Math.max(length, 1e-9),
    cosine = ax * bx + ay * by + az * bz,
    floored = Math.max(cosine, -1),
    clamped = Math.min(floored, 1),
    scale = Math.acos(clamped) / turned

  flux[0] += x * scale
  flux[1] += y * scale
  flux[2] += z * scale
}

// Whether a point stands before a facet, on the side it faces the room.
function standsBefore(facets, facet, point) {
  const { middles, outwards } = facets,
    at = facet * 3,
    x = point[0] - middles[at],
    y = point[1] - middles[at + 1],
    z = point[2] - middles[at + 2]

  return x * outwards[at] + y * outwards[at + 1] + z * outwards[at + 2] > 0
}

// The vector form factor of a whole facet at a point before it, turned toward
// the facet, gathered into the flux given.
function addFacet(space, facets, facet, point) {
  const { corners, middles } = facets,
    { directions, flux } = space,
    first = facet * 12

  flux.fill(0)

  for (let corner = 0; corner < 4; corner++) {
    directionInto(directions, corner * 3, point, corners, first + corner * 3)
  }

  for (let corner = 0; corner < 4; corner++) {
    const next = (corner + 1) % 4

    addEdge(flux, directions, corner * 3, next * 3)
  }

  const at = facet * 3,
    toward =
      flux[0] * (middles[at] - point[0]) +
      flux[1] * (middles[at + 1] - point[1]) +
      flux[2] * (middles[at + 2] - point[2]),
    turnedAway = toward < 0,
    sign = turnedAway ? -1 : 1

  for (let axis = 0; axis < 3; axis++) {
    flux[axis] *= sign / (2 * Math.PI)
  }
}

// Where an edge of a facet crosses the horizon, kept at a place of the
// crossings, and the unit direction to it at a place of the directions.
function crossInto(space, point, { corners, from, to, share }, at) {
  const { directions, crossings } = space,
    kept = at == LEAVING ? 0 : 3

  for (let axis = 0; axis < 3; axis++) {
    crossings[kept + axis] =
      corners[from + axis] + (corners[to + axis] - corners[from + axis]) * share
  }

  directionInto(directions, at, point, crossings, kept)
}

// The vector form factor of the part of one facet above the horizon of a
// surface at a point: each edge cut where it crosses the horizon, and the
// horizon itself closing the polygon between where it leaves and re-enters.
function addClippedFacet(space, facets, facet, { point, normal }) {
  const { corners } = facets,
    { directions, flux, heights } = space,
    first = facet * 12

  let left = false,
    entered = false

  for (let corner = 0; corner < 4; corner++) {
    const at = first + corner * 3,
      height =
        (corners[at] - point[0]) * normal[0] +
        (corners[at + 1] - point[1]) * normal[1] +
        (corners[at + 2] - point[2]) * normal[2],
      above = height >= 0

    heights[corner] = height

    if (above) {
      directionInto(directions, corner * 3, point, corners, at)
    }
  }

  flux.fill(0)

  for (let corner = 0; corner < 4; corner++) {
    const next = (corner + 1) % 4,
      fromAbove = heights[corner] >= 0,
      toAbove = heights[next] >= 0,
      both = fromAbove && toAbove,
      neither = !fromAbove && !toAbove,
      edge = {
        corners,
        from: first + corner * 3,
        to: first + next * 3,
        share: heights[corner] / (heights[corner] - heights[next])
      }

    if (neither) {
      continue
    }

    if (both) {
      addEdge(flux, directions, corner * 3, next * 3)
    } else if (fromAbove) {
      crossInto(space, point, edge, LEAVING)
      addEdge(flux, directions, corner * 3, LEAVING)
      left = true
    } else {
      crossInto(space, point, edge, ENTERING)
      addEdge(flux, directions, ENTERING, next * 3)
      entered = true
    }
  }

  const closed = left && entered

  if (closed) {
    addEdge(flux, directions, LEAVING, ENTERING)
  }

  for (let axis = 0; axis < 3; axis++) {
    flux[axis] /= 2 * Math.PI
  }
}

// How much of the glass's light falls on a surface at a point facing the
// normal given, and the middle and spread on the glass of where it comes from,
// the facets weighed by their shares.
function spotOf(space, facets, surface) {
  const { normal } = surface,
    { places } = facets

  let amount = 0,
    overAcross = 0,
    overDown = 0,
    square = 0

  for (let facet = 0; facet < facets.count; facet++) {
    const before = standsBefore(facets, facet, surface.point)

    if (!before) {
      continue
    }

    addClippedFacet(space, facets, facet, surface)

    const { flux } = space,
      weight = Math.abs(flux[0] * normal[0] + flux[1] * normal[1] + flux[2] * normal[2]),
      across = places[facet * 2],
      down = places[facet * 2 + 1]

    amount += weight
    overAcross += weight * across
    overDown += weight * down
    square += weight * (across ** 2 + down ** 2)
  }

  const safe = Math.max(amount, 1e-9),
    middleAcross = overAcross / safe,
    middleDown = overDown / safe,
    scattered = Math.max(square / safe - middleAcross ** 2 - middleDown ** 2, 0),
    spread = Math.sqrt(scattered + facets.ownSquare)

  return { amount, middleAcross, middleDown, spread }
}

// The whole glass's vector form factor at a point, and where its light comes
// from on a surface facing the light itself.
function fieldAt(space, facets, point) {
  const total = new Float64Array(3)

  for (let facet = 0; facet < facets.count; facet++) {
    const before = standsBefore(facets, facet, point)

    if (before) {
      addFacet(space, facets, facet, point)

      for (let axis = 0; axis < 3; axis++) {
        total[axis] += space.flux[axis]
      }
    }
  }

  const length = Math.sqrt(total[0] ** 2 + total[1] ** 2 + total[2] ** 2) || 1e-12,
    normal = total.map(value => value / length),
    spot = spotOf(space, facets, { point, normal })

  return { total, spot }
}

// Whether any corner of a part's bounds stands before the glass's plane.
function reachesBefore({ geometry, matrixWorld }, glass) {
  const { min, max } = geometry.boundingBox,
    corner = new Vector3()

  for (const x of [min.x, max.x]) {
    for (const y of [min.y, max.y]) {
      for (const z of [min.z, max.z]) {
        corner.set(x, y, z).applyMatrix4(matrixWorld).sub(glass.centre)

        const before = corner.dot(glass.facing) > 0

        if (before) {
          return true
        }
      }
    }
  }

  return false
}

// The parts of a display the glass lights and that never move against it:
// drawn once, standing at least partly before the glass, the glass itself
// apart. A lead is laid by the page, and takes its light from the field.
function receiversOf(parts, screen, glass) {
  return parts.filter(function (part) {
    const other = part.mesh != screen,
      fixed = !part.instanced && !part.led

    return other && fixed && reachesBefore(part.mesh, glass)
  })
}

// A uv for unwrapUVs to cut its charts by: alike wherever the surface runs on,
// and different across an edge of the solid. Each vertex takes the number of
// the first vertex at its place whose normal is near its own.
function creasesOf(geometry) {
  const position = geometry.getAttribute("position"),
    normal = geometry.getAttribute("normal"),
    keys = new Float32Array(position.count * 2),
    firstsAt = new Map(),
    own = new Vector3(),
    other = new Vector3()

  for (let index = 0; index < position.count; index++) {
    const place = `${position.getX(index)},${position.getY(index)},${position.getZ(index)}`,
      firsts = firstsAt.get(place) ?? []

    own.fromBufferAttribute(normal, index)

    let key = index

    for (const first of firsts) {
      other.fromBufferAttribute(normal, first)

      const alike = own.dot(other) > CREASE

      if (alike) {
        key = first
        break
      }
    }

    const firstOfItsKind = key == index

    if (firstOfItsKind) {
      firsts.push(index)
    }

    firstsAt.set(place, firsts)
    keys[index * 2] = key
  }

  return new BufferAttribute(keys, 2)
}

// Every part laid out in one atlas through a stand-in carrying its creases as
// the uv unwrapUVs cuts its charts by; each part's geometry is then its own
// vertices taken again in the laid-out order, with their places in the atlas.
function unwrap(receivers) {
  const standIns = receivers.map(function ({ mesh }) {
      const seamed = mesh.geometry.clone(),
        creases = creasesOf(mesh.geometry),
        standIn = new Mesh(seamed)

      seamed.setAttribute("uv", creases)
      standIn.matrixAutoUpdate = false
      standIn.matrix.copy(mesh.matrixWorld)

      return standIn
    }),
    laid = new Group().add(...standIns),
    atlas = unwrapUVs(laid, {
      attribute: "uv1",
      resolution: ATLAS,
      padding: PADDING,
      respectUVSeams: true
    }),
    unfitted = atlas == null

  if (unfitted) {
    throw new Error(`The parts before the glass do not fit an atlas of ${ATLAS} texels`)
  }

  for (const [index, receiver] of receivers.entries()) {
    const laidOut = standIns[index].geometry,
      { sourceVertices } = atlas.meshes[index],
      own = receiver.mesh.geometry.getAttribute("uv"),
      textured = own != null

    if (textured) {
      const restored = remapAttribute(own, sourceVertices)

      laidOut.setAttribute("uv", restored)
    } else {
      laidOut.deleteAttribute("uv")
    }

    receiver.mesh.geometry = laidOut
  }
}

// A triangle's corners in texels of the atlas, in the order given.
function texelCornersOf(uv1, indices) {
  return indices.map(index => [uv1.getX(index) * ATLAS, uv1.getY(index) * ATLAS])
}

// The weights of a triangle's corners at a place, or null where the triangle
// has no area to weigh by.
function weightsAt([a, b, c], x, y) {
  const area = (b[0] - a[0]) * (c[1] - a[1]) - (c[0] - a[0]) * (b[1] - a[1]),
    flat = Math.abs(area) < 1e-12

  if (flat) {
    return null
  }

  const first = ((b[0] - x) * (c[1] - y) - (c[0] - x) * (b[1] - y)) / area,
    second = ((c[0] - x) * (a[1] - y) - (a[0] - x) * (c[1] - y)) / area

  return [first, second, 1 - first - second]
}

// The point of a segment nearest a place, as a share of the way along it.
function shareAlong(from, to, x, y) {
  const run = [to[0] - from[0], to[1] - from[1]],
    squared = run[0] ** 2 + run[1] ** 2,
    point = squared == 0

  if (point) {
    return 0
  }

  const along = ((x - from[0]) * run[0] + (y - from[1]) * run[1]) / squared,
    fromStart = Math.max(along, 0)

  return Math.min(fromStart, 1)
}

// The weights of the point of a triangle nearest a place, and how far off it
// stands, in texels.
function nearestOf(corners, x, y) {
  const inside = weightsAt(corners, x, y),
    within = inside != null && inside.every(weight => weight >= 0)

  if (within) {
    return { weights: inside, distance: 0 }
  }

  let nearest = { weights: [1, 0, 0], distance: Infinity }

  for (let edge = 0; edge < 3; edge++) {
    const next = (edge + 1) % 3,
      from = corners[edge],
      to = corners[next],
      share = shareAlong(from, to, x, y),
      atX = from[0] + (to[0] - from[0]) * share,
      atY = from[1] + (to[1] - from[1]) * share,
      distance = Math.hypot(atX - x, atY - y),
      nearer = distance < nearest.distance

    if (nearer) {
      const weights = [0, 0, 0]

      weights[edge] = 1 - share
      weights[next] = share
      nearest = { weights, distance }
    }
  }

  return nearest
}

// The point and normal of a part's triangle, in the display's frame, at the
// weights of its corners.
function surfaceAt(part, indices, weights) {
  const point = new Float64Array(3),
    normal = new Float64Array(3)

  for (const [corner, index] of indices.entries()) {
    const weight = weights[corner]

    for (let axis = 0; axis < 3; axis++) {
      point[axis] += part.points[index * 3 + axis] * weight
      normal[axis] += part.normals[index * 3 + axis] * weight
    }
  }

  const length = Math.sqrt(normal[0] ** 2 + normal[1] ** 2 + normal[2] ** 2) || 1e-12

  for (let axis = 0; axis < 3; axis++) {
    normal[axis] /= length
  }

  return { point, normal }
}

// A part's points and normals in the display's frame.
function placedOf({ mesh }) {
  const position = mesh.geometry.getAttribute("position"),
    normal = mesh.geometry.getAttribute("normal"),
    turning = new Matrix3().getNormalMatrix(mesh.matrixWorld),
    points = new Float64Array(position.count * 3),
    normals = new Float64Array(position.count * 3),
    vector = new Vector3()

  for (let index = 0; index < position.count; index++) {
    vector.fromBufferAttribute(position, index).applyMatrix4(mesh.matrixWorld)
    vector.toArray(points, index * 3)
    vector.fromBufferAttribute(normal, index).applyMatrix3(turning).normalize()
    vector.toArray(normals, index * 3)
  }

  return {
    points,
    normals,
    uv1: mesh.geometry.getAttribute("uv1"),
    index: mesh.geometry.index
  }
}

// Each texel of the atlas a triangle reaches, by the test given, and the
// weights of the triangle's corners there, for the visit given.
function eachTexelOf(parts, reaches, visit) {
  for (const part of parts) {
    const { uv1, index } = part

    for (let start = 0; start < index.count; start += 3) {
      const indices = [index.getX(start), index.getX(start + 1), index.getX(start + 2)],
        corners = texelCornersOf(uv1, indices),
        xs = corners.map(corner => corner[0]),
        ys = corners.map(corner => corner[1]),
        lowX = Math.min(...xs),
        highX = Math.max(...xs),
        lowY = Math.min(...ys),
        highY = Math.max(...ys),
        [beforeX, afterX] = [Math.floor(lowX - 1), Math.ceil(highX)],
        [beforeY, afterY] = [Math.floor(lowY - 1), Math.ceil(highY)],
        firstX = Math.max(beforeX, 0),
        lastX = Math.min(afterX, ATLAS - 1),
        firstY = Math.max(beforeY, 0),
        lastY = Math.min(afterY, ATLAS - 1)

      for (let y = firstY; y <= lastY; y++) {
        for (let x = firstX; x <= lastX; x++) {
          const weights = reaches(corners, x + 0.5, y + 0.5, y * ATLAS + x),
            reached = weights != null

          if (reached) {
            visit(part, indices, weights, y * ATLAS + x)
          }
        }
      }
    }
  }
}

// The mean of a texel's neighbours that a triangle reached, or null where
// none did.
function meanAround(texels, written, x, y) {
  const sum = [0, 0, 0, 0],
    firstY = Math.max(y - REACH, 0),
    lastY = Math.min(y + REACH, ATLAS - 1),
    firstX = Math.max(x - REACH, 0),
    lastX = Math.min(x + REACH, ATLAS - 1)

  let count = 0

  for (let nearY = firstY; nearY <= lastY; nearY++) {
    for (let nearX = firstX; nearX <= lastX; nearX++) {
      const near = nearY * ATLAS + nearX,
        reached = written[near] != 0

      if (reached) {
        for (let channel = 0; channel < 4; channel++) {
          sum[channel] += texels[near * 4 + channel]
        }

        count++
      }
    }
  }

  const none = count == 0

  return none ? null : sum.map(value => value / count)
}

// Each texel no triangle reached takes the mean of its neighbours that one did.
function fill(texels, written) {
  const filled = texels.slice()

  for (let y = 0; y < ATLAS; y++) {
    for (let x = 0; x < ATLAS; x++) {
      const texel = y * ATLAS + x,
        reached = written[texel] != 0,
        mean = reached ? null : meanAround(texels, written, x, y),
        borrowed = mean != null

      if (borrowed) {
        filled.set(mean, texel * 4)
      }
    }
  }

  return filled
}

// The atlas, four figures to a texel: across and down on the glass from its
// middle, the spread, and the share, its first row where v is 0.
function bake(receivers, facets) {
  const parts = receivers.map(placedOf),
    texels = new Float32Array(ATLAS * ATLAS * 4),
    written = new Uint8Array(ATLAS * ATLAS),
    space = workingSpace()

  function write(part, indices, weights, texel) {
    const surface = surfaceAt(part, indices, weights),
      spot = spotOf(space, facets, surface)

    texels.set([spot.middleAcross, spot.middleDown, spot.spread, spot.amount], texel * 4)
    written[texel] = 1
  }

  function covered(corners, x, y) {
    const weights = weightsAt(corners, x, y),
      inside = weights != null && weights.every(weight => weight >= 0)

    return inside ? weights : null
  }

  function passedNear(corners, x, y, texel) {
    const taken = written[texel] != 0

    if (taken) {
      return null
    }

    const { weights, distance } = nearestOf(corners, x, y),
      near = distance <= HALF_DIAGONAL

    return near ? weights : null
  }

  eachTexelOf(parts, covered, write)
  eachTexelOf(parts, passedNear, write)

  return fill(texels, written)
}

// The grid the field is kept on, in the display's own frame, whose front faces
// along z: its first point, its last, and how many points it has along each
// axis.
function gridOf(glass, footing) {
  const { centre, height } = glass,
    { spacing, aside, above, behind, ahead } = FIELD,
    low = new Vector3(centre.x - aside, footing, centre.z - behind),
    reach = new Vector3(centre.x + aside, centre.y + height / 2 + above, centre.z + ahead),
    counts = reach.clone().sub(low).divideScalar(spacing).round().addScalar(1),
    high = counts.clone().subScalar(1).multiplyScalar(spacing).add(low)

  return { low, high, counts }
}

// Φ and where on the glass the light comes from at each point of the grid,
// four to a point, x running fastest and z slowest.
function fieldOf(facets, { low, counts }) {
  const cells = counts.x * counts.y * counts.z,
    flux = new Float32Array(cells * 4),
    spot = new Float32Array(cells * 4),
    space = workingSpace(),
    point = new Float64Array(3)

  let at = 0

  for (let z = 0; z < counts.z; z++) {
    for (let y = 0; y < counts.y; y++) {
      for (let x = 0; x < counts.x; x++) {
        point[0] = low.x + x * FIELD.spacing
        point[1] = low.y + y * FIELD.spacing
        point[2] = low.z + z * FIELD.spacing

        const light = fieldAt(space, facets, point)

        flux.set([...light.total, 0], at)
        spot.set([light.spot.middleAcross, light.spot.middleDown, light.spot.spread, 0], at)
        at += 4
      }
    }
  }

  return { flux, spot }
}

// A share of a whole as a byte, 255 the whole.
function byteOf(share) {
  return Math.round(share * 255)
}

// The step an amount of light is kept as: 255 the glass filling all the sky,
// each step below it a 254th of STOPS halvings less, and 0 none, or less than
// the last step keeps. An amount a hair over 1 is the facets' rounding.
function stepOf(amount) {
  const halvings = Math.log2(amount),
    step = Math.round(255 + (254 * halvings) / STOPS),
    kept = Math.max(step, 0)

  return Math.min(kept, 255)
}

// Where on the glass a light comes from and how widely, the first three of the
// four figures at a point, as bytes in the same place: across and down as
// shares of the glass's width and height either side of its middle, and the
// spread as a share of half its diagonal.
function placeBytesInto(bytes, figures, at, { width, height }) {
  const reach = Math.hypot(width, height) / 2

  bytes[at] = byteOf(figures[at] / width + 0.5)
  bytes[at + 1] = byteOf(figures[at + 1] / height + 0.5)
  bytes[at + 2] = byteOf(figures[at + 2] / reach)
}

// The atlas in bytes, a texel no light falls on wholly empty, to pack small.
function atlasBytesOf(atlas, glass) {
  const bytes = new Uint8Array(atlas.length)

  for (let at = 0; at < atlas.length; at += 4) {
    const amountStep = stepOf(atlas[at + 3]),
      lit = amountStep != 0

    if (lit) {
      placeBytesInto(bytes, atlas, at, glass)
      bytes[at + 3] = amountStep
    }
  }

  return bytes
}

// The field in bytes: Φ as its direction and its length, an amount, and where
// its light comes from as the atlas keeps it; a point no light reaches wholly
// empty.
function fieldBytesOf({ flux, spot }, glass) {
  const directions = new Uint8Array(flux.length),
    places = new Uint8Array(spot.length)

  for (let at = 0; at < flux.length; at += 4) {
    const length = Math.hypot(flux[at], flux[at + 1], flux[at + 2]),
      amountStep = stepOf(length),
      lit = amountStep != 0

    if (lit) {
      for (let axis = 0; axis < 3; axis++) {
        directions[at + axis] = byteOf(flux[at + axis] / length / 2 + 0.5)
      }

      directions[at + 3] = amountStep
      placeBytesInto(places, spot, at, glass)
    }
  }

  return { flux: directions, spot: places }
}

// Bytes four to a point, as the page reads them: each channel in a plane of
// its own, every byte the difference from the one before it, which packs
// smaller.
function planesOf(bytes) {
  const channels = 4,
    count = bytes.length / channels,
    planes = new Uint8Array(bytes.length)

  for (let channel = 0; channel < channels; channel++) {
    let before = 0

    for (let at = 0; at < count; at++) {
      const byte = bytes[at * channels + channel]

      planes[channel * count + at] = (byte - before) & 255
      before = byte
    }
  }

  return planes
}

// What the page reads, gzipped: the length of a heading, the heading, saying
// where the glass stands, how the atlas and the field are laid, and over how
// many halvings an amount is kept, and then the atlas, the field's Φ and its
// spots, each in planes.
function carriedOf(glass, grid, atlas, field) {
  const atlasBytes = atlasBytesOf(atlas, glass),
    fieldBytes = fieldBytesOf(field, glass),
    heading = {
      glass: {
        centre: glass.centre.toArray(),
        across: glass.across.toArray(),
        down: glass.down.toArray(),
        facing: glass.facing.toArray(),
        width: glass.width,
        height: glass.height,
        uAcross: glass.uAcross,
        vDown: glass.vDown,
        uvMiddle: glass.uvMiddle.toArray()
      },
      atlas: ATLAS,
      field: { low: grid.low.toArray(), high: grid.high.toArray(), counts: grid.counts.toArray() },
      stops: STOPS
    },
    text = JSON.stringify(heading),
    encoded = new TextEncoder().encode(text),
    counted = Uint32Array.of(encoded.length),
    length = new Uint8Array(counted.buffer),
    pieces = [
      length,
      encoded,
      planesOf(atlasBytes),
      planesOf(fieldBytes.flux),
      planesOf(fieldBytes.spot)
    ],
    total = pieces.reduce((sum, piece) => sum + piece.length, 0),
    whole = new Uint8Array(total)

  let at = 0

  for (const piece of pieces) {
    whole.set(piece, at)
    at += piece.length
  }

  return gzipSync(whole, { level: 9 })
}

// A part of the document as three draws it, in the display's own frame, with
// whether it is laid by keys' instances or by the page as a lead.
function partOf(node) {
  const [primitive] = node.getMesh().listPrimitives(),
    geometry = new BufferGeometry(),
    world = node.getWorldMatrix(),
    mesh = new Mesh(geometry),
    instancing = node.getExtension("EXT_mesh_gpu_instancing"),
    instanced = instancing != null,
    positions = primitive.getAttribute("POSITION").getArray(),
    normals = primitive.getAttribute("NORMAL").getArray(),
    texcoord = primitive.getAttribute("TEXCOORD_0"),
    textured = texcoord != null,
    indices = primitive.getIndices().getArray(),
    position = new BufferAttribute(positions, 3),
    normal = new BufferAttribute(normals, 3),
    index = new BufferAttribute(indices, 1)

  geometry.setAttribute("position", position)
  geometry.setAttribute("normal", normal)

  if (textured) {
    const uvs = texcoord.getArray(),
      uv = new BufferAttribute(uvs, 2)

    geometry.setAttribute("uv", uv)
  }

  geometry.setIndex(index)
  geometry.computeBoundingBox()
  mesh.matrixAutoUpdate = false
  mesh.matrix.fromArray(world)
  mesh.updateMatrixWorld(true)

  let led = false

  for (let parent = node.getParentNode(); parent != null; parent = parent.getParentNode()) {
    const extras = parent.getExtras(),
      lead = Object.hasOwn(extras, "lead")

    led ||= lead
  }

  return { node, primitive, mesh, instanced, led }
}

// A part laid out in the atlas takes its laid-out vertices, their places in
// the atlas and the order they are drawn in into the document, for the page.
function layInto(document, buffer, { primitive, mesh }) {
  const { geometry } = mesh,
    semantics = { position: "POSITION", normal: "NORMAL", uv: "TEXCOORD_0", uv1: "TEXCOORD_1" },
    old = [primitive.getIndices()]

  for (const [name, semantic] of Object.entries(semantics)) {
    const attribute = geometry.getAttribute(name),
      present = attribute != null

    if (present) {
      const values = Float32Array.from(attribute.array),
        type = attribute.itemSize == 3 ? "VEC3" : "VEC2",
        accessor = document.createAccessor().setType(type).setArray(values).setBuffer(buffer),
        replaced = primitive.getAttribute(semantic)

      if (replaced) {
        old.push(replaced)
      }

      primitive.setAttribute(semantic, accessor)
    }
  }

  const order = Uint32Array.from(geometry.index.array),
    indices = document.createAccessor().setType("SCALAR").setArray(order).setBuffer(buffer)

  primitive.setIndices(indices)

  for (const accessor of old) {
    accessor.dispose()
  }
}

// Whether a part of the document carries the picture.
function screened(node) {
  const extras = node.getExtras()

  return Object.hasOwn(extras, "screen")
}

// The light the screen of a display throws, worked for the document of the
// display alone: its parts before the glass take a second uv in the document,
// and what the page reads is given back, or null for a model with no screen.
export default function carryLight(document) {
  const nodes = document.getRoot().listNodes(),
    meshed = nodes.filter(node => node.getMesh() != null),
    screenNode = meshed.find(screened),
    unlit = screenNode == null

  if (unlit) {
    return null
  }

  const parts = meshed.map(partOf),
    screen = parts.find(part => part.node == screenNode).mesh,
    glass = glassOf(screen),
    facets = facetsOf(screen, glass),
    receivers = receiversOf(parts, screen, glass),
    [buffer] = document.getRoot().listBuffers(),
    bounds = new Box3()

  for (const { mesh } of parts) {
    const reach = mesh.geometry.boundingBox.clone().applyMatrix4(mesh.matrixWorld)

    bounds.union(reach)
  }

  unwrap(receivers)

  for (const receiver of receivers) {
    layInto(document, buffer, receiver)
  }

  const atlas = bake(receivers, facets),
    grid = gridOf(glass, bounds.min.y),
    field = fieldOf(facets, grid)

  return carriedOf(glass, grid, atlas, field)
}
