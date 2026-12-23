import test from 'node:test'
import assert from 'node:assert/strict'
import { listarMargenes, revisarMargen } from '../src/lib/margenes.ts'

const prod = (precioCosto, precioVenta, margenGuardado, extra) => ({
  _id: 'x', codigo: '', nombre: 'x', cantidad: 1, unidad: 'u.', precioCosto, precioVenta, margenGuardado, ...extra,
})

test('costo que subió sin tocar el precio: atrasado, aunque el margen real supere el mínimo', () => {
  const l = revisarMargen(prod(1200, 1700, 70), 30)
  assert.equal(l.motivo, 'atrasado')
  assert.equal(l.precioSugerido, 2040)
  assert.equal(Math.round(l.margenReal), 42)
})
test('producto nuevo cargado al costo: sin ganancia y sin sugerencia', () => {
  const l = revisarMargen(prod(1000, 1000, 0), 30)
  assert.equal(l.motivo, 'cero')
  assert.equal(l.precioSugerido, null)
})
test('a pérdida y sin precio', () => {
  assert.equal(revisarMargen(prod(1000, 900, 50), 30).motivo, 'perdida')
  const l = revisarMargen(prod(1000, 0, 35), 30)
  assert.equal(l.motivo, 'sin_precio')
  assert.equal(l.precioSugerido, 1350)
})
test('margen bajo depende del mínimo; el redondeo no cuenta como atraso', () => {
  assert.equal(revisarMargen(prod(1000, 1250, 25), 30).motivo, 'bajo')
  assert.equal(revisarMargen(prod(1000, 1250, 25), 25), null)
  assert.equal(revisarMargen(prod(1000, 1600, 60.4), 30), null)
})
test('costo que bajó no se lista', () => {
  assert.equal(revisarMargen(prod(900, 1600, 60), 30), null)
})
test('sin costo cargado se avisa', () => {
  assert.equal(revisarMargen(prod(0, 500, 0), 30).motivo, 'sin_costo')
})
test('ordena por urgencia y después por stock', () => {
  const ids = listarMargenes([
    prod(1000, 1100, 10, { _id: 'bajo' }),
    prod(1000, 1000, 0, { _id: 'cero-sin-stock', cantidad: 0 }),
    prod(1000, 1000, 0, { _id: 'cero' }),
    prod(1000, 1500, 50, { _id: 'bien' }),
    prod(1000, 800, 20, { _id: 'perdida' }),
  ], 30).map((l) => l._id)
  assert.deepEqual(ids, ['perdida', 'cero', 'cero-sin-stock', 'bajo'])
})
