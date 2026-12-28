import test from 'node:test';
import assert from 'node:assert/strict';
import { publication } from '../src/lib/publishing.js';
import snapshot from '../src/data/generated/services.public.json' with {type:'json'};
import { allServicePages } from '../src/lib/seo-services.js';

test('Las fichas conservan rutas únicas sin notas de edición', () => {
  const pages = allServicePages(snapshot);
  assert.equal(new Set(pages.map(p => p.path)).size, snapshot.services.length);
  for (const {service} of pages) {
    assert.doesNotMatch(service.descriptionShort + service.descriptionLong, /Lucía debe|descripción original|revisión editorial/i);
  }
});
test('La pausa prevalece incluso con texto nuevo del CMS', () => {
  const item = {slug:'trabajos-de-enfermedad-desgaste', status:'published',name:'Ejemplo'};
  assert.equal(publication(item).paused,true);
});
test('Un borrador nuevo sin alternativa bloquea la publicación', () => {
  assert.throws(()=>publication({slug:'nuevo',descriptionLong:'Lucía debería verificarlo'}));
});
test('Se conserva una edición válida aunque quede una nota en otro campo', () => {
  const item = {slug:'el-lazo-carmesi',descriptionShort:'Una edición propia',descriptionLong:'Lucía debe verificarlo'};
  const output = publication(item);
  assert.equal(output.descriptionShort,item.descriptionShort);
  assert.doesNotMatch(output.descriptionLong,/Lucía debe/);
});
