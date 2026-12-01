<script lang="ts">
  import * as Dialog from "$ui/lib/components/ui/dialog";
  import Button from "$ui/lib/components/ui/button.svelte";
  import type { MemoryGuard } from "$ui/lib/logic/memoryGuard.svelte";

  /**
   * Memory guard dialog (see `copyGuard.ts` / `memoryGuard.svelte.ts`): a very
   * large page that already has copies in this file may push Figma over its
   * per-file memory budget — which once put the test file into recovery mode
   * mid-copy. Asked BEFORE anything is cloned; confirming re-runs the action.
   */
  let {
    guard,
    confirmLabel,
    onConfirm,
  }: { guard: MemoryGuard; confirmLabel: string; onConfirm: () => void } = $props();
</script>

<Dialog.Root
  open={guard.warning !== null}
  onOpenChange={(open) => {
    if (!open) guard.dismiss();
  }}
>
  <Dialog.Content class="max-w-sm">
    <Dialog.Title class="text-sm font-semibold text-text">Large file</Dialog.Title>
    <p class="mt-2 whitespace-pre-line text-xs text-text-secondary">{guard.warning}</p>
    <div class="mt-4 flex justify-end gap-2">
      <Button variant="outline" size="sm" onclick={() => guard.dismiss()}>Cancel</Button>
      <Button
        size="sm"
        onclick={() => {
          guard.accept();
          onConfirm();
        }}>{confirmLabel}</Button
      >
    </div>
  </Dialog.Content>
</Dialog.Root>
