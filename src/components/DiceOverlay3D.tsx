import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { AnimatePresence, motion } from 'motion/react';
import { ActiveDieVisual, DieSides, RollLogEntry } from '../types/vtt';
import { AlertTriangle, Sparkles } from 'lucide-react';

interface DiceOverlay3DProps {
  activeRoll: RollLogEntry | null;
  visualDice: ActiveDieVisual[];
  onDismiss: () => void;
}

interface PolyhedronSpec {
  vertices: THREE.Vector3[];
  faces: number[][];
}

interface TableBounds {
  topHalfW: number;
  botHalfW: number;
  minZ: number;
  maxZ: number;
}

// Reusable math scratch objects (zero GC inside animation loop)
const _vA = new THREE.Vector3();
const _vB = new THREE.Vector3();
const _vC = new THREE.Vector3();
const _raycaster = new THREE.Raycaster();
const _ndc = new THREE.Vector2();
const _groundPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
const _hitPt = new THREE.Vector3();
const _deltaQuat = new THREE.Quaternion();
const _axisVec = new THREE.Vector3();

function buildPolyhedronSpecs(): Record<DieSides, PolyhedronSpec> {
  const phi = (1 + Math.sqrt(5)) / 2;
  const invPhi = 1 / phi;

  const orient = (rawVerts: [number, number, number][], rawFaces: number[][]): PolyhedronSpec => {
    const vertices = rawVerts.map(([x, y, z]) => new THREE.Vector3(x, y, z).normalize());
    const faces = rawFaces.map((face) => {
      const a = vertices[face[0]];
      const b = vertices[face[1]];
      const c = vertices[face[2]];
      const e1 = b.clone().sub(a);
      const e2 = c.clone().sub(a);
      const n = e1.cross(e2);
      const centroid = new THREE.Vector3();
      face.forEach((i) => centroid.add(vertices[i]));
      centroid.divideScalar(face.length);
      // Preserve face[0] as apex/pole when reversing winding
      return n.dot(centroid) < 0 ? [face[0], ...face.slice(1).reverse()] : [...face];
    });
    return { vertices, faces };
  };

  // d4 Tetrahedron
  const d4 = orient(
    [
      [1, 1, 1],
      [1, -1, -1],
      [-1, 1, -1],
      [-1, -1, 1],
    ],
    [
      [0, 1, 2],
      [0, 3, 1],
      [0, 2, 3],
      [1, 3, 2],
    ]
  );

  // d6 Cube
  const d6 = orient(
    [
      [-1, -1, 1],
      [1, -1, 1],
      [1, 1, 1],
      [-1, 1, 1],
      [-1, -1, -1],
      [1, -1, -1],
      [1, 1, -1],
      [-1, 1, -1],
    ],
    [
      [0, 1, 2, 3],
      [5, 4, 7, 6],
      [1, 5, 6, 2],
      [4, 0, 3, 7],
      [3, 2, 6, 7],
      [4, 5, 1, 0],
    ]
  );

  // d8 Octahedron
  const d8 = orient(
    [
      [1, 0, 0],
      [-1, 0, 0],
      [0, 1, 0],
      [0, -1, 0],
      [0, 0, 1],
      [0, 0, -1],
    ],
    [
      [4, 0, 2],
      [4, 2, 1],
      [4, 1, 3],
      [4, 3, 0],
      [5, 2, 0],
      [5, 1, 2],
      [5, 3, 1],
      [5, 0, 3],
    ]
  );

  // d10 / d100 Exact Spherical Coplanar Pentagonal Trapezohedron
  const cos36 = Math.cos(Math.PI / 5);
  const kRatio = (1 - cos36) / (1 + cos36);
  const poleY = 1 / Math.sqrt(1 - kRatio * kRatio);
  const ringY = kRatio * poleY;

  const d10Verts: [number, number, number][] = [
    [0, poleY, 0],
    [0, -poleY, 0],
  ];
  for (let i = 0; i < 5; i++) {
    const a = (i * 2 * Math.PI) / 5;
    d10Verts.push([Math.cos(a), ringY, Math.sin(a)]);
  }
  for (let i = 0; i < 5; i++) {
    const a = (i * 2 * Math.PI) / 5 + Math.PI / 5;
    d10Verts.push([Math.cos(a), -ringY, Math.sin(a)]);
  }
  const d10Faces: number[][] = [];
  for (let i = 0; i < 5; i++) {
    const u0 = 2 + i;
    const u1 = 2 + ((i + 1) % 5);
    const l0 = 7 + i;
    const l1 = 7 + ((i + 1) % 5);
    d10Faces.push([0, u1, l0, u0]);
    d10Faces.push([1, l0, u1, l1]);
  }
  const d10 = orient(d10Verts, d10Faces);

  // d20 Icosahedron
  const icoRaw: [number, number, number][] = [
    [0, 1, phi],
    [0, -1, phi],
    [0, 1, -phi],
    [0, -1, -phi],
    [1, phi, 0],
    [-1, phi, 0],
    [1, -phi, 0],
    [-1, -phi, 0],
    [phi, 0, 1],
    [-phi, 0, 1],
    [phi, 0, -1],
    [-phi, 0, -1],
  ];
  const icoNorm = icoRaw.map(([x, y, z]) => new THREE.Vector3(x, y, z).normalize());
  const icoFaces: number[][] = [];
  const edgeLen = icoNorm[0].distanceTo(icoNorm[1]);
  for (let i = 0; i < icoNorm.length; i++) {
    for (let j = i + 1; j < icoNorm.length; j++) {
      if (Math.abs(icoNorm[i].distanceTo(icoNorm[j]) - edgeLen) > 0.15) continue;
      for (let k = j + 1; k < icoNorm.length; k++) {
        if (
          Math.abs(icoNorm[i].distanceTo(icoNorm[k]) - edgeLen) < 0.15 &&
          Math.abs(icoNorm[j].distanceTo(icoNorm[k]) - edgeLen) < 0.15
        ) {
          icoFaces.push([i, j, k]);
        }
      }
    }
  }
  const d20 = orient(icoRaw, icoFaces);

  // d12 Dodecahedron (dual of icosahedron)
  const dodRaw: [number, number, number][] = [];
  for (const sx of [-1, 1]) {
    for (const sy of [-1, 1]) {
      for (const sz of [-1, 1]) {
        dodRaw.push([sx, sy, sz]);
      }
    }
  }
  for (const s1 of [-1, 1]) {
    for (const s2 of [-1, 1]) {
      dodRaw.push([0, s1 * invPhi, s2 * phi]);
      dodRaw.push([s1 * invPhi, s2 * phi, 0]);
      dodRaw.push([s2 * phi, 0, s1 * invPhi]);
    }
  }
  const dodVerts = dodRaw.map(([x, y, z]) => new THREE.Vector3(x, y, z).normalize());
  const dodNormals: THREE.Vector3[] = [];
  for (const s1 of [-1, 1]) {
    for (const s2 of [-1, 1]) {
      dodNormals.push(new THREE.Vector3(0, s1 * phi, s2).normalize());
      dodNormals.push(new THREE.Vector3(s1 * phi, s2, 0).normalize());
      dodNormals.push(new THREE.Vector3(s2, 0, s1 * phi).normalize());
    }
  }
  const dodFaces: number[][] = dodNormals.map((faceDir) => {
    const ranked = dodVerts
      .map((v, idx) => ({ idx, d: v.dot(faceDir) }))
      .sort((a, b) => b.d - a.d)
      .slice(0, 5);
    const seed = Math.abs(faceDir.y) < 0.9 ? new THREE.Vector3(0, 1, 0) : new THREE.Vector3(1, 0, 0);
    const refU = new THREE.Vector3().crossVectors(seed, faceDir).normalize();
    const refV = new THREE.Vector3().crossVectors(faceDir, refU).normalize();
    ranked.sort((a, b) => {
      const va = dodVerts[a.idx];
      const vb = dodVerts[b.idx];
      return Math.atan2(va.dot(refV), va.dot(refU)) - Math.atan2(vb.dot(refV), vb.dot(refU));
    });
    return ranked.map((r) => r.idx);
  });
  const d12 = orient(dodRaw, dodFaces);

  return { 4: d4, 6: d6, 8: d8, 10: d10, 12: d12, 20: d20, 100: d10 };
}

const POLY_SPECS = buildPolyhedronSpecs();

interface BuiltDieTextures {
  colorMap: THREE.CanvasTexture;
  bumpMap: THREE.CanvasTexture;
  roughnessMap: THREE.CanvasTexture;
}

function buildDiceAtlasTextures(
  sides: DieSides,
  baseHex: string,
  faceCount: number,
  faceLabels: string[],
  isD10Kite: boolean,
  maxAniso: number
): BuiltDieTextures {
  const totalCells = faceCount + 1;
  const cols = Math.ceil(Math.sqrt(totalCells));
  const rows = Math.ceil(totalCells / cols);
  const cellSize = 256;
  const width = cols * cellSize;
  const height = rows * cellSize;

  const colorCanvas = document.createElement('canvas');
  colorCanvas.width = width;
  colorCanvas.height = height;
  const cctx = colorCanvas.getContext('2d')!;

  const bumpCanvas = document.createElement('canvas');
  bumpCanvas.width = width;
  bumpCanvas.height = height;
  const bctx = bumpCanvas.getContext('2d')!;

  const roughCanvas = document.createElement('canvas');
  roughCanvas.width = width;
  roughCanvas.height = height;
  const rctx = roughCanvas.getContext('2d')!;

  const baseColor = new THREE.Color(baseHex);
  const lightTint = baseColor.clone().lerp(new THREE.Color('#ffffff'), 0.14);
  const darkTint = baseColor.clone().lerp(new THREE.Color('#07090d'), 0.48);
  const rimTint = baseColor.clone().lerp(new THREE.Color('#ffffff'), 0.36);

  const cssBase = `#${baseColor.getHexString()}`;
  const cssLight = `#${lightTint.getHexString()}`;
  const cssDark = `#${darkTint.getHexString()}`;
  const cssRim = `#${rimTint.getHexString()}`;

  cctx.fillStyle = cssDark;
  cctx.fillRect(0, 0, width, height);
  bctx.fillStyle = 'rgb(148,148,148)';
  bctx.fillRect(0, 0, width, height);
  rctx.fillStyle = 'rgb(44,44,44)';
  rctx.fillRect(0, 0, width, height);

  for (let cellIdx = 0; cellIdx < totalCells; cellIdx++) {
    const col = cellIdx % cols;
    const row = Math.floor(cellIdx / cols);
    const ox = col * cellSize;
    const oy = row * cellSize;
    const cx = ox + cellSize * 0.5;
    const cy = oy + cellSize * 0.5;

    const grad = cctx.createRadialGradient(
      cx - cellSize * 0.12,
      cy - cellSize * 0.12,
      cellSize * 0.05,
      cx,
      cy,
      cellSize * 0.68
    );
    grad.addColorStop(0, cssLight);
    grad.addColorStop(0.55, cssBase);
    grad.addColorStop(1, cssDark);
    cctx.fillStyle = grad;
    cctx.fillRect(ox, oy, cellSize, cellSize);

    // Subtle organic resin swirl lines
    cctx.save();
    cctx.beginPath();
    cctx.rect(ox, oy, cellSize, cellSize);
    cctx.clip();
    cctx.strokeStyle = 'rgba(255, 255, 255, 0.09)';
    cctx.lineWidth = 10;
    cctx.beginPath();
    cctx.arc(ox + cellSize * 0.25, oy + cellSize * 0.75, cellSize * 0.48, 0, Math.PI * 1.4);
    cctx.stroke();
    cctx.strokeStyle = 'rgba(0, 0, 0, 0.12)';
    cctx.lineWidth = 7;
    cctx.beginPath();
    cctx.arc(ox + cellSize * 0.85, oy + cellSize * 0.2, cellSize * 0.44, 0, Math.PI * 1.3);
    cctx.stroke();
    cctx.restore();

    if (cellIdx === 0) {
      cctx.fillStyle = 'rgba(255, 255, 255, 0.12)';
      cctx.fillRect(ox, oy, cellSize, cellSize);
      bctx.fillStyle = 'rgb(185,185,185)';
      bctx.fillRect(ox, oy, cellSize, cellSize);
      continue;
    }

    const faceIdx = cellIdx - 1;
    const label = faceLabels[faceIdx] ?? '';
    const isHighlightFace = faceIdx === 0;

    cctx.strokeStyle = isHighlightFace ? 'rgba(255, 240, 195, 0.52)' : cssRim;
    cctx.globalAlpha = isHighlightFace ? 0.55 : 0.24;
    cctx.lineWidth = 8;
    cctx.beginPath();
    cctx.arc(cx, cy, cellSize * 0.42, 0, Math.PI * 2);
    cctx.stroke();
    cctx.globalAlpha = 1;

    // Position text inside the widest part of the polygon (belly of kite for d10/d100)
    const textY = isD10Kite ? oy + cellSize * 0.56 : cy;
    const baseFontPx =
      sides === 20
        ? 62
        : sides === 12
        ? 78
        : sides === 100
        ? 52
        : sides === 10
        ? 64
        : sides === 8
        ? 64
        : sides === 4
        ? 56
        : 96;
    const fontPx = label.length >= 3 ? Math.round(baseFontPx * 0.8) : baseFontPx;
    const fontSpec = `800 ${fontPx}px "Plus Jakarta Sans", "JetBrains Mono", system-ui, sans-serif`;

    bctx.font = fontSpec;
    bctx.textAlign = 'center';
    bctx.textBaseline = 'middle';
    bctx.fillStyle = 'rgb(28, 28, 28)';
    bctx.fillText(label, cx, textY);

    rctx.font = fontSpec;
    rctx.textAlign = 'center';
    rctx.textBaseline = 'middle';
    rctx.fillStyle = 'rgb(165, 165, 165)';
    rctx.fillText(label, cx, textY);

    cctx.font = fontSpec;
    cctx.textAlign = 'center';
    cctx.textBaseline = 'middle';
    cctx.lineJoin = 'round';
    cctx.lineWidth = 8;
    cctx.strokeStyle = 'rgba(0, 0, 0, 0.6)';
    cctx.strokeText(label, cx, textY);

    cctx.fillStyle = isHighlightFace ? '#FFF8E1' : '#F3EFE6';
    cctx.fillText(label, cx, textY);

    if (label === '6' || label === '9') {
      const dotY = textY + fontPx * 0.46;
      cctx.fillStyle = isHighlightFace ? '#FFF8E1' : '#F3EFE6';
      cctx.fillRect(cx - 12, dotY, 24, 5);
      bctx.fillStyle = 'rgb(28, 28, 28)';
      bctx.fillRect(cx - 12, dotY, 24, 5);
    }
  }

  const colorMap = new THREE.CanvasTexture(colorCanvas);
  colorMap.colorSpace = THREE.SRGBColorSpace;
  colorMap.anisotropy = maxAniso;
  colorMap.needsUpdate = true;

  const bumpMap = new THREE.CanvasTexture(bumpCanvas);
  bumpMap.anisotropy = maxAniso;
  bumpMap.needsUpdate = true;

  const roughnessMap = new THREE.CanvasTexture(roughCanvas);
  roughnessMap.anisotropy = maxAniso;
  roughnessMap.needsUpdate = true;

  return { colorMap, bumpMap, roughnessMap };
}

interface BuiltDieGeometry {
  geometry: THREE.BufferGeometry;
  face0Normal: THREE.Vector3;
  face0Up: THREE.Vector3;
}

function buildChamferedPolyhedronGeometry(
  spec: PolyhedronSpec,
  sides: DieSides
): BuiltDieGeometry {
  const { vertices, faces } = spec;
  const totalCells = faces.length + 1;
  const cols = Math.ceil(Math.sqrt(totalCells));
  const rows = Math.ceil(totalCells / cols);

  const positions: number[] = [];
  const normals: number[] = [];
  const uvs: number[] = [];

  const cellUvBounds = (cellIdx: number) => {
    const col = cellIdx % cols;
    const row = Math.floor(cellIdx / cols);
    const u0 = col / cols;
    const u1 = (col + 1) / cols;
    const vTop = 1 - row / rows;
    const vBot = 1 - (row + 1) / rows;
    return { u0, u1, vBot, vTop };
  };

  const insetFactor = sides === 4 ? 0.11 : sides === 6 ? 0.095 : 0.085;
  const faceCenters: THREE.Vector3[] = [];
  const faceNormals: THREE.Vector3[] = [];
  const insetVertsByFace: Map<number, THREE.Vector3>[] = [];

  for (let fIdx = 0; fIdx < faces.length; fIdx++) {
    const face = faces[fIdx];
    const center = new THREE.Vector3();
    face.forEach((vi) => center.add(vertices[vi]));
    center.divideScalar(face.length);
    faceCenters.push(center);

    const n = new THREE.Vector3()
      .subVectors(vertices[face[1]], vertices[face[0]])
      .cross(new THREE.Vector3().subVectors(vertices[face[2]], vertices[face[0]]))
      .normalize();
    faceNormals.push(n);

    const vMap = new Map<number, THREE.Vector3>();
    for (const vi of face) {
      const insetPos = new THREE.Vector3().lerpVectors(vertices[vi], center, insetFactor);
      vMap.set(vi, insetPos);
    }
    insetVertsByFace.push(vMap);
  }

  const pushTri = (
    p0: THREE.Vector3,
    p1: THREE.Vector3,
    p2: THREE.Vector3,
    uv0: [number, number],
    uv1: [number, number],
    uv2: [number, number],
    forceOutward = true
  ) => {
    const e1 = _vA.subVectors(p1, p0);
    const e2 = _vB.subVectors(p2, p0);
    const n = new THREE.Vector3().crossVectors(e1, e2);
    const centroid = _vC.copy(p0).add(p1).add(p2).divideScalar(3);

    if (forceOutward && n.dot(centroid) < 0) {
      positions.push(p0.x, p0.y, p0.z, p2.x, p2.y, p2.z, p1.x, p1.y, p1.z);
      const nf = n.negate().normalize();
      normals.push(nf.x, nf.y, nf.z, nf.x, nf.y, nf.z, nf.x, nf.y, nf.z);
      uvs.push(uv0[0], uv0[1], uv2[0], uv2[1], uv1[0], uv1[1]);
    } else {
      n.normalize();
      positions.push(p0.x, p0.y, p0.z, p1.x, p1.y, p1.z, p2.x, p2.y, p2.z);
      normals.push(n.x, n.y, n.z, n.x, n.y, n.z, n.x, n.y, n.z);
      uvs.push(uv0[0], uv0[1], uv1[0], uv1[1], uv2[0], uv2[1]);
    }
  };

  let face0Up = new THREE.Vector3(0, 1, 0);

  for (let fIdx = 0; fIdx < faces.length; fIdx++) {
    const face = faces[fIdx];
    const center = faceCenters[fIdx];
    const n = faceNormals[fIdx];
    const vMap = insetVertsByFace[fIdx];
    const pts = face.map((vi) => vMap.get(vi)!);

    let localUp = new THREE.Vector3();
    if (sides === 10 || sides === 100) {
      localUp.subVectors(pts[0], center);
    } else if (face.length === 4) {
      localUp.subVectors(pts[2], pts[1]);
    } else {
      localUp.subVectors(pts[0], center);
    }
    if (localUp.lengthSq() < 1e-6) {
      localUp.set(0, 1, 0);
    }
    localUp.normalize();
    const localRight = new THREE.Vector3().crossVectors(localUp, n).normalize();
    localUp = new THREE.Vector3().crossVectors(n, localRight).normalize();

    if (fIdx === 0) {
      face0Up = localUp.clone();
    }

    const coords2D = pts.map((p) => {
      const rel = _vA.subVectors(p, center);
      return {
        x: rel.dot(localRight),
        y: rel.dot(localUp),
      };
    });
    const maxR = Math.max(...coords2D.map((c) => Math.hypot(c.x, c.y)), 0.001);
    const uvScale = (face.length === 3 ? 0.44 : 0.41) / maxR;

    const { u0, u1, vBot, vTop } = cellUvBounds(fIdx + 1);
    const cellW = u1 - u0;
    const cellH = vTop - vBot;
    const cu = (u0 + u1) * 0.5;
    const cv = (vBot + vTop) * 0.5;

    const ptUvs: [number, number][] = coords2D.map((c) => [
      cu + c.x * uvScale * cellW,
      cv + c.y * uvScale * cellH,
    ]);

    for (let i = 1; i < pts.length - 1; i++) {
      pushTri(pts[0], pts[i], pts[i + 1], ptUvs[0], ptUvs[i], ptUvs[i + 1]);
    }
  }

  const blankBounds = cellUvBounds(0);
  const bUv: [number, number] = [
    (blankBounds.u0 + blankBounds.u1) * 0.5,
    (blankBounds.vBot + blankBounds.vTop) * 0.5,
  ];

  // Beveled edge quads between adjacent faces
  const seenEdges = new Set<string>();
  const edgeFaceMap = new Map<string, number>();
  for (let fIdx = 0; fIdx < faces.length; fIdx++) {
    const face = faces[fIdx];
    for (let i = 0; i < face.length; i++) {
      const a = face[i];
      const b = face[(i + 1) % face.length];
      edgeFaceMap.set(`${a}->${b}`, fIdx);
    }
  }

  for (let fIdx = 0; fIdx < faces.length; fIdx++) {
    const face = faces[fIdx];
    for (let i = 0; i < face.length; i++) {
      const a = face[i];
      const b = face[(i + 1) % face.length];
      const key = a < b ? `${a}_${b}` : `${b}_${a}`;
      if (seenEdges.has(key)) continue;
      seenEdges.add(key);

      const neighborIdx = edgeFaceMap.get(`${b}->${a}`);
      if (neighborIdx === undefined) continue;

      const paF = insetVertsByFace[fIdx].get(a)!;
      const pbF = insetVertsByFace[fIdx].get(b)!;
      const paG = insetVertsByFace[neighborIdx].get(a)!;
      const pbG = insetVertsByFace[neighborIdx].get(b)!;

      pushTri(paF, paG, pbG, bUv, bUv, bUv);
      pushTri(paF, pbG, pbF, bUv, bUv, bUv);
    }
  }

  // Corner bevel caps around every original vertex
  for (let vIdx = 0; vIdx < vertices.length; vIdx++) {
    const vDir = vertices[vIdx];
    const cornerPts: THREE.Vector3[] = [];
    for (let fIdx = 0; fIdx < faces.length; fIdx++) {
      const pt = insetVertsByFace[fIdx].get(vIdx);
      if (pt) cornerPts.push(pt);
    }
    if (cornerPts.length < 3) continue;

    const seed = Math.abs(vDir.y) < 0.9 ? new THREE.Vector3(0, 1, 0) : new THREE.Vector3(1, 0, 0);
    const refU = new THREE.Vector3().crossVectors(seed, vDir).normalize();
    const refV = new THREE.Vector3().crossVectors(vDir, refU).normalize();
    cornerPts.sort(
      (a, b) => Math.atan2(a.dot(refV), a.dot(refU)) - Math.atan2(b.dot(refV), b.dot(refU))
    );

    for (let i = 1; i < cornerPts.length - 1; i++) {
      pushTri(cornerPts[0], cornerPts[i], cornerPts[i + 1], bUv, bUv, bUv);
    }
  }

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geometry.computeBoundingSphere();

  return {
    geometry,
    face0Normal: faceNormals[0].clone(),
    face0Up,
  };
}

interface SimDie3D {
  die: ActiveDieVisual;
  mesh: THREE.Mesh;
  targetQuat: THREE.Quaternion;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  angVel: THREE.Vector3;
  targetX: number;
  targetZ: number;
  baseRadius: number;
}

interface ImpactRing3D {
  mesh: THREE.Mesh;
  material: THREE.MeshBasicMaterial;
  age: number;
}

function halfWidthAtZ(bounds: TableBounds, z: number): number {
  const span = Math.max(0.1, bounds.maxZ - bounds.minZ);
  const t = THREE.MathUtils.clamp((z - bounds.minZ) / span, 0, 1);
  return THREE.MathUtils.lerp(bounds.topHalfW, bounds.botHalfW, t);
}

// Crisp 2D Canvas fallback only if WebGL cannot be initialized on the device
function runFallback2DCanvas(
  container: HTMLDivElement,
  visualDice: ActiveDieVisual[],
  onSettled: () => void
): () => void {
  let W = window.innerWidth;
  let H = window.innerHeight;
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  canvas.style.display = 'block';
  canvas.style.width = '100%';
  canvas.style.height = '100%';
  canvas.style.pointerEvents = 'none';
  container.innerHTML = '';
  container.appendChild(canvas);
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    onSettled();
    return () => {};
  }

  const margin = 58;
  const sim = visualDice.map((die, idx) => {
    const startCorners = [
      [margin, margin],
      [W - margin, margin],
      [W - margin, H - margin],
      [margin, H - margin],
    ];
    const start = startCorners[idx % 4];
    const target = startCorners[(idx + 2) % 4];
    const dx = target[0] - start[0];
    const dy = target[1] - start[1];
    const len = Math.max(1, Math.hypot(dx, dy));
    const speed = 1350 + idx * 110;
    return {
      die,
      x: start[0],
      y: start[1],
      vx: (dx / len) * speed,
      vy: (dy / len) * speed,
      angle: Math.random() * Math.PI * 2,
      angVel: (idx % 2 === 0 ? 1 : -1) * 14,
      targetX: W * 0.5 + die.offsetX,
      targetY: H * 0.5 - 38 + die.offsetY,
    };
  });

  let rafId = 0;
  let disposed = false;
  let last = performance.now();
  const startTime = last;
  let didSettle = false;

  const drawFrame = () => {
    if (disposed) return;
    const now = performance.now();
    const dt = Math.min(0.035, Math.max(0.004, (now - last) / 1000));
    last = now;
    const elapsed = (now - startTime) / 1000;

    ctx.clearRect(0, 0, W, H);
    const gather = Math.max(0, Math.min(1, (elapsed - 1.15) / 0.65));

    for (const s of sim) {
      if (elapsed < 1.15) {
        s.x += s.vx * dt;
        s.y += s.vy * dt;
        if (s.x < margin) {
          s.x = margin;
          s.vx = Math.abs(s.vx) * 0.94;
        } else if (s.x > W - margin) {
          s.x = W - margin;
          s.vx = -Math.abs(s.vx) * 0.94;
        }
        if (s.y < margin) {
          s.y = margin;
          s.vy = Math.abs(s.vy) * 0.94;
        } else if (s.y > H - margin) {
          s.y = H - margin;
          s.vy = -Math.abs(s.vy) * 0.94;
        }
        s.angle += s.angVel * dt;
      } else {
        const pull = 1 - Math.exp(-(7 + gather * 12) * dt);
        s.x += (s.targetX - s.x) * pull;
        s.y += (s.targetY - s.y) * pull;
        const targetRot = (s.die.rotation * Math.PI) / 180;
        s.angle += (targetRot - s.angle) * pull;
      }

      const r = s.die.kept ? 40 : 34;
      const sides = s.die.sides === 4 ? 3 : s.die.sides === 6 ? 4 : s.die.sides === 8 ? 6 : 8;
      ctx.save();
      ctx.translate(s.x, s.y);
      ctx.rotate(s.angle);
      ctx.globalAlpha = s.die.kept ? 1 : 0.5;
      ctx.shadowColor = 'rgba(0,0,0,0.65)';
      ctx.shadowBlur = 18;
      ctx.shadowOffsetY = 8;

      ctx.beginPath();
      for (let i = 0; i < sides; i++) {
        const a = (i * 2 * Math.PI) / sides - Math.PI / 2;
        const px = Math.cos(a) * r;
        const py = Math.sin(a) * r;
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.closePath();
      ctx.fillStyle = s.die.color;
      ctx.fill();
      ctx.lineWidth = 3;
      ctx.strokeStyle = 'rgba(255,255,255,0.65)';
      ctx.stroke();

      ctx.shadowBlur = 0;
      ctx.shadowOffsetY = 0;
      ctx.fillStyle = '#FFF8E1';
      ctx.font = '800 24px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(String(s.die.value), 0, 2);
      ctx.restore();
    }

    if (elapsed >= 1.5 && !didSettle) {
      didSettle = true;
      onSettled();
    }

    if (elapsed < 2.2) {
      rafId = requestAnimationFrame(drawFrame);
    }
  };

  rafId = requestAnimationFrame(drawFrame);
  return () => {
    disposed = true;
    cancelAnimationFrame(rafId);
  };
}

const DiceRollStage: React.FC<{
  activeRoll: RollLogEntry;
  visualDice: ActiveDieVisual[];
  onDismiss: () => void;
}> = ({ activeRoll, visualDice, onDismiss }) => {
  const mountRef = useRef<HTMLDivElement>(null);
  const [settled, setSettled] = useState(false);

  useEffect(() => {
    const container = mountRef.current;
    if (!container || visualDice.length === 0) return;

    let W = Math.max(320, window.innerWidth);
    let H = Math.max(240, window.innerHeight);

    let renderer: THREE.WebGLRenderer | null = null;
    try {
      renderer = new THREE.WebGLRenderer({
        alpha: true,
        antialias: true,
        powerPreference: 'high-performance',
      });
    } catch {
      return runFallback2DCanvas(container, visualDice, () => setSettled(true));
    }

    const glCtx = renderer.getContext();
    if (!glCtx) {
      renderer.dispose();
      return runFallback2DCanvas(container, visualDice, () => setSettled(true));
    }

    let isSoftwareGl = false;
    try {
      const ext = glCtx.getExtension('WEBGL_debug_renderer_info');
      const gpu = String(glCtx.getParameter(ext ? ext.UNMASKED_RENDERER_WEBGL : glCtx.RENDERER));
      isSoftwareGl = /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
    } catch {
      isSoftwareGl = false;
    }

    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.02;
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(W, H);
    renderer.shadowMap.enabled = !isSoftwareGl;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.domElement.style.display = 'block';
    renderer.domElement.style.width = '100%';
    renderer.domElement.style.height = '100%';
    renderer.domElement.style.pointerEvents = 'none';

    container.innerHTML = '';
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    const disposables: { dispose: () => void }[] = [];

    // Studio environment reflection (safe fallback if PMREM isn't supported)
    try {
      const pmremGenerator = new THREE.PMREMGenerator(renderer);
      const roomEnv = new RoomEnvironment();
      const envTarget = pmremGenerator.fromScene(roomEnv, 0.04);
      scene.environment = envTarget.texture;
      disposables.push(envTarget);
      roomEnv.dispose();
      pmremGenerator.dispose();
    } catch {
      // Lights below ensure full visibility even without PMREM environment map
    }

    // Tabletop angled camera (looks down at center of table)
    const camera = new THREE.PerspectiveCamera(34, W / H, 0.1, 100);
    camera.position.set(0, 15.5, 9.2);
    camera.lookAt(0, 0, 0);
    camera.updateProjectionMatrix();
    camera.updateMatrixWorld(true);

    // Balanced 4-light studio rig so resin colors remain deep, vivid, and sculpted
    const ambientLight = new THREE.AmbientLight(0xffffff, 0.35);
    scene.add(ambientLight);

    const keyLight = new THREE.DirectionalLight(0xfff1d6, 1.85);
    keyLight.position.set(5, 16, 7);
    keyLight.castShadow = !isSoftwareGl;
    keyLight.shadow.mapSize.set(1024, 1024);
    keyLight.shadow.camera.near = 1;
    keyLight.shadow.camera.far = 35;
    keyLight.shadow.camera.left = -12;
    keyLight.shadow.camera.right = 12;
    keyLight.shadow.camera.top = 10;
    keyLight.shadow.camera.bottom = -10;
    keyLight.shadow.bias = -0.0005;
    keyLight.shadow.normalBias = 0.02;
    scene.add(keyLight);

    const hemiLight = new THREE.HemisphereLight(0xbcd8ff, 0x261d17, 0.72);
    scene.add(hemiLight);

    const rimLight = new THREE.DirectionalLight(0xffb454, 0.95);
    rimLight.position.set(-7, 7, -8);
    scene.add(rimLight);

    // Ground shadow catcher plane at y = 0
    const shadowPlaneGeo = new THREE.PlaneGeometry(70, 70);
    const shadowPlaneMat = new THREE.ShadowMaterial({ opacity: 0.5 });
    const shadowPlane = new THREE.Mesh(shadowPlaneGeo, shadowPlaneMat);
    shadowPlane.rotation.x = -Math.PI / 2;
    shadowPlane.receiveShadow = true;
    scene.add(shadowPlane);
    disposables.push(shadowPlaneGeo, shadowPlaneMat);

    // Compute real trapezoidal tabletop bounds from updated camera matrixWorld
    const computeTableBounds = (): TableBounds => {
      camera.updateProjectionMatrix();
      camera.updateMatrixWorld(true);

      const sample = (nx: number, ny: number): THREE.Vector3 | null => {
        _ndc.set(nx, ny);
        _raycaster.setFromCamera(_ndc, camera);
        const hit = _raycaster.ray.intersectPlane(_groundPlane, _hitPt);
        return hit ? _hitPt.clone() : null;
      };

      const tl = sample(-0.84, 0.72);
      const tr = sample(0.84, 0.72);
      const bl = sample(-0.84, -0.72);
      const br = sample(0.84, -0.72);

      if (!tl || !tr || !bl || !br) {
        return { topHalfW: 6.8, botHalfW: 5.4, minZ: -4.4, maxZ: 3.4 };
      }

      const topHalfW = Math.max(3.5, Math.min(Math.abs(tl.x), Math.abs(tr.x)) * 0.94);
      const botHalfW = Math.max(3.0, Math.min(Math.abs(bl.x), Math.abs(br.x)) * 0.94);
      const rawMinZ = Math.max(tl.z, tr.z) * 0.92;
      const rawMaxZ = Math.min(bl.z, br.z) * 0.9;

      if (!Number.isFinite(rawMinZ) || !Number.isFinite(rawMaxZ) || rawMinZ >= rawMaxZ - 1.5) {
        return { topHalfW: 6.8, botHalfW: 5.4, minZ: -4.4, maxZ: 3.4 };
      }

      return { topHalfW, botHalfW, minZ: rawMinZ, maxZ: rawMaxZ };
    };

    let bounds = computeTableBounds();

    const handleResize = () => {
      if (!renderer) return;
      W = Math.max(320, window.innerWidth);
      H = Math.max(240, window.innerHeight);
      camera.aspect = W / H;
      camera.updateProjectionMatrix();
      camera.updateMatrixWorld(true);
      renderer.setSize(W, H);
      bounds = computeTableBounds();
    };
    window.addEventListener('resize', handleResize);

    // Target camera-facing normal & screen-up vectors for clean readability when settled
    const camForward = new THREE.Vector3(0, 15.5, 9.2).normalize();
    const worldRight = new THREE.Vector3(1, 0, 0);
    const screenUp = new THREE.Vector3().crossVectors(camForward, worldRight).normalize();

    const maxAniso = renderer.capabilities.getMaxAnisotropy();

    const screenCorners: [number, number][] = [
      [-bounds.topHalfW, bounds.minZ],
      [bounds.topHalfW, bounds.minZ],
      [bounds.botHalfW, bounds.maxZ],
      [-bounds.botHalfW, bounds.maxZ],
    ];

    const simDice: SimDie3D[] = visualDice.map((die, idx) => {
      const spec = POLY_SPECS[die.sides] ?? POLY_SPECS[20];
      const built = buildChamferedPolyhedronGeometry(spec, die.sides);
      disposables.push(built.geometry);

      const faceLabels: string[] = [String(die.value)];
      if (die.sides === 100) {
        const tensOptions = [10, 20, 30, 40, 50, 60, 70, 80, 90, 100].filter(
          (n) => n !== die.value
        );
        for (let f = 1; f < spec.faces.length; f++) {
          faceLabels.push(String(tensOptions[(f - 1) % tensOptions.length]));
        }
      } else {
        const others = Array.from({ length: die.sides }, (_, i) => i + 1).filter(
          (n) => n !== die.value
        );
        for (let f = 1; f < spec.faces.length; f++) {
          const picked = others[(idx + f - 1) % others.length];
          faceLabels.push(String(picked));
        }
      }

      const textures = buildDiceAtlasTextures(
        die.sides,
        die.color,
        spec.faces.length,
        faceLabels,
        die.sides === 10 || die.sides === 100,
        maxAniso
      );
      disposables.push(textures.colorMap, textures.bumpMap, textures.roughnessMap);

      const material = new THREE.MeshPhysicalMaterial({
        map: textures.colorMap,
        bumpMap: textures.bumpMap,
        bumpScale: 0.045,
        roughnessMap: textures.roughnessMap,
        roughness: 0.9,
        metalness: 0.1,
        clearcoat: 0.9,
        clearcoatRoughness: 0.14,
        envMapIntensity: 1.2,
        transparent: !die.kept,
        opacity: die.kept ? 1 : 0.48,
      });
      disposables.push(material);

      const baseRadius = die.sides === 20 ? 1.0 : die.sides === 12 ? 0.96 : 0.9;
      const scaleFactor = baseRadius * (die.kept ? 1 : 0.86);

      const mesh = new THREE.Mesh(built.geometry, material);
      mesh.scale.setScalar(scaleFactor);
      mesh.castShadow = !isSoftwareGl;
      mesh.receiveShadow = false;
      scene.add(mesh);

      // Compute exact targetQuaternion that points face 0 directly toward camera, upright
      const qAlignNormal = new THREE.Quaternion().setFromUnitVectors(
        built.face0Normal,
        camForward
      );
      const rotatedUp = built.face0Up.clone().applyQuaternion(qAlignNormal).normalize();
      const dotUp = THREE.MathUtils.clamp(rotatedUp.dot(screenUp), -1, 1);
      const crossUp = new THREE.Vector3().crossVectors(rotatedUp, screenUp);
      const angleUp = Math.atan2(crossUp.dot(camForward), dotUp);
      const qAlignUp = new THREE.Quaternion().setFromAxisAngle(camForward, angleUp);
      const qTilt = new THREE.Quaternion().setFromAxisAngle(
        camForward,
        (die.rotation * Math.PI) / 180
      );
      const targetQuat = new THREE.Quaternion()
        .copy(qTilt)
        .multiply(qAlignUp)
        .multiply(qAlignNormal)
        .normalize();

      // Settle slightly above screen center so the result card sits cleanly below the dice
      const targetX = THREE.MathUtils.clamp(
        die.offsetX * 0.022,
        -bounds.botHalfW * 0.65,
        bounds.botHalfW * 0.65
      );
      const targetZ = THREE.MathUtils.clamp(
        die.offsetY * 0.022 - 0.55,
        bounds.minZ * 0.68,
        bounds.maxZ * 0.45
      );

      // Launch from one corner aimed diagonally into the opposite corner so every die ricochets!
      const startCorner = screenCorners[idx % screenCorners.length];
      const aimCorner = screenCorners[(idx + 2) % screenCorners.length];
      const startX = startCorner[0] * 0.84 + (Math.random() - 0.5) * 0.9;
      const startZ = startCorner[1] * 0.84 + (Math.random() - 0.5) * 0.7;

      const aimX = aimCorner[0] * 1.06;
      const aimZ = aimCorner[1] * 1.06;
      const dirX = aimX - startX;
      const dirZ = aimZ - startZ;
      const dirLen = Math.max(0.01, Math.hypot(dirX, dirZ));
      const launchSpeed = 25 + Math.random() * 6;
      const startY = 2.6 + (idx % 3) * 0.65;

      mesh.position.set(startX, startY, startZ);
      mesh.rotation.set(
        Math.random() * Math.PI * 2,
        Math.random() * Math.PI * 2,
        Math.random() * Math.PI * 2
      );

      return {
        die,
        mesh,
        targetQuat,
        x: startX,
        y: startY,
        z: startZ,
        vx: (dirX / dirLen) * launchSpeed,
        vy: 3.2,
        vz: (dirZ / dirLen) * launchSpeed,
        angVel: new THREE.Vector3(
          (Math.random() > 0.5 ? 1 : -1) * (11 + Math.random() * 6),
          (Math.random() > 0.5 ? 1 : -1) * (11 + Math.random() * 6),
          (Math.random() > 0.5 ? 1 : -1) * (11 + Math.random() * 6)
        ),
        targetX,
        targetZ,
        baseRadius: scaleFactor,
      };
    });

    const ringGeo = new THREE.RingGeometry(0.45, 0.64, 32);
    ringGeo.rotateX(-Math.PI / 2);
    disposables.push(ringGeo);

    const impacts: ImpactRing3D[] = [];
    const spawnImpact = (ix: number, iz: number, colorHex: string) => {
      if (impacts.length > 24) return;
      const mat = new THREE.MeshBasicMaterial({
        color: colorHex,
        transparent: true,
        opacity: 0.82,
        depthWrite: false,
      });
      const ring = new THREE.Mesh(ringGeo, mat);
      ring.position.set(ix, 0.03, iz);
      scene.add(ring);
      impacts.push({ mesh: ring, material: mat, age: 0 });
    };

    let frameId = 0;
    let disposed = false;
    let lastTime = performance.now();
    const startTime = lastTime;
    let markedSettled = false;

    const tick = () => {
      if (disposed || !renderer) return;
      const now = performance.now();
      const dt = Math.min(0.035, Math.max(0.004, (now - lastTime) / 1000));
      lastTime = now;
      const elapsed = (now - startTime) / 1000;

      const bouncePhaseEnd = 1.25;
      const gatherProgress = Math.max(0, Math.min(1, (elapsed - bouncePhaseEnd) / 0.75));

      for (const s of simDice) {
        if (elapsed < bouncePhaseEnd) {
          s.x += s.vx * dt;
          s.z += s.vz * dt;

          // Gravity & tabletop bounce
          s.vy -= 26 * dt;
          s.y += s.vy * dt;
          if (s.y < s.baseRadius) {
            s.y = s.baseRadius;
            if (Math.abs(s.vy) > 2.2) {
              s.vy = Math.abs(s.vy) * 0.62;
            } else {
              s.vy = 0;
            }
          }

          const drag = Math.pow(0.86, dt);
          s.vx *= drag;
          s.vz *= drag;

          // Ricochet off true viewport edges & corners (trapezoidal perspective bounds)
          const hw = halfWidthAtZ(bounds, s.z);
          if (s.x < -hw) {
            s.x = -hw;
            s.vx = Math.abs(s.vx) * 0.94;
            s.angVel.z = -s.angVel.z;
            s.angVel.y = -s.angVel.y * 0.9;
            spawnImpact(-hw, s.z, s.die.color);
          } else if (s.x > hw) {
            s.x = hw;
            s.vx = -Math.abs(s.vx) * 0.94;
            s.angVel.z = -s.angVel.z;
            s.angVel.y = -s.angVel.y * 0.9;
            spawnImpact(hw, s.z, s.die.color);
          }

          if (s.z < bounds.minZ) {
            s.z = bounds.minZ;
            s.vz = Math.abs(s.vz) * 0.94;
            s.angVel.x = -s.angVel.x * 0.9;
            spawnImpact(s.x, bounds.minZ, s.die.color);
          } else if (s.z > bounds.maxZ) {
            s.z = bounds.maxZ;
            s.vz = -Math.abs(s.vz) * 0.94;
            s.angVel.x = -s.angVel.x * 0.9;
            spawnImpact(s.x, bounds.maxZ, s.die.color);
          }

          // 3D tumble via quaternion angular velocity
          const angSpeed = s.angVel.length();
          if (angSpeed > 0.001) {
            _axisVec.copy(s.angVel).divideScalar(angSpeed);
            _deltaQuat.setFromAxisAngle(_axisVec, angSpeed * dt);
            s.mesh.quaternion.premultiply(_deltaQuat).normalize();
          }
        } else {
          // Pull smoothly into screen center and slerp to winning face
          const pull = 7.5 + gatherProgress * 14;
          s.x = THREE.MathUtils.damp(s.x, s.targetX, pull, dt);
          s.z = THREE.MathUtils.clamp(
            THREE.MathUtils.damp(s.z, s.targetZ, pull, dt),
            bounds.minZ,
            bounds.maxZ
          );
          s.y = THREE.MathUtils.damp(s.y, s.baseRadius, 11, dt);

          const slerpFactor = 1 - Math.exp(-(6.5 + gatherProgress * 12) * dt);
          s.mesh.quaternion.slerp(s.targetQuat, slerpFactor);
        }

        s.mesh.position.set(s.x, s.y, s.z);
      }

      // Animate corner impact rings
      for (let i = impacts.length - 1; i >= 0; i--) {
        const imp = impacts[i];
        imp.age += dt;
        if (imp.age > 0.45) {
          scene.remove(imp.mesh);
          imp.material.dispose();
          impacts.splice(i, 1);
          continue;
        }
        const p = imp.age / 0.45;
        imp.mesh.scale.setScalar(1 + p * 2.4);
        imp.material.opacity = (1 - p) * 0.85;
      }

      if (elapsed >= 1.58 && !markedSettled) {
        markedSettled = true;
        setSettled(true);
      }

      renderer.render(scene, camera);

      if (elapsed < 2.25 || impacts.length > 0) {
        frameId = requestAnimationFrame(tick);
      } else {
        for (const s of simDice) {
          s.mesh.position.set(s.targetX, s.baseRadius, s.targetZ);
          s.mesh.quaternion.copy(s.targetQuat);
        }
        renderer.render(scene, camera);
      }
    };

    // Render initial launch frame immediately so dice are visible on frame 0
    renderer.render(scene, camera);
    frameId = requestAnimationFrame(tick);

    return () => {
      disposed = true;
      cancelAnimationFrame(frameId);
      window.removeEventListener('resize', handleResize);
      for (const imp of impacts) {
        scene.remove(imp.mesh);
        imp.material.dispose();
      }
      for (const d of disposables) {
        d.dispose();
      }
      renderer?.dispose();
      if (renderer && container.contains(renderer.domElement)) {
        container.removeChild(renderer.domElement);
      }
    };
  }, [activeRoll.id, visualDice]);

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.16 }}
      className="fixed inset-0 z-50 pointer-events-none"
    >
      {/* Dedicated isolated Three.js WebGL container */}
      <div ref={mountRef} className="fixed inset-0 pointer-events-none" />

      {/* Result Callout Banner centered below the landed 3D dice */}
      <AnimatePresence>
        {settled && (
          <div className="fixed inset-x-0 top-1/2 translate-y-28 flex justify-center px-4 pointer-events-none">
            <motion.div
              initial={{ opacity: 0, y: 14, scale: 0.94 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 8 }}
              transition={{ duration: 0.22 }}
              onClick={onDismiss}
              className={`pointer-events-auto cursor-pointer px-5 py-2.5 rounded-lg border shadow-2xl flex items-center gap-4 ${
                activeRoll.isCritSuccess
                  ? 'bg-emerald-950/95 border-emerald-500/75 text-emerald-100'
                  : activeRoll.isCritFail
                  ? 'bg-red-950/95 border-red-500/75 text-red-100'
                  : 'bg-[#131924]/95 border-amber-500/55 text-[#F3EFE6]'
              }`}
            >
              <div className="min-w-0">
                <div className="text-xs text-slate-300 flex items-center gap-1.5">
                  <span className="font-semibold text-white">{activeRoll.autor}</span>
                  <span aria-hidden="true">·</span>
                  <span className="truncate max-w-[200px]">{activeRoll.titulo}</span>
                </div>
                <div className="text-xs font-mono-tabular text-slate-300 mt-0.5">
                  Fórmula: {activeRoll.formulaNormalizada}
                </div>
              </div>

              <div className="h-8 w-px bg-white/15" />

              <div className="flex items-center gap-2.5">
                {activeRoll.isCritSuccess && (
                  <span className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-300">
                    <Sparkles className="w-3.5 h-3.5" />
                    Crítico
                  </span>
                )}
                {activeRoll.isCritFail && (
                  <span className="inline-flex items-center gap-1 text-xs font-semibold text-red-300">
                    <AlertTriangle className="w-3.5 h-3.5" />
                    Falha Crítica
                  </span>
                )}
                <span className="font-mono-tabular text-3xl font-bold tracking-tight text-white">
                  {activeRoll.total}
                </span>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </motion.div>
  );
};

export const DiceOverlay3D: React.FC<DiceOverlay3DProps> = ({
  activeRoll,
  visualDice,
  onDismiss,
}) => {
  return (
    <AnimatePresence>
      {activeRoll && visualDice.length > 0 && (
        <DiceRollStage
          key={activeRoll.id}
          activeRoll={activeRoll}
          visualDice={visualDice}
          onDismiss={onDismiss}
        />
      )}
    </AnimatePresence>
  );
};
