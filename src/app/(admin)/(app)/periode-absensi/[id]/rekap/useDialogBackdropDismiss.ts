import { useRef, type MouseEvent, type PointerEvent } from 'react';

function isBackdropClick(event: MouseEvent<HTMLDialogElement>) {
  const dialog = event.currentTarget;
  if (event.target !== dialog) return false;
  const bounds = dialog.getBoundingClientRect();
  return (
    event.clientX < bounds.left ||
    event.clientX >= bounds.right ||
    event.clientY < bounds.top ||
    event.clientY >= bounds.bottom
  );
}

export function useDialogBackdropDismiss(disabled: boolean) {
  const pressedDialog = useRef<HTMLDialogElement | null>(null);

  return {
    onPointerDown(event: PointerEvent<HTMLDialogElement>) {
      pressedDialog.current =
        event.button === 0 && isBackdropClick(event) ? event.currentTarget : null;
    },
    onClick(event: MouseEvent<HTMLDialogElement>) {
      const pressedOnBackdrop = pressedDialog.current === event.currentTarget;
      pressedDialog.current = null;
      if (!disabled && pressedOnBackdrop && isBackdropClick(event)) {
        event.currentTarget.close();
      }
    },
  };
}
