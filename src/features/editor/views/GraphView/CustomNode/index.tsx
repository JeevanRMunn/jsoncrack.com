import React from "react";
import { useComputedColorScheme } from "@mantine/core";
import type { NodeProps } from "reaflow";
import { Node } from "reaflow";
import type { NodeData } from "../../../../../types/graph";
import useGraph from "../stores/useGraph";
import { ObjectNode } from "./ObjectNode";
import { TextNode } from "./TextNode";


export interface CustomNodeProps extends NodeProps<NodeData> {
  onNodeClick?: (node: NodeData) => void;
}

const CustomNodeWrapper = (nodeProps: CustomNodeProps) => {
  const { onNodeClick } = nodeProps;
  const setSelectedNode = useGraph((state) => state.setSelectedNode);
  const colorScheme = useComputedColorScheme();


  const handleNodeClick = React.useCallback(
    (_: React.MouseEvent<SVGGElement, MouseEvent>, data: NodeData) => {
      console.log("Clicked node:", data);
      setSelectedNode(data);
      onNodeClick?.(data); 
    },
    [onNodeClick, setSelectedNode]
  );

  return (
    <Node
      {...nodeProps}
      onClick={handleNodeClick as any}
      animated={false}
      label={null as any}
      onEnter={(ev) => {
        ev.currentTarget.style.stroke = "#3B82F6";
      }}
      onLeave={(ev) => {
        ev.currentTarget.style.stroke =
          colorScheme === "dark" ? "#424242" : "#BCBEC0";
      }}
      style={{
        fill: colorScheme === "dark" ? "#292929" : "#ffffff",
        stroke: colorScheme === "dark" ? "#424242" : "#BCBEC0",
        strokeWidth: 1,
        cursor: "pointer", 
      }}
    >
{({ node, x, y }) => {
  const hasKey = (nodeProps as any).properties?.text?.[0]?.key;

  if (!hasKey) {
    return (
      <TextNode
        {...(nodeProps as any)}
        node={node as any}
        x={x}
        y={y}
      />
    );
  }

  return (
    <ObjectNode
        {...(nodeProps as any)}
        node={node as any}
        x={x}
        y={y}
      />
  );
}}
    </Node>
  );
};

// ✅ 使用 React.memo 保持性能优化
export const CustomNode = React.memo(CustomNodeWrapper);

export default CustomNode;
