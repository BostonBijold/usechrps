> **Keep this file updated after any code change in this area — do not let it drift from actual implementation.**

# Instruction Steps — Library Upload

**Status: BUILT.** Extends [`instruction-steps-camera-capture.md`](instruction-steps-camera-capture.md): the manager's "+ Add Step" editor can now **also** attach a photo already on the device — training-material screenshots, a photo taken earlier, anything already saved — instead of only ever opening a live camera. Camera capture stays available in the same tap; this adds a choice, it doesn't replace it.

## Why scoped to instruction steps only

`lib/client/capture-image.ts`'s `capturePhoto()` is shared across three callers (see that file's own comment), and only one of them got this change:

- **Instruction steps** (`lib/client/use-task-definition-panel.ts`'s `handleTakePhoto`) — a reference photo of "what a clean walk-in should look like" is just as valid pulled from an existing photo (training material, a shot from a previous walkthrough) as taken fresh right now. **Opted in.**
- **Task completion photos** (`components/TaskPhotoCaptureButton.tsx`) — the whole point is proof an employee actually did the check *right now*; letting them attach an old photo instead would defeat that. **Stays camera-only.**
- **NFC tag location photos** (`components/ManageChrpDetailSheet.tsx`) — documents where a specific physical tag actually is today; an old/borrowed photo could show the wrong spot. **Stays camera-only.**

## Implementation

`capturePhoto()` grew an optional argument rather than a second exported function, so the two other call sites need no changes at all:

```ts
export async function capturePhoto(options?: { allowLibrary?: boolean }): Promise<CapturePhotoResult>
```

`options?.allowLibrary` swaps the `Camera.getPhoto()` call's `source` from `CameraSource.Camera` to `CameraSource.Prompt`. Everything downstream — `resultType: Base64`, the `File`-wrapping, the `cancelled`/`denied`/`error` result shape — is unchanged; see `instruction-steps-camera-capture.md` for why those choices were made.

`CameraSource.Prompt` behavior:
- **Native iOS**: a native action sheet — "Take Photo" / "Choose from Library" / "Cancel" (`promptLabelPicture`/`promptLabelPhoto`/`promptLabelCancel`, set to "Take Photo"/"Choose from Library" here instead of the plugin's stock "Take Picture"/"From Photos" wording).
- **Web/console** (`/console/tasks`, run in a desktop browser, no native camera bridge): `@capacitor/camera`'s web implementation renders its own `pwa-action-sheet` with the same two choices, falling back to a plain `<input type="file">` for "Choose from Library" and a `getUserMedia` webcam modal (itself falling back to the same file input if no camera device is found) for "Take Photo." No code changes were needed here — `useTaskDefinitionPanel` and `InstructionsEditorPanel` are already shared between mobile and console (see `docs/features/unified-task-edit-surface.md`), so this fell out of changing the one shared hook.

`use-task-definition-panel.ts`'s `handleTakePhoto` calls `capturePhoto({ allowLibrary: true })`; its `denied`-state message was broadened from "Camera access is off…" to "Camera/Photos access is off…" since either permission can now be the one that's missing.

## Manager UI change

`components/task-panels/InstructionsEditorPanel.tsx`'s draft-step button: label changed from "Take Photo (optional)" to "Take or Choose Photo (optional)," icon changed from a plain camera glyph to `lucide-react`'s `ImagePlus` (a photo isn't necessarily fresh-captured anymore), busy-state text shortened from "Opening camera…" to "Opening…" since the busy window might be a camera permission prompt, a photo-library prompt, or the native action sheet itself. No other behavior changed — same draft flow, same `canAddDraft`/`confirmAddStep`/3-step cap.

## iOS permission

No `Info.plist` change needed — `NSPhotoLibraryUsageDescription` was already present, worded for exactly this ("Ch'rps may access your photo library if you choose a task photo instead of using the camera."), added proactively when `instruction-steps-camera-capture.md` was built since `@capacitor/camera`'s iOS plugin requires all three `CameraPropertyListKeys` present regardless of which `source` a given call actually uses.

## Depends on

[`instruction-steps-camera-capture.md`](instruction-steps-camera-capture.md) — the capture helper, upload flow, and editor UI this extends.
