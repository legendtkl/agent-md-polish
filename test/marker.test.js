import { test } from 'node:test';
import assert from 'node:assert/strict';
import { buildMarker, buildHtmlMarker, hasMarker, getMarkerVersion } from '../lib/marker.js';

test('buildMarker formats as generated-by: agents-md-polish@<version>', () => {
  assert.equal(buildMarker('0.1.0'), 'generated-by: agents-md-polish@0.1.0');
});

test('buildHtmlMarker wraps in HTML comment', () => {
  assert.equal(buildHtmlMarker('1.2.3'), '<!-- generated-by: agents-md-polish@1.2.3 -->');
});

test('hasMarker detects YAML frontmatter form', () => {
  const content = '---\ngenerated-by: agents-md-polish@0.1.0\n---\nbody';
  assert.equal(hasMarker(content), true);
});

test('hasMarker detects HTML comment form', () => {
  const content = '# Title\n\n<!-- generated-by: agents-md-polish@9.9.9 -->\n\nbody';
  assert.equal(hasMarker(content), true);
});

test('hasMarker returns false on user content', () => {
  assert.equal(hasMarker('# AGENTS.md\n\n## Project\n- foo'), false);
});

test('getMarkerVersion extracts the version', () => {
  assert.equal(getMarkerVersion('generated-by: agents-md-polish@2.0.0'), '2.0.0');
  assert.equal(getMarkerVersion('<!-- generated-by: agents-md-polish@1.2.3-rc.1 -->'), '1.2.3-rc.1');
});

test('getMarkerVersion returns null on no marker', () => {
  assert.equal(getMarkerVersion('hello world'), null);
});
