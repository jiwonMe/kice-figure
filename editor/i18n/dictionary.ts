import biology from './en/earth-biology.json'
import canvas from './en/canvas-properties.json'
import charts from './en/charts.json'
import diagrams from './en/diagrams-apparatus.json'
import maps from './en/maps.json'
import math from './en/math-assets.json'
import physics from './en/physics-chemistry.json'
import app from './en/app.json'
import shell from './en/shell.json'

export const dictionary: Record<string, string> = Object.assign(
  {},
  maps, charts, biology, physics, canvas, diagrams, math, app, shell,
)
