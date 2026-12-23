import test from 'node:test'
import assert from 'node:assert/strict'
import { armarRevision, validarDecisiones } from '../src/lib/precios-compra.ts'
import { costoPerdido } from '../src/lib/bajas.ts'

const item = (itemId, productoId, costoNuevo) => ({ itemId, productoId, codigo: '', nombre: itemId, cantidad: 1, costoNuevo })
const stock = (precioCosto, precioVenta) => new Map([['p', { precioCosto, precioVenta }]])
const decidir = (l, precioVenta) => ({ itemId: l.itemId, precioVenta, costoAnterior: l.costoAnterior, precioActual: l.precioActual })

test('un aumento sugiere el precio que conserva el margen', () => {
  const { lineas } = armarRevision([item('a', 'p', 1200)], stock(1000, 1500))
  assert.equal(lineas.length, 1)
  assert.equal(lineas[0].precioSugerido, 1800)
  assert.equal(lineas[0].precioActual, 1500)
})
test('sin aumento no se pide nada; las bajas de costo solo se cuentan', () => {
  assert.deepEqual(armarRevision([item('a', 'p', 1000)], stock(1000, 1500)), { lineas: [], bajaron: 0 })
  assert.deepEqual(armarRevision([item('a', 'p', 900)], stock(1000, 1500)), { lineas: [], bajaron: 1 })
})
test('sin margen previo no hay precio sugerido', () => {
  assert.equal(armarRevision([item('a', 'p', 1200)], stock(1000, 1000)).lineas[0].precioSugerido, null)
  assert.equal(armarRevision([item('a', 'p', 1200)], stock(0, 500)).lineas[0].precioSugerido, null)
})
test('producto nuevo siempre pide precio', () => {
  const { lineas } = armarRevision([item('n', null, 500)], new Map())
  assert.equal(lineas[0].nuevo, true)
  assert.equal(validarDecisiones(lineas, undefined).ok, false)
  assert.equal(validarDecisiones(lineas, [decidir(lineas[0], 0)]).ok, false)
  assert.equal(validarDecisiones(lineas, [decidir(lineas[0], 800)]).precios.get('n'), 800)
})
test('producto repetido en la orden: decide el último costo', () => {
  const { lineas } = armarRevision([item('a', 'p', 1100), item('b', 'p', 1200)], stock(1000, 1500))
  assert.deepEqual(lineas.map((l) => l.itemId), ['b'])
})
test('rechaza la decisión si el producto cambió en Stock mientras tanto', () => {
  const vista = armarRevision([item('a', 'p', 1200)], stock(1000, 1500)).lineas
  const ahora = armarRevision([item('a', 'p', 1200)], stock(1000, 1700)).lineas
  assert.equal(validarDecisiones(vista, [decidir(vista[0], 1500)]).ok, true)
  assert.equal(validarDecisiones(ahora, [decidir(vista[0], 1500)]).ok, false)
})
test('un error de carga no cuenta como pérdida; el resto sí', () => {
  assert.equal(costoPerdido({ motivo: 'error_carga', cantidad: 3, precioCosto: 100 }), 0)
  for (const motivo of ['rotura', 'uso_interno', 'perdida', 'otro']) {
    assert.equal(costoPerdido({ motivo, cantidad: 3, precioCosto: 100 }), 300)
  }
})
