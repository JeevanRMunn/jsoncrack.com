import React from "react";
import { Node } from "reaflow";
import type { NodeProps } from "reaflow";
import { useComputedColorScheme } from "@mantine/core";
import useGraph from "../stores/useGraph";
import { useModal } from "../../../../../store/useModal";
import { ObjectNode } from "./ObjectNode";
import { TextNode } from "./TextNode";
import type { NodeData } from "../../../../../types/graph";

export interface CustomNodeProps {
  node: NodeData;
  x: number;
  y: number;
  hasCollapse?: boolean;
}

const CustomNodeWrapper = (nodeProps: NodeProps<NodeData>) => {
  const setSelectedNode = useGraph(state => state.setSelectedNode);
  const setVisible = useModal(state => state.setVisible);
  const colorScheme = useComputedColorScheme();

  const handleNodeClick = React.useCallback(
    (_ev: React.MouseEvent<SVGGElement, MouseEvent>, data: NodeData) => {
      // instrumentation: verify handler runs in browser console
      // remove or reduce logging after debugging
      // eslint-disable-next-line no-console
      console.log("CustomNode clicked:", data?.id);
      if (setSelectedNode) setSelectedNode(data);
      if (setVisible) {
        setVisible("NodeModal", true);
        // eslint-disable-next-line no-console
        console.log("Requested NodeModal open for", data?.id);
      } else {
        // eslint-disable-next-line no-console
        console.warn("setVisible not available from useModal");
      }
    },
    [setSelectedNode, setVisible]
  );

  return (
    <Node
      {...nodeProps}
      onClick={handleNodeClick as any}
      animated={false}
      label={null as any}
      onEnter={ev => {
        ev.currentTarget.style.stroke = "#3B82F6";
      }}
      onLeave={ev => {
        ev.currentTarget.style.stroke = colorScheme === "dark" ? "#424242" : "#BCBEC0";
      }}
      style={{
        fill: colorScheme === "dark" ? "#292929" : "#ffffff",
        stroke: colorScheme === "dark" ? "#424242" : "#BCBEC0",
        strokeWidth: 1,
      }}
    >
      {({ node, x, y }) => {
        const hasKey = nodeProps.properties.text[0].key;
        if (!hasKey) return <TextNode node={nodeProps.properties as NodeData} x={x} y={y} />;

        return <ObjectNode node={node as NodeData} x={x} y={y} />;
      }}
    </Node>
  );
};

export const CustomNode = React.memo(CustomNodeWrapper);
