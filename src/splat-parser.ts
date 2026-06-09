// SPLY Parser — loads Gaussian Splat data from .splay files
// SPLAY format: header + vertex data
// Header: "SPLAY\x00" magic (6 bytes) + uint32 num_vertices + optional metadata
// Each vertex: x,y,z (float32), r,g,b,a (float32), scale_x,scale_y,scale_z (float32), 
//              rot_0,rot_1,rot_2,rot_3 (quaternion as float32), 
//              spherical harmonics coefficients (optional, variable)

export interface SplatVertex {
  x: number;
  y: number;
  z: number;
  r: number;
  g: number;
  b: number;
  a: number; // opacity
  scaleX: number;
  scaleY: number;
  scaleZ: number;
  rot0: number;
  rot1: number;
  rot2: number;
  rot3: number;
}

export interface SplayData {
  vertices: SplatVertex[];
  formatVersion: number;
  hasSH: boolean;
  shDegree: number;
}

function readMagic(data: DataView, offset: number): string {
  let s = '';
  for (let i = 0; i < 6; i++) {
    s += String.fromCharCode(data.getUint8(offset + i));
  }
  return s;
}

export function parseSplay(arrayBuffer: ArrayBuffer): SplayData {
  const dataView = new DataView(arrayBuffer);
  const magic = readMagic(dataView, 0);
  if (magic !== 'SPLAY\x00') {
    throw new Error(`Invalid SPLAY magic: "${magic}"`);
  }

  const formatVersion = dataView.getUint32(6, true);
  const numVertices = dataView.getUint32(10, true);

  // Read optional header fields
  // (bytes 14-17 reserved for vertex size; not used in current parser)
  const hasSH = dataView.getUint32(18, true) === 1;
  const shDegree = dataView.getUint32(22, true);

  const vertexCount = numVertices;
  const vertices: SplatVertex[] = [];

  // Base vertex is: 11 floats (x,y,z, r,g,b,a, scale_x,y,z, rot_0..3) = 44 bytes
  // SH adds: 3 RGB channels * (sh_degree+1)^2 basis functions per channel
  // (matches 3DGS spec; equals 12 floats at shDegree=1)
  const baseVertexSize = 11 * 4; // 44 bytes
  const shSize = hasSH ? 3 * (shDegree + 1) * (shDegree + 1) * 4 : 0;
  const totalVertexSize = baseVertexSize + shSize;

  let offset = 26; // After header (6 magic + 4 version + 4 numVerts + 4 vertexSize + 4 hasSH + 4 shDegree)

  for (let i = 0; i < vertexCount; i++) {
    const v: SplatVertex = {
      x: dataView.getFloat32(offset + 0, true),
      y: dataView.getFloat32(offset + 4, true),
      z: dataView.getFloat32(offset + 8, true),
      r: dataView.getFloat32(offset + 12, true),
      g: dataView.getFloat32(offset + 16, true),
      b: dataView.getFloat32(offset + 20, true),
      a: dataView.getFloat32(offset + 24, true),
      scaleX: dataView.getFloat32(offset + 28, true),
      scaleY: dataView.getFloat32(offset + 32, true),
      scaleZ: dataView.getFloat32(offset + 36, true),
      rot0: dataView.getFloat32(offset + 40, true),
      rot1: dataView.getFloat32(offset + 44, true),
      rot2: dataView.getFloat32(offset + 48, true),
      rot3: dataView.getFloat32(offset + 52, true),
    };
    vertices.push(v);
    offset += totalVertexSize;
  }

  return {
    vertices,
    formatVersion,
    hasSH,
    shDegree,
  };
}
