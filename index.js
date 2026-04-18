import { get_random_hex_color, random, select, select_all } from './toolbox.js'
import {
  clip_line,
  clip_and_split_path,
  irregular_line,
  straight_line,
  repeat_path,
} from './geometry.js'

const w3_url = 'http://www.w3.org/2000/svg'
const { body } = document
const settings_wrapper = select('div#settings')

const svg = document.createElementNS(w3_url, 'svg')
svg.setAttribute('viewBox', `0 0 ${window.innerWidth} ${window.innerHeight}`)
svg.setAttribute('width', window.innerWidth)
svg.setAttribute('height', window.innerHeight)
body.append(svg)

const svg_width_input = select('input[name="width"]')
svg_width_input.value = window.innerWidth
const svg_width_button = select('button#setting-width')
svg_width_button.addEventListener('click', () => {
  const [x, y, width, height] = svg.getAttribute('viewBox').split(' ')
  if (svg_width_input.value === width) return
  const new_view_box = `${x} ${y} ${svg_width_input.value} ${height}`
  svg.setAttribute('viewBox', new_view_box)
  svg.setAttribute('width', svg_width_input.value)
  generate_lines()
})

const svg_height_input = select('input[name="height"]')
svg_height_input.value = window.innerHeight
const svg_height_button = select('button#setting-height')
svg_height_button.addEventListener('click', () => {
  const [x, y, width, height] = svg.getAttribute('viewBox').split(' ')
  if (svg_height_input.value === height) return
  const new_view_box = `${x} ${y} ${width} ${svg_height_input.value}`
  svg.setAttribute('viewBox', new_view_box)
  svg.setAttribute('height', svg_height_input.value)
  generate_lines()
})

// rectangle at the viewport size to intersect & cut paths
const rect = document.createElementNS(w3_url, 'rect')
rect.setAttribute('x', 0)
rect.setAttribute('y', 0)
rect.setAttribute('fill', 'none')
rect.setAttribute('width', window.innerWidth)
rect.setAttribute('height', window.innerHeight)

const line_types = ['straight', 'zigzag', 'curve']
let lines_amount = 100
let segments_per_line
let segments_amplitude

let selected_line_type
let path_d

const generate_straight_lines_layer = layer_index => {
  const g_id = `g-${layer_index + 1}`
  let g = select(`g#${g_id}`)

  if (!g) {
    g = document.createElementNS(w3_url, 'g')
    g.id = g_id
    svg.append(g)
  }

  for (let line_index = 0; line_index < lines_amount; line_index++) {
    const [x1, y1, x2, y2] = straight_line({ line_index, layer_index })

    const path = document.createElementNS(w3_url, 'path')
    path.setAttribute('d', `M ${x1} ${y1} L ${x2} ${y2}`)
    path.setAttribute('stroke', `var(--color-${layer_index + 1})`)
    path.setAttribute('stroke-width', 'var(--stroke-width)')
    g.append(path)
  }
}

const generate_irregular_lines_layer = layer_index => {
  const g_id = `g-${layer_index + 1}`
  let g = select(`g#${g_id}`)

  if (!g) {
    g = document.createElementNS(w3_url, 'g')
    g.id = g_id
    svg.append(g)
  }

  const svg_height = Number(svg.getAttribute('height'))

  // repeat paths on Y axis
  const repeated_paths = repeat_path(path_d, lines_amount, svg_height)
  for (const path_d of repeated_paths) {
    const path = document.createElementNS(w3_url, 'path')
    path.setAttribute('d', path_d)
    path.setAttribute('fill', 'none')
    path.setAttribute('stroke', `var(--color-${layer_index + 1})`)
    path.setAttribute('stroke-width', 'var(--stroke-width)')
    g.append(path)
  }
}

const generate_lines = () => {
  const svg_width = Number(svg.getAttribute('width'))

  // remove existing lines in layers before redrawing
  for (const g of [...svg.children]) g.replaceChildren()

  const straight_line_selected = selected_line_type === 'straight'

  // enable / disable irregular lines inputs
  line_segments_input.disabled = straight_line_selected
  segments_amplitude_input.disabled = straight_line_selected

  // enable / disable straight lines inputs
  for (const input of select_all('.y1-inc, .y2-inc')) {
    input.style.display = straight_line_selected ? 'flex' : 'none'
  }

  // for straight lines
  if (straight_line_selected) {
    for (let layer_index = 0; layer_index < 3; layer_index++) {
      generate_straight_lines_layer(layer_index)
    }
  }

  // for curves & zigzag lines
  else {
    // store the d path in CSS? -> https://developer.mozilla.org/en-US/docs/Web/SVG/Reference/Attribute/d
    // generate line that will be repeated
    path_d = irregular_line({
      type: selected_line_type,
      segments: segments_per_line,
      amplitude: segments_amplitude,
      svg_width,
    })

    // generate 3 lines layers
    for (let layer_index = 0; layer_index < 3; layer_index++) {
      generate_irregular_lines_layer(layer_index)
    }
  }
}

// button to generate new lines
const button_change_pattern = select('button#change-pattern')
button_change_pattern.addEventListener('click', () => {
  // set x1, x2, y1, y2 values for each layer
  for (let layer_index = 0; layer_index < 3; layer_index++) {
    set_straight_line_coord_inc('y1', random(1, 50), layer_index)
    set_straight_line_coord_inc('y2', random(10, 100), layer_index)
  }

  // regenerate lines
  generate_lines()
})

/****** DOWNLOAD ******/
const export_svg_to_canvas = (svg_html, file_name) => {
  const URL = window.URL || window.webkitURL || window
  const blob = new Blob([svg_html], { type: 'image/svg+xml;charset=utf-8' })
  const blob_url = URL.createObjectURL(blob)

  // put the svg on an image with the generated url
  const image = new Image()
  image.width = window.innerWidth
  image.height = window.innerHeight
  image.src = blob_url
  image.onload = () => {
    // copy the image to a canvas
    const canvas = document.createElement('canvas')
    canvas.width = image.width
    canvas.height = image.height

    const context = canvas.getContext('2d')
    context.drawImage(image, 0, 0)

    // create link to trigger the download of the image in PNG
    const link = document.createElement('a')
    link.download = file_name
    link.href = canvas.toDataURL('image/png')
    link.click()
    link.remove()
    URL.revokeObjectURL(blob_url)
  }
}

// BUTTONS
// button to download full image
const button_download = document.querySelector('button#download')
// download whole image in PNG by converting SVG to canvas
button_download.addEventListener('click', () => {
  const svg_html = new XMLSerializer()
    .serializeToString(svg)
    .replaceAll(
      'var(--stroke-width)',
      body.style.getPropertyValue('--stroke-width'),
    )
    .replaceAll('var(--color-1)', body.style.getPropertyValue('--color-1'))
    .replaceAll('var(--color-2)', body.style.getPropertyValue('--color-2'))
    .replaceAll('var(--color-3)', body.style.getPropertyValue('--color-3'))

  // export svg to canvas and trigger download
  export_svg_to_canvas(svg_html, 'moire.png')
})

const draw_clipped_paths = (g, segments, original_path) => {
  for (const segment of segments) {
    const path = document.createElementNS(w3_url, 'path')
    const d = segment
      .map((p, i) => (i === 0 ? `M ${p.x} ${p.y}` : `L ${p.x} ${p.y}`))
      .join(' ')
    path.setAttribute('d', d)
    path.setAttribute('fill', 'none')

    // copy style
    const stroke = original_path.getAttribute('stroke')
    const stroke_width = original_path.getAttribute('stroke-width')
    path.setAttribute('stroke', stroke)
    path.setAttribute('stroke-width', stroke_width)
    g.appendChild(path)
  }

  // Remove original
  original_path.remove()
}

const format_svg_layer = layer_index => {
  const cloned_svg = svg.cloneNode(true)
  cloned_svg.removeAttribute('style')

  const layer_id = layer_index + 1

  // keep only the 1 targeted layer of lines
  for (const layer of [...cloned_svg.children]) {
    // clip the targeted layer to the viewport size so lines don't overflow on exported files
    if (layer.id === `g-${layer_id}`) {
      for (const path of [...layer.children]) {
        const segments =
          selected_line_type === 'straight'
            ? clip_line(path, rect)
            : clip_and_split_path(path, rect)

        draw_clipped_paths(layer, segments, path)
      }
    }

    // remove other layers not matcing the id
    else layer.remove()
  }

  // turn html string to url
  const svg_html = new XMLSerializer()
    .serializeToString(cloned_svg)
    .replaceAll(`var(--color-${layer_id})`, 'black') // set all layer's lines stroke to black
    .replaceAll('var(--stroke-width)', '1') // set all layer's lines width to 1

  return svg_html
}

// button to download all layers separately in SVG
const button_download_layers = document.querySelector('button#download-layers')
button_download_layers.addEventListener('click', () => {
  // download each layer separately
  for (const [layer_index, _] of [...svg.children].entries()) {
    // extract & format svg html from each layer
    const svg_html = format_svg_layer(layer_index)

    const blob = new Blob([svg_html], { type: 'image/svg+xml;charset=utf-8' })
    const URL = window.URL || window.webkitURL || window
    const url = URL.createObjectURL(blob)

    const link = document.createElement('a')
    link.href = url
    link.download = `moire-layer-${layer_index + 1}.svg`
    link.click()
    link.remove()
  }
})

/**********************/
/****** CONTROLS ******/
/**********************/

// BACKGROUND COLOR
let svg_bg_color

// set background color
const set_svg_bg_color = color => {
  // set bg color variable
  svg_bg_color = color
  // set svg bg color
  svg.style.background = svg_bg_color
  // set input value
  bg_color_input.value = svg_bg_color
}

// input to change background color
const bg_color_input = select('input[name="background"]')
bg_color_input.addEventListener('input', event => {
  set_svg_bg_color(event.target.value)
})

// init bg color
set_svg_bg_color(get_random_hex_color())

// LINES STROKE WIDTH
// set lines stroke width
const set_stroke_width = stroke_width => {
  // set css stroke width variable
  body.style.setProperty('--stroke-width', stroke_width)
  // set matching input value
  stroke_width_input.value = stroke_width
}

// input to change stroke width
const stroke_width_input = select('input[name="stroke-width"]')
stroke_width_input.addEventListener('input', event => {
  set_stroke_width(event.target.value)
})

// init stroke width
set_stroke_width(5)

// LINES LAYERS COLORS
// set lines layer color
const set_lines_layer_color = (color, layer_index) => {
  // set css color variable
  body.style.setProperty(`--color-${layer_index + 1}`, color)
  // get matching input
  const color_input = select(`#input-color-${layer_index + 1}`)
  // set matching input value
  color_input.value = color
}

const set_straight_line_coord_inc = (coord, inc, layer_index) => {
  const variable = `--${coord}-inc-${layer_index + 1}`
  body.style.setProperty(variable, inc)
  const input = select(`#settings-layer-${layer_index + 1} .${coord}-inc input`)
  input.value = inc
}

// create the inputs for each lines layer
for (let layer_index = 0; layer_index < 3; layer_index++) {
  const g_id = `g-${layer_index + 1}`

  // generate settings
  const wrapper = document.createElement('div')
  wrapper.id = `settings-layer-${layer_index + 1}`
  wrapper.classList.add('settings-wrapper')
  settings_wrapper.append(wrapper)

  const title = document.createElement('div')
  title.classList.add('title')
  title.textContent = `Layer ${layer_index + 1}`
  wrapper.append(title)

  // switch to display or hide layer
  const display_switch = document.createElement('div')
  display_switch.classList.add('switch', 'on')
  title.append(display_switch)

  const display_switch_dot = document.createElement('div')
  display_switch.append(display_switch_dot)

  display_switch.addEventListener('click', () => {
    const displayed = display_switch.classList.toggle('on')
    const g = select(`#${g_id}`)
    g.style.display = displayed ? 'block' : 'none'
  })

  // color input
  const color_input_wrapper = document.createElement('div')
  color_input_wrapper.classList.add('input-wrapper')
  wrapper.append(color_input_wrapper)

  const color_input_label = document.createElement('label')
  color_input_label.textContent = 'Color:'
  color_input_wrapper.append(color_input_label)

  const color_input = document.createElement('input')
  color_input.id = `input-color-${layer_index + 1}`
  color_input.type = 'color'
  color_input_wrapper.append(color_input)
  color_input.addEventListener('input', event => {
    set_lines_layer_color(event.target.value, layer_index)
  })

  set_lines_layer_color(get_random_hex_color(), layer_index)

  // inputs for irregular lines
  // rotation angle input
  // const angle = random(-10, 10)
  // const angle_variable = `--angle-${layer_index + 1}`
  // body.style.setProperty(angle_variable, angle)

  // const angle_input_wrapper = document.createElement('div')
  // angle_input_wrapper.classList.add('input-wrapper', 'angle')
  // wrapper.append(angle_input_wrapper)

  // const angle_input_label = document.createElement('label')
  // angle_input_label.textContent = 'Rotation angle:'
  // angle_input_wrapper.append(angle_input_label)

  // const angle_input = document.createElement('input')
  // angle_input.type = 'range'
  // angle_input.min = -20
  // angle_input.max = 20
  // angle_input.value = angle
  // angle_input_wrapper.append(angle_input)

  // angle_input.addEventListener('input', event => {
  //   body.style.setProperty(angle_variable, Number(event.target.value))
  //   generate_lines()
  // })

  // inputs for straight lines
  // const redraw_lines = () => {
  //   const paths = select_all(`#${g_id} path`)
  //   for (const [path_index, path] of paths.entries()) {
  //     const [x1, y1, x2, y2] = straight_line({
  //       line_index: path_index,
  //       layer_index,
  //     })

  //     path.setAttribute('d', `M ${x1},${y1} L ${x2},${y2}`)
  //   }
  // }

  // Y1 inc input
  const y1_input_wrapper = document.createElement('div')
  y1_input_wrapper.classList.add('input-wrapper', 'y1-inc')
  wrapper.append(y1_input_wrapper)

  const y1_input_label = document.createElement('label')
  y1_input_label.textContent = 'Y1:'
  y1_input_wrapper.append(y1_input_label)

  const y1_inc_input = document.createElement('input')
  y1_inc_input.type = 'range'
  y1_inc_input.min = 1
  y1_inc_input.max = 100
  y1_input_wrapper.append(y1_inc_input)

  y1_inc_input.addEventListener('input', event => {
    set_straight_line_coord_inc('y1', event.target.value, layer_index)
    generate_lines()
  })

  set_straight_line_coord_inc('y1', random(1, 50), layer_index)

  // Y2 inc input
  const y2_input_wrapper = document.createElement('div')
  y2_input_wrapper.classList.add('input-wrapper', 'y2-inc')
  wrapper.append(y2_input_wrapper)

  const y2_input_label = document.createElement('label')
  y2_input_label.textContent = 'Y2:'
  y2_input_wrapper.append(y2_input_label)

  const y2_inc_input = document.createElement('input')
  y2_inc_input.type = 'range'
  y2_inc_input.min = 1
  y2_inc_input.max = 100
  y2_input_wrapper.append(y2_inc_input)

  y2_inc_input.addEventListener('input', event => {
    set_straight_line_coord_inc('y2', event.target.value, layer_index)
    generate_lines()
  })

  set_straight_line_coord_inc('y2', random(10, 100), layer_index)
}

// set segments per line
const line_segments_input = select('input[name="segments-per-line"]')
line_segments_input.addEventListener('input', event => {
  set_line_segments(event.target.value)
  generate_lines() // regenerate lines
})

const set_line_segments = segments => {
  segments_per_line = Number(segments)
  line_segments_input.value = segments
}

set_line_segments(random(20, 60))

// set segments amplitude
const segments_amplitude_input = select('input[name="segments-amplitude"]')
segments_amplitude_input.addEventListener('input', event => {
  set_segments_amplitude(event.target.value)
  generate_lines() // regenerate lines
})

const set_segments_amplitude = amplitude => {
  segments_amplitude = Number(amplitude)
  segments_amplitude_input.value = amplitude
}

set_segments_amplitude(random(20, 80))

// set lines amount
const lines_amount_input = select('input[name="lines-amount"]')
lines_amount_input.value = lines_amount
lines_amount_input.addEventListener('input', event => {
  lines_amount = Number(event.target.value)
  generate_lines() // regenerate lines
})

// select to set lines type
const select_line_type = select('select#line-type')
select_line_type.value = selected_line_type
for (const type of line_types) {
  const option = document.createElement('option')
  option.textContent = type
  option.selected = type === selected_line_type
  option.value = type
  select_line_type.append(option)
}

select_line_type.addEventListener('change', event => {
  set_line_type(event.target.value)
  generate_lines()
})

const set_line_type = type => {
  // set variable
  selected_line_type = type
  // set variable
  select_line_type.value = type
}

/****** MOIRÉ GENERATION ******/
// generate random moiré
const generate_moire = ({ onload = false }) => {
  // set colors
  set_svg_bg_color(get_random_hex_color())
  for (let layer_index = 0; layer_index < 3; layer_index++) {
    set_lines_layer_color(get_random_hex_color(), layer_index)

    // set x1, x2, y1, y2 values for each layer
    set_straight_line_coord_inc('y1', random(1, 50), layer_index)
    set_straight_line_coord_inc('y2', random(10, 100), layer_index)
  }

  // set lines
  set_line_type(line_types[random(onload ? 1 : 0, line_types.length - 1)])
  set_line_segments(random(20, 60))
  set_segments_amplitude(random(20, 80))
  generate_lines()
}

// init random moire on first load
generate_moire({ onload: true })

// button to generate new lines
const button_generate_moire = select('button#generate-moire')
button_generate_moire.addEventListener('click', generate_moire)

import * as THREE from 'three'
import { OrbitControls } from 'three/addons/controls/OrbitControls.js'
import { SVGLoader } from 'three/addons/loaders/SVGLoader.js'
import { STLExporter } from 'three/addons/exporters/STLExporter.js'
import * as BufferGeometryUtils from 'three/addons/utils/BufferGeometryUtils.js'

const layer_height = { preview: 10, export: 0.2 }
const wall_thickness = { preview: 4, export: 2 }
const base_height_factor = 1
const get_base_height = mode => base_height_factor * layer_height[mode]

const layer_dimensions = {}
const global_group = { preview: new THREE.Group(), export: new THREE.Group() }

let scene
let camera
let renderer
let loader

const canvas_wrapper = select('div#canvas-wrapper')

const create_scene = () => {
  // create the three scene
  const { innerWidth, innerHeight } = window
  const width = innerWidth
  const height = innerHeight

  scene = new THREE.Scene()

  camera = new THREE.PerspectiveCamera(75, width / height, 0.1, 5000)
  camera.position.x = -(width / 5)
  camera.position.y = width / 5
  camera.position.z = width

  renderer = new THREE.WebGLRenderer({ alpha: true, antialias: true })
  renderer.setClearAlpha(0) // transparent canvas background
  // renderer.setClearColor(0xffffff) // white canvas background
  renderer.setSize(width, height)

  canvas_wrapper.style.display = 'flex'
  canvas_wrapper.append(renderer.domElement)

  const controls = new OrbitControls(camera, renderer.domElement)
  const render = () => renderer.render(scene, camera)
  controls.addEventListener('change', render)

  loader = new SVGLoader()
}

// render_mode: 'preview' or 'export'
const create_base_layer_mesh = () => {
  /****** BASE MESH ******/
  // create base rectangle
  const base_shape = new THREE.Shape()
  base_shape.moveTo(0, 0)
  base_shape.lineTo(layer_dimensions.width, 0)
  base_shape.lineTo(layer_dimensions.width, layer_dimensions.height)
  base_shape.lineTo(0, layer_dimensions.height)
  base_shape.lineTo(0, 0)

  const base_material = new THREE.MeshBasicMaterial({ color: svg_bg_color })

  const create_base_mesh = mode => {
    const base_geometry = new THREE.ExtrudeGeometry(base_shape, {
      depth: get_base_height(mode),
      bevelEnabled: false,
    })

    const base_mesh = new THREE.Mesh(base_geometry, base_material)
    base_mesh.scale.y = -1

    global_group[mode].add(base_mesh)
  }

  create_base_mesh('preview')
  create_base_mesh('export')
}

const create_lines_layer_mesh = layer_index => {
  // extract & format svg html from each lines layer
  const svg_html = format_svg_layer(layer_index)
  const svg_data = loader.parse(svg_html)

  // const layer_group = new THREE.Group()
  const layer_geometries = { preview: [], export: [] }

  // go through each line path
  svg_data.paths.forEach(path => {
    // go through each segment of each line path
    path.subPaths.forEach(sub_path => {
      const points = sub_path.getPoints()

      if (points.length > 1) {
        // We can't easily "extrude" a triangulated BufferGeometry.
        // Instead, we create a Mesh from it and give it "faux" thickness
        // OR we use the logic below to create a clean Shape.
        // To get a CLEAN Shape, we need the "Boundary" of the stroke,
        // not the triangles. This helper function creates a rectangle
        // for each segment of your moiré line.
        for (let i = 0; i < points.length - 1; i++) {
          const p1 = points[i]
          const p2 = points[i + 1]

          // Calculate the perpendicular vector for thickness
          const dir = new THREE.Vector2().subVectors(p2, p1).normalize()

          const create_geometries = mode => {
            const norm = new THREE.Vector2(-dir.y, dir.x).multiplyScalar(
              wall_thickness[mode] / 2,
            )

            // create a 4-point rectangle from the stroke
            const segment_shape = new THREE.Shape()
            segment_shape.moveTo(p1.x + norm.x, p1.y + norm.y)
            segment_shape.lineTo(p2.x + norm.x, p2.y + norm.y)
            segment_shape.lineTo(p2.x - norm.x, p2.y - norm.y)
            segment_shape.lineTo(p1.x - norm.x, p1.y - norm.y)
            segment_shape.closePath()

            const geometry = new THREE.ExtrudeGeometry(segment_shape, {
              depth: layer_height[mode],
              bevelEnabled: false,
            })

            layer_geometries[mode].push(geometry)
          }

          create_geometries('preview')
          create_geometries('export')
        }
      }
    })
  })

  if (layer_geometries.preview.length) {
    // create material with the matching layer color
    const color = body.style.getPropertyValue(`--color-${layer_index + 1}`)
    const material = new THREE.MeshBasicMaterial({ color })

    const create_layer_mesh = mode => {
      // create a merged geometry for the whole lines layer with all segments geometries
      const geometry = BufferGeometryUtils.mergeGeometries(
        layer_geometries[mode],
      )

      // create a mesh for the whole lines layer
      const layer_mesh = new THREE.Mesh(geometry, material)

      // flip on y axis to fit the original visual
      layer_mesh.scale.y = -1

      // calculate z offset to position & stack each layer
      const z_offset = get_base_height(mode) + layer_height[mode] * layer_index
      layer_mesh.position.z = z_offset

      global_group[mode].add(layer_mesh)

      return layer_mesh
    }

    const layer_mesh = create_layer_mesh('preview')
    create_layer_mesh('export')

    // get dimensions of layer to create the base layer accordingly
    if (layer_index === 0) {
      const box = new THREE.Box3().setFromObject(layer_mesh)
      const layer_size = new THREE.Vector3()
      box.getSize(layer_size)
      layer_dimensions.width = layer_size.x
      layer_dimensions.height = layer_size.y
    }
  }
}

const render_3d = () => {
  // HANDLE SCENE
  if (!scene) create_scene()
  // reset groups & empty current canvas to redraw
  else {
    global_group.preview = new THREE.Group()
    global_group.export = new THREE.Group()
    scene.children.map(child => scene.remove(child))
  }

  // CREATE LAYERS MESHES
  // create lines layers mesh
  const layers_amount = [...svg.children].length
  for (let i = 0; i < layers_amount; i++) create_lines_layer_mesh(i)

  // create base layer mesh (after lines layers because we set the base dimensions on them)
  create_base_layer_mesh()

  // RENDER MESHES
  // force matrix update
  global_group.preview.updateMatrixWorld(true)

  // calculate bounding box of global group
  const box = new THREE.Box3().setFromObject(global_group.preview)

  // center it
  const center = new THREE.Vector3()
  box.getCenter(center)

  // center only on x & y
  global_group.preview.position.x -= center.x
  global_group.preview.position.y -= center.y
  global_group.export.position.x -= center.x
  global_group.export.position.y -= center.y

  // recalculate box after moving
  global_group.preview.updateMatrixWorld(true)

  // position on the printing plate (z = 0)
  const new_box = new THREE.Box3().setFromObject(global_group.preview)
  global_group.preview.position.z -= new_box.min.z
  global_group.export.position.z -= new_box.min.z

  // add preview group to scene
  scene.add(global_group.preview)

  // render the scene
  renderer.render(scene, camera)
}

const button_render_3d = document.querySelector('button#render-3d')
button_render_3d.addEventListener('click', render_3d)

const button_download_stl = document.querySelector('button#download-stl')
button_download_stl.addEventListener('click', () => {
  // create exporter
  const exporter = new STLExporter()

  global_group.export.updateMatrixWorld(true)

  // export each layer as separate stl
  global_group.export.children.forEach((layer, index) => {
    layer.updateMatrixWorld(true)
    const clone = layer.clone(true)

    // apply global transformation
    clone.applyMatrix4(global_group.export.matrixWorld)

    // export to stl
    const stl = exporter.parse(clone, { binary: true })
    const blob = new Blob([stl], { type: 'application/octet-stream' })

    // create download link
    const link = document.createElement('a')
    link.href = URL.createObjectURL(blob)
    const is_last = index === global_group.export.children.length - 1
    link.download = is_last ? 'moire-base.stl' : `moire-layer-${index + 1}.stl`
    link.click()
    link.remove()
  })
})
