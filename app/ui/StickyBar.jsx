'use client'
// Pinned bar at the bottom of the screen (in thumb reach) - for the form's main button.
// Rendered into body via a portal: pinning does not depend on page wrappers.
import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';

export default function StickyBar({ children }) {
    const [mounted, setMounted] = useState(false);
    useEffect(() => setMounted(true), []);
    if (!mounted) return null;
    return createPortal(
        <div className='action-bar'>
            <div className='action-bar__inner'>{children}</div>
        </div>,
        document.body,
    );
}
