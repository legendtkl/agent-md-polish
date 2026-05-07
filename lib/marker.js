const MARKER_PREFIX = 'generated-by: agents-md-polish';
const MARKER_RE = /generated-by:\s*agents-md-polish@([\w.+-]+)/;

export function buildMarker(version) {
  return `${MARKER_PREFIX}@${version}`;
}

export function buildHtmlMarker(version) {
  return `<!-- ${buildMarker(version)} -->`;
}

export function hasMarker(content) {
  return MARKER_RE.test(content);
}

export function getMarkerVersion(content) {
  const m = MARKER_RE.exec(content);
  return m ? m[1] : null;
}
