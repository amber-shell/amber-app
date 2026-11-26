'use client';

import { useEffect } from 'react';

export default function ErrorDebugger() {

    useEffect(() => {

        // Global JS errors
        const handleError = (event) => {
            console.group('🔥 ERROR EVENT');

            console.log('Time:', new Date().toISOString());
            console.log('Message:', event.message);
            console.log('Filename:', event.filename);
            console.log('Line:', event.lineno);
            console.log('Column:', event.colno);
            console.log('Error:', event.error);
            console.log('Target:', event.target);

            console.groupEnd();
        };

        // External resource loading errors
        const handleResourceError = (event) => {
            if (event.target !== window) {
                console.group('🔥 RESOURCE LOAD ERROR');

                console.log('Element:', event.target);
                console.log('Source:', event.target?.src || event.target?.href);
                console.log('HTML:', event.target?.outerHTML);

                console.groupEnd();
            }
        };

        // Unhandled promises
        const handleRejection = (event) => {
            console.group('🔥 PROMISE ERROR');

            console.log('Reason:', event.reason);
            console.log('Stack:', event.reason?.stack);

            console.groupEnd();
        };

        // Lifecycle events
        const handleVisibility = () => {
            console.log(
                '[LIFECYCLE]',
                new Date().toISOString(),
                document.visibilityState
            );
        };

        window.addEventListener('error', handleError, true);
        window.addEventListener('unhandledrejection', handleRejection);
        document.addEventListener('visibilitychange', handleVisibility);

        return () => {
            window.removeEventListener('error', handleError, true);
            window.removeEventListener('unhandledrejection', handleRejection);
            document.removeEventListener('visibilitychange', handleVisibility);
        };

    }, []);

    return null;
}