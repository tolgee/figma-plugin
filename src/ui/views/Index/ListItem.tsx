import { h } from "preact";
import { useEffect, useMemo, useState } from "preact/hooks";
import { useDebouncedCallback } from "use-debounce";
import { NodeInfo } from "@/types";
import { NodeRow } from "@/ui/components/NodeList/NodeRow";
import { KeyInput } from "./KeyInput";
import { useSetNodesDataMutation } from "@/ui/hooks/useSetNodesDataMutation";
import { NamespaceSelect } from "@/ui/components/NamespaceSelect/NamespaceSelect";
import styles from "./Index.css";
import { useGlobalActions, useGlobalState } from "@/ui/state/GlobalState";
import { components } from "@/ui/client/apiSchema.generated";
import { InsertLink } from "@/ui/icons/SvgIcons";
import { KeyOptionsButton } from "../../components/KeyOptionsButton/KeyOptionsButton";
import { usePrefilledKey } from "../../hooks/usePrefilledKey";

type UsedNamespaceModel = components["schemas"]["UsedNamespaceModel"];

type Props = {
  node: NodeInfo;
  groupedNodes?: NodeInfo[];
  duplicatesCount?: number;
  loadedNamespaces: UsedNamespaceModel[] | undefined;
  hasNamespacesEnabled: boolean;
  onRefreshNamespaces?: () => void;
};

export const ListItem = ({
  node,
  groupedNodes,
  duplicatesCount,
  loadedNamespaces,
  hasNamespacesEnabled,
  onRefreshNamespaces,
}: Props) => {
  const nodeId = node?.id ?? "";
  const effectiveNodes = useMemo(
    () => (groupedNodes?.length ? groupedNodes : [node]),
    [groupedNodes, node]
  );
  const tolgeeConfig = useGlobalState((c) => c.config);

  const { key: prefilledKey } = usePrefilledKey(
    nodeId,
    tolgeeConfig?.keyFormat ?? "",
    tolgeeConfig?.variableCasing,
    node.key
  );

  const defaultNamespace = tolgeeConfig?.namespace;
  const [editedKey, setEditedKey] = useState<string>();
  const [editedNamespace, setEditedNamespace] = useState<string>();
  const keyName = editedKey ?? (node.key || prefilledKey || "");
  const namespace = editedNamespace ?? node.ns ?? defaultNamespace;

  const setNodesDataMutation = useSetNodesDataMutation();

  const { setRoute } = useGlobalActions();

  const saveDraft = (
    nodes: NodeInfo[],
    key: string,
    ns: string | undefined
  ) => {
    setNodesDataMutation.mutate({
      nodes: nodes.map((current) => ({ ...current, key, ns })),
    });
  };
  const saveKey = useDebouncedCallback(saveDraft, 300);

  useEffect(() => {
    if (node.connected) {
      saveKey.cancel();
      setEditedKey(undefined);
      setEditedNamespace(undefined);
    }
  }, [node.connected]);

  useEffect(() => {
    // Only apply defaults automatically when all nodes share the same draft.
    const canApplyDefaults = effectiveNodes.every(
      (current) =>
        !current.connected && current.key === node.key && current.ns === node.ns
    );
    if (
      editedKey === undefined &&
      editedNamespace === undefined &&
      canApplyDefaults &&
      keyName &&
      (keyName !== node.key || namespace !== node.ns)
    ) {
      saveDraft(effectiveNodes, keyName, namespace);
    }
  }, [editedKey, editedNamespace, effectiveNodes, keyName, namespace]);

  const handleConnect = () => {
    setRoute("connect", { nodes: effectiveNodes });
  };

  const namespaces = useMemo(
    () =>
      Array.from(
        new Set([
          ...(loadedNamespaces?.map((ns) => ns.name || "") || []),
          defaultNamespace || "",
        ])
      ),
    [loadedNamespaces, defaultNamespace]
  );

  const handleKeyChange = (value: string) => {
    setEditedKey(value);
    saveKey(effectiveNodes, value, namespace);
  };

  const handleNsChange = (value: string) => {
    saveKey.cancel();
    setEditedNamespace(value);
    saveDraft(effectiveNodes, keyName, value);
  };

  return (
    <NodeRow
      node={node}
      duplicatesCount={duplicatesCount}
      keyComponent={
        !node.connected && (
          <KeyInput value={keyName} onChange={handleKeyChange} />
        )
      }
      nsComponent={
        !node.connected &&
        hasNamespacesEnabled && (
          <NamespaceSelect
            value={namespace ?? ""}
            namespaces={namespaces}
            onChange={handleNsChange}
            onRefresh={onRefreshNamespaces}
          />
        )
      }
      action={
        <div className={styles.actionsContainer}>
          <div
            data-cy="index_link_button"
            role="button"
            title={
              !node.connected
                ? "Connect to existing key"
                : "Edit key connection"
            }
            onClick={handleConnect}
            className={styles.connectButton}
          >
            {node.connected ? (
              <InsertLink width={16} height={16} />
            ) : (
              <InsertLink
                width={16}
                height={16}
                style={{
                  color: "var(--figma-color-text-secondary)",
                }}
              />
            )}
          </div>
          <KeyOptionsButton node={{ ...node, key: keyName ?? node.key }} />
        </div>
      }
    />
  );
};
