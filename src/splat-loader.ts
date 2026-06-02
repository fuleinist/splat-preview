import { parseSplay, type SplayData } from './splat-parser.js';

export interface LoadedSplat {
  data: SplayData;
  bytes: number;
  fileName: string;
}

export function parsePLY(arrayBuffer: ArrayBuffer): SplayData {
  const dataView = new DataView(arrayBuffer);
  const headerEnd = findPLYHeaderEnd(arrayBuffer);
  let offset = headerEnd;

  // Count vertices from elements in header
  const vertices = parsePLYVertices(dataView, arrayBuffer, offset, headerEnd);

  return {
    vertices,
    formatVersion: 1,
    hasSH: false,
    shDegree: 0,
  };
}

function findPLYHeaderEnd(buffer: ArrayBuffer): number {
  const text = new TextDecoder().decode(buffer);
  const lineEnd = text.indexOf('\n');
  if (lineEnd === -1) throw new Error('Invalid PLY: no header end');
  let offset = 0;
  let inElement = false;
  let numVerts = 0;

  for (let i = 0; i < lineEnd; i++) {
    offset = text.indexOf('\n', offset);
    if (offset === -1) break;
    offset++;
    const line = text.slice(text.lastIndexOf('\n', offset - 1) + 1, offset - 1).trim();
    if (line === 'element vertex') {
      inElement = true;
    } else if (inElement && line.startsWith('count ')) {
      numVerts = parseInt(line.split(' ').pop() || '0', 10);
    } else if (line === 'end_header') {
      break;
    }
  }

  // Recalculate offset position
  offset = text.indexOf('end_header') + 'end_header'.length;
  const nextNewline = text.indexOf('\n', offset);
  if (nextNewline !== -1) offset = nextNewline + 1;

  if (numVerts === 0) {
    // Try to count from element header line
    const elemLine = text.indexOf('element vertex');
    if (elemLine !== -1) {
      const lineEnd2 = text.indexOf('\n', elemLine);
      const parts = text.slice(elemLine, lineEnd2).trim().split(' ');
      numVerts = parseInt(parts.pop() || '0', 10);
    }
  }

  return offset;
}

function parsePLYVertices(
  dataView: DataView,
  buffer: ArrayBuffer,
  offset: number,
  headerEnd: number
): import('./splat-parser.js').SplatVertex[] {
  const text = new TextDecoder().decode(buffer);
  const headerLines = text.slice(0, headerEnd).split('\n');

  // Build attribute map
  const attrs: string[] = [];
  for (const line of headerLines) {
    if (line.startsWith('property ')) {
      const parts = line.trim().split(' ');
      attrs.push(parts[1]); // name
    }
  }

  const isBinary = text.indexOf('binary') !== -1;
  const isBigEndian = text.indexOf('format') !== -1 && text.indexOf('big_endian') !== -1;

  // Determine number of vertices
  const elemLine = headerLines.find(l => l.startsWith('element vertex'));
  const numVerts = elemLine ? parseInt(elemLine.split(' ').pop() || '0', 10) : 0;

  if (numVerts === 0) {
    // ASCII: count lines after end_header
    let count = 0;
    for (let i = headerEnd; i < text.length; i++) {
      if (text[i] === '\n') count++;
    }
    if (count > 0) return parsePLYASCII(text, headerEnd, attrs);
    throw new Error('No vertices found in PLY file');
  }

  if (isBinary) {
    return parsePLYBinary(dataView, offset, attrs, numVerts, isBigEndian);
  }

  return parsePLYASCII(text, headerEnd, attrs);
}

function parsePLYBinary(
  dataView: DataView,
  offset: number,
  attrs: string[],
  numVerts: number,
  isBigEndian: boolean
): import('./splat-parser.js').SplatVertex[] {
  const vertices: import('./splat-parser.js').SplatVertex[] = [];
  let pos = offset;

  for (let i = 0; i < numVerts; i++) {
    const v: import('./splat-parser.js').SplatVertex = {
      x: 0, y: 0, z: 0,
      r: 0.5, g: 0.5, b: 0.5, a: 1,
      scaleX: 1, scaleY: 1, scaleZ: 1,
      rot0: 1, rot1: 0, rot2: 0, rot3: 0,
    };

    for (const attr of attrs) {
      const val = readPLYValue(dataView, pos, attr, isBigEndian);
      pos += val.bytes;
      const key = attr.toLowerCase();
      if (key === 'x') v.x = val.value;
      else if (key === 'y') v.y = val.value;
      else if (key === 'z') v.z = val.value;
      else if (key === 'red' || key === 'r') v.r = val.value / 255;
      else if (key === 'green' || key === 'g') v.g = val.value / 255;
      else if (key === 'blue' || key === 'b') v.b = val.value / 255;
      else if (key === 'alpha') v.a = 1 - val.value / 255;
    }

    vertices.push(v);
  }

  return vertices;
}

function readPLYValue(
  dataView: DataView,
  pos: number,
  attrType: string,
  isBigEndian: boolean
): { value: number; bytes: number } {
  const lower = attrType.toLowerCase();

  if (lower.startsWith('float')) {
    const val = isBigEndian ? dataView.getFloat32(pos, false) : dataView.getFloat32(pos, true);
    return { value: val, bytes: 4 };
  }
  if (lower.startsWith('double')) {
    const val = isBigEndian ? dataView.getFloat64(pos, false) : dataView.getFloat64(pos, true);
    return { value: val, bytes: 8 };
  }
  if (lower.startsWith('uint')) {
    const val = isBigEndian ? dataView.getUint32(pos, false) : dataView.getUint32(pos, true);
    return { value: val, bytes: 4 };
  }
  if (lower.startsWith('int')) {
    const val = isBigEndian ? dataView.getInt32(pos, false) : dataView.getInt32(pos, true);
    return { value: val, bytes: 4 };
  }
  if (lower.startsWith('uchar') || lower === 'uint8' || lower === 'int8') {
    return { value: dataView.getUint8(pos), bytes: 1 };
  }

  return { value: 0, bytes: 0 };
}

function parsePLYASCII(
  text: string,
  headerEnd: number,
  attrs: string[]
): import('./splat-parser.js').SplatVertex[] {
  const vertices: import('./splat-parser.js').SplatVertex[] = [];
  const lines = text.slice(headerEnd).trim().split('\n');

  for (const line of lines) {
    if (!line.trim()) continue;
    const parts = line.trim().split(/\s+/);

    const v: import('./splat-parser.js').SplatVertex = {
      x: 0, y: 0, z: 0,
      r: 0.5, g: 0.5, b: 0.5, a: 1,
      scaleX: 1, scaleY: 1, scaleZ: 1,
      rot0: 1, rot1: 0, rot2: 0, rot3: 0,
    };

    for (let i = 0; i < attrs.length && i < parts.length; i++) {
      const val = parseFloat(parts[i]);
      if (isNaN(val)) continue;
      const attr = attrs[i].toLowerCase();
      if (attr === 'x') v.x = val;
      else if (attr === 'y') v.y = val;
      else if (attr === 'z') v.z = val;
      else if (attr === 'red' || attr === 'r') v.r = val / 255;
      else if (attr === 'green' || attr === 'g') v.g = val / 255;
      else if (attr === 'blue' || attr === 'b') v.b = val / 255;
      else if (attr === 'alpha') v.a = 1 - val / 255;
    }

    vertices.push(v);
  }

  return vertices;
}

export async function loadFile(file: File): Promise<LoadedSplat> {
  const buffer = await file.arrayBuffer();

  const magicBytes = new Uint8Array(buffer.slice(0, 6));
  const magic = String.fromCharCode(...magicBytes);

  let data: SplayData;

  if (magic === 'ply') {
    data = parsePLY(buffer);
  } else if (magic === 'SPLAY') {
    data = parseSplay(buffer);
  } else {
    // Try binary .splat format (custom, no magic)
    data = tryParseSplat(buffer);
  }

  return {
    data,
    bytes: file.size,
    fileName: file.name,
  };
}

function tryParseSplat(buffer: ArrayBuffer): SplayData {
  // .splat binary: N points, each 32 bytes
  // pos(12) + color(3) + scale(3) + rot(4) = 22 bytes? No, let me check.
  // Common .splat format: x(4)+y(4)+z(4)+r(1)+g(1)+b(1)+a(1)+sx(4)+sy(4)+sz(4)+q0(4)+q1(4)+q2(4)+q3(4) = 42 bytes
  // Or simpler: 32 bytes per point

  const fileSize = buffer.byteLength;

  // Try 32 bytes per point first
  if (fileSize % 32 === 0) {
    return parseSplatBinary(buffer, 32);
  }
  // Try 42 bytes
  if (fileSize % 42 === 0) {
    return parseSplatBinary(buffer, 42);
  }

  throw new Error(`Unsupported binary format, file size ${fileSize} bytes`);
}

function parseSplatBinary(buffer: ArrayBuffer, bytesPerPoint: number): SplayData {
  const numPoints = buffer.byteLength / bytesPerPoint;
  const dataView = new DataView(buffer);
  const vertices: import('./splat-parser.js').SplatVertex[] = [];

  for (let i = 0; i < numPoints; i++) {
    const offset = i * bytesPerPoint;
    const x = dataView.getFloat32(offset + 0, true);
    const y = dataView.getFloat32(offset + 4, true);
    const z = dataView.getFloat32(offset + 8, true);
    const r = dataView.getUint8(offset + 12) / 255;
    const g = dataView.getUint8(offset + 13) / 255;
    const b = dataView.getUint8(offset + 14) / 255;
    const a = dataView.getUint8(offset + 15) / 255;
    const sx = Math.exp(dataView.getFloat32(offset + 16, true));
    const sy = Math.exp(dataView.getFloat32(offset + 20, true));
    const sz = Math.exp(dataView.getFloat32(offset + 24, true));
    const q0 = dataView.getFloat32(offset + 28, true);
    const q1 = dataView.getFloat32(offset + 32, true);
    const q2 = dataView.getFloat32(offset + 36, true);
    const q3 = dataView.getFloat32(offset + 40, true);

    vertices.push({
      x, y, z, r, g, b, a,
      scaleX: sx, scaleY: sy, scaleZ: sz,
      rot0: q0, rot1: q1, rot2: q2, rot3: q3,
    });
  }

  return {
    vertices,
    formatVersion: 1,
    hasSH: false,
    shDegree: 0,
  };
}
