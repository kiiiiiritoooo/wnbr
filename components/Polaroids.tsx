
import React, { useMemo, useRef, useState, useEffect } from 'react';
import { useFrame } from '@react-three/fiber';
import { Text } from '@react-three/drei';
import * as THREE from 'three';
import { TreeMode } from '../types';

/**
 * ==================================================================================
 *  INSTRUCTIONS FOR LOCAL PHOTOS
 * ==================================================================================
 * 1. Create a folder named "photos" inside your "public" directory.
 *    (e.g., public/photos/)
 * 
 * 2. Place your JPG images in there.
 * 
 * 3. Rename them sequentially:
 *    1.jpg, 2.jpg, 3.jpg ... up to 13.jpg
 * 
 *    If a file is missing (e.g., you only have 5 photos), the frame will 
 *    display a placeholder instead of crashing the app.
 * ==================================================================================
 */

const PHOTO_COUNT = 22; // How many polaroid frames to generate

interface PolaroidsProps {
  mode: TreeMode;
  uploadedPhotos: string[];
  handPosition?: { x: number; y: number; detected: boolean };
}

const POLAROID_SCALE = 0.8;

interface PhotoData {
  id: number;
  url: string;
  chaosPos: THREE.Vector3;
  targetPos: THREE.Vector3;
  speed: number;
}

const PolaroidItem: React.FC<{ data: PhotoData; mode: TreeMode; index: number; handPosition?: { x: number; y: number; detected: boolean } }> = ({ data, mode, index, handPosition }) => {
  const groupRef = useRef<THREE.Group>(null);
  const [texture, setTexture] = useState<THREE.Texture | null>(null);
  const [error, setError] = useState(false);
  const animationProgressRef = useRef(0);
  const lastModeRef = useRef(mode);
  const startTimeRef = useRef<number | null>(null);
  const handRotationRef = useRef({ yaw: 0, pitch: 0 });

  // Safe texture loading that won't crash the app if a file is missing
  useEffect(() => {
    const loader = new THREE.TextureLoader();
    loader.load(
      data.url,
      (loadedTex) => {
        loadedTex.colorSpace = THREE.SRGBColorSpace;
        setTexture(loadedTex);
        setError(false);
      },
      undefined, // onProgress
      (err) => {
        console.warn(`Failed to load image: ${data.url}`, err);
        setError(true);
      }
    );
  }, [data.url]);
  
  // Random sway offset
  const swayOffset = useMemo(() => Math.random() * 100, []);
  
  // Reset animation when mode changes
  useEffect(() => {
    if (lastModeRef.current === TreeMode.FORMED && mode === TreeMode.CHAOS) {
      // Start new animation when entering chaos mode
      animationProgressRef.current = 0;
      startTimeRef.current = null; // Will be set in useFrame when animation starts
      
      if (groupRef.current) {
        // 1. Immediately position at left start position when entering chaos mode
        const leftStartPos = new THREE.Vector3(
          -15 + Math.random() * 5, // Start from far left (x=-15 to x=-10)
          data.targetPos.y + (Math.random() - 0.5) * 2, // Slight vertical variation
          data.targetPos.z + Math.random() * 3 // Slight forward/backward variation
        );
        // Set position immediately without transition
        groupRef.current.position.copy(leftStartPos);
        
        // 2. Immediately face camera when entering chaos mode
        const cameraPos = new THREE.Vector3(0, 9, 20);
        const dummy = new THREE.Object3D();
        dummy.position.copy(groupRef.current.position);
        dummy.lookAt(cameraPos);
        // Set rotation immediately without transition
        groupRef.current.quaternion.copy(dummy.quaternion);
      }
    }
    lastModeRef.current = mode;
  }, [mode, data.targetPos]);

  useFrame((state, delta) => {
    if (!groupRef.current) return;

    const isFormed = mode === TreeMode.FORMED;
    const time = state.clock.elapsedTime;

    // Smoothly map hand translation to rotation offsets
    const targetYaw = handPosition?.detected
      ? THREE.MathUtils.clamp((0.5 - handPosition.x) * 1.2, -0.6, 0.6)
      : 0;
    const targetPitch = handPosition?.detected
      ? THREE.MathUtils.clamp((handPosition.y - 0.5) * 1.0, -0.4, 0.4)
      : 0;

    handRotationRef.current.yaw = THREE.MathUtils.damp(handRotationRef.current.yaw, targetYaw, 6, delta);
    handRotationRef.current.pitch = THREE.MathUtils.damp(handRotationRef.current.pitch, targetPitch, 6, delta);
    
    if (isFormed) {
      // Return to tree position
      const targetPos = data.targetPos;
      const step = delta * data.speed;
      groupRef.current.position.lerp(targetPos, step);
    } else {
      // Chaos mode - photos move quickly to camera front with priority
      
      // Initialize start time if not set
      if (startTimeRef.current === null) {
        startTimeRef.current = time;
        // Ensure we're already at left start position when animation begins
        const leftStartPos = new THREE.Vector3(
          -15 + Math.random() * 5, // Start from far left (x=-15 to x=-10)
          data.targetPos.y + (Math.random() - 0.5) * 2, // Slight vertical variation
          data.targetPos.z + Math.random() * 3 // Slight forward/backward variation
        );
        groupRef.current.position.copy(leftStartPos);
      }
      
      // Calculate animation progress with stagger for smoother movement
      const slideDuration = 2.0; // Increased duration for smoother animation
      const stagger = index * 0.1; // Increased stagger for more natural sequence
      const elapsed = time - startTimeRef.current;
      
      // Calculate progress with cubic ease out for smoother overall movement
      let progress = Math.max(0, Math.min(1, (elapsed - stagger) / slideDuration));
      progress = 1 - Math.pow(1 - progress, 3); // Cubic for smoother acceleration and deceleration
      
      // Create a smooth path from start to chaos position
      const startPos = data.targetPos;
      const endPos = data.chaosPos;
      
      // Start from the tree position (formed state) and move to chaos position
      const currentPos = new THREE.Vector3(
        startPos.x + (endPos.x - startPos.x) * progress,
        startPos.y + (endPos.y - startPos.y) * progress,
        startPos.z + (endPos.z - startPos.z) * progress
      );
      
      // Add a subtle arc to the path for more natural movement
      const arcOffset = Math.sin(progress * Math.PI) * 1.5;
      currentPos.y += arcOffset;
      
      // Set the position
      groupRef.current.position.copy(currentPos);
    }
    
    // 2. Rotation & Sway Logic
    if (isFormed) {
        // Look at center but face outward
        const dummy = new THREE.Object3D();
        dummy.position.copy(groupRef.current.position);
        dummy.lookAt(0, groupRef.current.position.y, 0); 
        dummy.rotateY(Math.PI); // Flip to face out
        
        // Base rotation alignment
        const step = delta * data.speed;
        groupRef.current.quaternion.slerp(dummy.quaternion, step);
        
        // Physical Swaying (Wind)
        // Z-axis rotation for side-to-side swing
        const swayAngle = Math.sin(time * 2.0 + swayOffset) * 0.08;
        // X-axis rotation for slight front-back tilt
        const tiltAngle = Math.cos(time * 1.5 + swayOffset) * 0.05;

        const currentRot = new THREE.Euler().setFromQuaternion(groupRef.current.quaternion);
        const handYaw = handRotationRef.current.yaw;
        const handPitch = handRotationRef.current.pitch;
        const handRoll = handYaw * 0.35;

        const finalRotation = new THREE.Euler(
          currentRot.x + tiltAngle * 0.05 + handPitch,
          currentRot.y + handYaw,
          currentRot.z + swayAngle * 0.05 + handRoll
        );

        groupRef.current.setRotationFromEuler(finalRotation);

    } else {
        // Chaos mode - smoothly face camera directly
      // Camera position relative to scene group: [0, 9, 20]
      const cameraPos = new THREE.Vector3(0, 9, 20);
      const dummy = new THREE.Object3D();
      dummy.position.copy(groupRef.current.position);
      
      // Make photos face the camera exactly at all times
      dummy.lookAt(cameraPos);
      
      // Smoothly interpolate rotation
      const step = delta * 6.0; // Reasonable rotation speed for smooth transition
      groupRef.current.quaternion.slerp(dummy.quaternion, step);
        
        // Add gentle floating wobble without affecting camera facing
        const wobbleX = Math.sin(time * 0.8 + swayOffset) * 0.02; // Slower and smaller wobble
        const wobbleZ = Math.cos(time * 0.6 + swayOffset) * 0.02;

        const currentRot = new THREE.Euler().setFromQuaternion(groupRef.current.quaternion);
        const handYaw = handRotationRef.current.yaw;
        const handPitch = handRotationRef.current.pitch;
        const handRoll = handYaw * 0.35;

        const finalRotation = new THREE.Euler(
          currentRot.x + wobbleX + handPitch * 0.6,
          currentRot.y + handYaw,
          currentRot.z + wobbleZ + handRoll
        );

        groupRef.current.setRotationFromEuler(finalRotation);
      }
  });

  return (
    <group ref={groupRef} scale={[POLAROID_SCALE, POLAROID_SCALE, POLAROID_SCALE]}>
      
      {/* The Hanging String (Visual only) - fades out at top */}
      <mesh position={[0, 1.2, -0.1]}>
        <cylinderGeometry args={[0.005, 0.005, 1.5]} />
        <meshStandardMaterial color="#D4AF37" metalness={0.3} roughness={0.7} transparent opacity={0.6} />
      </mesh>

      {/* Frame Group (Offset slightly so string connects to top center) */}
      <group position={[0, 0, 0]}>
        
        {/* White Paper Backing */}
        <mesh position={[0, 0, 0]}>
          <boxGeometry args={[1.2, 1.5, 0.02]} />
          <meshStandardMaterial color="#fdfdfd" roughness={0.8} />
        </mesh>

        {/* The Photo Area */}
        <mesh position={[0, 0.15, 0.025]}>
          <planeGeometry args={[1.0, 1.0]} />
          {texture && !error ? (
            <meshBasicMaterial map={texture} />
          ) : (
            // Fallback Material (Red for error, Grey for loading)
            <meshStandardMaterial color={error ? "#550000" : "#cccccc"} />
          )}
        </mesh>
        
        {/* "Tape" or Gold Clip */}
        <mesh position={[0, 0.7, 0.025]} rotation={[0,0,0]}>
           <boxGeometry args={[0.1, 0.05, 0.05]} />
           <meshStandardMaterial color="#D4AF37" metalness={0.3} roughness={0.7} />
        </mesh>

        {/* Text Label */}
        <Text
          position={[0, -0.55, 0.03]}
          fontSize={0.12}
          color="#333"
          anchorX="center"
          anchorY="middle"
        >
          {error ? "Image not found" : "Happy Birthday"}
        </Text>
      </group>
    </group>
  );
};

export const Polaroids: React.FC<PolaroidsProps> = ({ mode, uploadedPhotos, handPosition }) => {
  const photoData = useMemo(() => {
    // Don't render any photos if none are uploaded
    if (uploadedPhotos.length === 0) {
      return [];
    }

    const data: PhotoData[] = [];
    const height = 8; // Cake height
    const maxRadius = 5.0;
    const layerCount = 3;
    
    const count = uploadedPhotos.length;

    for (let i = 0; i < count; i++) {
      // 1. Target Position
      // Distributed nicely on the cake layers
      const yNorm = 0.1 + (i / count) * 0.7; // Keep between 10% and 80% height
      const layerIndex = Math.floor(yNorm * layerCount);
      const layerProgress = (yNorm * layerCount) % 1;
      
      // Layer heights and radii (matching Foliage)
      const layerHeights = [0, 2.5, 5.5];
      const layerRadii = [maxRadius, maxRadius * 0.75, maxRadius * 0.5];
      const layerThickness = [2.5, 2.5, 2.0];
      
      const currentLayer = Math.min(layerIndex, layerCount - 1);
      const y = layerHeights[currentLayer] + layerProgress * layerThickness[currentLayer];
      const currentRadius = layerRadii[currentLayer];
      
      // Distribute photos on the layer's edge
      const theta = i * 2.39996; // Golden angle in radians
      const r = currentRadius + 0.8; // Slightly outside the layer
      
      const targetPos = new THREE.Vector3(
        r * Math.cos(theta),
        y,
        r * Math.sin(theta)
      );

      // 2. Chaos Position - Ensure rightward movement from left side
      // Camera is at [0, 4, 20], Scene group offset is [0, -5, 0]
      // So relative to scene, camera is at y=9
      const relativeY = 9; // Position around camera height for better visibility
      const relativeZ = 20; // Camera Z
      
      // Create positions that move from left to right in camera view
      const positionIndex = (i / count);
      const xPosition = -5 + positionIndex * 10; // Start from x=-5, move to x=5 (left to right)
      const heightSpread = (Math.random() - 0.5) * 6; // Height variation -3 to +3
      const zVariation = (Math.random() - 0.5) * 2; // Small Z variation for depth
      
      const chaosPos = new THREE.Vector3(
        xPosition, // Left to right movement path
        relativeY + heightSpread, // Vertical variation
        relativeZ - 6 + zVariation // Close to camera with slight depth variation
      );

      data.push({
        id: i,
        url: uploadedPhotos[i],
        chaosPos,
        targetPos,
        speed: 2.0 + Math.random() * 1.5 // Slower, smoother speed for more natural movement (2.0-3.5)
      });
    }
    return data;
  }, [uploadedPhotos]);

  return (
    <group>
      {photoData.map((data, i) => (
        <PolaroidItem key={i} index={i} data={data} mode={mode} handPosition={handPosition} />
      ))}
    </group>
  );
};
