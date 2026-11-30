'use client';
import React, { Suspense, useMemo, useState } from 'react';
import { Canvas } from '@react-three/fiber';
import { OrbitControls, useGLTF, Clone } from '@react-three/drei';
import * as THREE from 'three';
import type { RoomData } from '@/app/page';
import { EQUIPMENT_DIMS, EquipmentData, EquipmentType } from '@/components/Editor/Equipment';

// Editor units: 1px = 2cm (1m = 50px). 3D units: meters.
const PX_TO_M = 0.02;
const WALL_HEIGHT = 2.7;
const INNER_WALL_HEIGHT = 2.4;
const WALL_THICKNESS = 0.1;
const DOOR_HEIGHT = 2.1;

// 3D models made by the studio owner. Long side = X (head end at -X), width = Z, floor at y=0.
const MODELS: Partial<Record<EquipmentType, string>> = {
  Reformer: '/models/reformer.glb',
  CombiReformer: '/models/combi-reformer.glb',
};

// Height (m) used for equipment that has no 3D model yet
const BOX_HEIGHTS: Record<EquipmentType, number> = {
  Reformer: 0.4,
  CombiReformer: 0.4,
  Cadillac: 2.0,
  Chair: 0.65,
  Barrel: 0.9,
  Custom: 0.8,
  Door: DOOR_HEIGHT,
};

type WallMode = 'full' | 'low' | 'hidden';

function getDims(eq: EquipmentData) {
  const d = EQUIPMENT_DIMS[eq.type];
  return { w: (eq.width || d.width) * PX_TO_M, d: (eq.height || d.height) * PX_TO_M, color: d.color };
}

function ModelEquipment({ url, w, d }: { url: string; w: number; d: number }) {
  const { scene } = useGLTF(url);
  const size = useMemo(() => new THREE.Box3().setFromObject(scene).getSize(new THREE.Vector3()), [scene]);
  // Stretch the model to the footprint set in the editor; keep its real height.
  return (
    <group scale={[w / size.x, 1, d / size.z]}>
      <Clone object={scene} castShadow receiveShadow />
    </group>
  );
}

function BoxEquipment({ eq, w, d, color }: { eq: EquipmentData; w: number; d: number; color: string }) {
  const h = BOX_HEIGHTS[eq.type];
  if (eq.type === 'Cadillac') {
    // Table + four posts + top frame
    const post = 0.05;
    const corners: [number, number][] = [[-1, -1], [1, -1], [-1, 1], [1, 1]];
    return (
      <group>
        <mesh position={[0, 0.3, 0]} castShadow receiveShadow>
          <boxGeometry args={[w, 0.6, d]} />
          <meshStandardMaterial color={color} />
        </mesh>
        {corners.map(([sx, sz], i) => (
          <mesh key={i} position={[sx * (w / 2 - post / 2), h / 2, sz * (d / 2 - post / 2)]} castShadow>
            <boxGeometry args={[post, h, post]} />
            <meshStandardMaterial color="#374151" />
          </mesh>
        ))}
        {[-1, 1].map(sz => (
          <mesh key={`x${sz}`} position={[0, h - post / 2, sz * (d / 2 - post / 2)]} castShadow>
            <boxGeometry args={[w, post, post]} />
            <meshStandardMaterial color="#374151" />
          </mesh>
        ))}
        {[-1, 1].map(sx => (
          <mesh key={`z${sx}`} position={[sx * (w / 2 - post / 2), h - post / 2, 0]} castShadow>
            <boxGeometry args={[post, post, d]} />
            <meshStandardMaterial color="#374151" />
          </mesh>
        ))}
      </group>
    );
  }
  return (
    <mesh position={[0, h / 2, 0]} castShadow receiveShadow>
      <boxGeometry args={[w, h, d]} />
      <meshStandardMaterial color={color} />
    </mesh>
  );
}

function EquipmentObject({ eq }: { eq: EquipmentData }) {
  const { w, d, color } = getDims(eq);
  // Konva rotates clockwise on screen (y down) = negative rotation about +Y here.
  const rotY = -THREE.MathUtils.degToRad(eq.rotation || 0);
  const x = eq.x * PX_TO_M;
  const z = eq.y * PX_TO_M;

  if (eq.type === 'Door') {
    // Door group origin is the hinge; the leaf runs along local +X.
    return (
      <group position={[x, 0, z]} rotation={[0, rotY, 0]}>
        <mesh position={[w / 2, DOOR_HEIGHT / 2, 0]} castShadow>
          <boxGeometry args={[w, DOOR_HEIGHT, 0.12]} />
          <meshStandardMaterial color="#a78b6d" />
        </mesh>
      </group>
    );
  }

  const url = MODELS[eq.type];
  return (
    <group position={[x, 0, z]} rotation={[0, rotY, 0]}>
      {url ? (
        <Suspense fallback={<BoxEquipment eq={eq} w={w} d={d} color={color} />}>
          <ModelEquipment url={url} w={w} d={d} />
        </Suspense>
      ) : (
        <BoxEquipment eq={eq} w={w} d={d} color={color} />
      )}
    </group>
  );
}

function Walls({ room, height }: { room: RoomData; height: number }) {
  const pts = room.points.map(p => new THREE.Vector2(p.x * PX_TO_M, p.y * PX_TO_M));
  return (
    <group>
      {pts.map((p1, i) => {
        const p2 = pts[(i + 1) % pts.length];
        const len = p1.distanceTo(p2);
        if (len < 0.01) return null;
        const angle = Math.atan2(p2.y - p1.y, p2.x - p1.x);
        return (
          <mesh
            key={i}
            position={[(p1.x + p2.x) / 2, height / 2, (p1.y + p2.y) / 2]}
            rotation={[0, -angle, 0]}
            castShadow
            receiveShadow
          >
            {/* extend by thickness so corners close */}
            <boxGeometry args={[len + WALL_THICKNESS, height, WALL_THICKNESS]} />
            <meshStandardMaterial color={room.type === 'outer' ? '#f5f5f4' : '#e7e5e4'} />
          </mesh>
        );
      })}
    </group>
  );
}

function Floor({ room }: { room: RoomData }) {
  const geometry = useMemo(() => {
    // Shape is drawn in XY and rotated onto the floor, so editor y maps to -shape y.
    const shape = new THREE.Shape(room.points.map(p => new THREE.Vector2(p.x * PX_TO_M, -p.y * PX_TO_M)));
    return new THREE.ShapeGeometry(shape);
  }, [room.points]);
  const floorColor = useMemo(
    () => room.type === 'outer' ? '#d6c3a5' : new THREE.Color('#d6c3a5').lerp(new THREE.Color(room.colorTheme || '#d6c3a5'), 0.25),
    [room.type, room.colorTheme]
  );
  return (
    <mesh geometry={geometry} rotation={[-Math.PI / 2, 0, 0]} position={[0, room.type === 'outer' ? 0 : 0.002, 0]} receiveShadow>
      <meshStandardMaterial color={floorColor} side={THREE.DoubleSide} />
    </mesh>
  );
}

interface Viewer3DProps {
  rooms: RoomData[];
  equipments: EquipmentData[];
}

export default function Viewer3D({ rooms, equipments }: Viewer3DProps) {
  const [wallMode, setWallMode] = useState<WallMode>('low');

  // Frame the whole plan
  const { center, radius } = useMemo(() => {
    const box = new THREE.Box3();
    rooms.forEach(r => r.points.forEach(p => box.expandByPoint(new THREE.Vector3(p.x * PX_TO_M, 0, p.y * PX_TO_M))));
    equipments.forEach(e => box.expandByPoint(new THREE.Vector3(e.x * PX_TO_M, 0, e.y * PX_TO_M)));
    if (box.isEmpty()) box.set(new THREE.Vector3(0, 0, 0), new THREE.Vector3(10, 0, 8));
    const c = box.getCenter(new THREE.Vector3());
    const r = Math.max(box.getSize(new THREE.Vector3()).length() / 2, 3);
    return { center: c, radius: r };
  }, [rooms, equipments]);

  // Portrait screens (phones) need the camera further back to fit the plan
  const [fit] = useState(() => (typeof window !== 'undefined' && window.innerWidth < window.innerHeight ? Math.min(window.innerHeight / window.innerWidth, 2) * 0.85 : 1));
  const cameraPos: [number, number, number] = [center.x + radius * 0.9 * fit, radius * 1.1 * fit, center.z + radius * 1.2 * fit];
  const wallHeightFor = (room: RoomData) =>
    wallMode === 'full' ? (room.type === 'outer' ? WALL_HEIGHT : INNER_WALL_HEIGHT) : 0.9;

  return (
    <div style={{ position: 'absolute', inset: 0, background: '#eef0f3' }}>
      <Canvas shadows camera={{ position: cameraPos, fov: 45, near: 0.1, far: 500 }} dpr={[1, 2]}>
        <color attach="background" args={['#eef0f3']} />
        <hemisphereLight args={['#ffffff', '#b8b0a2', 1.6]} />
        <directionalLight
          position={[center.x + radius, radius * 2, center.z + radius * 0.6]}
          intensity={1.6}
          castShadow
          shadow-mapSize={[2048, 2048]}
          shadow-camera-left={-radius * 1.5}
          shadow-camera-right={radius * 1.5}
          shadow-camera-top={radius * 1.5}
          shadow-camera-bottom={-radius * 1.5}
          shadow-bias={-0.0005}
        />
        {rooms.map(room => <Floor key={`f-${room.id}`} room={room} />)}
        {wallMode !== 'hidden' && rooms.map(room => <Walls key={`w-${room.id}`} room={room} height={wallHeightFor(room)} />)}
        {equipments.map(eq => <EquipmentObject key={eq.id} eq={eq} />)}
        <OrbitControls target={[center.x, 0, center.z]} maxPolarAngle={Math.PI / 2 - 0.05} minDistance={1} maxDistance={radius * 6} makeDefault />
      </Canvas>

      <div style={{ position: 'absolute', left: 16, bottom: 16, display: 'flex', gap: 4, background: 'white', padding: 4, borderRadius: 8, boxShadow: '0 4px 12px rgba(0,0,0,0.1)' }}>
        {([['full', '벽 전체'], ['low', '벽 낮게'], ['hidden', '벽 숨김']] as [WallMode, string][]).map(([mode, label]) => (
          <button
            key={mode}
            onClick={() => setWallMode(mode)}
            style={{
              padding: '6px 10px', fontSize: 13, borderRadius: 6, border: 'none', cursor: 'pointer',
              background: wallMode === mode ? '#111827' : 'transparent', color: wallMode === mode ? 'white' : '#374151', fontWeight: 600,
            }}
          >
            {label}
          </button>
        ))}
      </div>
      <div style={{ position: 'absolute', left: 16, top: 16, maxWidth: 'calc(100% - 230px)', background: 'rgba(255,255,255,0.9)', padding: '6px 10px', borderRadius: 8, fontSize: 12, lineHeight: 1.4, color: '#4b5563' }}>
        드래그: 회전 · 휠/핀치: 확대 · 우클릭/두 손가락: 이동
      </div>
    </div>
  );
}

Object.values(MODELS).forEach(url => url && useGLTF.preload(url));
