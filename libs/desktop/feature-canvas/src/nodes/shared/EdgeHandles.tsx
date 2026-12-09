import { Handle, Position } from '@xyflow/react';

export const EdgeHandles = () => (
  <>
    <Handle
      id="source"
      type="source"
      position={Position.Right}
      isConnectable={false}
      className="pointer-events-none opacity-0"
    />
    <Handle
      id="target"
      type="target"
      position={Position.Left}
      isConnectable={false}
      className="pointer-events-none opacity-0"
    />
  </>
);
