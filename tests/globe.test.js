import {test} from 'node:test';
import assert from 'node:assert/strict';
import {flight} from '../public/globe.js';

test('La Terre se rapproche, survole l’Afrique, puis disparaît sur une boucle de 24 secondes',()=>{
  assert.equal(flight(0).opacity,0);
  assert.ok(flight(3).scale>flight(1).scale);
  assert.deepEqual(flight(9),{lon:18,lat:4,gold:1,opacity:1,scale:1});
  assert.equal(flight(16).gold,1);
  assert.ok(flight(20).scale<flight(17).scale);
  assert.equal(flight(22).opacity,0);
  assert.deepEqual(flight(36),flight(12));
});
