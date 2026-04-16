import React from 'react';
import { useDraggable } from '@dnd-kit/core';
import { CSS } from '@dnd-kit/utilities';

interface DraggableCubeProps {
  id: string;
  number: number;
  x: number;
  y: number;
  isAnimating?: boolean;
  isSelected?: boolean;
  groupDelta?: { x: number; y: number } | null;
  onClick?: (e: React.MouseEvent) => void;
}

export function DraggableCube({ id, number, x, y, isAnimating, isSelected, groupDelta, onClick }: DraggableCubeProps) {
  const { attributes, listeners, setNodeRef, transform, isDragging } = useDraggable({
    id,
  });

  let finalTransform = transform ? CSS.Translate.toString(transform) : undefined;
  if (!transform && groupDelta) {
    finalTransform = `translate3d(${groupDelta.x}px, ${groupDelta.y}px, 0)`;
  }

  const isMoving = isDragging || !!groupDelta;

  const style = {
    position: 'absolute' as const,
    left: `${x}px`,
    top: `${y}px`,
    transform: finalTransform,
    zIndex: isMoving ? 100 : (isSelected ? 50 : 1),
    ...(isMoving ? { transition: 'none' } : {})
  };

  return (
    <div
      ref={setNodeRef}
      style={style}
      {...attributes}
      {...listeners}
      onClick={onClick}
      className={`cube ${isDragging ? 'active' : ''} ${isSelected ? 'selected' : ''} ${isAnimating ? 'animate-position' : ''}`}
    >
      <span className="number">{number}</span>
    </div>
  );
}
