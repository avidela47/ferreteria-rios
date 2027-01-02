import test from 'node:test'
import assert from 'node:assert/strict'
import { calcularEquilibrio, promedioMismoDia, serieUltimosDias } from '../src/lib/dashboard.ts'

test('la serie cruza el año y completa con 0 los días sin ventas', () => {
  const s = serieUltimosDias(new Map([['2026-12-31', { total: 500, ganancia: 200 }]]), '2027-01-02', 3)
  assert.deepEqual(s, [
    { fecha: '2026-12-31', total: 500, ganancia: 200 },
    { fecha: '2027-01-01', total: 0, ganancia: 0 },
    { fecha: '2027-01-02', total: 0, ganancia: 0 },
  ])
})
test('el promedio usa solo el mismo día de la semana e ignora días cerrados', () => {
  const m = new Map([
    ['2027-01-01', { total: 9999 }],
    ['2026-12-26', { total: 100 }],
    ['2026-12-19', { total: 300 }],
  ])
  assert.equal(promedioMismoDia(m, '2027-01-02'), 200)
})
test('sin historial devuelve null', () => {
  assert.equal(promedioMismoDia(new Map(), '2027-01-02'), null)
})
test('equilibrio: mes vacío o sin gastos fijos da cero', () => {
  assert.deepEqual(calcularEquilibrio({ ventas: 0, ganancia: 0, gastosFijos: 0 }), { puntoEquilibrio: 0, gastosFijos: 0, margen: 0 })
  assert.equal(calcularEquilibrio({ ventas: 100, ganancia: 50, gastosFijos: 0 }).puntoEquilibrio, 0)
})
test('equilibrio: con gastos y sin ganancia no se puede calcular', () => {
  assert.equal(calcularEquilibrio({ ventas: 0, ganancia: 0, gastosFijos: 200 }).puntoEquilibrio, null)
})
test('equilibrio: con ambos es fijos / margen', () => {
  assert.deepEqual(calcularEquilibrio({ ventas: 1000, ganancia: 400, gastosFijos: 200 }), { puntoEquilibrio: 500, gastosFijos: 200, margen: 0.4 })
})
