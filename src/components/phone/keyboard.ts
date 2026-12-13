// iOS Safari raises the keyboard only for a focus made inside the tap's own
// handler. A field that mounts later, after a navigation or a render, gets the
// caret but no keyboard. Focusing this hidden input inside the tap raises the
// keyboard at once, and iOS keeps it up when the real field takes the focus
// over as it attaches.

let proxy: HTMLInputElement | null = null;

/** Call inside a tap handler, before opening something whose field mounts later. */
export function raiseKeyboard() {
    if (!proxy) {
        proxy = document.createElement('input');
        proxy.type = 'text';
        proxy.tabIndex = -1;
        proxy.setAttribute('aria-hidden', 'true');
        // 16px stops iOS zooming the page in on focus; 1px keeps it focusable.
        Object.assign(proxy.style, {
            position: 'fixed', top: '0', left: '0', width: '1px', height: '1px',
            opacity: '0', border: '0', padding: '0', fontSize: '16px', pointerEvents: 'none',
        });
        document.body.appendChild(proxy);
    }
    proxy.focus({ preventScroll: true });
}
