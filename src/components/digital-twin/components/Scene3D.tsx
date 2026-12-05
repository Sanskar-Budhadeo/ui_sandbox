import React, { useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { OrbitControls, Html, Environment } from '@react-three/drei';
import * as THREE from 'three';
import {
  FACIAL_ZONES,
  SCALP_ZONES,
  PIN_TYPES,
  type DigitalTwinPin,
} from '@/hooks/useDigitalTwin';

// --- Zone positions ---

export const FACE_ZONE_POSITIONS: Record<string, [number, number, number]> = {
  forehead: [0, 0.7, 0.7],
  glabella: [0, 0.5, 0.85],
  temple_left: [-0.85, 0.4, 0.3],
  temple_right: [0.85, 0.4, 0.3],
  periorbital_left: [-0.5, 0.3, 0.8],
  periorbital_right: [0.5, 0.3, 0.8],
  nasal_bridge: [0, 0.2, 0.95],
  nasal_tip: [0, 0, 1.0],
  malar_left: [-0.7, 0, 0.7],
  malar_right: [0.7, 0, 0.7],
  nasolabial_left: [-0.35, -0.2, 0.9],
  nasolabial_right: [0.35, -0.2, 0.9],
  perioral: [0, -0.4, 0.9],
  mentum: [0, -0.65, 0.75],
};

export const SCALP_ZONE_POSITIONS: Record<string, [number, number, number]> = {
  frontal: [0, 0.8, 0.5],
  vertex: [0, 1.0, 0],
  parietal_left: [-0.7, 0.7, 0],
  parietal_right: [0.7, 0.7, 0],
  occipital: [0, 0.5, -0.8],
  temporal: [-0.9, 0.3, 0.3],
};

// --- Sub-components ---

interface ZoneMeshProps {
  zoneId: string;
  color: string;
  isSelected: boolean;
  isHovered: boolean;
  position: [number, number, number];
  onClick: () => void;
  onHover: (hovered: boolean) => void;
}

const ZoneMesh: React.FC<ZoneMeshProps> = ({ color, isSelected, isHovered, position, onClick, onHover }) => {
  const meshRef = useRef<THREE.Mesh>(null);
  return (
    <mesh
      ref={meshRef}
      position={position}
      onClick={(e) => { e.stopPropagation(); onClick(); }}
      onPointerEnter={(e) => { e.stopPropagation(); onHover(true); }}
      onPointerLeave={() => onHover(false)}
    >
      <sphereGeometry args={[0.15, 16, 16]} />
      <meshStandardMaterial
        color={color}
        transparent
        opacity={isSelected ? 0.6 : isHovered ? 0.4 : 0.15}
        wireframe={!isSelected && !isHovered}
      />
    </mesh>
  );
};

const Pin3D: React.FC<{ pin: DigitalTwinPin; color: string; onClick: () => void }> = ({ pin, color, onClick }) => {
  const meshRef = useRef<THREE.Mesh>(null);
  useFrame((state) => {
    if (meshRef.current) {
      meshRef.current.scale.setScalar(1 + Math.sin(state.clock.elapsedTime * 3) * 0.1);
    }
  });
  return (
    <group position={[Number(pin.x), Number(pin.y), Number(pin.z)]}>
      <mesh ref={meshRef} onClick={(e) => { e.stopPropagation(); onClick(); }}>
        <sphereGeometry args={[0.04, 12, 12]} />
        <meshStandardMaterial color={color} emissive={color} emissiveIntensity={0.3} />
      </mesh>
      <Html distanceFactor={5} style={{ pointerEvents: 'none' }}>
        <div className="bg-popover text-popover-foreground text-xs px-2 py-1 rounded shadow-lg whitespace-nowrap border border-border">
          {pin.label}
        </div>
      </Html>
    </group>
  );
};

const HeadMesh: React.FC<{ modelType: 'face' | 'scalp' }> = ({ modelType }) => (
  <mesh>
    <sphereGeometry args={[1, 32, 32, 0, Math.PI * 2, 0, modelType === 'scalp' ? Math.PI * 0.6 : Math.PI]} />
    <meshStandardMaterial
      color="hsl(20, 30%, 85%)"
      roughness={0.8}
      metalness={0.05}
      transparent
      opacity={0.3}
      side={THREE.DoubleSide}
    />
  </mesh>
);

// --- Main Scene ---

export interface Scene3DProps {
  modelType: 'face' | 'scalp';
  pins: DigitalTwinPin[];
  selectedZone: string | null;
  hoveredZone: string | null;
  onZoneClick: (zoneId: string) => void;
  onZoneHover: (zoneId: string | null) => void;
  onPinClick: (pin: DigitalTwinPin) => void;
}

export const Scene3D: React.FC<Scene3DProps> = ({ modelType, pins, selectedZone, hoveredZone, onZoneClick, onZoneHover, onPinClick }) => {
  const zones = modelType === 'face' ? FACIAL_ZONES : SCALP_ZONES;
  const positions = modelType === 'face' ? FACE_ZONE_POSITIONS : SCALP_ZONE_POSITIONS;
  return (
    <>
      <ambientLight intensity={0.6} />
      <directionalLight position={[5, 5, 5]} intensity={0.8} />
      <HeadMesh modelType={modelType} />
      {zones.map((zone) => {
        const pos = positions[zone.id];
        if (!pos) return null;
        return (
          <ZoneMesh
            key={zone.id}
            zoneId={zone.id}
            color={zone.color}
            isSelected={selectedZone === zone.id}
            isHovered={hoveredZone === zone.id}
            position={pos}
            onClick={() => onZoneClick(zone.id)}
            onHover={(h) => onZoneHover(h ? zone.id : null)}
          />
        );
      })}
      {pins.map((pin) => {
        const pinType = PIN_TYPES.find(t => t.value === pin.pin_type);
        return (
          <Pin3D
            key={pin.id}
            pin={pin}
            color={pinType?.color || '#6b7280'}
            onClick={() => onPinClick(pin)}
          />
        );
      })}
      <OrbitControls enablePan={false} minDistance={2} maxDistance={5} target={[0, 0, 0]} />
      <Environment preset="studio" />
    </>
  );
};
