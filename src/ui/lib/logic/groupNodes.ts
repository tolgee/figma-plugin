import type { NodeInfo } from "$shared/types";
import { textOfNode } from "./pushDiff";

export type NodeGroup = [NodeInfo, ...NodeInfo[]];

export function sourceTextSignature(node: NodeInfo): string {
  return JSON.stringify([node.characters, textOfNode(node)]);
}

export function groupNodes(nodes: NodeInfo[]): NodeGroup[] {
  const groups = new Map<string, NodeGroup>();
  for (const node of nodes) {
    const text = sourceTextSignature(node);
    const signature = node.connected ? JSON.stringify([text, node.key, node.ns ?? ""]) : text;
    const group = groups.get(signature);
    if (group) group.push(node);
    else groups.set(signature, [node]);
  }
  return [...groups.values()];
}
