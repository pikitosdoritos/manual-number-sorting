/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useRef, useEffect } from 'react';
import {
  DndContext,
  KeyboardSensor,
  PointerSensor,
  useSensor,
  useSensors,
  DragEndEvent,
  DragStartEvent,
  DragMoveEvent,
} from '@dnd-kit/core';
import { DraggableCube } from './components/DraggableCube';

const initialCubes = [
  { id: '1', number: 1, x: 100, y: 100 },
  { id: '2', number: 2, x: 250, y: 100 },
  { id: '3', number: 3, x: 400, y: 100 },
  { id: '4', number: 4, x: 550, y: 100 },
  { id: '5', number: 5, x: 700, y: 100 },
  { id: '6', number: 6, x: 100, y: 250 },
  { id: '7', number: 7, x: 250, y: 250 },
  { id: '8', number: 8, x: 400, y: 250 },
  { id: '9', number: 9, x: 550, y: 250 },
];

export default function App() {
  const [cubes, setCubes] = useState(initialCubes);
  const [selection, setSelection] = useState<{startX: number, startY: number, endX: number, endY: number} | null>(null);
  const [animatingCubes, setAnimatingCubes] = useState<string[]>([]);
  const [selectedCubeIds, setSelectedCubeIds] = useState<string[]>([]);
  const [dragDelta, setDragDelta] = useState<{x: number, y: number} | null>(null);
  const [activeId, setActiveId] = useState<string | null>(null);
  const workspaceRef = useRef<HTMLDivElement>(null);
  const lastDragEndTimeRef = useRef<number>(0);

  const [history, setHistory] = useState([initialCubes]);
  const [currentStep, setCurrentStep] = useState(0);
  const [shouldCommit, setShouldCommit] = useState(false);

  useEffect(() => {
    if (shouldCommit) {
      setHistory(prev => {
        const nextHistory = prev.slice(0, currentStep + 1);
        nextHistory.push(cubes);
        return nextHistory;
      });
      setCurrentStep(s => s + 1);
      setShouldCommit(false);
    }
  }, [shouldCommit, cubes, currentStep]);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      const isCmdOrCtrl = e.metaKey || e.ctrlKey;
      if (isCmdOrCtrl && e.key.toLowerCase() === 'z') {
        e.preventDefault();
        if (e.shiftKey) {
          // Redo
          if (currentStep < history.length - 1) {
            const nextStep = currentStep + 1;
            setCurrentStep(nextStep);
            setCubes(history[nextStep]);
            setSelectedCubeIds([]);
            setAnimatingCubes(history[nextStep].map(c => c.id));
            setTimeout(() => setAnimatingCubes([]), 300);
          }
        } else {
          // Undo
          if (currentStep > 0) {
            const prevStep = currentStep - 1;
            setCurrentStep(prevStep);
            setCubes(history[prevStep]);
            setSelectedCubeIds([]);
            setAnimatingCubes(history[prevStep].map(c => c.id));
            setTimeout(() => setAnimatingCubes([]), 300);
          }
        }
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [currentStep, history]);

  const sensors = useSensors(
    useSensor(PointerSensor, {
      activationConstraint: {
        distance: 5,
      },
    })
  );

  const handleDragStart = (event: DragStartEvent) => {
    const { active } = event;
    setActiveId(active.id as string);

    if (!selectedCubeIds.includes(active.id as string)) {
      setSelectedCubeIds([active.id as string]);
    }

    setCubes((items) => {
      const activeItem = items.find((item) => item.id === active.id);
      if (!activeItem) return items;
      const filtered = items.filter((item) => item.id !== active.id);
      return [...filtered, activeItem];
    });
  };

  const handleDragMove = (event: DragMoveEvent) => {
    setDragDelta(event.delta);
  };

  const handleDragEnd = (event: DragEndEvent) => {
    const { active, delta } = event;
    setActiveId(null);
    setDragDelta(null);
    lastDragEndTimeRef.current = Date.now();

    setCubes((items) =>
      items.map((item) => {
        const isGroupDrag = selectedCubeIds.includes(active.id as string);
        const shouldMove = isGroupDrag ? selectedCubeIds.includes(item.id) : item.id === active.id;

        if (shouldMove) {
          return {
            ...item,
            x: item.x + delta.x,
            y: item.y + delta.y,
          };
        }
        return item;
      })
    );
    setShouldCommit(true);
  };

  const handleCubeClick = (e: React.MouseEvent, clickedId: string) => {
    e.stopPropagation();
    if (Date.now() - lastDragEndTimeRef.current < 150) return; // Prevent click processing immediately after drag

    if (e.shiftKey && selectedCubeIds.length === 1 && selectedCubeIds[0] !== clickedId) {
      // Swap positions
      const selectedId = selectedCubeIds[0];
      setAnimatingCubes([selectedId, clickedId]);
      setTimeout(() => setAnimatingCubes([]), 300);

      setCubes(prev => {
        const newCubes = [...prev];
        const idxSelected = newCubes.findIndex(c => c.id === selectedId);
        const idxClicked = newCubes.findIndex(c => c.id === clickedId);

        if (idxSelected !== -1 && idxClicked !== -1) {
          const tempX = newCubes[idxSelected].x;
          const tempY = newCubes[idxSelected].y;

          newCubes[idxSelected] = { ...newCubes[idxSelected], x: newCubes[idxClicked].x, y: newCubes[idxClicked].y };
          newCubes[idxClicked] = { ...newCubes[idxClicked], x: tempX, y: tempY };
        }

        return newCubes;
      });
      setShouldCommit(true);
    } else {
      // Normal click
      setSelectedCubeIds([clickedId]);
    }
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.button !== 0) return; // Only left click
    if (e.target !== e.currentTarget) return; // Ensure we clicked the background

    setSelectedCubeIds([]);

    const rect = workspaceRef.current?.getBoundingClientRect();
    if (rect) {
      const x = e.clientX - rect.left;
      const y = e.clientY - rect.top;
      setSelection({ startX: x, startY: y, endX: x, endY: y });
      e.currentTarget.setPointerCapture(e.pointerId);
    }
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (selection && workspaceRef.current) {
      const rect = workspaceRef.current.getBoundingClientRect();
      const x = e.clientX - rect.left;
      const y = e.clientY - rect.top;
      setSelection(prev => prev ? { ...prev, endX: x, endY: y } : null);
    }
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    if (selection) {
      const left = Math.min(selection.startX, selection.endX);
      const right = Math.max(selection.startX, selection.endX);
      const top = Math.min(selection.startY, selection.endY);
      const bottom = Math.max(selection.startY, selection.endY);

      const CUBE_SIZE = 110;
      const selectedIds = cubes.filter(cube => {
        const cx = cube.x + CUBE_SIZE / 2;
        const cy = cube.y + CUBE_SIZE / 2;
        return cx >= left && cx <= right && cy >= top && cy <= bottom;
      }).map(c => c.id);

      if (selectedIds.length > 0) {
        setSelectedCubeIds(selectedIds);

        if (selectedIds.length > 1) {
          setAnimatingCubes(selectedIds);
          setTimeout(() => setAnimatingCubes([]), 300);

          setCubes(prev => {
            const newCubes = [...prev];
            const selected = newCubes.filter(c => selectedIds.includes(c.id));
            selected.sort((a, b) => a.x - b.x);

            const startX = left + 20;
            const startY = top + 20;
            const GAP = 20;

            selected.forEach((cube, index) => {
              const cubeIndex = newCubes.findIndex(c => c.id === cube.id);
              newCubes[cubeIndex] = {
                ...cube,
                x: startX + index * (CUBE_SIZE + GAP),
                y: startY
              };
            });

            return newCubes;
          });
          setShouldCommit(true);
        }
      } else {
        setSelectedCubeIds([]);
      }

      setSelection(null);
      e.currentTarget.releasePointerCapture(e.pointerId);
    }
  };

  const handleShuffle = () => {
    if (!workspaceRef.current) return;
    
    const rect = workspaceRef.current.getBoundingClientRect();
    const CUBE_SIZE = 110;
    const PADDING = 20;
    
    // Calculate safe boundaries for random positions
    const maxX = Math.max(PADDING, rect.width - CUBE_SIZE - PADDING);
    const maxY = Math.max(PADDING, rect.height - CUBE_SIZE - PADDING);

    // Animate all cubes
    const allIds = cubes.map(c => c.id);
    setAnimatingCubes(allIds);
    setTimeout(() => setAnimatingCubes([]), 300);
    
    // Clear selection
    setSelectedCubeIds([]);

    // Assign random positions
    setCubes(prev => prev.map(cube => ({
      ...cube,
      x: PADDING + Math.floor(Math.random() * (maxX - PADDING)),
      y: PADDING + Math.floor(Math.random() * (maxY - PADDING))
    })));
    setShouldCommit(true);
  };

  return (
    <div className="flex flex-col min-h-screen">
      <div className="top-bar">
        <div className="brand">
          <h1>Sequence Module v2.4</h1>
          <p>Manual Logic Sorting</p>
        </div>
      </div>

      <div className="workspace" ref={workspaceRef}>
        <div
          className="absolute inset-0 z-0"
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerUp}
          onPointerCancel={handlePointerUp}
        />
        <DndContext
          sensors={sensors}
          onDragStart={handleDragStart}
          onDragMove={handleDragMove}
          onDragEnd={handleDragEnd}
        >
          {cubes.map((cube) => {
            const isSelected = selectedCubeIds.includes(cube.id);
            const isGroupDrag = activeId && selectedCubeIds.includes(activeId);
            const groupDelta = isGroupDrag && isSelected && cube.id !== activeId ? dragDelta : null;

            return (
              <DraggableCube
                key={cube.id}
                id={cube.id}
                number={cube.number}
                x={cube.x}
                y={cube.y}
                isAnimating={animatingCubes.includes(cube.id)}
                isSelected={isSelected}
                groupDelta={groupDelta}
                onClick={(e) => handleCubeClick(e, cube.id)}
              />
            );
          })}
        </DndContext>
        {selection && (
          <div
            className="selection-box"
            style={{
              left: Math.min(selection.startX, selection.endX),
              top: Math.min(selection.startY, selection.endY),
              width: Math.abs(selection.endX - selection.startX),
              height: Math.abs(selection.endY - selection.startY),
            }}
          />
        )}
      </div>

      <div className="footer">
        <div className="hint">Drag fragments anywhere on the table to organize them. Select multiple to auto-arrange.<br/><b>Single Click</b>: Select • <b>Shift+Click</b>: Swap with selected<br/><b>Undo: Ctrl+Z</b> • <b>Redo: Ctrl+Shift+Z</b></div>
        <div className="controls">
          <button className="btn btn-primary" onClick={handleShuffle}>Shuffle</button>
        </div>
      </div>
    </div>
  );
}
