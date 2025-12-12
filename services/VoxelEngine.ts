/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
*/

import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls';
import { AppState, SimulationVoxel, RebuildTarget, VoxelData, EditorTool } from '../types';
import { CONFIG, COLORS } from '../utils/voxelConstants';

export class VoxelEngine {
  private container: HTMLElement;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private renderer: THREE.WebGLRenderer;
  private controls: OrbitControls;
  private instanceMesh: THREE.InstancedMesh | null = null;
  private dummy = new THREE.Object3D();
  
  private voxels: SimulationVoxel[] = [];
  private rebuildTargets: RebuildTarget[] = [];
  private rebuildStartTime: number = 0;
  
  private state: AppState = AppState.STABLE;
  private currentTool: EditorTool = EditorTool.BUILD;
  private currentColor: number = 0x3B82F6; // Blue 500
  
  private raycaster = new THREE.Raycaster();
  private mouse = new THREE.Vector2();
  private cursorMesh: THREE.Mesh | null = null;
  
  private onStateChange: (state: AppState) => void;
  private onCountChange: (count: number) => void;
  private animationId: number = 0;

  constructor(
    container: HTMLElement, 
    onStateChange: (state: AppState) => void,
    onCountChange: (count: number) => void
  ) {
    this.container = container;
    this.onStateChange = onStateChange;
    this.onCountChange = onCountChange;

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(CONFIG.BG_COLOR);
    this.scene.fog = new THREE.Fog(CONFIG.BG_COLOR, 60, 140);

    this.camera = new THREE.PerspectiveCamera(45, window.innerWidth / window.innerHeight, 0.1, 1000);
    this.camera.position.set(30, 30, 60);

    this.renderer = new THREE.WebGLRenderer({ antialias: true });
    this.renderer.setSize(window.innerWidth, window.innerHeight);
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    container.appendChild(this.renderer.domElement);

    this.controls = new OrbitControls(this.camera, this.renderer.domElement);
    this.controls.enableDamping = true;
    this.controls.autoRotate = true;
    this.controls.autoRotateSpeed = 0.5;
    this.controls.target.set(0, 5, 0);

    const ambientLight = new THREE.AmbientLight(0xffffff, 0.7);
    this.scene.add(ambientLight);

    const dirLight = new THREE.DirectionalLight(0xffffff, 1.5);
    dirLight.position.set(50, 80, 30);
    dirLight.castShadow = true;
    dirLight.shadow.mapSize.width = 2048;
    this.scene.add(dirLight);

    const floor = new THREE.Mesh(
      new THREE.PlaneGeometry(200, 200), 
      new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 1 })
    );
    floor.rotation.x = -Math.PI / 2;
    floor.position.y = CONFIG.FLOOR_Y;
    floor.receiveShadow = true;
    floor.name = "floor";
    this.scene.add(floor);

    // Editor Cursor
    const cursorGeo = new THREE.BoxGeometry(CONFIG.VOXEL_SIZE + 0.02, CONFIG.VOXEL_SIZE + 0.02, CONFIG.VOXEL_SIZE + 0.02);
    const cursorMat = new THREE.MeshBasicMaterial({ color: 0x3b82f6, transparent: true, opacity: 0.4 });
    this.cursorMesh = new THREE.Mesh(cursorGeo, cursorMat);
    this.cursorMesh.visible = false;
    this.scene.add(this.cursorMesh);

    this.setupEvents();
    this.animate = this.animate.bind(this);
    this.animate();
  }

  private setupEvents() {
    this.container.addEventListener('mousemove', (e) => this.onMouseMove(e));
    this.container.addEventListener('mousedown', (e) => this.onMouseDown(e));
  }

  private onMouseMove(event: MouseEvent) {
    this.mouse.x = (event.clientX / window.innerWidth) * 2 - 1;
    this.mouse.y = -(event.clientY / window.innerHeight) * 2 + 1;

    if (this.state === AppState.EDITING) {
      this.updateCursor();
    }
  }

  private onMouseDown(event: MouseEvent) {
    if (this.state !== AppState.EDITING) return;
    
    // Only left click for building, right click handled by orbit controls usually
    if (event.button !== 0) return;

    const intersect = this.getIntersect();
    if (!intersect) return;

    if (this.currentTool === EditorTool.BUILD) {
      const pos = intersect.object.name === 'floor' 
        ? new THREE.Vector3(Math.round(intersect.point.x), CONFIG.FLOOR_Y + 0.5, Math.round(intersect.point.z))
        : intersect.point.clone().add(intersect.face!.normal.clone().multiplyScalar(0.5)).round();
      this.addVoxel(pos.x, pos.y, pos.z, this.currentColor);
    } else if (this.currentTool === EditorTool.ERASE) {
      if (intersect.object === this.instanceMesh && intersect.instanceId !== undefined) {
        this.removeVoxel(intersect.instanceId);
      }
    } else if (this.currentTool === EditorTool.PAINT) {
      if (intersect.object === this.instanceMesh && intersect.instanceId !== undefined) {
        this.paintVoxel(intersect.instanceId, this.currentColor);
      }
    }
  }

  private getIntersect() {
    this.raycaster.setFromCamera(this.mouse, this.camera);
    const targets = this.instanceMesh ? [this.instanceMesh, ...this.scene.children.filter(c => c.name === 'floor')] : this.scene.children.filter(c => c.name === 'floor');
    const intersects = this.raycaster.intersectObjects(targets as THREE.Object3D[]);
    return intersects.length > 0 ? intersects[0] : null;
  }

  private updateCursor() {
    if (!this.cursorMesh) return;
    const intersect = this.getIntersect();
    
    if (intersect) {
      this.cursorMesh.visible = true;
      if (this.currentTool === EditorTool.BUILD) {
        const pos = intersect.object.name === 'floor' 
          ? new THREE.Vector3(Math.round(intersect.point.x), CONFIG.FLOOR_Y + 0.5, Math.round(intersect.point.z))
          : intersect.point.clone().add(intersect.face!.normal.clone().multiplyScalar(0.5)).round();
        this.cursorMesh.position.copy(pos);
        (this.cursorMesh.material as THREE.MeshBasicMaterial).color.set(this.currentColor);
      } else {
        if (intersect.object === this.instanceMesh && intersect.instanceId !== undefined) {
          const matrix = new THREE.Matrix4();
          this.instanceMesh!.getMatrixAt(intersect.instanceId, matrix);
          this.cursorMesh.position.setFromMatrixPosition(matrix);
          (this.cursorMesh.material as THREE.MeshBasicMaterial).color.set(this.currentTool === EditorTool.ERASE ? 0xff4444 : this.currentColor);
        } else {
          this.cursorMesh.visible = false;
        }
      }
    } else {
      this.cursorMesh.visible = false;
    }
  }

  private addVoxel(x: number, y: number, z: number, color: number) {
    // Prevent duplicate at same pos
    if (this.voxels.some(v => v.x === x && v.y === y && v.z === z)) return;

    const newVoxel: SimulationVoxel = {
      id: this.voxels.length,
      x, y, z, color: new THREE.Color(color),
      vx: 0, vy: 0, vz: 0, rx: 0, ry: 0, rz: 0, rvx: 0, rvy: 0, rvz: 0
    };
    
    const newVoxelData = this.voxels.map(v => ({ x: v.x, y: v.y, z: v.z, color: v.color.getHex() }));
    newVoxelData.push({ x: newVoxel.x, y: newVoxel.y, z: newVoxel.z, color: color });
    
    this.createVoxels(newVoxelData);
    this.onCountChange(this.voxels.length);
  }

  private removeVoxel(index: number) {
    const newVoxelData = this.voxels
      .filter((_, i) => i !== index)
      .map(v => ({ x: v.x, y: v.y, z: v.z, color: v.color.getHex() }));
    
    this.createVoxels(newVoxelData);
    this.onCountChange(this.voxels.length);
  }

  private paintVoxel(index: number, color: number) {
    this.voxels[index].color.set(color);
    if (this.instanceMesh) {
      this.instanceMesh.setColorAt(index, this.voxels[index].color);
      this.instanceMesh.instanceColor!.needsUpdate = true;
    }
  }

  public setEditorMode(enabled: boolean) {
    this.state = enabled ? AppState.EDITING : AppState.STABLE;
    this.onStateChange(this.state);
    if (this.cursorMesh) this.cursorMesh.visible = enabled;
    this.controls.autoRotate = !enabled;
  }

  public setTool(tool: EditorTool) {
    this.currentTool = tool;
  }

  public setColor(color: number) {
    this.currentColor = color;
  }

  public loadInitialModel(data: VoxelData[]) {
    this.createVoxels(data);
    this.onCountChange(this.voxels.length);
    this.state = AppState.STABLE;
    this.onStateChange(this.state);
  }

  private createVoxels(data: VoxelData[]) {
    if (this.instanceMesh) {
      this.scene.remove(this.instanceMesh);
      this.instanceMesh.geometry.dispose();
      if (Array.isArray(this.instanceMesh.material)) {
          this.instanceMesh.material.forEach(m => m.dispose());
      } else {
          this.instanceMesh.material.dispose();
      }
    }

    this.voxels = data.map((v, i) => {
        const c = new THREE.Color(v.color);
        return {
            id: i,
            x: v.x, y: v.y, z: v.z, color: c,
            vx: 0, vy: 0, vz: 0, rx: 0, ry: 0, rz: 0,
            rvx: 0, rvy: 0, rvz: 0
        };
    });

    const geometry = new THREE.BoxGeometry(CONFIG.VOXEL_SIZE - 0.05, CONFIG.VOXEL_SIZE - 0.05, CONFIG.VOXEL_SIZE - 0.05);
    const material = new THREE.MeshStandardMaterial({ roughness: 0.8, metalness: 0.1 });
    this.instanceMesh = new THREE.InstancedMesh(geometry, material, this.voxels.length);
    this.instanceMesh.castShadow = true;
    this.instanceMesh.receiveShadow = true;
    this.scene.add(this.instanceMesh);

    this.draw();
  }

  private draw() {
    if (!this.instanceMesh) return;
    this.voxels.forEach((v, i) => {
        this.dummy.position.set(v.x, v.y, v.z);
        this.dummy.rotation.set(v.rx, v.ry, v.rz);
        this.dummy.updateMatrix();
        this.instanceMesh!.setMatrixAt(i, this.dummy.matrix);
        this.instanceMesh!.setColorAt(i, v.color);
    });
    this.instanceMesh.instanceMatrix.needsUpdate = true;
    this.instanceMesh.instanceColor!.needsUpdate = true;
  }

  public dismantle() {
    if (this.state === AppState.EDITING) this.setEditorMode(false);
    this.state = AppState.DISMANTLING;
    this.onStateChange(this.state);

    this.voxels.forEach(v => {
        v.vx = (Math.random() - 0.5) * 0.8;
        v.vy = Math.random() * 0.5;
        v.vz = (Math.random() - 0.5) * 0.8;
        v.rvx = (Math.random() - 0.5) * 0.2;
        v.rvy = (Math.random() - 0.5) * 0.2;
        v.rvz = (Math.random() - 0.5) * 0.2;
    });
  }

  private getColorDist(c1: THREE.Color, hex2: number): number {
    const c2 = new THREE.Color(hex2);
    const r = (c1.r - c2.r) * 0.3;
    const g = (c1.g - c2.g) * 0.59;
    const b = (c1.b - c2.b) * 0.11;
    return Math.sqrt(r * r + g * g + b * b);
  }

  public rebuild(targetModel: VoxelData[]) {
    if (this.state === AppState.REBUILDING) return;
    if (this.state === AppState.EDITING) this.setEditorMode(false);

    const available = this.voxels.map((v, i) => ({ index: i, color: v.color, taken: false }));
    const mappings: RebuildTarget[] = new Array(this.voxels.length).fill(null);

    targetModel.forEach(target => {
        let bestDist = 9999;
        let bestIdx = -1;

        for (let i = 0; i < available.length; i++) {
            if (available[i].taken) continue;

            const d = this.getColorDist(available[i].color, target.color);
            const isLeafOrWood = (available[i].color.g > 0.4) || (available[i].color.r < 0.25 && available[i].color.b < 0.25);
            const targetIsGreen = target.color === COLORS.GREEN || target.color === COLORS.WOOD;
            const penalty = (isLeafOrWood && !targetIsGreen) ? 100 : 0;

            if (d + penalty < bestDist) {
                bestDist = d + penalty;
                bestIdx = i;
                if (d < 0.01) break;
            }
        }

        if (bestIdx !== -1) {
            available[bestIdx].taken = true;
            const h = Math.max(0, (target.y - CONFIG.FLOOR_Y) / 15);
            mappings[available[bestIdx].index] = {
                x: target.x, y: target.y, z: target.z,
                delay: h * 800
            };
        }
    });

    for (let i = 0; i < this.voxels.length; i++) {
        if (!mappings[i]) {
            mappings[i] = {
                x: this.voxels[i].x, y: this.voxels[i].y, z: this.voxels[i].z,
                isRubble: true, delay: 0
            };
        }
    }

    this.rebuildTargets = mappings;
    this.rebuildStartTime = Date.now();
    this.state = AppState.REBUILDING;
    this.onStateChange(this.state);
  }

  private updatePhysics() {
    if (this.state === AppState.DISMANTLING) {
        this.voxels.forEach(v => {
            v.vy -= 0.025;
            v.x += v.vx; v.y += v.vy; v.z += v.vz;
            v.rx += v.rvx; v.ry += v.rvy; v.rz += v.rvz;

            if (v.y < CONFIG.FLOOR_Y + 0.5) {
                v.y = CONFIG.FLOOR_Y + 0.5;
                v.vy *= -0.5; v.vx *= 0.9; v.vz *= 0.9;
                v.rvx *= 0.8; v.rvy *= 0.8; v.rvz *= 0.8;
            }
        });
    } else if (this.state === AppState.REBUILDING) {
        const now = Date.now();
        const elapsed = now - this.rebuildStartTime;
        let allDone = true;

        this.voxels.forEach((v, i) => {
            const t = this.rebuildTargets[i];
            if (t.isRubble) return;

            if (elapsed < t.delay) {
                allDone = false;
                return;
            }

            const speed = 0.12;
            v.x += (t.x - v.x) * speed;
            v.y += (t.y - v.y) * speed;
            v.z += (t.z - v.z) * speed;
            v.rx += (0 - v.rx) * speed;
            v.ry += (0 - v.ry) * speed;
            v.rz += (0 - v.rz) * speed;

            if ((t.x - v.x) ** 2 + (t.y - v.y) ** 2 + (t.z - v.z) ** 2 > 0.01) {
                allDone = false;
            } else {
                v.x = t.x; v.y = t.y; v.z = t.z;
                v.rx = 0; v.ry = 0; v.rz = 0;
            }
        });

        if (allDone) {
            this.state = AppState.STABLE;
            this.onStateChange(this.state);
        }
    }
  }

  private animate() {
    this.animationId = requestAnimationFrame(this.animate);
    this.controls.update();
    this.updatePhysics();
    
    // Check if in editing mode to animate cursor
    if (this.state === AppState.EDITING && this.cursorMesh) {
      this.cursorMesh.scale.setScalar(1 + Math.sin(Date.now() * 0.005) * 0.05);
    }

    // Redraw if not in stable state or if auto-rotating. 
    // Redundant comparison with AppState.EDITING removed to fix TS error.
    if (this.state !== AppState.STABLE || this.controls.autoRotate) {
        this.draw();
    }
    
    this.renderer.render(this.scene, this.camera);
  }

  public handleResize() {
      if (this.camera && this.renderer) {
        this.camera.aspect = window.innerWidth / window.innerHeight;
        this.camera.updateProjectionMatrix();
        this.renderer.setSize(window.innerWidth, window.innerHeight);
      }
  }
  
  public setAutoRotate(enabled: boolean) {
    if (this.controls) {
        this.controls.autoRotate = enabled;
    }
  }

  public getJsonData(): string {
      const data = this.voxels.map((v, i) => ({
          id: i,
          x: +v.x.toFixed(2),
          y: +v.y.toFixed(2),
          z: +v.z.toFixed(2),
          c: '#' + v.color.getHexString()
      }));
      return JSON.stringify(data, null, 2);
  }
  
  public getUniqueColors(): string[] {
    const colors = new Set<string>();
    this.voxels.forEach(v => {
        colors.add('#' + v.color.getHexString());
    });
    return Array.from(colors);
  }

  public cleanup() {
    cancelAnimationFrame(this.animationId);
    this.container.removeChild(this.renderer.domElement);
    this.renderer.dispose();
  }
}