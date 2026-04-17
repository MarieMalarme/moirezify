export const w3_url = 'http://www.w3.org/2000/svg'

export const random = (min, max) => {
  const round_min = Math.ceil(min)
  const round_max = Math.floor(max)
  return Math.floor(Math.random() * (round_max - round_min + 1)) + round_min
}

export const shuffle = array => {
  let j
  let x
  let index

  for (index = array.length - 1; index > 0; index--) {
    j = Math.floor(Math.random() * (index + 1))
    x = array[index]
    array[index] = array[j]
    array[j] = x
  }

  return array
}

export const get_random_hsl_color = ({ h, s, l } = {}) => {
  const hue = h || random(0, 360)
  const saturation = s || random(20, 90)
  const luminosity = l || random(20, 80)
  return `hsl(${hue}, ${saturation}%, ${luminosity}%)`
}

export const get_random_hex_color = () => {
  const random_color = Math.floor(Math.random() * 16777215).toString(16)
  return `#${random_color.padEnd(6, 0)}`
}

export const hex_to_rgb = hex_string => {
  const r = Number.parseInt(hex_string.substr(1, 2), 16)
  const g = Number.parseInt(hex_string.substr(3, 2), 16)
  const b = Number.parseInt(hex_string.substr(5, 2), 16)
  return [r, g, b]
}

export const rgb_to_hex = (r, g, b) =>
  `#${[r, g, b].map(value => Math.round(value).toString(16).padStart(2, '0')).join('')}`

export const select = css_query => {
  const element = document.querySelector(css_query)
  return element
}

export const select_all = css_query => {
  const elements = [...document.querySelectorAll(css_query)]
  return elements
}

/* PERLIN NOISE ALGORITHM FROM JOE IDDON */
// functions used for the perlin noise
const get_random_vector = () => {
  const theta = Math.random() * 2 * Math.PI
  return { x: Math.cos(theta), y: Math.sin(theta) }
}

const dot_product_grid = (x, y, vx, vy) => {
  let g_vect
  const d_vect = { x: x - vx, y: y - vy }

  if (perlin_noise.gradients[[vx, vy]]) {
    g_vect = perlin_noise.gradients[[vx, vy]]
  } else {
    g_vect = get_random_vector()
    perlin_noise.gradients[[vx, vy]] = g_vect
  }

  return d_vect.x * g_vect.x + d_vect.y * g_vect.y
}

const smootherstep = x => 6 * x ** 5 - 15 * x ** 4 + 10 * x ** 3
const interpolate = (x, a, b) => a + smootherstep(x) * (b - a)

// perlin noise object
export const perlin_noise = {
  // to store the current gradients
  gradients: {},

  // to reset the noise
  seed: () => {
    perlin_noise.gradients = {}
  },

  // to get the intensity value
  get: (x, y) => {
    const xf = Math.floor(x)
    const yf = Math.floor(y)

    //interpolate
    const tl = dot_product_grid(x, y, xf, yf)
    const tr = dot_product_grid(x, y, xf + 1, yf)
    const bl = dot_product_grid(x, y, xf, yf + 1)
    const br = dot_product_grid(x, y, xf + 1, yf + 1)
    const xt = interpolate(x - xf, tl, tr)
    const xb = interpolate(x - xf, bl, br)
    const intensity = interpolate(y - yf, xt, xb)

    return intensity
  },
}
