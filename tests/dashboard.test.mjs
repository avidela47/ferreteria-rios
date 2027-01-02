import test from 'node:test'
import assert from 'node:assert/strict'
import { promedioMismoDia, serieUltimosDias } from '../src/lib/dashboard.ts'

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
