import { random, select } from './toolbox.js'

const { body } = document
const padding = 500

export const straight_line = ({ line_index, layer_index }) => {
  const { innerWidth, innerHeight } = window

  const y1_inc = Number.parseFloat(
    body.style.getPropertyValue(`--y1-inc-${layer_index + 1}`),
  )
  const y2_inc = Number.parseFloat(
    body.style.getPropertyValue(`--y2-inc-${layer_index + 1}`),
  )

  const y1 = line_index * y1_inc
  const y2 = line_index * y2_inc

  const a_x1 = layer_index ? innerWidth : 0
  const a_y1 = layer_index ? innerHeight - y1 : y1
  const a_x2 = layer_index ? 0 : innerWidth
  const a_y2 = layer_index ? innerHeight - y2 : y2

  const line_coords = [a_x1, a_y1, a_x2, a_y2]
  return line_coords
}

export const irregular_line = ({ type, segments, amplitude, svg_width }) => {
  const points = []
  const width = svg_width + padding * 2
  const segment_width = width / segments

  let y = -padding

  // Generate random control points
  for (let i = 0; i <= segments; i++) {
    const x = i * segment_width - padding
    y += random(-amplitude, amplitude)
    points.push({ x, y })
  }

  let d = `M ${points[0].x} ${points[0].y}`

  // Build smooth Bézier curve path
  if (type === 'curve') {
    for (let i = 1; i < points.length; i++) {
      const previous = points[i - 1]
      const current = points[i]
      const cx = (previous.x + current.x) / 2 // midpoint control
      d += ` Q ${previous.x},${previous.y} ${cx},${(previous.y + current.y) / 2}`
    }
    d += ` T ${width},${points[points.length - 1].y}`
  }

  // Build a pure linear path
  else if (type === 'zigzag') {
    for (let i = 1; i < points.length; i++) {
      d += ` L ${points[i].x} ${points[i].y}`
    }
  }

  return d
}

// repeat original path over the viewport
export const repeat_path = (path_d, repetitions, svg_height, layer_index) => {
  const paths = []

  // Match coordinate pairs like "10 20", "10,20", "10.5 20.3", etc.
  // const coords_pair = /(-?\d*\.?\d+)[ ,]+(-?\d*\.?\d+)/g
  const coords_pair =
    /(-?\d*\.?\d+(?:e[-+]?\d+)?)[ ,]+(-?\d*\.?\d+(?:e[-+]?\d+)?)/gi

  const height = svg_height + padding * 2
  const offset_y = height / repetitions

  const angle = random(-10, 10)
  // const angle = body.style.getPropertyValue(`--angle-${layer_index}`)
  // console.log(angle)
  const cx = random(-10, 10)
  const cy = random(-10, 10)

  for (let index = 0; index < repetitions; index++) {
    const dy = offset_y * index

    const shifted_path = path_d.replace(coords_pair, (_, x, y) => {
      const translated_y = Number.parseFloat(y) + dy
      const [rx, ry] = rotate(x, translated_y, cx, cy, angle) // rotate points
      return `${rx} ${ry}`
    })

    paths.push(shifted_path)
  }

  return paths
}

/****** ROTATE COORDINATES ******/
export const rotate = (x, y, cx, cy, angle) => {
  const radians = (angle * Math.PI) / 180

  const cos = Math.cos(radians)
  const sin = Math.sin(radians)

  const dx = x - cx
  const dy = y - cy

  const rx = dx * cos - dy * sin + cx
  const ry = dx * sin + dy * cos + cy

  return [rx, ry]
}

/****** INTERSECT PATHS WITH RECT ******/
const is_inside_rect = (p, rect) => {
  const { x, y, width, height } = get_rect_dimensions(rect)
  return p.x >= x && p.x <= x + width && p.y >= y && p.y <= y + height
}

const detect_line_intersection = ({ a, b }) => {
  const [a_x1, a_y1, a_x2, a_y2] = a
  const [b_x1, b_y1, b_x2, b_y2] = b

  const a_dx = a_x2 - a_x1
  const a_dy = a_y2 - a_y1
  const b_dx = b_x2 - b_x1
  const b_dy = b_y2 - b_y1

  const s =
    (-a_dy * (a_x1 - b_x1) + a_dx * (a_y1 - b_y1)) /
    (-b_dx * a_dy + a_dx * b_dy)

  const t =
    (+b_dx * (a_y1 - b_y1) - b_dy * (a_x1 - b_x1)) /
    (-b_dx * a_dy + a_dx * b_dy)

  const intersecting = s >= 0 && s <= 1 && t >= 0 && t <= 1
  return intersecting ? { x: a_x1 + t * a_dx, y: a_y1 + t * a_dy } : false
}

const get_rect_dimensions = rect => {
  const x = Number.parseFloat(rect.getAttribute('x'))
  const y = Number.parseFloat(rect.getAttribute('y'))
  const width = Number.parseFloat(rect.getAttribute('width'))
  const height = Number.parseFloat(rect.getAttribute('height'))

  const edges = [
    [x, y, x + width, y], // top
    [x, y + height, x + width, y + height], // bottom
    [x, y, x, y + height], // left
    [x + width, y, x + width, y + height], // right
  ]

  return { x, y, width, height, edges }
}

const segment_rect_intersections = (p1, p2, rect) => {
  const { edges } = get_rect_dimensions(rect)

  const hits = []
  for (const e of edges) {
    const hit = detect_line_intersection({
      a: [p1.x, p1.y, p2.x, p2.y], // line coords
      b: [e[0], e[1], e[2], e[3]], // edge coords
    })
    if (hit) hits.push(hit)
  }
  return hits
}

const extract_coords = d => {
  const nums = d.match(/-?\d*\.?\d+/g).map(Number)
  const coords = []

  for (let i = 0; i < nums.length; i += 2) {
    coords.push({ x: nums[i], y: nums[i + 1] })
  }

  return coords
}

export const clip_line = (path, rect) => {
  const line_coords = extract_coords(path.getAttribute('d'))
  const [p1, p2] = line_coords
  const intersections = segment_rect_intersections(p1, p2, rect)
  return [intersections]
}

// Polyline clipping + segmentation
export const clip_and_split_path = (path, rect) => {
  // to do: only flatten path if curve line mode is selected
  const points = flatten_path(path)
  const segments = []
  let current = []

  for (let i = 0; i < points.length - 1; i++) {
    const p1 = points[i]
    const p2 = points[i + 1]
    const p1_inside = is_inside_rect(p1, rect)
    const p2_inside = is_inside_rect(p2, rect)

    const intersections = segment_rect_intersections(p1, p2, rect).sort(
      (a, b) =>
        (a.x - p1.x) ** 2 +
        (a.y - p1.y) ** 2 -
        ((b.x - p1.x) ** 2 + (b.y - p1.y) ** 2),
    )

    if (p1_inside) current.push(p1)

    if (p1_inside !== p2_inside) {
      if (intersections.length > 0) {
        const hit = intersections[0]
        current.push(hit)
        if (p1_inside && !p2_inside) {
          segments.push(current)
          current = []
        } else if (!p1_inside && p2_inside) {
          current = [hit]
        }
      }
    }
  }

  const last = points[points.length - 1]
  if (is_inside_rect(last, rect)) current.push(last)
  if (current.length > 1) segments.push(current)

  return segments
}

const flatten_path = (path, tolerance = 1) => {
  const d = path.getAttribute('d')
  const commands = d.match(/[a-zA-Z]|-?[\d.]+/g)

  const points = []
  let i = 0
  let cx = 0,
    cy = 0 // current point
  let sx = 0,
    sy = 0 // subpath start point

  const line_to = (x, y) => {
    points.push({ x, y })
    cx = x
    cy = y
  }

  const flatten_quad = (x1, y1, x2, y2, x3, y3) => {
    const stack = [[x1, y1, x2, y2, x3, y3]]
    while (stack.length) {
      const [x1, y1, cx, cy, x2, y2] = stack.pop()

      // flatness calculation (fast)
      const dx = cx - (x1 + x2) / 2
      const dy = cy - (y1 + y2) / 2
      if (dx * dx + dy * dy < tolerance * tolerance) {
        points.push({ x: x2, y: y2 })
        continue
      }

      // subdivide
      const x12 = (x1 + cx) / 2,
        y12 = (y1 + cy) / 2
      const x23 = (cx + x2) / 2,
        y23 = (cy + y2) / 2
      const x123 = (x12 + x23) / 2,
        y123 = (y12 + y23) / 2

      stack.push([x123, y123, x23, y23, x2, y2])
      stack.push([x1, y1, x12, y12, x123, y123])
    }
  }

  const flatten_cubic = (x1, y1, x2, y2, x3, y3, x4, y4) => {
    const stack = [[x1, y1, x2, y2, x3, y3, x4, y4]]
    while (stack.length) {
      const [x1, y1, cx1, cy1, cx2, cy2, x2, y2] = stack.pop()

      // flatness
      const dx1 = cx1 - (x1 + x2) / 2
      const dy1 = cy1 - (y1 + y2) / 2
      const dx2 = cx2 - (x1 + x2) / 2
      const dy2 = cy2 - (y1 + y2) / 2

      if (
        dx1 * dx1 + dy1 * dy1 < tolerance * tolerance &&
        dx2 * dx2 + dy2 * dy2 < tolerance * tolerance
      ) {
        points.push({ x: x2, y: y2 })
        continue
      }

      // subdivide cubic
      const x12 = (x1 + cx1) / 2,
        y12 = (y1 + cy1) / 2
      const x23 = (cx1 + cx2) / 2,
        y23 = (cy1 + cy2) / 2
      const x34 = (cx2 + x2) / 2,
        y34 = (cy2 + y2) / 2
      const x123 = (x12 + x23) / 2,
        y123 = (y12 + y23) / 2
      const x234 = (x23 + x34) / 2,
        y234 = (y23 + y34) / 2
      const x1234 = (x123 + x234) / 2,
        y1234 = (y123 + y234) / 2

      stack.push([x1234, y1234, x234, y234, x34, y34, x2, y2])
      stack.push([x1, y1, x12, y12, x123, y123, x1234, y1234])
    }
  }

  while (i < commands.length) {
    const cmd = commands[i++]

    switch (cmd) {
      case 'M': {
        cx = Number.parseFloat(commands[i++])
        cy = Number.parseFloat(commands[i++])
        points.push({ x: cx, y: cy })
        sx = cx
        sy = cy
        break
      }

      case 'L': {
        const x = Number.parseFloat(commands[i++])
        const y = Number.parseFloat(commands[i++])
        line_to(x, y)
        break
      }

      case 'H': {
        const x = Number.parseFloat(commands[i++])
        line_to(x, cy)
        break
      }

      case 'V': {
        const y = Number.parseFloat(commands[i++])
        line_to(cx, y)
        break
      }

      case 'Q': {
        const x1 = cx,
          y1 = cy
        const cx1 = Number.parseFloat(commands[i++])
        const cy1 = Number.parseFloat(commands[i++])
        const x2 = Number.parseFloat(commands[i++])
        const y2 = Number.parseFloat(commands[i++])
        flatten_quad(x1, y1, cx1, cy1, x2, y2)
        cx = x2
        cy = y2
        break
      }

      case 'C': {
        const x1 = cx,
          y1 = cy
        const cx1 = Number.parseFloat(commands[i++])
        const cy1 = Number.parseFloat(commands[i++])
        const cx2 = Number.parseFloat(commands[i++])
        const cy2 = Number.parseFloat(commands[i++])
        const x2 = Number.parseFloat(commands[i++])
        const y2 = Number.parseFloat(commands[i++])
        flatten_cubic(x1, y1, cx1, cy1, cx2, cy2, x2, y2)
        cx = x2
        cy = y2
        break
      }

      case 'Z':
      case 'z':
        line_to(sx, sy)
        break
    }
  }

  return points
}
